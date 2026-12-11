import { Button } from './Button';

export interface ProgressBarProps {
  label: string;
  percentage: number;
  detailText?: string;
  onCancel?: () => void;
}

export function ProgressBar({ label, percentage, detailText, onCancel }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percentage)));

  return (
    <div className="rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] p-3.5 dark:border-[#232733] dark:bg-[#0F1117]">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#111827] dark:text-[#E5E7EB]">{label}</span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
            {detailText ?? `${clamped}%`}
          </span>
          {onCancel ? (
            <Button variant="ghost" size="sm" onClick={onCancel} className="h-6 px-2 text-xs">
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#E5E7EB] dark:bg-[#232733]"
      >
        <div
          className="h-full bg-[#2563EB] transition-[width] duration-200 dark:bg-[#4F83F1]"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
