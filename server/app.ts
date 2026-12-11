import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { ScannerSettings, SettingsPayload } from '@shared/scanner';
import type { ServerConfig } from './config';
import type { ScannerDatabase } from './db/database';
import { createScanRateLimiter } from './middleware/rateLimit';
import { generateScanPdfBuffer } from './reports/pdfReport';
import { ScanOrchestrator } from './scanner/scanOrchestrator';
import { ScannerSecurityError } from './security/ssrfGuard';

export interface CreateAppDependencies {
  db: ScannerDatabase;
  config: ServerConfig;
  orchestrator?: ScanOrchestrator;
  staticDistDir?: string;
}

export function createScannerApp(deps: CreateAppDependencies): Express {
  const { db, config } = deps;
  const orchestrator = deps.orchestrator ?? new ScanOrchestrator(db, config);
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Harden API responses with baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  const scanRateLimiter = createScanRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxScans,
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      activeScans: orchestrator.getActiveCount(),
      allowPrivateTargets: config.allowPrivateTargets,
    });
  });

  app.get('/api/overview', (_req, res) => {
    res.json(db.getOverviewMetrics());
  });

  app.get('/api/settings', (_req, res) => {
    const payload: SettingsPayload = {
      settings: db.getSettings(config.defaultRequestTimeoutMs),
      policy: {
        allowPrivateTargets: config.allowPrivateTargets,
        rateLimitWindowMs: config.rateLimitWindowMs,
        rateLimitMaxScans: config.rateLimitMaxScans,
        maxConcurrentScans: config.maxConcurrentScans,
        maxResponseBytes: config.maxResponseBytes,
      },
    };
    res.json(payload);
  });

  app.put('/api/settings', (req, res) => {
    const body = req.body as Partial<ScannerSettings> | undefined;
    if (!body || typeof body !== 'object') {
      throw new ScannerSecurityError('Invalid settings payload.', 400, 'INVALID_SETTINGS');
    }

    const current = db.getSettings(config.defaultRequestTimeoutMs);
    const updated = db.saveSettings({
      requestTimeoutMs:
        typeof body.requestTimeoutMs === 'number' && Number.isFinite(body.requestTimeoutMs)
          ? body.requestTimeoutMs
          : current.requestTimeoutMs,
      enableExposureChecks:
        typeof body.enableExposureChecks === 'boolean'
          ? body.enableExposureChecks
          : current.enableExposureChecks,
      maxRedirects:
        typeof body.maxRedirects === 'number' && Number.isFinite(body.maxRedirects)
          ? body.maxRedirects
          : current.maxRedirects,
    });

    res.json({ settings: updated });
  });

  app.post('/api/scans', scanRateLimiter, async (req, res, next) => {
    try {
      const body = req.body as
        | {
            url?: unknown;
            authorizationConfirmed?: unknown;
            settings?: Partial<ScannerSettings>;
          }
        | undefined;

      if (!body || typeof body.url !== 'string') {
        throw new ScannerSecurityError('A target URL string is required.', 400, 'INVALID_URL');
      }

      const authorizationConfirmed = body.authorizationConfirmed === true;
      const started = await orchestrator.startScan(body.url, authorizationConfirmed, body.settings);

      res.status(202).json(started);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/scans', (req, res) => {
    const search = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
    const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
    res.json({
      scans: db.listScans({
        ...(search ? { search } : {}),
        ...(status ? { status } : {}),
      }),
    });
  });

  app.get('/api/findings', (req, res) => {
    const severityFilter =
      typeof req.query['severity'] === 'string' ? req.query['severity'].toLowerCase() : '';
    const search = typeof req.query['q'] === 'string' ? req.query['q'].trim().toLowerCase() : '';

    const reports = db.listAllReports();
    const aggregated = [];

    for (const report of reports) {
      for (const finding of report.findings) {
        if (
          severityFilter &&
          severityFilter !== 'all' &&
          finding.severity.toLowerCase() !== severityFilter
        ) {
          continue;
        }
        if (
          search &&
          !finding.title.toLowerCase().includes(search) &&
          !finding.affectedUrl.toLowerCase().includes(search) &&
          !finding.evidence.toLowerCase().includes(search) &&
          !finding.category.toLowerCase().includes(search)
        ) {
          continue;
        }

        aggregated.push({
          ...finding,
          scanId: report.id,
          targetUrl: report.normalizedUrl,
          scannedAt: report.startedAt,
        });
      }
    }

    res.json({ findings: aggregated });
  });

  app.get('/api/scans/:id', (req, res) => {
    const scanId = req.params['id'] ?? '';
    const report = orchestrator.getScanStatus(scanId);
    if (!report) {
      res.status(404).json({
        error: {
          code: 'SCAN_NOT_FOUND',
          message: `Scan "${scanId}" was not found.`,
        },
      });
      return;
    }

    res.json(report);
  });

  app.get('/api/scans/:id/status', (req, res) => {
    const scanId = req.params['id'] ?? '';
    const report = orchestrator.getScanStatus(scanId);
    if (!report) {
      res.status(404).json({
        error: {
          code: 'SCAN_NOT_FOUND',
          message: `Scan "${scanId}" was not found.`,
        },
      });
      return;
    }

    res.json(report);
  });

  app.get('/api/scans/:id/report.pdf', async (req, res, next) => {
    try {
      const scanId = req.params['id'] ?? '';
      const report = db.getScanById(scanId);
      if (!report) {
        res.status(404).json({
          error: {
            code: 'SCAN_NOT_FOUND',
            message: `Completed scan "${scanId}" was not found.`,
          },
        });
        return;
      }

      const pdfBuffer = await generateScanPdfBuffer(report);
      const hostname = (() => {
        try {
          return new URL(report.normalizedUrl).hostname.replace(/[^a-zA-Z0-9.-]/g, '_');
        } catch {
          return 'target';
        }
      })();

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="security-report-${hostname}-${report.id.slice(0, 8)}.pdf"`
      );
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.send(pdfBuffer);
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/scans/:id', (req, res) => {
    const scanId = req.params['id'] ?? '';
    const deleted = db.deleteScan(scanId);
    if (!deleted) {
      res.status(404).json({
        error: {
          code: 'SCAN_NOT_FOUND',
          message: `Scan "${scanId}" was not found.`,
        },
      });
      return;
    }
    res.json({ deleted: true, id: scanId });
  });

  app.delete('/api/scans', (_req, res) => {
    const removedCount = db.clearAllScans();
    res.json({ cleared: true, removedCount });
  });

  // Serve built static frontend in production when dist/ exists
  const distDir = deps.staticDistDir ?? path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir) && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized safe error handler (never expose internal stack traces)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ScannerSecurityError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
        },
      });
      return;
    }

    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({
        error: {
          code: 'MALFORMED_JSON',
          message: 'Request body must be valid JSON.',
        },
      });
      return;
    }

    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred while processing the request.',
      },
    });
  });

  return app;
}
