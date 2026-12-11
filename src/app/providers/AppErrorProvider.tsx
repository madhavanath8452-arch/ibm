import type { ReactNode } from 'react';
import { useAppError } from '@/hooks';
import { AppErrorContext } from './appErrorContext';

export interface AppErrorProviderProps {
  children: ReactNode;
}

export function AppErrorProvider({ children }: AppErrorProviderProps) {
  const errorState = useAppError();
  return <AppErrorContext.Provider value={errorState}>{children}</AppErrorContext.Provider>;
}
