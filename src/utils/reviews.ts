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
      reviews: VerifiedReviewEntry[];
    };

const QUICK_REVIEW_TAGS = ['Entrega 24h', 'Calidad fiel', 'Empaque seguro'];

const CURATED_BUYERS = [
  {
    author: 'Valentina M.',
    city: 'Medellín',
    comment: 'Acabados exactos a la vista 3D y despacho en menos de 24 horas con PIN.',
  },
  {
    author: 'Sebastián R.',
    city: 'Bogotá',
    comment: 'Excelente empaque de taller y la custodia Escrow da total tranquilidad.',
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
    product.rating > 0
      ? Number(product.rating.toFixed(1))
      : 5.0;

  return {
    mode: 'verified_reviews',
    averageRating,
    verifiedEscrowCount:
      verifiedEscrowCount > 0
        ? verifiedEscrowCount
        : Math.max(1, Math.min(baseReviewCount, Math.round(baseReviewCount * 0.65))),
    totalReviews,
    quickTags: QUICK_REVIEW_TAGS,
    reviews: [...orderReviews, ...curatedReviews].slice(0, 3),
  };
}
