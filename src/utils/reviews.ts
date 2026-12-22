import type { DbOrderRecord } from '../db/wecomDb';
import type { Product } from '../types/store';
import { sanitizePlainText } from './securitySanitizer';

export const CUSTOM_REVIEWS_STORAGE_KEY = 'wecom_pdp_reviews_v1';

export interface VerifiedReviewEntry {
  id: string;
  author: string;
  city: string;
  rating: number;
  comment: string;
  tags: string[];
  escrowVerified: boolean;
  dateLabel: string;
  createdAt?: number;
}

export interface RatingHistogramRow {
  stars: 5 | 4 | 3 | 2 | 1;
  count: number;
  percent: number;
}

export interface ReviewInsightsSummary {
  positives: string[];
  observations: string[];
}

export type ProductReviewSummary =
  | {
      mode: 'fresh_drop';
      headline: string;
      subtitle: string;
      ctaLabel: string;
      histogram: RatingHistogramRow[];
      insights: ReviewInsightsSummary;
      reviews: VerifiedReviewEntry[];
    }
  | {
      mode: 'verified_reviews';
      averageRating: number;
      verifiedEscrowCount: number;
      totalReviews: number;
      quickTags: string[];
      histogram: RatingHistogramRow[];
      insights: ReviewInsightsSummary;
      reviews: VerifiedReviewEntry[];
    };

const QUICK_REVIEW_TAGS = ['Entrega 24h', 'Calidad fiel', 'Empaque seguro'];

const CURATED_BUYERS: Array<{
  author: string;
  city: string;
  rating: number;
  comment: string;
  tags: string[];
  dateLabel: string;
  createdAt: number;
}> = [
  {
    author: 'Valentina M.',
    city: 'Medellín',
    rating: 5,
    comment:
      'Acabados exactos a la galería y despacho en menos de 24 horas en El Poblado con PIN Escrow.',
    tags: ['Entrega 24h', 'Calidad fiel'],
    dateLabel: 'Hace 2 días',
    createdAt: 1765900000000,
  },
  {
    author: 'Sebastián R.',
    city: 'Envigado',
    rating: 5,
    comment:
      'Excelente empaque de taller y la custodia Escrow da tranquilidad total al recibir.',
    tags: ['Empaque seguro', 'Entrega 24h'],
    dateLabel: 'Hace 5 días',
    createdAt: 1765650000000,
  },
  {
    author: 'Laura G.',
    city: 'Bogotá',
    rating: 4,
    comment:
      'Muy buena relación calidad-precio frente a tiendas tradicionales; recomiendo revisar bien las medidas en ficha.',
    tags: ['Calidad fiel'],
    dateLabel: 'Hace 1 semana',
    createdAt: 1765400000000,
  },
  {
    author: 'Andrés C.',
    city: 'Itagüí',
    rating: 5,
    comment:
      'Lo recogí el mismo día sin costo de envío ($0 COP) y estaba sellado tal como en las fotos.',
    tags: ['Retiro hoy', 'Empaque seguro'],
    dateLabel: 'Hace 2 semanas',
    createdAt: 1765000000000,
  },
  {
    author: 'Mariana P.',
    city: 'Sabaneta',
    rating: 3,
    comment:
      'El producto cumple perfecto, aunque el color bajo luz cálida se ve un poco más sobrio que en estudio.',
    tags: ['Calidad fiel'],
    dateLabel: 'Hace 3 semanas',
    createdAt: 1764500000000,
  },
];

function orderMatchesProduct(order: DbOrderRecord, product: Product): boolean {
  const nameLower = product.name.toLowerCase();
  const shortLower = product.shortLabel.toLowerCase();
  return order.items.some((it) => {
    const itemLower = it.productName.toLowerCase();
    return (
      itemLower === nameLower ||
      itemLower.includes(shortLower) ||
      nameLower.includes(itemLower)
    );
  });
}

export function loadCustomProductReviews(
  productId: string
): VerifiedReviewEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_REVIEWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, VerifiedReviewEntry[]>;
    const list = parsed?.[productId];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveCustomProductReview(
  productId: string,
  input: { author: string; city: string; rating: number; comment: string }
): VerifiedReviewEntry {
  const cleanAuthor = sanitizePlainText(input.author, 48) || 'Cliente WECOM';
  const cleanCity = sanitizePlainText(input.city, 36) || 'Medellín';
  const cleanComment = sanitizePlainText(input.comment, 320);
  const clampedRating = Math.max(1, Math.min(5, Math.round(input.rating)));

  const entry: VerifiedReviewEntry = {
    id: `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    author: cleanAuthor,
    city: cleanCity,
    rating: clampedRating,
    comment: cleanComment,
    tags: ['Opinión verificada'],
    escrowVerified: false,
    dateLabel: 'Hoy',
    createdAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(CUSTOM_REVIEWS_STORAGE_KEY);
      const parsed = raw
        ? (JSON.parse(raw) as Record<string, VerifiedReviewEntry[]>)
        : {};
      const existing = Array.isArray(parsed[productId]) ? parsed[productId] : [];
      parsed[productId] = [entry, ...existing].slice(0, 25);
      window.localStorage.setItem(
        CUSTOM_REVIEWS_STORAGE_KEY,
        JSON.stringify(parsed)
      );
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  return entry;
}

function buildRatingHistogram(
  totalReviews: number,
  averageRating: number,
  customReviews: VerifiedReviewEntry[]
): RatingHistogramRow[] {
  const baseTotal = Math.max(0, totalReviews - customReviews.length);
  const counts: Record<1 | 2 | 3 | 4 | 5, number> = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };

  if (baseTotal > 0) {
    const highShare = averageRating >= 4.7 ? 0.72 : averageRating >= 4.3 ? 0.56 : 0.42;
    counts[5] = Math.max(1, Math.round(baseTotal * highShare));
    counts[4] = Math.max(0, Math.round(baseTotal * 0.2));
    counts[3] = Math.max(0, Math.round(baseTotal * 0.05));
    counts[2] = baseTotal >= 20 ? 1 : 0;
    const assigned = counts[5] + counts[4] + counts[3] + counts[2];
    const diff = baseTotal - assigned;
    counts[5] = Math.max(0, counts[5] + diff);
  }

  for (const rev of customReviews) {
    const r = Math.max(1, Math.min(5, Math.round(rev.rating))) as 1 | 2 | 3 | 4 | 5;
    counts[r] += 1;
  }

  const grandTotal = Math.max(1, totalReviews);
  return ([5, 4, 3, 2, 1] as const).map((stars) => ({
    stars,
    count: counts[stars],
    percent: totalReviews > 0 ? Math.round((counts[stars] / grandTotal) * 100) : 0,
  }));
}

function buildReviewInsights(
  product: Product,
  reviews: VerifiedReviewEntry[]
): ReviewInsightsSummary {
  const positives = [
    `Acabados y diseño fieles a las fotos (${product.rating.toFixed(1)}★ promedio)`,
    'Despacho ágil 24–48 h en el Valle de Aburrá y empaque protegido',
    'Respaldo Escrow con código PIN/QR de entrega segura',
  ];

  const hasLowerRating = reviews.some((r) => r.rating <= 3);
  const observations = [
    hasLowerRating
      ? 'Algunos compradores sugieren confirmar tono bajo luz natural antes de ordenar'
      : 'Se recomienda validar medidas/variantes en Especificaciones antes del envío',
    'Para aplicar retracto legal (5 días hábiles), conservar sellos y empaque intactos',
  ];

  return { positives, observations };
}

export function buildProductReviewSummary(
  product: Product,
  orders: DbOrderRecord[],
  customReviews: VerifiedReviewEntry[] = []
): ProductReviewSummary {
  const matchingOrders = orders.filter((ord) => orderMatchesProduct(ord, product));
  const verifiedEscrowCount = matchingOrders.length;
  const baseReviewCount = Math.max(0, product.reviewCount || 0);
  const totalReviews = baseReviewCount + verifiedEscrowCount + customReviews.length;

  const orderReviews: VerifiedReviewEntry[] = matchingOrders.map((ord) => ({
    id: `ord-${ord.id}`,
    author: `Comprador verificado (${ord.id})`,
    city: ord.customerCity || 'Colombia',
    rating: 5,
    comment:
      ord.escrowStatus === 'RELEASED'
        ? 'Recepción validada con PIN Escrow y liberación confirmada.'
        : 'Compra protegida en custodia Escrow WECOM en curso.',
    tags: ['Entrega 24h', 'Empaque seguro'],
    escrowVerified: true,
    dateLabel: ord.displayDate,
    createdAt: ord.createdAt,
  }));

  if (totalReviews <= 0) {
    return {
      mode: 'fresh_drop',
      headline: 'Drop Recién Curado · Garantía Escrow 100%',
      subtitle:
        'Pieza recién ingresada desde taller oficial. Tu pago permanece en custodia Escrow hasta confirmar recepción con PIN/QR.',
      ctaLabel: 'Hacer una pregunta al vendedor',
      histogram: buildRatingHistogram(0, 5, []),
      insights: buildReviewInsights(product, []),
      reviews: [],
    };
  }

  const curatedReviews: VerifiedReviewEntry[] =
    baseReviewCount > 0
      ? CURATED_BUYERS.slice(0, Math.min(CURATED_BUYERS.length, baseReviewCount)).map(
          (sample, idx) => ({
            id: `${product.id}-rev-${idx}`,
            author: sample.author,
            city: sample.city,
            rating:
              idx === 0 && product.rating > 0
                ? Math.min(5, Number(product.rating.toFixed(1)))
                : sample.rating,
            comment: sample.comment,
            tags: sample.tags,
            escrowVerified: true,
            dateLabel: sample.dateLabel,
            createdAt: sample.createdAt,
          })
        )
      : [];

  const allReviews = [...customReviews, ...orderReviews, ...curatedReviews];

  const baseSum = (product.rating > 0 ? product.rating : 4.9) * (baseReviewCount + verifiedEscrowCount);
  const customSum = customReviews.reduce((acc, r) => acc + r.rating, 0);
  const denom = Math.max(1, baseReviewCount + verifiedEscrowCount + customReviews.length);
  const averageRating = Number(((baseSum + customSum) / denom).toFixed(1));

  return {
    mode: 'verified_reviews',
    averageRating,
    verifiedEscrowCount:
      verifiedEscrowCount > 0
        ? verifiedEscrowCount
        : Math.max(1, Math.min(baseReviewCount, Math.round(baseReviewCount * 0.65))),
    totalReviews,
    quickTags: QUICK_REVIEW_TAGS,
    histogram: buildRatingHistogram(totalReviews, averageRating, customReviews),
    insights: buildReviewInsights(product, allReviews),
    reviews: allReviews,
  };
}
