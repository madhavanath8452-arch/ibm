import type { ReactNode } from 'react';
import { ErrorBoundary } from '@/components/shared';
import { AppErrorProvider } from './AppErrorProvider';
import { ScannerProvider } from './ScannerProvider';
import { ThemeProvider } from './ThemeProvider';
import { ToastProvider } from './ToastProvider';

export interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppErrorProvider>
          <ToastProvider>
            <ScannerProvider>{children}</ScannerProvider>
          </ToastProvider>
        </AppErrorProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
