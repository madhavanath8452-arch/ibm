import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { OverviewMetrics, ScanReport, SettingsPayload } from '@shared/scanner';
import { App } from '@/app/App';

const MOCK_SCAN_REPORT: ScanReport = {
  id: 'scan-1234-5678',
  targetUrl: 'https://example.com',
  normalizedUrl: 'https://example.com/',
  authorizationConfirmed: true,
  status: 'completed',
  progressPercent: 100,
  currentPhase: 'Scan completed',
  startedAt: '2026-12-11T04:00:00.000Z',
  completedAt: '2026-12-11T04:00:01.000Z',
  durationMs: 420,
  reachability: {
    reachable: true,
    requestedUrl: 'https://example.com',
    finalUrl: 'https://example.com/',
    statusCode: 200,
    responseTimeMs: 140,
    resolvedIps: ['93.184.216.34'],
    redirectChain: [],
  },
  headers: [
    {
      headerName: 'Content-Security-Policy',
      present: false,
      observedValue: null,
      status: 'FAIL',
      whyItMatters: 'Mitigates XSS.',
      contextAndLimitations: 'Context.',
      remediation: "Set default-src 'self'.",
    },
  ],
  tls: {
    httpsSupported: true,
    tlsConnected: true,
    protocolVersion: 'TLSv1.3',
    certificateValid: true,
    authorizationError: null,
    validFrom: '2026-01-01T00:00:00.000Z',
    validTo: '2027-01-01T00:00:00.000Z',
    daysUntilExpiry: 386,
    issuer: 'CN=DigiCert Global G2 TLS RSA SHA256 2020 CA1, O=DigiCert Inc',
    subject: 'CN=www.example.org',
    hostnameMatch: true,
    status: 'PASS',
    limitationNote: 'Direct TLS handshake verified.',
  },
  exposures: [],
  serverInfo: {
    webServer: 'Not detected',
    serverVersion: 'Not detected',
    poweredBy: 'Not detected',
    statusCode: 200,
    contentType: 'text/html',
    technologies: [],
    disclosedHeaders: [],
    note: 'No server headers disclosed.',
  },
  findings: [
    {
      id: 'header-csp-missing',
      title: 'Missing Content-Security-Policy (CSP) Header',
      severity: 'Medium',
      category: 'Security Headers',
      affectedUrl: 'https://example.com/',
      evidence: 'HTTP response did not include CSP.',
      explanation: 'Defense-in-depth header missing.',
      remediation: 'Add Content-Security-Policy.',
      status: 'FAIL',
    },
  ],
  riskAssessment: {
    score: 8,
    rating: 'Medium',
    methodologyDescription: 'Weighted sum.',
    disclaimer: 'Not a guarantee.',
    countsBySeverity: {
      Critical: 0,
      High: 0,
      Medium: 1,
      Low: 0,
      Informational: 0,
    },
    totalFindings: 1,
  },
  limitations: ['Passive checks only.'],
};

describe('Frontend dashboard navigation, validation, and real API state rendering', () => {
  let hasCompletedScan = false;

  beforeEach(() => {
    window.localStorage.clear();
    hasCompletedScan = false;

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

        if (url === '/api/overview') {
          const payload: OverviewMetrics = hasCompletedScan
            ? {
                totalCompletedScans: 1,
                totalFailedScans: 0,
                vulnerabilitiesDetected: 1,
                criticalAndHighFindings: 0,
                latestScan: {
                  id: MOCK_SCAN_REPORT.id,
                  targetUrl: MOCK_SCAN_REPORT.targetUrl,
                  normalizedUrl: MOCK_SCAN_REPORT.normalizedUrl,
                  status: 'completed',
                  startedAt: MOCK_SCAN_REPORT.startedAt,
                  completedAt: MOCK_SCAN_REPORT.completedAt,
                  durationMs: 420,
                  riskScore: 8,
                  riskRating: 'Medium',
                  totalFindings: 1,
                  criticalAndHighCount: 0,
                },
                recentScans: [
                  {
                    id: MOCK_SCAN_REPORT.id,
                    targetUrl: MOCK_SCAN_REPORT.targetUrl,
                    normalizedUrl: MOCK_SCAN_REPORT.normalizedUrl,
                    status: 'completed',
                    startedAt: MOCK_SCAN_REPORT.startedAt,
                    completedAt: MOCK_SCAN_REPORT.completedAt,
                    durationMs: 420,
                    riskScore: 8,
                    riskRating: 'Medium',
                    totalFindings: 1,
                    criticalAndHighCount: 0,
                  },
                ],
              }
            : {
                totalCompletedScans: 0,
                totalFailedScans: 0,
                vulnerabilitiesDetected: 0,
                criticalAndHighFindings: 0,
                latestScan: null,
                recentScans: [],
              };

          return Promise.resolve(
            new Response(JSON.stringify(payload), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }

        if (url === '/api/settings') {
          const payload: SettingsPayload = {
            settings: {
              requestTimeoutMs: 8000,
              enableExposureChecks: true,
              maxRedirects: 5,
            },
            policy: {
              allowPrivateTargets: false,
              rateLimitWindowMs: 60000,
              rateLimitMaxScans: 12,
              maxConcurrentScans: 3,
              maxResponseBytes: 524288,
            },
          };
          return Promise.resolve(new Response(JSON.stringify(payload), { status: 200 }));
        }

        if (url === '/api/scans' && init?.method === 'POST') {
          hasCompletedScan = true;
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ...MOCK_SCAN_REPORT,
                status: 'running',
                progressPercent: 20,
                currentPhase: 'Checking reachability',
              }),
              { status: 202 }
            )
          );
        }

        if (
          url === `/api/scans/${MOCK_SCAN_REPORT.id}/status` ||
          url === `/api/scans/${MOCK_SCAN_REPORT.id}`
        ) {
          return Promise.resolve(new Response(JSON.stringify(MOCK_SCAN_REPORT), { status: 200 }));
        }

        if (url.startsWith('/api/scans')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                scans: hasCompletedScan
                  ? [
                      {
                        id: MOCK_SCAN_REPORT.id,
                        targetUrl: MOCK_SCAN_REPORT.targetUrl,
                        normalizedUrl: MOCK_SCAN_REPORT.normalizedUrl,
                        status: 'completed',
                        startedAt: MOCK_SCAN_REPORT.startedAt,
                        completedAt: MOCK_SCAN_REPORT.completedAt,
                        durationMs: 420,
                        riskScore: 8,
                        riskRating: 'Medium',
                        totalFindings: 1,
                        criticalAndHighCount: 0,
                      },
                    ]
                  : [],
              }),
              { status: 200 }
            )
          );
        }

        if (url.startsWith('/api/findings')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                findings: hasCompletedScan
                  ? [
                      {
                        ...MOCK_SCAN_REPORT.findings[0],
                        scanId: MOCK_SCAN_REPORT.id,
                        targetUrl: MOCK_SCAN_REPORT.normalizedUrl,
                        scannedAt: MOCK_SCAN_REPORT.startedAt,
                      },
                    ]
                  : [],
              }),
              { status: 200 }
            )
          );
        }

        return Promise.resolve(new Response('{}', { status: 200 }));
      })
    );
  });

  it('shows zero fabricated stats on empty overview and navigates across all 7 sections', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('stat-completed-scans')).toHaveTextContent('0');
    });
    expect(screen.getByText(/no scans recorded yet/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'New Scan' }));
    expect(screen.getByRole('heading', { name: 'Launch Security Assessment' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Scan Results' }));
    expect(screen.getByText(/no scan selected or completed yet/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Vulnerabilities' }));
    expect(
      screen.getByRole('heading', { name: 'Detected Findings & Vulnerabilities' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Scan History' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Scan History' })).toBeInTheDocument();
    expect(await screen.findByText(/no scan history available/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reports' }));
    expect(
      screen.getByRole('heading', { name: 'PDF Security Report Generator' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { name: 'Scanner Configuration' })).toBeInTheDocument();
    expect(await screen.findByDisplayValue('8000')).toBeInTheDocument();
  });

  it('validates URL and authorization, runs a scan, and displays real results', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'New Scan' }));

    // Empty URL validation
    fireEvent.click(screen.getByRole('button', { name: /start security scan/i }));
    expect(screen.getByText(/enter a website url to assess/i)).toBeInTheDocument();

    // Invalid protocol validation
    fireEvent.change(screen.getByLabelText(/target website url/i), {
      target: { value: 'ftp://example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /start security scan/i }));
    expect(
      screen.getByText(/only http:\/\/ and https:\/\/ urls are permitted/i)
    ).toBeInTheDocument();

    // Missing authorization checkbox
    fireEvent.change(screen.getByLabelText(/target website url/i), {
      target: { value: 'https://example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /start security scan/i }));
    expect(
      screen.getByText(/confirm that you own or have explicit authorization/i)
    ).toBeInTheDocument();

    // Valid authorized submission
    fireEvent.click(screen.getByRole('checkbox', { name: /i confirm that i own this website/i }));
    fireEvent.click(screen.getByRole('button', { name: /start security scan/i }));

    await waitFor(
      () => {
        expect(screen.getByText('Risk Assessment Summary')).toBeInTheDocument();
      },
      { timeout: 3000 }
    );

    expect(screen.getByText('TLSv1.3')).toBeInTheDocument();
    expect(screen.getByText('Content-Security-Policy')).toBeInTheDocument();
  });
});
