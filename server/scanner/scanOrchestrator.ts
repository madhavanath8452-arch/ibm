import crypto from 'node:crypto';
import type { ScanReport, ScannerSettings } from '@shared/scanner';
import type { ServerConfig } from '../config';
import type { ScannerDatabase } from '../db/database';
import {
  resolveAndValidateHost,
  ScannerSecurityError,
  validateTargetUrlInput,
} from '../security/ssrfGuard';
import { runExposureChecks } from './exposureScanner';
import { analyzeSecurityHeaders } from './headerAnalyzer';
import { fetchSafely } from './httpClient';
import { buildRiskAssessment, sortFindingsBySeverity } from './riskAssessor';
import { analyzeServerInfo } from './serverAnalyzer';
import { inspectTlsEndpoint } from './tlsInspector';

export class ScanOrchestrator {
  private readonly activeScans = new Map<string, ScanReport>();
  private readonly activeNormalizedUrls = new Set<string>();

  constructor(
    private readonly db: ScannerDatabase,
    private readonly config: ServerConfig
  ) {}

  public getActiveCount(): number {
    return this.activeScans.size;
  }

  public getScanStatus(id: string): ScanReport | null {
    const active = this.activeScans.get(id);
    if (active) {
      return active;
    }
    return this.db.getScanById(id);
  }

  public async startScan(
    rawUrl: string,
    authorizationConfirmed: boolean,
    overrideSettings?: Partial<ScannerSettings>
  ): Promise<ScanReport> {
    if (!authorizationConfirmed) {
      throw new ScannerSecurityError(
        'Explicit authorization confirmation is required before scanning any target.',
        400,
        'AUTHORIZATION_REQUIRED'
      );
    }

    const validated = validateTargetUrlInput(rawUrl, this.config.allowPrivateTargets);

    if (this.activeNormalizedUrls.has(validated.normalizedUrl)) {
      throw new ScannerSecurityError(
        `A scan for "${validated.normalizedUrl}" is already in progress.`,
        409,
        'DUPLICATE_ACTIVE_SCAN'
      );
    }

    if (this.activeScans.size >= this.config.maxConcurrentScans) {
      throw new ScannerSecurityError(
        `Maximum concurrent scans (${this.config.maxConcurrentScans}) reached. Please wait for an active scan to finish.`,
        429,
        'CONCURRENCY_LIMIT_REACHED'
      );
    }

    // Synchronous pre-flight DNS & SSRF validation before accepting the scan job
    await resolveAndValidateHost(validated.hostname, this.config.allowPrivateTargets);

    const persistedSettings = this.db.getSettings(this.config.defaultRequestTimeoutMs);
    const effectiveSettings: ScannerSettings = {
      requestTimeoutMs:
        typeof overrideSettings?.requestTimeoutMs === 'number'
          ? Math.min(15_000, Math.max(2_000, overrideSettings.requestTimeoutMs))
          : persistedSettings.requestTimeoutMs,
      enableExposureChecks:
        typeof overrideSettings?.enableExposureChecks === 'boolean'
          ? overrideSettings.enableExposureChecks
          : persistedSettings.enableExposureChecks,
      maxRedirects:
        typeof overrideSettings?.maxRedirects === 'number'
          ? Math.min(10, Math.max(0, overrideSettings.maxRedirects))
          : persistedSettings.maxRedirects,
    };

    const scanId = crypto.randomUUID();
    const initialReport: ScanReport = {
      id: scanId,
      targetUrl: rawUrl.trim(),
      normalizedUrl: validated.normalizedUrl,
      authorizationConfirmed: true,
      status: 'running',
      progressPercent: 10,
      currentPhase: 'Validated URL and DNS resolution',
      startedAt: new Date().toISOString(),
      completedAt: null,
      durationMs: null,
      reachability: null,
      headers: [],
      tls: null,
      exposures: [],
      serverInfo: null,
      findings: [],
      riskAssessment: null,
      limitations: [
        'Assessment uses passive and non-invasive HTTP/TLS checks only (no authentication bypass, brute-force, or active exploitation).',
        'Single-page application client-side rendering, authenticated routes, and backend business logic vulnerabilities are outside scan scope.',
      ],
    };

    this.activeScans.set(scanId, initialReport);
    this.activeNormalizedUrls.add(validated.normalizedUrl);

    void this.executeScan(scanId, initialReport, effectiveSettings);

    return initialReport;
  }

  private updateProgress(scanId: string, progressPercent: number, currentPhase: string): void {
    const existing = this.activeScans.get(scanId);
    if (!existing) return;
    existing.progressPercent = progressPercent;
    existing.currentPhase = currentPhase;
  }

  private async executeScan(
    scanId: string,
    report: ScanReport,
    settings: ScannerSettings
  ): Promise<void> {
    const startedMs = performance.now();

    try {
      this.updateProgress(scanId, 20, 'Checking website reachability and redirects');
      const httpResponse = await fetchSafely(report.normalizedUrl, {
        timeoutMs: settings.requestTimeoutMs,
        maxRedirects: settings.maxRedirects,
        maxResponseBytes: this.config.maxResponseBytes,
        allowPrivateTargets: this.config.allowPrivateTargets,
      });

      report.reachability = {
        reachable: true,
        requestedUrl: report.targetUrl,
        finalUrl: httpResponse.finalUrl,
        statusCode: httpResponse.statusCode,
        responseTimeMs: httpResponse.responseTimeMs,
        resolvedIps: httpResponse.resolvedIps,
        redirectChain: httpResponse.redirectChain,
      };

      const collectedFindings = [];

      // Security Headers
      this.updateProgress(scanId, 40, 'Analyzing HTTP security headers');
      const headerAnalysis = analyzeSecurityHeaders(httpResponse.headers, httpResponse.finalUrl);
      report.headers = headerAnalysis.checks;
      collectedFindings.push(...headerAnalysis.findings);

      // HTTPS & TLS
      this.updateProgress(scanId, 60, 'Inspecting HTTPS and TLS certificate');
      const tlsOutput = await inspectTlsEndpoint(
        httpResponse.finalUrl,
        settings.requestTimeoutMs,
        this.config.allowPrivateTargets
      );
      report.tls = tlsOutput.tls;
      collectedFindings.push(...tlsOutput.findings);

      // Server Disclosure
      this.updateProgress(scanId, 75, 'Analyzing disclosed server information');
      const serverOutput = analyzeServerInfo(
        httpResponse.headers,
        httpResponse.statusCode,
        httpResponse.bodyText,
        httpResponse.finalUrl
      );
      report.serverInfo = serverOutput.serverInfo;
      collectedFindings.push(...serverOutput.findings);

      // Safe Public Exposure Probes
      this.updateProgress(scanId, 90, 'Running non-invasive exposure indicator checks');
      const exposureOutput = await runExposureChecks(httpResponse.finalUrl, httpResponse.bodyText, {
        timeoutMs: settings.requestTimeoutMs,
        maxRedirects: settings.maxRedirects,
        allowPrivateTargets: this.config.allowPrivateTargets,
        enableProbes: settings.enableExposureChecks,
      });
      report.exposures = exposureOutput.exposures;
      collectedFindings.push(...exposureOutput.findings);

      if (httpResponse.bodyTruncated) {
        report.limitations.push(
          `Primary HTTP response body exceeded ${Math.round(this.config.maxResponseBytes / 1024)} KiB and was truncated safely during reading.`
        );
      }

      report.findings = sortFindingsBySeverity(collectedFindings);
      report.riskAssessment = buildRiskAssessment(report.findings);
      report.status = 'completed';
      report.progressPercent = 100;
      report.currentPhase = 'Scan completed';
      report.completedAt = new Date().toISOString();
      report.durationMs = Math.round(performance.now() - startedMs);

      this.db.saveScan(report);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Target website could not be reached or scanned.';

      report.reachability = {
        reachable: false,
        requestedUrl: report.targetUrl,
        finalUrl: null,
        statusCode: null,
        responseTimeMs: null,
        resolvedIps: [],
        redirectChain: [],
        errorMessage: message,
      };
      report.status = 'failed';
      report.progressPercent = 100;
      report.currentPhase = 'Scan failed';
      report.completedAt = new Date().toISOString();
      report.durationMs = Math.round(performance.now() - startedMs);
      report.errorMessage = message;

      this.db.saveScan(report);
    } finally {
      this.activeScans.delete(scanId);
      this.activeNormalizedUrls.delete(report.normalizedUrl);
    }
  }
}
