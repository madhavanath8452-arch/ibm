import { STORAGE_KEYS } from '@/constants';

export type ThemeMode = 'dark' | 'light';

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readStoredTheme(): ThemeMode {
  if (!hasLocalStorage()) {
    return 'dark';
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.THEME);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function writeStoredTheme(theme: ThemeMode): void {
  if (!hasLocalStorage()) {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // Non-fatal preference failure; ignore silently.
  }
}
