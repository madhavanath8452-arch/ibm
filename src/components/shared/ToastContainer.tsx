import { CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

export interface ToastContainerProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
}

const TONE_STYLES: Record<ToastTone, string> = {
  success:
    'border-l-[3px] border-l-[#16A34A] border-[#E4E7EC] bg-white text-[#111827] dark:border-[#232733] dark:border-l-[#4ADE80] dark:bg-[#151820] dark:text-[#F1F3F5]',
  info: 'border-l-[3px] border-l-[#2563EB] border-[#E4E7EC] bg-white text-[#111827] dark:border-[#232733] dark:border-l-[#4F83F1] dark:bg-[#151820] dark:text-[#F1F3F5]',
  warning:
    'border-l-[3px] border-l-[#D97706] border-[#E4E7EC] bg-white text-[#111827] dark:border-[#232733] dark:border-l-[#FBBF24] dark:bg-[#151820] dark:text-[#F1F3F5]',
  error:
    'border-l-[3px] border-l-[#DC2626] border-[#E4E7EC] bg-white text-[#111827] dark:border-[#232733] dark:border-l-[#F87171] dark:bg-[#151820] dark:text-[#F1F3F5]',
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />;
    case 'info':
      return <Info className="h-4 w-4 text-[#2563EB] dark:text-[#4F83F1]" />;
    case 'warning':
      return <ShieldAlert className="h-4 w-4 text-[#D97706] dark:text-[#FBBF24]" />;
    case 'error':
      return <ShieldAlert className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" />;
  }
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'pointer-events-auto flex items-start justify-between gap-3 rounded-[4px] border p-3.5 shadow-md',
            TONE_STYLES[toast.tone]
          )}
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 shrink-0" aria-hidden="true">
              <ToastIcon tone={toast.tone} />
            </span>
            <div className="space-y-0.5 text-sm">
              <p className="font-medium">{toast.title}</p>
              {toast.description ? (
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{toast.description}</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="cursor-pointer rounded-[3px] p-1 text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1E222D] dark:hover:text-[#F1F3F5]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
