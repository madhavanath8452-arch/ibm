import dns from 'node:dns/promises';
import net from 'node:net';

export class ScannerSecurityError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = 'SECURITY_POLICY_VIOLATION') {
    super(message);
    this.name = 'ScannerSecurityError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

const ALLOWED_PUBLIC_PORTS = new Set(['', '80', '443', '8080', '8443']);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return null;
  }

  let acc = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const octet = Number.parseInt(part, 10);
    if (octet < 0 || octet > 255) {
      return null;
    }
    acc = (acc << 8) | octet;
  }

  return acc >>> 0;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  if (num === null) {
    return true;
  }

  const inRange = (cidrBase: string, prefixLen: number): boolean => {
    const base = ipv4ToInt(cidrBase);
    if (base === null) return false;
    const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
    return (num & mask) === (base & mask);
  };

  return (
    inRange('0.0.0.0', 8) || // Current network
    inRange('10.0.0.0', 8) || // RFC 1918 private
    inRange('100.64.0.0', 10) || // CGNAT
    inRange('127.0.0.0', 8) || // Loopback
    inRange('169.254.0.0', 16) || // Link-local / Cloud metadata
    inRange('172.16.0.0', 12) || // RFC 1918 private
    inRange('192.0.0.0', 24) || // IETF protocol assignments
    inRange('192.0.2.0', 24) || // TEST-NET-1
    inRange('192.168.0.0', 16) || // RFC 1918 private
    inRange('198.18.0.0', 15) || // Benchmarking
    inRange('198.51.100.0', 24) || // TEST-NET-2
    inRange('203.0.113.0', 24) || // TEST-NET-3
    inRange('224.0.0.0', 4) || // Multicast
    inRange('240.0.0.0', 4) // Reserved / broadcast
  );
}

function extractMappedIpv4FromIpv6(ip: string): string | null {
  const lower = ip.toLowerCase();
  if (!lower.startsWith('::ffff:')) {
    return null;
  }

  const tail = lower.slice('::ffff:'.length);
  if (net.isIPv4(tail)) {
    return tail;
  }

  const hexPair = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail);
  if (!hexPair || !hexPair[1] || !hexPair[2]) {
    return null;
  }

  const high = Number.parseInt(hexPair[1], 16);
  const low = Number.parseInt(hexPair[2], 16);
  return `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().split('%')[0]?.toLowerCase() ?? '';
  const ipVersion = net.isIP(ip);

  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(ip);
  }

  if (ipVersion === 6) {
    const mappedV4 = extractMappedIpv4FromIpv6(ip);
    if (mappedV4 !== null) {
      return isPrivateOrReservedIpv4(mappedV4);
    }

    if (ip === '::' || ip === '::1') {
      return true;
    }

    // Unique Local Addresses (fc00::/7 -> fc.. or fd..)
    if (ip.startsWith('fc') || ip.startsWith('fd')) {
      return true;
    }

    // Link-local (fe80::/10 -> fe8, fe9, fea, feb)
    if (/^fe[89ab]/.test(ip)) {
      return true;
    }

    // Multicast (ff00::/8)
    if (ip.startsWith('ff')) {
      return true;
    }

    return false;
  }

  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (lower.length === 0) {
    return true;
  }

  if (BLOCKED_HOSTNAMES.has(lower)) {
    return true;
  }

  if (
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localdomain')
  ) {
    return true;
  }

  return false;
}

export interface ValidatedUrlInfo {
  url: URL;
  normalizedUrl: string;
  hostname: string;
  port: number;
  protocol: 'http:' | 'https:';
}

export function validateTargetUrlInput(
  rawInput: string,
  allowPrivateTargets = false
): ValidatedUrlInfo {
  const trimmed = rawInput.trim();

  if (trimmed.length === 0) {
    throw new ScannerSecurityError('Please enter a website URL to scan.', 400, 'INVALID_URL');
  }

  if (trimmed.length > 2048) {
    throw new ScannerSecurityError(
      'Target URL exceeds the maximum length of 2048 characters.',
      400,
      'INVALID_URL'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ScannerSecurityError(
      'Invalid URL format. Include http:// or https:// (for example, https://example.com).',
      400,
      'INVALID_URL'
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ScannerSecurityError(
      'Only HTTP and HTTPS URLs are supported.',
      400,
      'UNSUPPORTED_PROTOCOL'
    );
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new ScannerSecurityError(
      'URLs containing embedded credentials are not permitted.',
      400,
      'INVALID_URL'
    );
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (hostname.length === 0) {
    throw new ScannerSecurityError('URL must contain a valid hostname.', 400, 'INVALID_URL');
  }

  if (!allowPrivateTargets) {
    if (isBlockedHostname(hostname)) {
      throw new ScannerSecurityError(
        `Target hostname "${hostname}" is blocked by SSRF protection policy.`,
        403,
        'SSRF_BLOCKED'
      );
    }

    if (net.isIP(hostname) !== 0 && isPrivateOrReservedIp(hostname)) {
      throw new ScannerSecurityError(
        `Private or reserved IP target "${hostname}" is blocked by default.`,
        403,
        'SSRF_BLOCKED'
      );
    }

    if (!ALLOWED_PUBLIC_PORTS.has(parsed.port)) {
      throw new ScannerSecurityError(
        `Port "${parsed.port}" is restricted. Allowed public scan ports: 80, 443, 8080, 8443.`,
        403,
        'PORT_RESTRICTED'
      );
    }
  }

  parsed.hash = '';
  const port =
    parsed.port !== '' ? Number.parseInt(parsed.port, 10) : parsed.protocol === 'https:' ? 443 : 80;

  return {
    url: parsed,
    normalizedUrl: parsed.toString(),
    hostname,
    port,
    protocol: parsed.protocol,
  };
}

export interface PinnedResolution {
  pinnedIp: string;
  family: 4 | 6;
  allIps: string[];
}

export async function resolveAndValidateHost(
  hostname: string,
  allowPrivateTargets = false
): Promise<PinnedResolution> {
  const cleanHost = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const literalVersion = net.isIP(cleanHost);

  if (literalVersion !== 0) {
    if (!allowPrivateTargets && isPrivateOrReservedIp(cleanHost)) {
      throw new ScannerSecurityError(
        `Target IP "${cleanHost}" resolves to a private or reserved network.`,
        403,
        'SSRF_BLOCKED'
      );
    }

    return {
      pinnedIp: cleanHost,
      family: literalVersion as 4 | 6,
      allIps: [cleanHost],
    };
  }

  if (!allowPrivateTargets && isBlockedHostname(cleanHost)) {
    throw new ScannerSecurityError(
      `Hostname "${cleanHost}" is blocked by SSRF policy.`,
      403,
      'SSRF_BLOCKED'
    );
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(cleanHost, { all: true, verbatim: true });
  } catch (error) {
    throw new ScannerSecurityError(
      `DNS resolution failed for "${cleanHost}": ${error instanceof Error ? error.message : 'Host not found'}`,
      502,
      'DNS_RESOLUTION_FAILED'
    );
  }

  if (records.length === 0) {
    throw new ScannerSecurityError(
      `No DNS address records found for "${cleanHost}".`,
      502,
      'DNS_RESOLUTION_FAILED'
    );
  }

  for (const record of records) {
    if (!allowPrivateTargets && isPrivateOrReservedIp(record.address)) {
      throw new ScannerSecurityError(
        `DNS resolution for "${cleanHost}" returned a blocked private/internal IP (${record.address}).`,
        403,
        'SSRF_BLOCKED'
      );
    }
  }

  const preferred = records.find((rec) => rec.family === 4) ?? records[0];
  if (!preferred) {
    throw new ScannerSecurityError(
      `DNS resolution returned no usable IP.`,
      502,
      'DNS_RESOLUTION_FAILED'
    );
  }

  return {
    pinnedIp: preferred.address,
    family: preferred.family === 6 ? 6 : 4,
    allIps: Array.from(new Set(records.map((r) => r.address))),
  };
}

/**
 * Returns a Node net.LookupFunction pinned to a pre-validated IP address
 * to prevent DNS rebinding between validation and socket connect.
 */
export function createPinnedLookup(pinnedIp: string, family: 4 | 6): net.LookupFunction {
  return (_hostname, options, callback) => {
    if (options && typeof options === 'object' && options.all) {
      callback(null, [{ address: pinnedIp, family }]);
      return;
    }
    callback(null, pinnedIp, family);
  };
}
