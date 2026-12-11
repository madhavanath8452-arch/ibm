import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseCopyToClipboardResult {
  copiedValue: string | null;
  copy: (value: string) => Promise<boolean>;
}

export function useCopyToClipboard(resetDelayMs = 2000): UseCopyToClipboardResult {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copy = useCallback(
    async (value: string): Promise<boolean> => {
      if (!value || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        return false;
      }

      try {
        await navigator.clipboard.writeText(value);
        setCopiedValue(value);

        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
        }

        timerRef.current = window.setTimeout(() => {
          setCopiedValue(null);
        }, resetDelayMs);

        return true;
      } catch {
        return false;
      }
    },
    [resetDelayMs]
  );

  return { copiedValue, copy };
}
