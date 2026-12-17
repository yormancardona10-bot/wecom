import type { Product } from '../types/store';

export interface EditorialTitleResult {
  cleanTitle: string;
  internalRef?: string;
}

const KNOWN_SPEC_TOKENS = new Set([
  'x1',
  '5g',
  'v60',
  'cr-39',
  'sk-5',
  'usb-c',
  'anc',
  'pid',
  '316l',
  'eva',
  'rfid',
  '20b',
  '300g',
  '0.1g',
  '40l',
  '18oz',
  '41mm',
  '45mm',
  '58mm',
  '180mm',
  '128gb',
  '256gb',
  '512gb',
]);

function isRawWarehouseToken(token: string): boolean {
  const cleaned = token.replace(/^[([]|[)\],.;:]+$/g, '').toLowerCase();
  if (!cleaned || KNOWN_SPEC_TOKENS.has(cleaned)) return false;

  // Códigos con guion y múltiples dígitos tipo "f303-2886", "wcm-4812", "bod-042"
  if (/^[a-z]{1,6}-\d{2,6}(?:-[a-z0-9]+)?$/i.test(cleaned)) {
    return true;
  }

  // Códigos compactos tipo bodega con letras + >=2 dígitos (ej. "sx24", "rf882", "lt09", "ab1234")
  if (/^[a-z]{1,4}\d{2,6}[a-z0-9]*$/i.test(cleaned)) {
    return true;
  }

  // Códigos numéricos largos sueltos (4+ dígitos que no son años de edición)
  if (/^\d{4,8}$/.test(cleaned)) {
    return true;
  }

  return false;
}

/**
 * Extrae códigos crudos de bodega / referencia interna ("ref f303-2886 sx24", "sku ...", "cod ...")
 * para moverlos fuera del título visible en grilla hacia `internalRef`.
 */
export function formatEditorialTitle(rawTitle: string): EditorialTitleResult {
  const normalizedSpaces = rawTitle.replace(/\s+/g, ' ').trim();
  if (!normalizedSpaces) {
    return { cleanTitle: '' };
  }

  const extractedRefs: string[] = [];
  let working = normalizedSpaces;

  // 1. Bloques entre paréntesis/corchetes con prefijo de referencia
  working = working.replace(
    /[[(]\s*(?:ref\.?|cod\.?|sku|lote|bodega)\s*[:#-]?\s*([^\]\)]+)[\])]/gi,
    (match) => {
      extractedRefs.push(match.replace(/^[[(]|[\])]$/g, '').trim());
      return ' ';
    }
  );

  // 2. Secuencias con prefijo explícito (ej. "ref f303-2886 sx24", "cod: AB-102", "sku 9981")
  working = working.replace(
    /(?:^|\s)((?:ref\.?|cod\.?|sku|lote|mod\.?)\s*[:#-]?\s*[a-z0-9][a-z0-9._-]*(?:\s+[a-z0-9._-]*\d+[a-z0-9._-]*)*)/gi,
    (_full, captured: string) => {
      extractedRefs.push(captured.trim());
      return ' ';
    }
  );

  // 3. Tokens sueltos de bodega al final o medio (ej. "sx24", "f303-2886") sin tocar especificaciones reales ("X1", "5G", "V60")
  const tokens = working.split(/\s+/).filter(Boolean);
  const keptTokens: string[] = [];
  for (const token of tokens) {
    if (isRawWarehouseToken(token)) {
      extractedRefs.push(token.replace(/^[([]|[)\],.;:]+$/g, ''));
    } else {
      keptTokens.push(token);
    }
  }

  const cleanTitle = keptTokens
    .join(' ')
    .replace(/\s*[-–·|/]+\s*$/, '')
    .replace(/^\s*[-–·|/]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();

  const internalRef =
    extractedRefs.length > 0 ? extractedRefs.join(' · ') : undefined;

  return {
    cleanTitle: cleanTitle || normalizedSpaces,
    internalRef,
  };
}

export type CardStatusTone = 'drop' | 'under50k' | 'fast' | 'new' | 'rating';

export interface CardStatusBadge {
  kind: 'badge' | 'rating';
  label: string;
  tone: CardStatusTone;
}

export interface CardBadgeInput {
  price?: number;
  priceCop?: number;
  rating?: number;
  reviewCount?: number;
  reviewsCount?: number;
  officialStoreId?: string;
}

export interface CardBadgeOptions {
  hasActivePriceDrop?: boolean;
  isOfficialFastDispatch?: boolean;
}

/**
 * Regla "Cero 0 (0)": nunca muestra "0 (0)" cuando no hay reseñas.
 * Devuelve máximo 1 badge editorial priorizado o la calificación real si existen reseñas.
 */
export function getCardStatusBadge(
  product: CardBadgeInput | Product,
  options: CardBadgeOptions = {}
): CardStatusBadge {
  const reviewsCount =
    ('reviewCount' in product && typeof product.reviewCount === 'number'
      ? product.reviewCount
      : undefined) ??
    ('reviewsCount' in product && typeof product.reviewsCount === 'number'
      ? product.reviewsCount
      : undefined) ??
    0;

  const priceCop =
    ('priceCop' in product && typeof product.priceCop === 'number'
      ? product.priceCop
      : undefined) ??
    ('price' in product && typeof product.price === 'number'
      ? product.price
      : undefined) ??
    0;

  const rating = typeof product.rating === 'number' ? product.rating : 0;

  if (options.hasActivePriceDrop) {
    return {
      kind: 'badge',
      label: 'BAJÓ DE PRECIO',
      tone: 'drop',
    };
  }

  if (reviewsCount > 0 && rating > 0) {
    return {
      kind: 'rating',
      label: `★ ${rating.toFixed(1)} (${reviewsCount})`,
      tone: 'rating',
    };
  }

  if (priceCop > 0 && priceCop < 50000) {
    return {
      kind: 'badge',
      label: '< $50K',
      tone: 'under50k',
    };
  }

  if (options.isOfficialFastDispatch || Boolean(product.officialStoreId)) {
    return {
      kind: 'badge',
      label: 'ENVÍO 24H',
      tone: 'fast',
    };
  }

  return {
    kind: 'badge',
    label: 'NUEVO DROP',
    tone: 'new',
  };
}
