import type { NextFunction, Request, Response } from 'express';

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export function createScanRateLimiter(options: RateLimiterOptions) {
  const hitsByIp = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const windowStart = now - options.windowMs;

    const existing = hitsByIp.get(clientIp) ?? [];
    const recent = existing.filter((timestamp) => timestamp > windowStart);

    if (recent.length >= options.maxRequests) {
      const oldestInWindow = recent[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldestInWindow + options.windowMs - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Scan rate limit exceeded (max ${options.maxRequests} scans per ${Math.round(options.windowMs / 1000)}s). Retry in ${retryAfterSec}s.`,
        },
      });
      return;
    }

    recent.push(now);
    hitsByIp.set(clientIp, recent);
    next();
  };
}
