import { NewScanFeature } from '@/features/new-scan';
import { OverviewFeature } from '@/features/overview';
import { ReportsFeature } from '@/features/reports';
import { ScanHistoryFeature } from '@/features/scan-history';
import { ScanResultsFeature } from '@/features/scan-results';
import { SettingsFeature } from '@/features/settings';
import { VulnerabilitiesFeature } from '@/features/vulnerabilities';
import type { AppRouteId } from './routes';

export interface AppRouterProps {
  activeRoute: AppRouteId;
  onNavigate: (route: AppRouteId) => void;
}

export function AppRouter({ activeRoute, onNavigate }: AppRouterProps) {
  switch (activeRoute) {
    case 'overview':
      return <OverviewFeature onNavigate={onNavigate} />;
    case 'new-scan':
      return <NewScanFeature onScanCompleteNavigate={() => onNavigate('results')} />;
    case 'results':
      return <ScanResultsFeature onNavigateNewScan={() => onNavigate('new-scan')} />;
    case 'vulnerabilities':
      return <VulnerabilitiesFeature onOpenScanResults={() => onNavigate('results')} />;
    case 'history':
      return <ScanHistoryFeature onOpenReport={() => onNavigate('results')} />;
    case 'reports':
      return <ReportsFeature onNavigateNewScan={() => onNavigate('new-scan')} />;
    case 'settings':
      return <SettingsFeature />;
  }
}
