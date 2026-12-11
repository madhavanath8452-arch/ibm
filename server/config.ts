import path from 'node:path';

export interface ServerConfig {
  port: number;
  host: string;
  dbPath: string;
  allowPrivateTargets: boolean;
  rateLimitWindowMs: number;
  rateLimitMaxScans: number;
  maxConcurrentScans: number;
  defaultRequestTimeoutMs: number;
  maxResponseBytes: number;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadServerConfig(): ServerConfig {
  return {
    port: parsePositiveInt(process.env['PORT'], 3001),
    host: process.env['HOST']?.trim() || '127.0.0.1',
    dbPath:
      process.env['SCANNER_DB_PATH']?.trim() || path.resolve(process.cwd(), 'data', 'scanner.db'),
    allowPrivateTargets: process.env['ALLOW_PRIVATE_TARGETS'] === 'true',
    rateLimitWindowMs: parsePositiveInt(process.env['RATE_LIMIT_WINDOW_MS'], 60_000),
    rateLimitMaxScans: parsePositiveInt(process.env['RATE_LIMIT_MAX_SCANS'], 12),
    maxConcurrentScans: parsePositiveInt(process.env['MAX_CONCURRENT_SCANS'], 3),
    defaultRequestTimeoutMs: parsePositiveInt(process.env['DEFAULT_REQUEST_TIMEOUT_MS'], 8_000),
    maxResponseBytes: 512 * 1024, // 512 KiB safety cap per response
  };
}
