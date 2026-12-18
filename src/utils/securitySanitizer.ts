const ALLOWED_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);
const DANGEROUS_PREFIX_RE = /^(javascript|vbscript|data:text\/html):?/i;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Sanitiza URLs externas: bloquea `javascript:`, `vbscript:`, `data:text/html`
 * y permite únicamente `https:`, `http:`, `mailto:` o rutas relativas seguras.
 */
export function sanitizeExternalUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.replace(CONTROL_CHARS_RE, '').trim();
  if (!trimmed) return null;

  const compact = trimmed.replace(/\s+/g, '');
  if (DANGEROUS_PREFIX_RE.test(compact)) {
    return null;
  }

  // Rutas relativas seguras (/ruta, ./ruta, #ancla)
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('#')
  ) {
    if (trimmed.startsWith('//')) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Neutraliza CSV Formula Injection (OWASP) anteponiendo `'` a celdas que inicien
 * por `=`, `+`, `-`, `@`, `\t` o `\r`, y escapando comillas dobles.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value).replace(CONTROL_CHARS_RE, '');
  const neutralized = CSV_FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Recorta texto plano y elimina caracteres de control invisibles.
 */
export function sanitizePlainText(input: string, maxLen: number = 500): string {
  if (typeof input !== 'string') return '';
  const cleaned = input.replace(CONTROL_CHARS_RE, '').trim();
  if (maxLen > 0 && cleaned.length > maxLen) {
    return cleaned.slice(0, maxLen);
  }
  return cleaned;
}
