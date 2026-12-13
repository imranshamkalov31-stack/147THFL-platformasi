// Shared input validation, XSS sanitization, URL safety, and CSV neutralization helpers.
// Safe for both browser (React) and Node.js (Express / WebSocket) runtimes.

const CONTROL_CHARS_SINGLELINE_RE = /[\u0000-\u001F\u007F]/g;
const CONTROL_CHARS_MULTILINE_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_STYLE_BLOCK_RE = /<\s*(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const HTML_TAG_RE = /<\/?[a-zA-Z!/?][^>]*>/g;
const DANGEROUS_URI_SCHEME_RE = /\b(javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;
const INLINE_EVENT_HANDLER_RE = /\bon[a-z]+\s*=/gi;

export interface SanitizeTextOptions {
  maxLength?: number;
  multiline?: boolean;
}

/**
 * Strips potentially dangerous HTML/script payloads, inline event handlers,
 * javascript:/vbscript: schemes, and control characters, returning safe plain text.
 */
export function sanitizePlainText(
  input: unknown,
  options: SanitizeTextOptions = {}
): string {
  if (typeof input !== 'string') return '';
  const { maxLength = 2000, multiline = false } = options;

  let clean = input
    .replace(SCRIPT_STYLE_BLOCK_RE, '')
    .replace(HTML_TAG_RE, '')
    .replace(DANGEROUS_URI_SCHEME_RE, '')
    .replace(INLINE_EVENT_HANDLER_RE, '');

  clean = multiline
    ? clean.replace(CONTROL_CHARS_MULTILINE_RE, '')
    : clean.replace(CONTROL_CHARS_SINGLELINE_RE, ' ');

  clean = multiline
    ? clean.replace(/\r\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim()
    : clean.replace(/\s+/g, ' ').trim();

  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength);
  }
  return clean;
}

/**
 * Validates and normalizes an image or asset URL.
 * Allows ONLY local bundled image paths (/src/assets/... or /assets/...),
 * validated internal uploaded public image routes (/api/public/files/:id),
 * or strict HTTPS URLs. Blocks http://, javascript:, data:, vbscript:, etc.
 */
export function sanitizeSafeImageUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return undefined;

  if (/^\/api\/public\/files\/[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) {
    return trimmed;
  }

  if (
    (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) &&
    !trimmed.includes('..') &&
    !/[\s"'<>`]/.test(trimmed)
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeSafeExternalUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000 || /[\s"'<>`\u0000-\u001F\u007F]/.test(trimmed)) {
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function isValidEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(trimmed);
}

export function isValidIsoDate(dateStr: unknown): boolean {
  if (typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
}

export function isValidId(id: unknown): boolean {
  if (typeof id !== 'string') return false;
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

/**
 * Neutralizes CSV/Spreadsheet formula injection (=, +, -, @, tab, CR)
 * and safely escapes quotes/commas.
 */
export function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '').replace(/\u0000/g, '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
