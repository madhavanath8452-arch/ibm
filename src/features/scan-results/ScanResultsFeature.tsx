import { useEffect, useState } from 'react';
import { Download, Globe, Lock, Server, ShieldAlert } from 'lucide-react';
import { useScanner, useToast } from '@/app/providers';
import { CheckStatusBadge, ScanStatusBadge, SeverityBadge } from '@/components/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { downloadScanPdfReport, fetchScanHistory } from '@/lib/api';
import { formatDurationMs, formatTimestamp } from '@/lib/utils';
import type { ScanSummary } from '@/types';

export interface ScanResultsFeatureProps {
  onNavigateNewScan: () => void;
}

export function ScanResultsFeature({ onNavigateNewScan }: ScanResultsFeatureProps) {
  const { activeScan, selectScanById } = useScanner();
  const { notify } = useToast();
  const [availableScans, setAvailableScans] = useState<ScanSummary[]>([]);

  useEffect(() => {
    void fetchScanHistory()
      .then((data) => setAvailableScans(data.scans))
      .catch(() => {
        // Handled cleanly by empty fallback
      });
  }, [activeScan?.id, activeScan?.status]);

  const handleDownloadPdf = async () => {
    if (!activeScan) return;
    try {
      await downloadScanPdfReport(activeScan.id, activeScan.normalizedUrl);
      notify({ title: 'PDF security report downloaded', tone: 'success' });
    } catch {
      notify({ title: 'Failed to generate PDF report', tone: 'error' });
    }
  };

  if (!activeScan) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
            No scan selected or completed yet
          </p>
          <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Start a new assessment or open a previous scan from Scan History.
          </p>
          <Button variant="primary" size="sm" className="mt-4" onClick={onNavigateNewScan}>
            Start New Scan
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Selector */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="font-mono">{activeScan.normalizedUrl}</CardTitle>
                <ScanStatusBadge status={activeScan.status} />
                {activeScan.riskAssessment ? (
                  <SeverityBadge severity={activeScan.riskAssessment.rating} />
                ) : null}
              </div>
              <CardDescription>
                Started {formatTimestamp(activeScan.startedAt)}
                {activeScan.durationMs !== null
                  ? ` • Completed in ${formatDurationMs(activeScan.durationMs)}`
                  : ` • ${activeScan.currentPhase}`}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availableScans.length > 1 ? (
                <select
                  aria-label="Select stored scan"
                  value={activeScan.id}
                  onChange={(e) => void selectScanById(e.target.value)}
                  className="h-8 max-w-[240px] rounded-[4px] border border-[#D0D5DD] bg-white px-2.5 font-mono text-xs text-[#111827] dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5]"
                >
                  {availableScans.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.normalizedUrl} ({item.status})
                    </option>
                  ))}
                </select>
              ) : null}
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleDownloadPdf()}
                disabled={activeScan.status === 'running'}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </Button>
            </div>
          </div>
        </CardHeader>

        {activeScan.errorMessage ? (
          <CardContent>
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[4px] border border-[#FDA29B] bg-[#FEF3F2] p-3 text-sm text-[#B42318] dark:border-[#542225] dark:bg-[#281315] dark:text-[#FCA5A5]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{activeScan.errorMessage}</span>
            </div>
          </CardContent>
        ) : null}
      </Card>

      {/* Risk Summary */}
      {activeScan.riskAssessment ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Risk Assessment Summary</CardTitle>
              <span className="font-mono text-base font-semibold text-[#111827] tabular-nums dark:text-white">
                {activeScan.riskAssessment.score} / 100 ({activeScan.riskAssessment.rating})
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
            <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[#E5E7EB] dark:bg-[#232733]">
              <div
                className="h-full bg-[#2563EB] transition-[width] duration-300 dark:bg-[#4F83F1]"
                style={{ width: `${activeScan.riskAssessment.score}%` }}
              />
            </div>

            <div className="grid grid-cols-5 gap-2.5 text-center font-mono">
              {(['Critical', 'High', 'Medium', 'Low', 'Informational'] as const).map((sev) => (
                <div
                  key={sev}
                  className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]"
                >
                  <p className="text-[10px] tracking-wide uppercase">{sev}</p>
                  <p className="mt-1 text-lg font-semibold text-[#111827] tabular-nums dark:text-white">
                    {activeScan.riskAssessment?.countsBySeverity[sev] ?? 0}
                  </p>
                </div>
              ))}
            </div>
            <p className="leading-relaxed">
              <strong className="text-[#111827] dark:text-[#E5E7EB]">Methodology:</strong>{' '}
              {activeScan.riskAssessment.methodologyDescription}
            </p>
            <p className="leading-relaxed">
              <strong className="text-[#111827] dark:text-[#E5E7EB]">Notice:</strong>{' '}
              {activeScan.riskAssessment.disclaimer}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* Reachability & Server Disclosure */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#2563EB] dark:text-[#4F83F1]" aria-hidden="true" />
              <CardTitle>Reachability &amp; Redirects</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {activeScan.reachability ? (
              <div className="divide-y divide-[#EAECF0] dark:divide-[#232733]">
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B7280] dark:text-[#9CA3AF]">Reachable</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.reachability.reachable ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-[#6B7280] dark:text-[#9CA3AF]">Final URL</span>
                  <span className="truncate font-mono text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.reachability.finalUrl ?? 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B7280] dark:text-[#9CA3AF]">HTTP Status</span>
                  <span className="font-mono text-[#111827] tabular-nums dark:text-[#F1F3F5]">
                    {activeScan.reachability.statusCode ?? 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-[#6B7280] dark:text-[#9CA3AF]">Resolved IPs</span>
                  <span className="font-mono text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.reachability.resolvedIps.join(', ') || 'None'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B7280] dark:text-[#9CA3AF]">Redirects Followed</span>
                  <span className="font-mono text-[#111827] tabular-nums dark:text-[#F1F3F5]">
                    {activeScan.reachability.redirectChain.length}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-[#6B7280]">Waiting for reachability check...</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#2563EB] dark:text-[#4F83F1]" aria-hidden="true" />
              <CardTitle>Server Information Disclosure</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {activeScan.serverInfo ? (
              <>
                <div className="divide-y divide-[#EAECF0] dark:divide-[#232733]">
                  <div className="flex justify-between py-2.5">
                    <span className="text-[#6B7280] dark:text-[#9CA3AF]">Web Server</span>
                    <span className="font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.serverInfo.webServer}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[#6B7280] dark:text-[#9CA3AF]">Server Version</span>
                    <span className="font-mono text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.serverInfo.serverVersion}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[#6B7280] dark:text-[#9CA3AF]">X-Powered-By</span>
                    <span className="font-mono text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.serverInfo.poweredBy}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <span className="text-[#6B7280] dark:text-[#9CA3AF]">Content-Type</span>
                    <span className="truncate font-mono text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.serverInfo.contentType ?? 'Not detected'}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]">
                  {activeScan.serverInfo.note}
                </p>
              </>
            ) : (
              <p className="text-[#6B7280]">Not available.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* HTTPS & TLS Certificate */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#2563EB] dark:text-[#4F83F1]" aria-hidden="true" />
              <CardTitle>HTTPS &amp; SSL/TLS Certificate Inspection</CardTitle>
            </div>
            {activeScan.tls ? <CheckStatusBadge status={activeScan.tls.status} /> : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          {activeScan.tls ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]">
                  <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    HTTPS Supported
                  </span>
                  <span className="mt-1 block font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.tls.httpsSupported ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]">
                  <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    TLS Protocol
                  </span>
                  <span className="mt-1 block font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.tls.protocolVersion ?? 'Not available'}
                  </span>
                </div>
                <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]">
                  <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    Certificate Valid
                  </span>
                  <span className="mt-1 block font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.tls.certificateValid === null
                      ? 'Not verified'
                      : activeScan.tls.certificateValid
                        ? 'Valid'
                        : `Invalid (${activeScan.tls.authorizationError ?? 'error'})`}
                  </span>
                </div>
                <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]">
                  <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    Issuer
                  </span>
                  <span className="mt-1 block truncate font-mono text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.tls.issuer ?? 'Not available'}
                  </span>
                </div>
                <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]">
                  <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    Expiration Date
                  </span>
                  <span className="mt-1 block font-mono text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.tls.validTo
                      ? `${formatTimestamp(activeScan.tls.validTo)} (${activeScan.tls.daysUntilExpiry ?? '?'}d)`
                      : 'Not available'}
                  </span>
                </div>
                <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#111318]">
                  <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    Hostname Match
                  </span>
                  <span className="mt-1 block font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                    {activeScan.tls.hostnameMatch === null
                      ? 'Not verified'
                      : activeScan.tls.hostnameMatch
                        ? 'Matched'
                        : 'Mismatch'}
                  </span>
                </div>
              </div>
              <p className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 text-[11px] leading-relaxed text-[#4B5563] dark:border-[#232733] dark:bg-[#0F1117] dark:text-[#9CA3AF]">
                {activeScan.tls.limitationNote}
              </p>
            </>
          ) : (
            <p className="text-[#6B7280]">TLS inspection not completed.</p>
          )}
        </CardContent>
      </Card>

      {/* Security Headers */}
      <Card>
        <CardHeader>
          <CardTitle>HTTP Security Header Analysis</CardTitle>
          <CardDescription>
            Observed HTTP response headers with context, limitations, and practical remediation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeScan.headers.length === 0 ? (
            <p className="text-xs text-[#6B7280]">No HTTP headers inspected.</p>
          ) : (
            <div className="divide-y divide-[#EAECF0] rounded-[4px] border border-[#EAECF0] dark:divide-[#232733] dark:border-[#232733]">
              {activeScan.headers.map((header) => (
                <div key={header.headerName} className="space-y-2 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-[#111827] dark:text-white">
                      {header.headerName}
                    </span>
                    <CheckStatusBadge status={header.status} />
                  </div>
                  <div className="rounded-[3px] border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2 font-mono text-[11px] break-all text-[#374151] dark:border-[#232733] dark:bg-[#0F1117] dark:text-[#D1D5DB]">
                    <strong>Observed:</strong> {header.observedValue ?? 'Missing'}
                  </div>
                  <div className="grid gap-2 pt-1 text-[#4B5563] md:grid-cols-3 dark:text-[#9CA3AF]">
                    <p>
                      <strong className="block text-[#111827] dark:text-[#E5E7EB]">
                        Why it matters
                      </strong>
                      {header.whyItMatters}
                    </p>
                    <p>
                      <strong className="block text-[#111827] dark:text-[#E5E7EB]">
                        Context &amp; Limitations
                      </strong>
                      {header.contextAndLimitations}
                    </p>
                    <p>
                      <strong className="block text-[#111827] dark:text-[#E5E7EB]">
                        Remediation
                      </strong>
                      {header.remediation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Non-Invasive Exposure Checks */}
      <Card>
        <CardHeader>
          <CardTitle>Sensitive Information Exposure Indicators</CardTitle>
          <CardDescription>
            Safe public path checks (actual secret values are never stored or displayed).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeScan.exposures.length === 0 ? (
            <p className="text-xs text-[#6B7280]">No exposure checks recorded.</p>
          ) : (
            <div className="overflow-x-auto rounded-[4px] border border-[#EAECF0] dark:border-[#232733]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-[#EAECF0] bg-[#F9FAFB] font-mono text-[11px] font-medium text-[#6B7280] uppercase dark:border-[#232733] dark:bg-[#111318] dark:text-[#9CA3AF]">
                  <tr>
                    <th className="px-3.5 py-2.5">Check</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">HTTP</th>
                    <th className="px-3.5 py-2.5">Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0] dark:divide-[#232733]">
                  {activeScan.exposures.map((exp) => (
                    <tr key={exp.id}>
                      <td className="px-3.5 py-2.5 font-medium text-[#111827] dark:text-[#F1F3F5]">
                        {exp.label}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <CheckStatusBadge status={exp.status} />
                      </td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums">
                        {exp.statusCode !== null ? exp.statusCode : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#4B5563] dark:text-[#9CA3AF]">
                        {exp.evidence}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
