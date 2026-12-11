import net from 'node:net';
import tls from 'node:tls';
import type { TlsInspectionResult, VulnerabilityFinding } from '@shared/scanner';
import { resolveAndValidateHost } from '../security/ssrfGuard';

export interface TlsInspectionOutput {
  tls: TlsInspectionResult;
  findings: VulnerabilityFinding[];
}

function formatX509Name(entity: tls.Certificate | undefined): string | null {
  if (!entity || typeof entity !== 'object') {
    return null;
  }

  const parts: string[] = [];
  if (entity.CN) parts.push(`CN=${Array.isArray(entity.CN) ? entity.CN.join(', ') : entity.CN}`);
  if (entity.O) parts.push(`O=${Array.isArray(entity.O) ? entity.O.join(', ') : entity.O}`);
  if (entity.C) parts.push(`C=${Array.isArray(entity.C) ? entity.C.join(', ') : entity.C}`);

  return parts.length > 0 ? parts.join(', ') : null;
}

export async function inspectTlsEndpoint(
  finalUrl: string,
  timeoutMs: number,
  allowPrivateTargets: boolean
): Promise<TlsInspectionOutput> {
  const parsed = new URL(finalUrl);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  const isHttpsUrl = parsed.protocol === 'https:';
  const tlsPort = isHttpsUrl && parsed.port !== '' ? Number.parseInt(parsed.port, 10) : 443;
  const findings: VulnerabilityFinding[] = [];

  let resolvedIp: string;
  try {
    const resolved = await resolveAndValidateHost(hostname, allowPrivateTargets);
    resolvedIp = resolved.pinnedIp;
  } catch (error) {
    return {
      tls: {
        httpsSupported: false,
        tlsConnected: false,
        protocolVersion: null,
        certificateValid: null,
        authorizationError: error instanceof Error ? error.message : 'DNS resolution failed',
        validFrom: null,
        validTo: null,
        daysUntilExpiry: null,
        issuer: null,
        subject: null,
        hostnameMatch: null,
        status: 'NOT_TESTED',
        limitationNote:
          'TLS inspection could not start because target host resolution failed or was blocked.',
      },
      findings,
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    const socket = tls.connect({
      host: resolvedIp,
      port: tlsPort,
      ...(net.isIP(hostname) === 0 ? { servername: hostname } : {}),
      rejectUnauthorized: false,
      timeout: timeoutMs,
    });

    const finalize = (result: TlsInspectionOutput) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.on('secureConnect', () => {
      const protocolVersion = socket.getProtocol() ?? null;
      const cert = socket.getPeerCertificate(false);
      const hasCert = Boolean(cert && Object.keys(cert).length > 0);
      const rawAuthError = socket.authorizationError ? String(socket.authorizationError) : null;

      let hostnameMatch: boolean | null = null;
      if (hasCert) {
        const identityError = tls.checkServerIdentity(hostname, cert);
        hostnameMatch = identityError === undefined;
      }

      const validFrom = cert.valid_from ? new Date(cert.valid_from).toISOString() : null;
      const validTo = cert.valid_to ? new Date(cert.valid_to).toISOString() : null;
      const expiryMs = validTo ? Date.parse(validTo) - Date.now() : null;
      const daysUntilExpiry =
        expiryMs !== null && Number.isFinite(expiryMs)
          ? Math.floor(expiryMs / (1000 * 60 * 60 * 24))
          : null;

      const isExpired = daysUntilExpiry !== null && daysUntilExpiry < 0;
      const certificateValid = hasCert ? socket.authorized && !isExpired : null;

      if (!isHttpsUrl) {
        findings.push({
          id: 'tls-http-not-redirecting',
          title: 'Target Served Over Unencrypted HTTP Without HTTPS Redirect',
          severity: 'High',
          category: 'Transport Security',
          affectedUrl: finalUrl,
          evidence: `Final URL after redirects remained plain HTTP (${finalUrl}).`,
          explanation:
            'Traffic transmitted over unencrypted HTTP can be read or modified by network intermediaries.',
          remediation:
            'Configure HTTPS on port 443 and redirect all plain HTTP requests (301/308) to HTTPS.',
          status: 'FAIL',
        });
      }

      if (hasCert && certificateValid === false) {
        const isHostnameIssue = hostnameMatch === false;
        findings.push({
          id: isExpired
            ? 'tls-cert-expired'
            : isHostnameIssue
              ? 'tls-hostname-mismatch'
              : 'tls-cert-untrusted',
          title: isExpired
            ? 'Expired TLS Certificate Detected'
            : isHostnameIssue
              ? 'TLS Certificate Hostname Mismatch'
              : 'TLS Certificate Validation Failed',
          severity: 'High',
          category: 'Transport Security',
          affectedUrl: `https://${hostname}:${tlsPort}`,
          evidence: `TLS authorization failed (${rawAuthError ?? 'untrusted certificate'}). Subject: ${formatX509Name(cert.subject) ?? 'unknown'}, Valid To: ${validTo ?? 'unknown'}.`,
          explanation:
            'Invalid, expired, or mismatched TLS certificates cause browser security warnings and undermine transport authentication.',
          remediation:
            'Install a valid certificate issued by a trusted CA covering the exact hostname and renew before expiration.',
          status: 'FAIL',
        });
      } else if (daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= 21) {
        findings.push({
          id: 'tls-cert-expiring-soon',
          title: 'TLS Certificate Expiring Soon',
          severity: 'Medium',
          category: 'Transport Security',
          affectedUrl: `https://${hostname}:${tlsPort}`,
          evidence: `Certificate expires on ${validTo} (${daysUntilExpiry} days remaining).`,
          explanation:
            'Certificates close to expiration risk service outages and trust errors if automated renewal fails.',
          remediation: 'Verify automated certificate renewal (e.g., ACME/Certbot) immediately.',
          status: 'WARNING',
        });
      }

      if (protocolVersion === 'TLSv1' || protocolVersion === 'TLSv1.1') {
        findings.push({
          id: 'tls-deprecated-protocol',
          title: `Deprecated TLS Protocol Negotiated (${protocolVersion})`,
          severity: 'High',
          category: 'Transport Security',
          affectedUrl: `https://${hostname}:${tlsPort}`,
          evidence: `TLS handshake negotiated ${protocolVersion}.`,
          explanation:
            'TLS 1.0 and TLS 1.1 are deprecated (RFC 8996) and lack modern cryptographic guarantees.',
          remediation: 'Disable TLS 1.0 and 1.1; enable TLS 1.2 and TLS 1.3.',
          status: 'FAIL',
        });
      }

      const overallStatus =
        !isHttpsUrl || certificateValid === false
          ? 'FAIL'
          : daysUntilExpiry !== null && daysUntilExpiry <= 21
            ? 'WARNING'
            : 'PASS';

      finalize({
        tls: {
          httpsSupported: true,
          tlsConnected: true,
          protocolVersion,
          certificateValid,
          authorizationError: rawAuthError,
          validFrom,
          validTo,
          daysUntilExpiry,
          issuer: formatX509Name(cert.issuer),
          subject: formatX509Name(cert.subject),
          hostnameMatch,
          status: overallStatus,
          limitationNote: isHttpsUrl
            ? 'Verified via direct read-only TLS handshake using Node CA trust store. Cipher suite enumeration and OCSP stapling checks are not performed.'
            : 'Port 443 responded to a TLS handshake probe, but the scanned HTTP URL did not redirect to HTTPS.',
        },
        findings,
      });
    });

    socket.on('timeout', () => {
      if (!isHttpsUrl) {
        findings.push({
          id: 'tls-https-unavailable',
          title: 'HTTPS / TLS Not Reachable on Port 443',
          severity: 'High',
          category: 'Transport Security',
          affectedUrl: finalUrl,
          evidence: `Target is served over HTTP and TLS handshake to port ${tlsPort} timed out after ${timeoutMs} ms.`,
          explanation:
            'Without HTTPS, credentials, session cookies, and page content travel in plaintext.',
          remediation: 'Enable HTTPS with a valid TLS certificate and redirect HTTP to HTTPS.',
          status: 'FAIL',
        });
      }

      finalize({
        tls: {
          httpsSupported: false,
          tlsConnected: false,
          protocolVersion: null,
          certificateValid: null,
          authorizationError: `TLS handshake timed out after ${timeoutMs} ms`,
          validFrom: null,
          validTo: null,
          daysUntilExpiry: null,
          issuer: null,
          subject: null,
          hostnameMatch: null,
          status: isHttpsUrl ? 'NOT_TESTED' : 'FAIL',
          limitationNote: `TLS handshake timed out after ${timeoutMs} ms; certificate details could not be retrieved.`,
        },
        findings,
      });
    });

    socket.on('error', (err) => {
      if (!isHttpsUrl) {
        findings.push({
          id: 'tls-https-connection-failed',
          title: 'HTTPS Not Supported or Unreachable',
          severity: 'High',
          category: 'Transport Security',
          affectedUrl: finalUrl,
          evidence: `Target is served over plain HTTP and port ${tlsPort} TLS connection failed (${err.message}).`,
          explanation:
            'Serving web traffic without HTTPS exposes users to passive eavesdropping and active tampering.',
          remediation: 'Provision a valid TLS certificate and enforce HTTPS.',
          status: 'FAIL',
        });
      }

      finalize({
        tls: {
          httpsSupported: false,
          tlsConnected: false,
          protocolVersion: null,
          certificateValid: null,
          authorizationError: err.message,
          validFrom: null,
          validTo: null,
          daysUntilExpiry: null,
          issuer: null,
          subject: null,
          hostnameMatch: null,
          status: isHttpsUrl ? 'NOT_TESTED' : 'FAIL',
          limitationNote: `TLS connection could not be completed (${err.message}). No certificate fields were inferred.`,
        },
        findings,
      });
    });
  });
}
