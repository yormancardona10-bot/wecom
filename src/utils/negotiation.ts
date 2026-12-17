import type { CategoryId, PriceLockToken } from '../types/store';

export const PRICE_LOCK_DURATION_MS = 15 * 60 * 1000;
export const DLP_WARNING_MESSAGE =
  'Por tu garantía Escrow, las negociaciones y pagos deben permanecer dentro de WECOM · OFICIAL.';

export interface SellerCurator {
  name: string;
  city: string;
  badge: string;
  responseLeadMs: number;
}

export const SELLER_CURATORS: Record<CategoryId, SellerCurator> = {
  'tech-core': {
    name: 'Atelier Circuito Bogotá',
    city: 'Bogotá',
    badge: 'Taller Verificado · 99.4% entregas',
    responseLeadMs: 750,
  },
  'moda-atelier': {
    name: 'Casa Textil Laureles',
    city: 'Medellín',
    badge: 'Diseño Editorial · 4.9★',
    responseLeadMs: 820,
  },
  'electro-lab': {
    name: 'Laboratorio Espresso Sur',
    city: 'Cali',
    badge: 'Garantía Directa 24M',
    responseLeadMs: 900,
  },
  'living-objects': {
    name: 'Estudio Forma & Madera',
    city: 'Medellín',
    badge: 'Curaduría Hogar · Top Seller',
    responseLeadMs: 780,
  },
  'footwear-studio': {
    name: 'Taller Calzado Poblado',
    city: 'Medellín',
    badge: 'Cuero Certificado · 4.8★',
    responseLeadMs: 850,
  },
  'optics-film': {
    name: 'Óptica Brera Colombia',
    city: 'Bogotá',
    badge: 'Lote Numerado · Escrow Activo',
    responseLeadMs: 700,
  },
  'carry-travel': {
    name: 'Manufactura Nómada',
    city: 'Bucaramanga',
    badge: 'Impermeable Pro · 4.9★',
    responseLeadMs: 880,
  },
  'botanic-lab': {
    name: 'Invernadero Botánico Alto',
    city: 'Rionegro',
    badge: 'Cultivo Indoor · Envío Seguro',
    responseLeadMs: 800,
  },
};

export interface DlpCheckResult {
  blocked: boolean;
  reason?: string;
}

const NUMBER_WORDS_REGEX =
  /\b(?:cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)(?:\s+(?:cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)){4,}/i;

const SPACED_DIGITS_REGEX = /(?:\d[\s.\-_/]*){7,}/;

export function detectDlpEvasion(rawMessage: string): DlpCheckResult {
  const message = rawMessage.trim();
  if (!message) return { blocked: false };

  // Enlaces o canales externos
  if (/(?:wa\.me|whatsapp|t\.me|telegram|instagram\.com|facebook\.com|linktr\.ee|https?:\/\/|www\.)/i.test(message)) {
    return {
      blocked: true,
      reason: `${DLP_WARNING_MESSAGE} Se detectó un enlace o canal externo.`,
    };
  }

  // Correos electrónicos
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(message)) {
    return {
      blocked: true,
      reason: `${DLP_WARNING_MESSAGE} Se detectó un correo electrónico.`,
    };
  }

  // Handles tipo @usuario
  if (/(?:^|\s)@[a-z0-9_.-]{3,}/i.test(message)) {
    return {
      blocked: true,
      reason: `${DLP_WARNING_MESSAGE} Se detectó un identificador de usuario externo (@).`,
    };
  }

  // Números telefónicos o disfrazados con separadores / palabras
  if (SPACED_DIGITS_REGEX.test(message) || NUMBER_WORDS_REGEX.test(message)) {
    return {
      blocked: true,
      reason: `${DLP_WARNING_MESSAGE} Se detectó un posible número de contacto.`,
    };
  }

  // Solicitudes explícitas de pago por fuera
  if (/\b(?:nequi|daviplata|bancolombia|efecty|por\s+fuera|transferencia\s+directa)\b/i.test(message)) {
    return {
      blocked: true,
      reason: `${DLP_WARNING_MESSAGE} Usa únicamente el checkout protegido con Escrow.`,
    };
  }

  return { blocked: false };
}

export interface OfferEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  agreedPriceCop: number;
  reply: string;
}

export function evaluateOffer(
  listPriceCop: number,
  proposedPriceCop: number
): OfferEvaluation {
  const safeList = Math.max(1000, Math.round(listPriceCop));
  const offer = Math.max(0, Math.round(proposedPriceCop));
  const minAccept = Math.round((safeList * 0.82) / 100) * 100;
  const counterFloor = Math.round((safeList * 0.7) / 100) * 100;

  if (offer >= safeList) {
    return {
      status: 'accepted',
      agreedPriceCop: safeList,
      reply:
        'Oferta confirmada al instante. Generamos tu PriceLockToken con protección Escrow por 15 minutos.',
    };
  }

  if (offer >= minAccept) {
    const pctOff = Math.max(1, Math.round(((safeList - offer) / safeList) * 100));
    return {
      status: 'accepted',
      agreedPriceCop: offer,
      reply: `¡Trato cerrado! Aceptamos $${offer.toLocaleString('es-CO')} COP (-${pctOff}% adicional). Tienes 15 minutos para llevarlo en Tu Selección.`,
    };
  }

  if (offer >= counterFloor) {
    const counterCop = Math.round((safeList * 0.85) / 100) * 100;
    return {
      status: 'counter',
      agreedPriceCop: counterCop,
      reply: `Tu propuesta está cerca de nuestro costo de taller. Podemos cerrarlo ahora mismo en $${counterCop.toLocaleString('es-CO')} COP con despacho priorizado.`,
    };
  }

  const firmCounter = Math.round((safeList * 0.88) / 100) * 100;
  return {
    status: 'rejected',
    agreedPriceCop: firmCounter,
    reply: `Ese monto queda por debajo del margen de taller. Lo máximo que podemos ofrecerte hoy es $${firmCounter.toLocaleString('es-CO')} COP.`,
  };
}

export function createPriceLockToken(params: {
  productId: string;
  variantId: string;
  originalUnitPriceCop: number;
  lockedUnitPriceCop: number;
  sellerName: string;
  now?: number;
  durationMs?: number;
}): PriceLockToken {
  const createdAt = params.now ?? Date.now();
  const duration = params.durationMs ?? PRICE_LOCK_DURATION_MS;
  const discountPct = Math.max(
    0,
    Math.round(
      ((params.originalUnitPriceCop - params.lockedUnitPriceCop) /
        Math.max(1, params.originalUnitPriceCop)) *
        100
    )
  );
  return {
    tokenId: `PLT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    productId: params.productId,
    variantId: params.variantId,
    originalUnitPriceCop: params.originalUnitPriceCop,
    lockedUnitPriceCop: params.lockedUnitPriceCop,
    discountPct,
    sellerName: params.sellerName,
    createdAt,
    expiresAt: createdAt + duration,
  };
}

export function isPriceLockValid(
  token: PriceLockToken | null | undefined,
  now = Date.now()
): boolean {
  if (!token) return false;
  return token.expiresAt > now && token.lockedUnitPriceCop <= token.originalUnitPriceCop;
}

export function getPriceLockKey(productId: string, variantId: string): string {
  return `${productId}::${variantId}`;
}

export function getActivePriceLock(
  priceLocks: Record<string, PriceLockToken>,
  productId: string,
  variantId: string,
  now = Date.now()
): PriceLockToken | null {
  const exact = priceLocks[getPriceLockKey(productId, variantId)];
  if (isPriceLockValid(exact, now)) return exact;
  return null;
}

export function formatRemainingCountdown(expiresAt: number, now = Date.now()): string {
  const remainingSec = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeMarketPriceBand(priceCop: number, originalPriceCop: number): {
  p25: number;
  p50: number;
  p75: number;
} {
  const p25 = Math.round((priceCop * 0.94) / 100) * 100;
  const p50 = Math.round(((priceCop + originalPriceCop) * 0.56) / 100) * 100;
  const p75 = Math.round((originalPriceCop * 0.92) / 100) * 100;
  return { p25, p50, p75 };
}
