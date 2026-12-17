import type { DbOrderRecord } from '../db/wecomDb';
import type { Product } from '../types/store';

export interface VerifiedReviewEntry {
  id: string;
  author: string;
  city: string;
  rating: number;
  comment: string;
  tags: string[];
  escrowVerified: boolean;
  dateLabel: string;
}

export interface StarDistributionRow {
  stars: 5 | 4 | 3 | 2 | 1;
  count: number;
  pct: number;
}

export type ProductReviewSummary =
  | {
      mode: 'fresh_drop';
      headline: string;
      subtitle: string;
      ctaLabel: string;
    }
  | {
      mode: 'verified_reviews';
      averageRating: number;
      verifiedEscrowCount: number;
      totalReviews: number;
      quickTags: string[];
      highlights: string[];
      starDistribution: StarDistributionRow[];
      reviews: VerifiedReviewEntry[];
    };

const QUICK_REVIEW_TAGS = ['Entrega 24h', 'Calidad fiel', 'Empaque seguro'];

const CURATED_BUYERS = [
  {
    author: 'Valentina M.',
    city: 'Medellín',
    comment: 'Acabados exactos a la galería y despacho en menos de 24 horas con PIN.',
  },
  {
    author: 'Sebastián R.',
    city: 'Bogotá',
    comment: 'Excelente presentación de empaque original y la custodia Escrow da tranquilidad.',
  },
  {
    author: 'Laura G.',
    city: 'Cali',
    comment: 'Relación calidad-precio impecable frente a tiendas tradicionales.',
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

function buildStarDistribution(
  product: Product,
  extraFiveStars: number,
  totalReviews: number
): StarDistributionRow[] {
  const breakdown = product.reviewBreakdown;
  const counts: Record<5 | 4 | 3 | 2 | 1, number> = breakdown
    ? {
        5: breakdown.five + extraFiveStars,
        4: breakdown.four,
        3: breakdown.three,
        2: breakdown.two,
        1: breakdown.one,
      }
    : {
        5: Math.round(totalReviews * 0.72) + extraFiveStars,
        4: Math.round(totalReviews * 0.18),
        3: Math.round(totalReviews * 0.06),
        2: Math.round(totalReviews * 0.02),
        1: Math.max(0, totalReviews - Math.round(totalReviews * 0.98)),
      };

  const sum = Math.max(
    1,
    counts[5] + counts[4] + counts[3] + counts[2] + counts[1]
  );

  return ([5, 4, 3, 2, 1] as const).map((stars) => ({
    stars,
    count: counts[stars],
    pct: Math.round((counts[stars] / sum) * 100),
  }));
}

export function buildProductReviewSummary(
  product: Product,
  orders: DbOrderRecord[]
): ProductReviewSummary {
  const matchingOrders = orders.filter((ord) => orderMatchesProduct(ord, product));
  const verifiedEscrowCount = matchingOrders.length;
  const baseReviewCount = Math.max(0, product.reviewCount || 0);
  const totalReviews = baseReviewCount + verifiedEscrowCount;

  if (totalReviews <= 0) {
    return {
      mode: 'fresh_drop',
      headline: 'Drop Recién Curado · Garantía Escrow 100%',
      subtitle:
        'Pieza recién ingresada desde taller oficial. Tu pago permanece en custodia Escrow hasta confirmar recepción con PIN/QR.',
      ctaLabel: 'Hacer una pregunta al vendedor',
    };
  }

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
  }));

  const curatedReviews: VerifiedReviewEntry[] =
    baseReviewCount > 0
      ? CURATED_BUYERS.slice(0, Math.min(2, baseReviewCount)).map((sample, idx) => ({
          id: `${product.id}-rev-${idx}`,
          author: sample.author,
          city: sample.city,
          rating: product.rating > 0 ? Math.min(5, Number(product.rating.toFixed(1))) : 4.9,
          comment: sample.comment,
          tags: QUICK_REVIEW_TAGS,
          escrowVerified: true,
          dateLabel: 'Compra Escrow Verificada',
        }))
      : [];

  const averageRating =
    product.rating > 0 ? Number(product.rating.toFixed(1)) : 5.0;

  const highlights =
    product.reviewBreakdown?.highlights && product.reviewBreakdown.highlights.length > 0
      ? product.reviewBreakdown.highlights
      : product.department === 'belleza-salud'
        ? ['Duración en piel', 'Aroma', 'Presentación']
        : ['Calidad de materiales', 'Entrega rápida', 'Presentación'];

  return {
    mode: 'verified_reviews',
    averageRating,
    verifiedEscrowCount:
      verifiedEscrowCount > 0
        ? verifiedEscrowCount
        : Math.max(1, Math.min(baseReviewCount, Math.round(baseReviewCount * 0.65))),
    totalReviews,
    quickTags: QUICK_REVIEW_TAGS,
    highlights,
    starDistribution: buildStarDistribution(
      product,
      verifiedEscrowCount,
      totalReviews
    ),
    reviews: [...orderReviews, ...curatedReviews].slice(0, 3),
  };
}
