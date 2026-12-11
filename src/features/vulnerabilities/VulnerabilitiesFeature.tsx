import { useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { useScanner } from '@/app/providers';
import { SeverityBadge } from '@/components/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { SEVERITY_ORDER } from '@/constants';
import { type AggregatedFinding, fetchAggregatedFindings } from '@/lib/api';
import { formatTimestamp } from '@/lib/utils';

export interface VulnerabilitiesFeatureProps {
  onOpenScanResults: () => void;
}

export function VulnerabilitiesFeature({ onOpenScanResults }: VulnerabilitiesFeatureProps) {
  const { selectScanById, activeScan } = useScanner();

  const [findings, setFindings] = useState<AggregatedFinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');

  useEffect(() => {
    let cancelled = false;
    void fetchAggregatedFindings({
      severity: severityFilter,
      q: searchQuery.trim(),
    })
      .then((data) => {
        if (!cancelled) setFindings(data.findings);
      })
      .catch(() => {
        if (!cancelled) setFindings([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [severityFilter, searchQuery, activeScan?.id, activeScan?.status]);

  const handleOpenSourceScan = async (scanId: string) => {
    const report = await selectScanById(scanId);
    if (report) {
      onOpenScanResults();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detected Findings &amp; Vulnerabilities</CardTitle>
        <CardDescription>
          Filter and inspect actual findings collected across stored security assessments.
        </CardDescription>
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
              aria-label="Search vulnerabilities"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search findings by title, URL, category, or evidence..."
              className="h-9 w-full rounded-[4px] border border-[#D0D5DD] bg-white pr-3 pl-9 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] focus:outline-none dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5] dark:focus:border-[#4F83F1] dark:focus:ring-[#4F83F1]"
            />
          </div>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="h-9 w-full rounded-[4px] border border-[#D0D5DD] bg-white px-3 font-mono text-xs text-[#111827] focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] focus:outline-none dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5] dark:focus:border-[#4F83F1] dark:focus:ring-[#4F83F1]"
          >
            <option value="all">All Severities</option>
            {SEVERITY_ORDER.map((sev) => (
              <option key={sev} value={sev}>
                {sev}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="py-6 text-center text-xs text-[#6B7280]">Loading findings...</p>
        ) : findings.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-8 text-center dark:border-[#2B303C] dark:bg-[#111318]">
            <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F5]">
              No matching findings found
            </p>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Run a scan or adjust your severity and keyword filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EAECF0] rounded-[4px] border border-[#EAECF0] dark:divide-[#232733] dark:border-[#232733]">
            {findings.map((item) => (
              <article key={`${item.scanId}-${item.id}`} className="space-y-2.5 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SeverityBadge severity={item.severity} />
                    <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
                      {item.title}
                    </h3>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleOpenSourceScan(item.scanId)}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Open Scan
                  </Button>
                </div>

                <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  <span>Category: {item.category}</span>
                  <span>•</span>
                  <span>Resource: {item.affectedUrl}</span>
                  <span>•</span>
                  <span>Scanned: {formatTimestamp(item.scannedAt)}</span>
                </div>

                <p className="rounded-[3px] border border-[#EAECF0] bg-[#F9FAFB] p-2.5 font-mono text-[11px] break-all text-[#374151] dark:border-[#232733] dark:bg-[#0F1117] dark:text-[#D1D5DB]">
                  Evidence: {item.evidence}
                </p>

                <p className="leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
                  {item.explanation}
                </p>
                <p className="leading-relaxed text-[#111827] dark:text-[#E5E7EB]">
                  <strong>Remediation:</strong> {item.remediation}
                </p>
              </article>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
