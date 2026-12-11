const CONTROL_AND_BIDI_REGEX =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Sanitizes user-supplied filenames before displaying or exporting them.
 * Strips control characters, Unicode bidi overrides, and directory prefixes.
 */
export function sanitizeFilename(rawName: string, fallback = 'unnamed-file'): string {
  const withoutControls = rawName.replace(CONTROL_AND_BIDI_REGEX, '').trim();
  const baseName =
    withoutControls
      .split(/[/\\]+/)
      .pop()
      ?.trim() ?? '';

  if (baseName.length === 0 || baseName === '.' || baseName === '..') {
    return fallback;
  }

  return baseName.length > 180 ? `${baseName.slice(0, 177)}...` : baseName;
}

/**
 * Prevents CSV spreadsheet formula injection and applies RFC 4180 quoting.
 */
export function escapeCsvCell(rawValue: string | number | undefined): string {
  if (rawValue === undefined) {
    return '""';
  }

  let str = String(rawValue);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  return `"${str.replace(/"/g, '""')}"`;
}
