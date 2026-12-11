import { AlertTriangle, X } from 'lucide-react';
import type { AppError } from '@/lib/utils';

export interface ErrorAlertProps {
  error: AppError;
  onDismiss?: () => void;
}

export function ErrorAlert({ error, onDismiss }: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-[4px] border border-[#FDA29B] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318] dark:border-[#542225] dark:bg-[#281315] dark:text-[#FCA5A5]"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-[#D92D20] dark:text-[#F97066]"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="font-medium">{error.userMessage}</p>
          <p className="font-mono text-xs opacity-80">Code: {error.code}</p>
        </div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="cursor-pointer rounded-[3px] p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
