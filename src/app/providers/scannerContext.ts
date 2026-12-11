import { createContext, useContext } from 'react';
import type { OverviewMetrics, ScannerSettings, ScanReport } from '@/types';

export interface ScannerContextValue {
  overview: OverviewMetrics | null;
  activeScan: ScanReport | null;
  isScanning: boolean;
  isLoadingOverview: boolean;
  apiReachable: boolean;
  refreshOverview: () => Promise<void>;
  selectScanById: (scanId: string) => Promise<ScanReport | null>;
  runScan: (params: {
    url: string;
    authorizationConfirmed: boolean;
    settings?: Partial<ScannerSettings>;
  }) => Promise<ScanReport>;
  clearActiveScan: () => void;
}

export const ScannerContext = createContext<ScannerContextValue | null>(null);

export function useScanner(): ScannerContextValue {
  const ctx = useContext(ScannerContext);
  if (ctx === null) {
    throw new Error('useScanner must be used within ScannerProvider.');
  }
  return ctx;
}
