import { createContext, useContext } from 'react';
import type { UseAppErrorResult } from '@/hooks';

export const AppErrorContext = createContext<UseAppErrorResult | null>(null);

export function useAppErrorContext(): UseAppErrorResult {
  const context = useContext(AppErrorContext);

  if (context === null) {
    throw new Error('useAppErrorContext must be used within AppErrorProvider.');
  }

  return context;
}
