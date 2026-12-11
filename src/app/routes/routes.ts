import type { ComponentType } from 'react';
import {
  FileText,
  History,
  LayoutDashboard,
  Play,
  Settings,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AppNavItem } from '@/components/layout';

export type AppRouteId =
  'overview' | 'new-scan' | 'results' | 'vulnerabilities' | 'history' | 'reports' | 'settings';

export interface AppRouteDefinition extends AppNavItem<AppRouteId> {
  id: AppRouteId;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}

export const DEFAULT_ROUTE: AppRouteId = 'overview';

export const APP_ROUTES: readonly AppRouteDefinition[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Stored scan metrics, recent assessments, and scoring methodology',
    icon: LayoutDashboard,
  },
  {
    id: 'new-scan',
    label: 'New Scan',
    description: 'Validate target URL and run authorized non-invasive security checks',
    icon: Play,
  },
  {
    id: 'results',
    label: 'Scan Results',
    description:
      'Inspect HTTP security headers, TLS certificates, server disclosure, and exposure probes',
    icon: ShieldCheck,
  },
  {
    id: 'vulnerabilities',
    label: 'Vulnerabilities',
    description: 'Search and filter verified security findings by severity',
    icon: ShieldAlert,
  },
  {
    id: 'history',
    label: 'Scan History',
    description: 'Browse, reopen, or delete persisted scan summaries',
    icon: History,
  },
  {
    id: 'reports',
    label: 'Reports',
    description: 'Preview assessment summaries and download formal PDF security reports',
    icon: FileText,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Configure scanner timeouts, probe defaults, and inspect SSRF policy',
    icon: Settings,
  },
] as const;
