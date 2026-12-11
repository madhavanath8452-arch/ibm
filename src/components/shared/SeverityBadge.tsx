import { Badge, type BadgeVariant } from '@/components/ui';
import type { CheckStatus, ScanExecutionStatus, SeverityLevel } from '@/types';

const SEVERITY_VARIANT: Record<SeverityLevel, BadgeVariant> = {
  Critical: 'danger',
  High: 'danger',
  Medium: 'warning',
  Low: 'info',
  Informational: 'neutral',
};

const CHECK_STATUS_VARIANT: Record<CheckStatus, BadgeVariant> = {
  PASS: 'success',
  FAIL: 'danger',
  WARNING: 'warning',
  NOT_TESTED: 'neutral',
};

const SCAN_STATUS_VARIANT: Record<ScanExecutionStatus, BadgeVariant> = {
  completed: 'success',
  running: 'info',
  queued: 'info',
  failed: 'danger',
};

export function SeverityBadge({ severity }: { severity: SeverityLevel }) {
  return <Badge variant={SEVERITY_VARIANT[severity]}>{severity}</Badge>;
}

export function CheckStatusBadge({ status }: { status: CheckStatus }) {
  return <Badge variant={CHECK_STATUS_VARIANT[status]}>{status.replace('_', ' ')}</Badge>;
}

export function ScanStatusBadge({ status }: { status: ScanExecutionStatus }) {
  return <Badge variant={SCAN_STATUS_VARIANT[status]}>{status}</Badge>;
}
