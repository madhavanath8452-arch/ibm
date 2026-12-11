import { useCallback, useState } from 'react';
import { type AppError, normalizeError } from '@/lib/utils';
import type { AppErrorCode } from '@/types';

export interface UseAppErrorResult {
  error: AppError | null;
  captureError: (err: unknown, fallbackCode?: AppErrorCode) => AppError;
  clearError: () => void;
}

export function useAppError(): UseAppErrorResult {
  const [error, setError] = useState<AppError | null>(null);

  const captureError = useCallback((err: unknown, fallbackCode?: AppErrorCode): AppError => {
    const normalized = normalizeError(err, fallbackCode);
    setError(normalized);
    return normalized;
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return { error, captureError, clearError };
}
