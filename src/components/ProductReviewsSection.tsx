import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MessageSquare, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { wecomDb } from '../db/wecomDb';
import type { Product } from '../types/store';
import { buildProductReviewSummary } from '../utils/reviews';
import { ActionButton } from './ui/ActionButton';

interface ProductReviewsSectionProps {
  product: Product;
  onOpenQuestion: () => void;
}

export function ProductReviewsSection({
  product,
  onOpenQuestion,
}: ProductReviewsSectionProps) {
  const dbOrders = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );

  const summary = useMemo(
    () => buildProductReviewSummary(product, dbOrders),
    [product, dbOrders]
  );

  return (
    <section
      aria-label="Reseñas verificadas y garantía Escrow"
      className="mt-4 pt-4 border-t border-white/15 space-y-3"
    >
      {summary.mode === 'fresh_drop' ? (
        <div className="p-3.5 rounded-xl bg-black/20 border border-white/15 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FDBA74]">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{summary.headline}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-white/80">
            {summary.subtitle}
          </p>
          <ActionButton
            variant="secondary"
            surface="dark"
            size="sm"
            onClick={onOpenQuestion}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{summary.ctaLabel}</span>
          </ActionButton>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#FDBA74] text-[#FDBA74]" aria-hidden="true" />
                <span>{summary.averageRating.toFixed(1)}</span>
              </span>
              <span className="text-white/75 tabular-nums">
                · {summary.totalReviews} reseñas
              </span>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 font-mono text-[10px] font-bold text-[#86EFAC] tabular-nums">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>{summary.verifiedEscrowCount} Compras Escrow Verificadas</span>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {summary.quickTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-medium text-white/90"
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="space-y-2">
            {summary.reviews.map((rev) => (
              <article
                key={rev.id}
                className="p-2.5 rounded-xl bg-black/20 border border-white/15 space-y-1 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {rev.author} · {rev.city}
                  </span>
                  <span className="font-mono text-[10px] text-[#86EFAC]">
                    ★ {rev.rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-white/80 leading-relaxed">{rev.comment}</p>
              </article>
            ))}
          </div>

          <ActionButton
            variant="ghost"
            surface="dark"
            size="sm"
            onClick={onOpenQuestion}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hacer una pregunta al vendedor</span>
          </ActionButton>
        </div>
      )}
    </section>
  );
}
