import { AppError, triggerBlobDownload } from '@/lib/utils';
import type {
  OverviewMetrics,
  ScannerSettings,
  ScanReport,
  ScanSummary,
  SettingsPayload,
  VulnerabilityFinding,
} from '@/types';

export interface AggregatedFinding extends VulnerabilityFinding {
  scanId: string;
  targetUrl: string;
  scannedAt: string;
}

interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    throw new AppError({
      code: 'NETWORK_ERROR',
      message: error instanceof Error ? error.message : 'Network request failed.',
      userMessage: 'Unable to connect to the scanner API server.',
      cause: error,
    });
  }

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}.`;
    let errorCode = 'API_ERROR';
    try {
      const payload = (await response.json()) as ApiErrorShape;
      if (payload.error?.message) {
        errorMessage = payload.error.message;
      }
      if (payload.error?.code) {
        errorCode = payload.error.code;
      }
    } catch {
      // Fall back to HTTP status text
    }

    throw new AppError({
      code: 'API_ERROR',
      message: errorMessage,
      userMessage: errorMessage,
      context: { httpStatus: response.status, serverCode: errorCode },
    });
  }

  return (await response.json()) as T;
}

export function validateClientUrlInput(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return 'Enter a website URL to assess (for example, https://example.com).';
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'Enter a valid URL starting with http:// or https://.';
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'Only http:// and https:// URLs are permitted.';
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return 'URLs containing embedded credentials are not allowed.';
  }

  return null;
}

export async function fetchHealth(): Promise<{
  status: string;
  activeScans: number;
  allowPrivateTargets: boolean;
}> {
  return requestJson('/api/health');
}

export async function fetchOverview(): Promise<OverviewMetrics> {
  return requestJson('/api/overview');
}

export async function fetchSettings(): Promise<SettingsPayload> {
  return requestJson('/api/settings');
}

export async function saveSettings(
  settings: ScannerSettings
): Promise<{ settings: ScannerSettings }> {
  return requestJson('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function startScan(params: {
  url: string;
  authorizationConfirmed: boolean;
  settings?: Partial<ScannerSettings>;
}): Promise<ScanReport> {
  return requestJson('/api/scans', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchScanStatus(scanId: string): Promise<ScanReport> {
  return requestJson(`/api/scans/${encodeURIComponent(scanId)}/status`);
}

export async function fetchScanReport(scanId: string): Promise<ScanReport> {
  return requestJson(`/api/scans/${encodeURIComponent(scanId)}`);
}

export async function fetchScanHistory(params?: {
  q?: string;
  status?: string;
}): Promise<{ scans: ScanSummary[] }> {
  const query = new URLSearchParams();
  if (params?.q) query.set('q', params.q);
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  const qs = query.toString();
  return requestJson(`/api/scans${qs ? `?${qs}` : ''}`);
}

export async function deleteScanRecord(scanId: string): Promise<void> {
  await requestJson(`/api/scans/${encodeURIComponent(scanId)}`, { method: 'DELETE' });
}

export async function clearAllScanRecords(): Promise<void> {
  await requestJson('/api/scans', { method: 'DELETE' });
}

export async function fetchAggregatedFindings(params?: {
  severity?: string;
  q?: string;
}): Promise<{ findings: AggregatedFinding[] }> {
  const query = new URLSearchParams();
  if (params?.severity && params.severity !== 'all') query.set('severity', params.severity);
  if (params?.q) query.set('q', params.q);
  const qs = query.toString();
  return requestJson(`/api/findings${qs ? `?${qs}` : ''}`);
}

export async function downloadScanPdfReport(scanId: string, targetUrl: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`/api/scans/${encodeURIComponent(scanId)}/report.pdf`);
  } catch (error) {
    throw new AppError({
      code: 'NETWORK_ERROR',
      message: error instanceof Error ? error.message : 'PDF download failed.',
      userMessage: 'Unable to download PDF report from the scanner server.',
      cause: error,
    });
  }

  if (!response.ok) {
    throw new AppError({
      code: 'API_ERROR',
      message: `PDF generation failed with HTTP ${response.status}.`,
      userMessage: 'Failed to generate the PDF security report.',
    });
  }

  const blob = await response.blob();
  const hostname = (() => {
    try {
      return new URL(targetUrl).hostname.replace(/[^a-zA-Z0-9.-]/g, '_');
    } catch {
      return 'website';
    }
  })();

  triggerBlobDownload(`security-report-${hostname}-${scanId.slice(0, 8)}.pdf`, blob);
}
