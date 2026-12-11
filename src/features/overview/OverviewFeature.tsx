import { ArrowUpRight, Download, FileText, Play, ShieldAlert } from 'lucide-react';
import { useScanner, useToast } from '@/app/providers';
import { ScanStatusBadge, SeverityBadge } from '@/components/shared';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';
import { downloadScanPdfReport } from '@/lib/api';
import { formatTimestamp } from '@/lib/utils';

export type OverviewTargetRoute =
  'new-scan' | 'results' | 'vulnerabilities' | 'history' | 'reports' | 'settings';

export interface OverviewFeatureProps {
  onNavigate: (route: OverviewTargetRoute) => void;
}

export function OverviewFeature({ onNavigate }: OverviewFeatureProps) {
  const { overview, isLoadingOverview, selectScanById } = useScanner();
  const { notify } = useToast();

  const totalCompleted = overview?.totalCompletedScans ?? 0;
  const totalFindings = overview?.vulnerabilitiesDetected ?? 0;
  const criticalAndHigh = overview?.criticalAndHighFindings ?? 0;
  const latestScan = overview?.latestScan ?? null;
  const recentScans = overview?.recentScans ?? [];

  const handleOpenScan = async (scanId: string) => {
    const report = await selectScanById(scanId);
    if (report) {
      onNavigate('results');
    }
  };

  const handleDownloadPdf = async (scanId: string, url: string) => {
    try {
      await downloadScanPdfReport(scanId, url);
      notify({ title: 'PDF report downloaded', tone: 'success' });
    } catch {
      notify({ title: 'Unable to download PDF report', tone: 'error' });
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_320px]">
      <div className="space-y-6">
        {/* Executive KPI Grid */}
        <section aria-label="Scanner metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[4px] border border-[#E4E7EC] border-t-2 border-t-[#2563EB] bg-white p-4 dark:border-[#232733] dark:border-t-[#4F83F1] dark:bg-[#151820]">
            <p className="font-mono text-[11px] font-medium tracking-wide text-[#6B7280] uppercase dark:text-[#9CA3AF]">
              Completed Scans
            </p>
            <p
              data-testid="stat-completed-scans"
              className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums dark:text-white"
            >
              {isLoadingOverview && overview === null ? '—' : totalCompleted}
            </p>
          </div>

          <div className="rounded-[4px] border border-[#E4E7EC] border-t-2 border-t-[#64748B] bg-white p-4 dark:border-[#232733] dark:border-t-[#64748B] dark:bg-[#151820]">
            <p className="font-mono text-[11px] font-medium tracking-wide text-[#6B7280] uppercase dark:text-[#9CA3AF]">
              Findings Detected
            </p>
            <p
              data-testid="stat-total-findings"
              className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums dark:text-white"
            >
              {isLoadingOverview && overview === null ? '—' : totalFindings}
            </p>
          </div>

          <div className="rounded-[4px] border border-[#E4E7EC] border-t-2 border-t-[#DC2626] bg-white p-4 dark:border-[#232733] dark:border-t-[#F87171] dark:bg-[#151820]">
            <p className="font-mono text-[11px] font-medium tracking-wide text-[#6B7280] uppercase dark:text-[#9CA3AF]">
              Critical &amp; High
            </p>
            <p
              data-testid="stat-critical-high"
              className="mt-2 font-mono text-2xl font-semibold text-[#B42318] tabular-nums dark:text-[#F97066]"
            >
              {isLoadingOverview && overview === null ? '—' : criticalAndHigh}
            </p>
          </div>

          <div className="rounded-[4px] border border-[#E4E7EC] border-t-2 border-t-[#16A34A] bg-white p-4 dark:border-[#232733] dark:border-t-[#4ADE80] dark:bg-[#151820]">
            <p className="font-mono text-[11px] font-medium tracking-wide text-[#6B7280] uppercase dark:text-[#9CA3AF]">
              Latest Scan Status
            </p>
            <div className="mt-2.5">
              {latestScan ? (
                <ScanStatusBadge status={latestScan.status} />
              ) : (
                <span className="font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  No scans yet
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Actions */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Assessment Actions</CardTitle>
            <Button variant="primary" size="sm" onClick={() => onNavigate('new-scan')}>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Start New Scan
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="group flex cursor-pointer items-center justify-between rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] px-3.5 py-3 text-left transition-colors hover:border-[#2563EB] hover:bg-white dark:border-[#232733] dark:bg-[#111318] dark:hover:border-[#4F83F1] dark:hover:bg-[#181C26]"
              >
                <div>
                  <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
                    Scan Results
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    Headers, TLS &amp; exposure
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-[#9CA3AF] transition-colors group-hover:text-[#2563EB] dark:group-hover:text-[#4F83F1]"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('vulnerabilities')}
                className="group flex cursor-pointer items-center justify-between rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] px-3.5 py-3 text-left transition-colors hover:border-[#2563EB] hover:bg-white dark:border-[#232733] dark:bg-[#111318] dark:hover:border-[#4F83F1] dark:hover:bg-[#181C26]"
              >
                <div>
                  <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
                    Vulnerabilities
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    Filter findings by severity
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-[#9CA3AF] transition-colors group-hover:text-[#2563EB] dark:group-hover:text-[#4F83F1]"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="group flex cursor-pointer items-center justify-between rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] px-3.5 py-3 text-left transition-colors hover:border-[#2563EB] hover:bg-white dark:border-[#232733] dark:bg-[#111318] dark:hover:border-[#4F83F1] dark:hover:bg-[#181C26]"
              >
                <div>
                  <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
                    PDF Reports
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    Download assessment PDFs
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-[#9CA3AF] transition-colors group-hover:text-[#2563EB] dark:group-hover:text-[#4F83F1]"
                  aria-hidden="true"
                />
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Recent Scan Activity */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent Scan Activity</CardTitle>
            {recentScans.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => onNavigate('history')}>
                View history
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {recentScans.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-8 text-center dark:border-[#2B303C] dark:bg-[#111318]">
                <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
                  No scans recorded yet
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]">
                  Run an authorized website assessment under New Scan to inspect headers, TLS
                  certificates, server disclosure, and exposure indicators.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  className="mt-4"
                  onClick={() => onNavigate('new-scan')}
                >
                  Run First Scan
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[4px] border border-[#EAECF0] dark:border-[#232733]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-[#EAECF0] bg-[#F9FAFB] font-mono text-[11px] font-medium text-[#6B7280] uppercase dark:border-[#232733] dark:bg-[#111318] dark:text-[#9CA3AF]">
                    <tr>
                      <th className="px-4 py-2.5">Target URL</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Risk</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF0] dark:divide-[#232733]">
                    {recentScans.map((scan) => (
                      <tr
                        key={scan.id}
                        className="transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#191D28]"
                      >
                        <td className="max-w-[230px] truncate px-4 py-3 font-mono text-xs font-medium text-[#111827] dark:text-[#F1F3F5]">
                          {scan.normalizedUrl}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <ScanStatusBadge status={scan.status} />
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {scan.riskRating ? (
                            <div className="flex items-center gap-2">
                              <SeverityBadge severity={scan.riskRating} />
                              <span className="font-mono text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                                {scan.riskScore ?? 0}
                              </span>
                            </div>
                          ) : (
                            <span className="font-mono text-xs text-[#6B7280]">N/A</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-[#6B7280] dark:text-[#9CA3AF]">
                          {formatTimestamp(scan.startedAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleOpenScan(scan.id)}
                              aria-label={`Open report for ${scan.normalizedUrl}`}
                            >
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              Open
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleDownloadPdf(scan.id, scan.normalizedUrl)}
                              aria-label={`Download PDF for ${scan.normalizedUrl}`}
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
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

      {/* Right Context Rail */}
      <aside className="space-y-6">
        <Card className="p-0">
          <div className="border-b border-[#EAECF0] bg-[#F9FAFB] px-4 py-3 dark:border-[#232733] dark:bg-[#111318]">
            <h2 className="font-mono text-[11px] font-semibold tracking-wider text-[#374151] uppercase dark:text-[#E5E7EB]">
              Assessment Scope
            </h2>
          </div>
          <div className="space-y-3 p-4 text-xs leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
            <p>
              Checks evaluate HTTP response headers, TLS handshake &amp; certificate metadata,
              server header disclosure, and safe public path indicators.
            </p>
            <div className="rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#0F1117]">
              <p className="flex items-center gap-1.5 font-semibold text-[#111827] dark:text-[#F1F3F5]">
                <ShieldAlert
                  className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#4F83F1]"
                  aria-hidden="true"
                />
                Authorization Required
              </p>
              <p className="mt-1">
                Scan only websites you own or have explicit written authorization to assess.
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-0">
          <div className="border-b border-[#EAECF0] bg-[#F9FAFB] px-4 py-3 dark:border-[#232733] dark:bg-[#111318]">
            <h2 className="font-mono text-[11px] font-semibold tracking-wider text-[#374151] uppercase dark:text-[#E5E7EB]">
              Risk Scoring Model
            </h2>
          </div>
          <div className="divide-y divide-[#EAECF0] px-4 text-xs dark:divide-[#232733]">
            <div className="flex justify-between py-2.5">
              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">
                Critical Finding
              </span>
              <span className="font-mono tabular-nums">+25 pts</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">High Finding</span>
              <span className="font-mono tabular-nums">+15 pts</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Medium Finding</span>
              <span className="font-mono tabular-nums">+8 pts</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Low Finding</span>
              <span className="font-mono tabular-nums">+3 pts</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="font-medium text-[#374151] dark:text-[#D1D5DB]">Informational</span>
              <span className="font-mono tabular-nums">+0 pts</span>
            </div>
          </div>
          <p className="border-t border-[#EAECF0] p-3.5 text-[11px] leading-relaxed text-[#6B7280] dark:border-[#232733] dark:text-[#9CA3AF]">
            Score is capped at 100. It is an application-defined assessment and does not certify a
            site as fully secure.
          </p>
        </Card>
      </aside>
    </div>
  );
}
