import { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Search, Trash2 } from 'lucide-react';
import { useScanner, useToast } from '@/app/providers';
import { ScanStatusBadge, SeverityBadge } from '@/components/shared';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Modal,
} from '@/components/ui';
import {
  clearAllScanRecords,
  deleteScanRecord,
  downloadScanPdfReport,
  fetchScanHistory,
} from '@/lib/api';
import { formatTimestamp } from '@/lib/utils';
import type { ScanSummary } from '@/types';

export interface ScanHistoryFeatureProps {
  onOpenReport: () => void;
}

export function ScanHistoryFeature({ onOpenReport }: ScanHistoryFeatureProps) {
  const { activeScan, selectScanById, refreshOverview, clearActiveScan } = useScanner();
  const { notify } = useToast();

  const [scans, setScans] = useState<ScanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const refreshList = useCallback(async () => {
    try {
      const data = await fetchScanHistory({
        q: searchQuery.trim(),
        status: statusFilter,
      });
      setScans(data.scans);
    } catch {
      setScans([]);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    void fetchScanHistory({
      q: searchQuery.trim(),
      status: statusFilter,
    })
      .then((data) => {
        if (!cancelled) setScans(data.scans);
      })
      .catch(() => {
        if (!cancelled) setScans([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, statusFilter, activeScan?.id, activeScan?.status]);

  const handleOpen = async (id: string) => {
    const report = await selectScanById(id);
    if (report) {
      onOpenReport();
    }
  };

  const handleDeleteOne = async (id: string, url: string) => {
    try {
      await deleteScanRecord(id);
      if (activeScan?.id === id) {
        clearActiveScan();
      }
      await Promise.all([refreshList(), refreshOverview()]);
      notify({ title: 'Scan deleted', description: url, tone: 'info' });
    } catch {
      notify({ title: 'Failed to delete scan record', tone: 'error' });
    }
  };

  const handleConfirmClearAll = async () => {
    try {
      await clearAllScanRecords();
      clearActiveScan();
      setConfirmClearOpen(false);
      await Promise.all([refreshList(), refreshOverview()]);
      notify({ title: 'Scan history cleared', tone: 'info' });
    } catch {
      notify({ title: 'Failed to clear scan history', tone: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Scan History</CardTitle>
              <CardDescription>
                Persistent SQLite scan records. Reopen previous reports, download PDFs, or manage
                stored history.
              </CardDescription>
            </div>
            <Button
              variant="danger"
              size="sm"
              disabled={scans.length === 0}
              onClick={() => setConfirmClearOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search scan history"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by target URL..."
                className="h-9 w-full rounded-[4px] border border-[#D0D5DD] bg-white pr-3 pl-9 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] focus:outline-none dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5] dark:focus:border-[#4F83F1] dark:focus:ring-[#4F83F1]"
              />
            </div>

            <select
              aria-label="Filter scan status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-full rounded-[4px] border border-[#D0D5DD] bg-white px-3 font-mono text-xs text-[#111827] focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] focus:outline-none dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5] dark:focus:border-[#4F83F1] dark:focus:ring-[#4F83F1]"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {loading ? (
            <p className="py-6 text-center text-xs text-[#6B7280]">Loading scan history...</p>
          ) : scans.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-10 text-center dark:border-[#2B303C] dark:bg-[#111318]">
              <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
                No scan history available
              </p>
              <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Completed and failed scans are stored here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[4px] border border-[#EAECF0] dark:border-[#232733]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#EAECF0] bg-[#F9FAFB] font-mono text-[11px] font-medium text-[#6B7280] uppercase dark:border-[#232733] dark:bg-[#111318] dark:text-[#9CA3AF]">
                  <tr>
                    <th className="px-4 py-2.5">Target URL</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Risk Score</th>
                    <th className="px-4 py-2.5">Findings</th>
                    <th className="px-4 py-2.5">Scan Date</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0] dark:divide-[#232733]">
                  {scans.map((scan) => (
                    <tr
                      key={scan.id}
                      className="transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#191D28]"
                    >
                      <td className="max-w-[240px] truncate px-4 py-3 font-mono text-xs font-medium text-[#111827] dark:text-[#F1F3F5]">
                        {scan.normalizedUrl}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <ScanStatusBadge status={scan.status} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {scan.riskRating ? (
                          <div className="flex items-center gap-2">
                            <SeverityBadge severity={scan.riskRating} />
                            <span className="font-mono text-xs tabular-nums">
                              {scan.riskScore ?? 0}/100
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs text-[#6B7280]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {scan.totalFindings} ({scan.criticalAndHighCount} C/H)
                      </td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-[#6B7280] dark:text-[#9CA3AF]">
                        {formatTimestamp(scan.startedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleOpen(scan.id)}
                            aria-label={`Open scan report for ${scan.normalizedUrl}`}
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            Open
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void downloadScanPdfReport(scan.id, scan.normalizedUrl).then(() => {
                                notify({ title: 'PDF report downloaded', tone: 'success' });
                              })
                            }
                            aria-label={`Download PDF report for ${scan.normalizedUrl}`}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDeleteOne(scan.id, scan.normalizedUrl)}
                            aria-label={`Delete scan for ${scan.normalizedUrl}`}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#F87171]"
                              aria-hidden="true"
                            />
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

      <Modal
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear All Scan History?"
        description="This permanently deletes all stored scan reports from the SQLite database."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClearOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void handleConfirmClearAll()}>
              Delete All Scans
            </Button>
          </>
        }
      >
        <p>
          Are you sure you want to delete all <strong>{scans.length}</strong> stored scan records?
        </p>
      </Modal>
    </div>
  );
}
