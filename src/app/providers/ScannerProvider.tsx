import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { fetchOverview, fetchScanReport, fetchScanStatus, startScan } from '@/lib/api';
import type { OverviewMetrics, ScannerSettings, ScanReport } from '@/types';
import { useAppErrorContext } from './appErrorContext';
import { ScannerContext } from './scannerContext';
import { useToast } from './toastContext';

export function ScannerProvider({ children }: { children: ReactNode }) {
  const { captureError, clearError } = useAppErrorContext();
  const { notify } = useToast();

  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [activeScan, setActiveScan] = useState<ScanReport | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [apiReachable, setApiReachable] = useState(true);

  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshOverview = useCallback(async () => {
    setIsLoadingOverview(true);
    try {
      const data = await fetchOverview();
      setOverview(data);
      setApiReachable(true);

      if (data.latestScan && activeScan === null) {
        const full = await fetchScanReport(data.latestScan.id);
        setActiveScan(full);
      }
    } catch (error) {
      setApiReachable(false);
      captureError(error, 'NETWORK_ERROR');
    } finally {
      setIsLoadingOverview(false);
    }
  }, [activeScan, captureError]);

  useEffect(() => {
    let cancelled = false;
    void fetchOverview()
      .then((data) => {
        if (cancelled) return null;
        setOverview(data);
        setApiReachable(true);
        return data.latestScan ? fetchScanReport(data.latestScan.id) : null;
      })
      .then((latestReport) => {
        if (!cancelled && latestReport) {
          setActiveScan((prev) => prev ?? latestReport);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setApiReachable(false);
          captureError(error, 'NETWORK_ERROR');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingOverview(false);
        }
      });

    return () => {
      cancelled = true;
      stopPolling();
    };
    // Initial hydration on mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectScanById = useCallback(
    async (scanId: string): Promise<ScanReport | null> => {
      try {
        clearError();
        const report = await fetchScanReport(scanId);
        setActiveScan(report);
        setApiReachable(true);
        return report;
      } catch (error) {
        captureError(error, 'API_ERROR');
        return null;
      }
    },
    [captureError, clearError]
  );

  const runScan = useCallback(
    async (params: {
      url: string;
      authorizationConfirmed: boolean;
      settings?: Partial<ScannerSettings>;
    }): Promise<ScanReport> => {
      stopPolling();
      clearError();

      const initial = await startScan(params);
      setActiveScan(initial);
      setApiReachable(true);

      return new Promise<ScanReport>((resolve) => {
        const poll = async () => {
          try {
            const latest = await fetchScanStatus(initial.id);
            setActiveScan(latest);

            if (latest.status === 'completed' || latest.status === 'failed') {
              stopPolling();
              await refreshOverview();

              if (latest.status === 'completed') {
                notify({
                  title: 'Security assessment completed',
                  description: `${latest.normalizedUrl} (${latest.findings.length} findings)`,
                  tone: latest.findings.some(
                    (f) => f.severity === 'Critical' || f.severity === 'High'
                  )
                    ? 'warning'
                    : 'success',
                });
              } else {
                notify({
                  title: 'Scan failed',
                  description: latest.errorMessage ?? 'Target could not be scanned.',
                  tone: 'error',
                });
              }

              resolve(latest);
              return;
            }

            pollTimerRef.current = window.setTimeout(() => {
              void poll();
            }, 400);
          } catch (error) {
            stopPolling();
            const normalized = captureError(error, 'NETWORK_ERROR');
            resolve({
              ...initial,
              status: 'failed',
              progressPercent: 100,
              currentPhase: 'Polling failed',
              errorMessage: normalized.userMessage,
            });
          }
        };

        pollTimerRef.current = window.setTimeout(() => {
          void poll();
        }, 300);
      });
    },
    [captureError, clearError, notify, refreshOverview, stopPolling]
  );

  const clearActiveScan = useCallback(() => {
    setActiveScan(null);
  }, []);

  const isScanning = activeScan?.status === 'running' || activeScan?.status === 'queued';

  return (
    <ScannerContext.Provider
      value={{
        overview,
        activeScan,
        isScanning,
        isLoadingOverview,
        apiReachable,
        refreshOverview,
        selectScanById,
        runScan,
        clearActiveScan,
      }}
    >
      {children}
    </ScannerContext.Provider>
  );
}
