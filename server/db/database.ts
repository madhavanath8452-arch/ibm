import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  OverviewMetrics,
  ScanReport,
  ScannerSettings,
  ScanSummary,
  SeverityLevel,
} from '@shared/scanner';

const DEFAULT_SETTINGS: ScannerSettings = {
  requestTimeoutMs: 8000,
  enableExposureChecks: true,
  maxRedirects: 5,
};

interface ScanRow {
  id: string;
  target_url: string;
  normalized_url: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  risk_score: number | null;
  risk_rating: string | null;
  summary_json: string;
  result_json: string;
  error_message: string | null;
}

export class ScannerDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS scans (
        id TEXT PRIMARY KEY,
        target_url TEXT NOT NULL,
        normalized_url TEXT NOT NULL,
        authorization_confirmed INTEGER NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        completed_at TEXT,
        duration_ms INTEGER,
        risk_score INTEGER,
        risk_rating TEXT,
        summary_json TEXT NOT NULL,
        result_json TEXT NOT NULL,
        error_message TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_scans_started_at ON scans(started_at DESC);

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  public saveScan(report: ScanReport): void {
    const criticalAndHighCount = report.findings.filter(
      (f) => f.severity === 'Critical' || f.severity === 'High'
    ).length;

    const summary: ScanSummary = {
      id: report.id,
      targetUrl: report.targetUrl,
      normalizedUrl: report.normalizedUrl,
      status: report.status,
      startedAt: report.startedAt,
      completedAt: report.completedAt,
      durationMs: report.durationMs,
      riskScore: report.riskAssessment?.score ?? null,
      riskRating: report.riskAssessment?.rating ?? null,
      totalFindings: report.findings.length,
      criticalAndHighCount,
      ...(report.errorMessage ? { errorMessage: report.errorMessage } : {}),
    };

    const stmt = this.db.prepare(`
      INSERT INTO scans (
        id, target_url, normalized_url, authorization_confirmed, status,
        started_at, completed_at, duration_ms, risk_score, risk_rating,
        summary_json, result_json, error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        completed_at = excluded.completed_at,
        duration_ms = excluded.duration_ms,
        risk_score = excluded.risk_score,
        risk_rating = excluded.risk_rating,
        summary_json = excluded.summary_json,
        result_json = excluded.result_json,
        error_message = excluded.error_message
    `);

    stmt.run(
      report.id,
      report.targetUrl,
      report.normalizedUrl,
      report.authorizationConfirmed ? 1 : 0,
      report.status,
      report.startedAt,
      report.completedAt,
      report.durationMs,
      report.riskAssessment?.score ?? null,
      report.riskAssessment?.rating ?? null,
      JSON.stringify(summary),
      JSON.stringify(report),
      report.errorMessage ?? null
    );
  }

  public getScanById(id: string): ScanReport | null {
    const stmt = this.db.prepare('SELECT result_json FROM scans WHERE id = ?');
    const row = stmt.get(id) as { result_json: string } | undefined;
    if (!row) {
      return null;
    }

    return JSON.parse(row.result_json) as ScanReport;
  }

  public listScans(options?: { search?: string; status?: string }): ScanSummary[] {
    const stmt = this.db.prepare(`
      SELECT id, target_url, normalized_url, status, started_at, completed_at,
             duration_ms, risk_score, risk_rating, summary_json, error_message
      FROM scans
      ORDER BY started_at DESC
    `);

    const rows = stmt.all() as unknown as ScanRow[];
    const search = options?.search?.trim().toLowerCase() ?? '';
    const statusFilter = options?.status?.trim().toLowerCase() ?? '';

    const summaries: ScanSummary[] = [];

    for (const row of rows) {
      const parsed = JSON.parse(row.summary_json) as ScanSummary;

      if (statusFilter && statusFilter !== 'all' && parsed.status.toLowerCase() !== statusFilter) {
        continue;
      }

      if (
        search &&
        !parsed.targetUrl.toLowerCase().includes(search) &&
        !parsed.normalizedUrl.toLowerCase().includes(search)
      ) {
        continue;
      }

      summaries.push(parsed);
    }

    return summaries;
  }

  public listAllReports(): ScanReport[] {
    const stmt = this.db.prepare('SELECT result_json FROM scans ORDER BY started_at DESC');
    const rows = stmt.all() as Array<{ result_json: string }>;
    return rows.map((row) => JSON.parse(row.result_json) as ScanReport);
  }

  public deleteScan(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM scans WHERE id = ?');
    const result = stmt.run(id);
    return Number(result.changes) > 0;
  }

  public clearAllScans(): number {
    const stmt = this.db.prepare('DELETE FROM scans');
    const result = stmt.run();
    return Number(result.changes);
  }

  public getOverviewMetrics(): OverviewMetrics {
    const all = this.listScans();
    const completed = all.filter((s) => s.status === 'completed');
    const failed = all.filter((s) => s.status === 'failed');

    const vulnerabilitiesDetected = completed.reduce((sum, s) => sum + s.totalFindings, 0);
    const criticalAndHighFindings = completed.reduce((sum, s) => sum + s.criticalAndHighCount, 0);

    return {
      totalCompletedScans: completed.length,
      totalFailedScans: failed.length,
      vulnerabilitiesDetected,
      criticalAndHighFindings,
      latestScan: all[0] ?? null,
      recentScans: all.slice(0, 6),
    };
  }

  public getSettings(defaultTimeoutMs = DEFAULT_SETTINGS.requestTimeoutMs): ScannerSettings {
    const stmt = this.db.prepare('SELECT value_json FROM settings WHERE key = ?');
    const row = stmt.get('scanner_settings') as { value_json: string } | undefined;
    if (!row) {
      return { ...DEFAULT_SETTINGS, requestTimeoutMs: defaultTimeoutMs };
    }

    try {
      const parsed = JSON.parse(row.value_json) as Partial<ScannerSettings>;
      return {
        requestTimeoutMs:
          typeof parsed.requestTimeoutMs === 'number' &&
          parsed.requestTimeoutMs >= 2000 &&
          parsed.requestTimeoutMs <= 15000
            ? parsed.requestTimeoutMs
            : defaultTimeoutMs,
        enableExposureChecks:
          typeof parsed.enableExposureChecks === 'boolean'
            ? parsed.enableExposureChecks
            : DEFAULT_SETTINGS.enableExposureChecks,
        maxRedirects:
          typeof parsed.maxRedirects === 'number' &&
          parsed.maxRedirects >= 0 &&
          parsed.maxRedirects <= 10
            ? parsed.maxRedirects
            : DEFAULT_SETTINGS.maxRedirects,
      };
    } catch {
      return { ...DEFAULT_SETTINGS, requestTimeoutMs: defaultTimeoutMs };
    }
  }

  public saveSettings(next: ScannerSettings): ScannerSettings {
    const sanitized: ScannerSettings = {
      requestTimeoutMs: Math.min(15000, Math.max(2000, Math.round(next.requestTimeoutMs))),
      enableExposureChecks: Boolean(next.enableExposureChecks),
      maxRedirects: Math.min(10, Math.max(0, Math.round(next.maxRedirects))),
    };

    const stmt = this.db.prepare(`
      INSERT INTO settings (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_at = excluded.updated_at
    `);
    stmt.run('scanner_settings', JSON.stringify(sanitized), new Date().toISOString());

    return sanitized;
  }

  public close(): void {
    this.db.close();
  }
}

export function computeSeverityRating(score: number): SeverityLevel {
  if (score >= 70) return 'Critical';
  if (score >= 45) return 'High';
  if (score >= 20) return 'Medium';
  if (score > 0) return 'Low';
  return 'Informational';
}
