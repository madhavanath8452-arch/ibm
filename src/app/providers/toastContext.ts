import { createContext, useContext } from 'react';
import type { ToastTone } from '@/components/shared';

export interface NotifyOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
}

export interface ToastContextValue {
  notify: (options: NotifyOptions) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (ctx === null) {
    throw new Error('useToast must be used within ToastProvider.');
  }
  return ctx;
}
