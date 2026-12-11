import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useScanner, useToast } from '@/app/providers';
import { ScanStatusBadge, SeverityBadge } from '@/components/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { downloadScanPdfReport, fetchScanHistory } from '@/lib/api';
import { formatTimestamp } from '@/lib/utils';
import type { ScanSummary } from '@/types';

export interface ReportsFeatureProps {
  onNavigateNewScan: () => void;
}

export function ReportsFeature({ onNavigateNewScan }: ReportsFeatureProps) {
  const { activeScan, selectScanById } = useScanner();
  const { notify } = useToast();
  const [scans, setScans] = useState<ScanSummary[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    void fetchScanHistory()
      .then((data) => setScans(data.scans))
      .catch(() => setScans([]));
  }, [activeScan?.id, activeScan?.status]);

  const handleDownload = async (id: string, url: string) => {
    setDownloadingId(id);
    try {
      await downloadScanPdfReport(id, url);
      notify({ title: 'PDF security report downloaded', description: url, tone: 'success' });
    } catch {
      notify({ title: 'Failed to generate PDF report', tone: 'error' });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>PDF Security Report Generator</CardTitle>
        <CardDescription>
          Export formal PDF assessment reports containing real HTTP headers, TLS certificate
          metadata, exposure checks, risk scoring, remediations, and scan limitations.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {scans.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-8 text-center dark:border-[#2B303C] dark:bg-[#111318]">
            <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
              No scans available for reporting
            </p>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Complete a website security scan to generate downloadable PDF reports.
            </p>
            <Button variant="primary" size="sm" className="mt-4" onClick={onNavigateNewScan}>
              Start New Scan
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-[#EAECF0] rounded-[4px] border border-[#EAECF0] dark:divide-[#232733] dark:border-[#232733]">
              {scans.map((scan) => (
                <div
                  key={scan.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-sm font-semibold text-[#111827] dark:text-[#F1F3F5]">
                        {scan.normalizedUrl}
                      </span>
                      <ScanStatusBadge status={scan.status} />
                      {scan.riskRating ? <SeverityBadge severity={scan.riskRating} /> : null}
                    </div>
                    <p className="font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      {formatTimestamp(scan.startedAt)} • {scan.totalFindings} findings • Score:{' '}
                      {scan.riskScore ?? 'N/A'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void selectScanById(scan.id)}
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview Summary
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={downloadingId === scan.id}
                      onClick={() => void handleDownload(scan.id, scan.normalizedUrl)}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {downloadingId === scan.id ? 'Generating...' : 'Download PDF'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {activeScan ? (
              <div className="rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-4 text-xs dark:border-[#232733] dark:bg-[#0F1117]">
                <p className="font-mono text-[11px] font-semibold text-[#6B7280] uppercase dark:text-[#9CA3AF]">
                  Selected Report Preview
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  <div>
                    <span className="text-[#6B7280]">Target:</span>{' '}
                    <span className="font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.normalizedUrl}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B7280]">Headers Checked:</span>{' '}
                    <span className="font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.headers.length}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B7280]">TLS Status:</span>{' '}
                    <span className="font-mono font-semibold text-[#111827] dark:text-[#F1F3F5]">
                      {activeScan.tls?.status ?? 'N/A'}
                    </span>
                  </div>
                </div>
                {activeScan.limitations.length > 0 ? (
                  <p className="mt-2.5 text-[11px] leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]">
                    Limitations included in PDF: {activeScan.limitations.join(' ')}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
