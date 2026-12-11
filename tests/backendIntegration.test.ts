// @vitest-environment node
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ScanReport } from '@shared/scanner';
import { createScannerApp } from '../server/app';
import { type ServerConfig } from '../server/config';
import { ScannerDatabase } from '../server/db/database';
import { inspectTlsEndpoint } from '../server/scanner/tlsInspector';

async function startServer(
  handler: http.RequestListener
): Promise<{ server: http.Server; baseUrl: string }> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${address.port}` };
}

describe('Backend API, SQLite persistence, TLS handling, and PDF generation', () => {
  let targetServer: http.Server;
  let targetBaseUrl = '';
  let apiServer: http.Server;
  let apiBaseUrl = '';
  let db: ScannerDatabase;

  let restrictedApiServer: http.Server;
  let restrictedApiBaseUrl = '';
  let restrictedDb: ScannerDatabase;

  beforeAll(async () => {
    const target = await startServer((req, res) => {
      if (req.url === '/.env') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('APP_KEY=redacted_for_test\nDB_HOST=internal');
        return;
      }

      if (req.url === '/.well-known/security.txt') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('Contact: mailto:security@example.com');
        return;
      }

      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        Server: 'TestServer/2.1.0',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      });
      res.end('<html><head><title>Target App</title></head><body>OK</body></html>');
    });
    targetServer = target.server;
    targetBaseUrl = target.baseUrl;

    // Test API instance with allowPrivateTargets=true so it can scan the local test fixture server
    db = new ScannerDatabase(':memory:');
    const config: ServerConfig = {
      port: 0,
      host: '127.0.0.1',
      dbPath: ':memory:',
      allowPrivateTargets: true,
      rateLimitWindowMs: 60_000,
      rateLimitMaxScans: 50,
      maxConcurrentScans: 5,
      defaultRequestTimeoutMs: 4000,
      maxResponseBytes: 512 * 1024,
    };
    const app = createScannerApp({ db, config });
    const api = await startServer(app);
    apiServer = api.server;
    apiBaseUrl = api.baseUrl;

    // Restricted API instance (default production policy: allowPrivateTargets=false)
    restrictedDb = new ScannerDatabase(':memory:');
    const restrictedConfig: ServerConfig = {
      ...config,
      allowPrivateTargets: false,
    };
    const restrictedApp = createScannerApp({ db: restrictedDb, config: restrictedConfig });
    const restrictedApi = await startServer(restrictedApp);
    restrictedApiServer = restrictedApi.server;
    restrictedApiBaseUrl = restrictedApi.baseUrl;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => targetServer.close(() => resolve()));
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => restrictedApiServer.close(() => resolve()));
    db.close();
    restrictedDb.close();
  });

  it('enforces SSRF protection and authorization requirements on POST /api/scans', async () => {
    const noAuthRes = await fetch(`${restrictedApiBaseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com', authorizationConfirmed: false }),
    });
    expect(noAuthRes.status).toBe(400);

    const badProtocolRes = await fetch(`${restrictedApiBaseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'ftp://example.com', authorizationConfirmed: true }),
    });
    expect(badProtocolRes.status).toBe(400);

    const ssrfRes = await fetch(`${restrictedApiBaseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1:8080', authorizationConfirmed: true }),
    });
    expect(ssrfRes.status).toBe(403);
    const ssrfPayload = (await ssrfRes.json()) as { error: { code: string } };
    expect(ssrfPayload.error.code).toBe('SSRF_BLOCKED');
  });

  it('executes a full real scan, stores history in SQLite, detects findings, and generates a PDF report', async () => {
    const startRes = await fetch(`${apiBaseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: targetBaseUrl,
        authorizationConfirmed: true,
      }),
    });

    expect(startRes.status).toBe(202);
    const initial = (await startRes.json()) as ScanReport;

    let completed: ScanReport = initial;
    for (let i = 0; i < 40; i += 1) {
      const pollRes = await fetch(`${apiBaseUrl}/api/scans/${initial.id}/status`);
      completed = (await pollRes.json()) as ScanReport;
      if (completed.status === 'completed' || completed.status === 'failed') {
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }

    expect(completed.status).toBe('completed');
    expect(completed.reachability?.reachable).toBe(true);
    expect(completed.serverInfo?.webServer).toBe('TestServer');
    expect(completed.serverInfo?.serverVersion).toBe('2.1.0');

    // Verify /.env exposure indicator detected WITHOUT storing secret value
    const envCheck = completed.exposures.find((e) => e.id === 'env-file');
    expect(envCheck?.exposed).toBe(true);
    expect(envCheck?.evidence).not.toContain('redacted_for_test');

    // Verify findings and risk score
    expect(completed.findings.some((f) => f.severity === 'Critical')).toBe(true);
    expect(completed.riskAssessment?.score).toBeGreaterThan(0);

    // Verify overview & history persistence
    const overviewRes = await fetch(`${apiBaseUrl}/api/overview`);
    const overview = (await overviewRes.json()) as { totalCompletedScans: number };
    expect(overview.totalCompletedScans).toBe(1);

    const historyRes = await fetch(`${apiBaseUrl}/api/scans`);
    const history = (await historyRes.json()) as { scans: Array<{ id: string }> };
    expect(history.scans).toHaveLength(1);

    // Verify real PDF binary generation
    const pdfRes = await fetch(`${apiBaseUrl}/api/scans/${initial.id}/report.pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get('content-type')).toBe('application/pdf');
    const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
    expect(pdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBytes.length).toBeGreaterThan(1000);

    // Verify deletion
    const delRes = await fetch(`${apiBaseUrl}/api/scans/${initial.id}`, { method: 'DELETE' });
    expect(delRes.status).toBe(200);
    const afterDel = await fetch(`${apiBaseUrl}/api/scans/${initial.id}`);
    expect(afterDel.status).toBe(404);
  });

  it('handles unreachable websites cleanly without inventing results', async () => {
    // Port 1 on 127.0.0.1 is reliably unreachable/refused
    const startRes = await fetch(`${apiBaseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'http://127.0.0.1:1',
        authorizationConfirmed: true,
        settings: { requestTimeoutMs: 2000 },
      }),
    });

    expect(startRes.status).toBe(202);
    const initial = (await startRes.json()) as ScanReport;

    let finalReport = initial;
    for (let i = 0; i < 40; i += 1) {
      const pollRes = await fetch(`${apiBaseUrl}/api/scans/${initial.id}/status`);
      finalReport = (await pollRes.json()) as ScanReport;
      if (finalReport.status === 'failed' || finalReport.status === 'completed') break;
      await new Promise((r) => setTimeout(r, 50));
    }

    expect(finalReport.status).toBe('failed');
    expect(finalReport.reachability?.reachable).toBe(false);
    expect(finalReport.errorMessage).toBeTruthy();
  });

  it('reports TLS unavailable accurately without inventing certificate data', async () => {
    const tlsOutcome = await inspectTlsEndpoint('http://127.0.0.1:1', 1500, true);
    expect(tlsOutcome.tls.httpsSupported).toBe(false);
    expect(tlsOutcome.tls.tlsConnected).toBe(false);
    expect(tlsOutcome.tls.issuer).toBeNull();
    expect(tlsOutcome.tls.validTo).toBeNull();
    expect(tlsOutcome.tls.status).toBe('FAIL');
  });
});
