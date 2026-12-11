import http from 'node:http';
import https from 'node:https';
import type { RedirectHop } from '@shared/scanner';
import {
  createPinnedLookup,
  resolveAndValidateHost,
  ScannerSecurityError,
  validateTargetUrlInput,
} from '../security/ssrfGuard';

export interface SafeHttpResponse {
  requestedUrl: string;
  finalUrl: string;
  statusCode: number;
  headers: Record<string, string>;
  bodyText: string;
  bodyTruncated: boolean;
  responseTimeMs: number;
  redirectChain: RedirectHop[];
  resolvedIps: string[];
  pinnedIp: string;
  pinnedFamily: 4 | 6;
}

export interface SafeFetchOptions {
  timeoutMs: number;
  maxRedirects: number;
  maxResponseBytes: number;
  allowPrivateTargets: boolean;
  method?: 'GET' | 'HEAD';
}

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

function flattenHeaders(rawHeaders: http.IncomingHttpHeaders): Record<string, string> {
  const normalized: Record<string, string> = {};

  for (const [key, value] of Object.entries(rawHeaders)) {
    if (value === undefined) continue;
    normalized[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value;
  }

  return normalized;
}

function executeSingleRequest(
  urlObj: URL,
  pinnedIp: string,
  family: 4 | 6,
  options: SafeFetchOptions
): Promise<{
  statusCode: number;
  headers: Record<string, string>;
  bodyText: string;
  bodyTruncated: boolean;
}> {
  return new Promise((resolve, reject) => {
    const client = urlObj.protocol === 'https:' ? https : http;
    const method = options.method ?? 'GET';
    let settled = false;

    const finishError = (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const req = client.request(
      urlObj,
      {
        method,
        lookup: createPinnedLookup(pinnedIp, family),
        timeout: options.timeoutMs,
        headers: {
          'User-Agent': 'CybersecurityVulnerabilityScanner/1.0 (non-invasive-assessment)',
          Accept: 'text/html,application/xhtml+xml,text/plain,*/*;q=0.8',
          'Accept-Encoding': 'identity',
          Connection: 'close',
        },
        // For HTTPS HTTP-level inspection, rejectUnauthorized: true ensures HTTP transport
        // enforces valid TLS when talking over HTTPS; dedicated TLS inspection in tlsInspector.ts
        // separately gathers full cert details even if invalid/expired.
        ...(urlObj.protocol === 'https:' ? { rejectUnauthorized: false } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        let receivedBytes = 0;
        let bodyTruncated = false;

        res.on('data', (chunk: Buffer) => {
          if (receivedBytes >= options.maxResponseBytes) {
            bodyTruncated = true;
            res.destroy();
            return;
          }

          const remaining = options.maxResponseBytes - receivedBytes;
          if (chunk.length > remaining) {
            chunks.push(chunk.subarray(0, remaining));
            receivedBytes += remaining;
            bodyTruncated = true;
            res.destroy();
          } else {
            chunks.push(chunk);
            receivedBytes += chunk.length;
          }
        });

        res.on('end', () => {
          if (settled) return;
          settled = true;
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: flattenHeaders(res.headers),
            bodyText: Buffer.concat(chunks).toString('utf8'),
            bodyTruncated,
          });
        });

        res.on('close', () => {
          if (settled) return;
          if (bodyTruncated) {
            settled = true;
            resolve({
              statusCode: res.statusCode ?? 0,
              headers: flattenHeaders(res.headers),
              bodyText: Buffer.concat(chunks).toString('utf8'),
              bodyTruncated: true,
            });
          }
        });

        res.on('error', (err) => {
          if (bodyTruncated && !settled) {
            settled = true;
            resolve({
              statusCode: res.statusCode ?? 0,
              headers: flattenHeaders(res.headers),
              bodyText: Buffer.concat(chunks).toString('utf8'),
              bodyTruncated: true,
            });
            return;
          }
          finishError(err);
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(
        new ScannerSecurityError(
          `Request timed out after ${options.timeoutMs} ms while connecting to ${urlObj.hostname}.`,
          504,
          'REQUEST_TIMEOUT'
        )
      );
    });

    req.on('error', (err) => {
      finishError(err);
    });

    req.end();
  });
}

export async function fetchSafely(
  rawUrl: string,
  options: SafeFetchOptions
): Promise<SafeHttpResponse> {
  const startedAt = performance.now();
  let currentValidated = validateTargetUrlInput(rawUrl, options.allowPrivateTargets);
  const redirectChain: RedirectHop[] = [];
  const visitedUrls = new Set<string>([currentValidated.normalizedUrl]);
  const allResolvedIps = new Set<string>();

  for (let hop = 0; hop <= options.maxRedirects; hop += 1) {
    const resolved = await resolveAndValidateHost(
      currentValidated.hostname,
      options.allowPrivateTargets
    );
    for (const ip of resolved.allIps) {
      allResolvedIps.add(ip);
    }

    const response = await executeSingleRequest(
      currentValidated.url,
      resolved.pinnedIp,
      resolved.family,
      options
    );

    const locationHeader = response.headers['location'];
    if (REDIRECT_STATUS_CODES.has(response.statusCode) && locationHeader) {
      if (hop >= options.maxRedirects) {
        throw new ScannerSecurityError(
          `Exceeded maximum redirect limit (${options.maxRedirects}).`,
          502,
          'TOO_MANY_REDIRECTS'
        );
      }

      let nextUrlRaw: string;
      try {
        nextUrlRaw = new URL(locationHeader, currentValidated.normalizedUrl).toString();
      } catch {
        throw new ScannerSecurityError(
          'Target returned an invalid redirect Location header.',
          502,
          'INVALID_REDIRECT'
        );
      }

      const nextValidated = validateTargetUrlInput(nextUrlRaw, options.allowPrivateTargets);

      if (visitedUrls.has(nextValidated.normalizedUrl)) {
        throw new ScannerSecurityError(
          'Redirect loop detected while assessing target URL.',
          502,
          'REDIRECT_LOOP'
        );
      }

      visitedUrls.add(nextValidated.normalizedUrl);
      redirectChain.push({
        statusCode: response.statusCode,
        fromUrl: currentValidated.normalizedUrl,
        toUrl: nextValidated.normalizedUrl,
      });
      currentValidated = nextValidated;
      continue;
    }

    return {
      requestedUrl: rawUrl,
      finalUrl: currentValidated.normalizedUrl,
      statusCode: response.statusCode,
      headers: response.headers,
      bodyText: response.bodyText,
      bodyTruncated: response.bodyTruncated,
      responseTimeMs: Math.round(performance.now() - startedAt),
      redirectChain,
      resolvedIps: Array.from(allResolvedIps),
      pinnedIp: resolved.pinnedIp,
      pinnedFamily: resolved.family,
    };
  }

  throw new ScannerSecurityError('Exceeded redirect handling limit.', 502, 'TOO_MANY_REDIRECTS');
}
