import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MessageSquare, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { wecomDb } from '../db/wecomDb';
import type { Product } from '../types/store';
import { buildProductReviewSummary } from '../utils/reviews';
import { ActionButton } from './ui/ActionButton';

interface ProductReviewsSectionProps {
  product: Product;
  surface?: 'dark' | 'light';
  onOpenQuestion: () => void;
}

export function ProductReviewsSection({
  product,
  surface = 'dark',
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

  const isLight = surface === 'light';

  return (
    <section
      aria-label="Reseñas verificadas y garantía Escrow"
      className={`mt-2 pt-3 border-t space-y-3 ${
        isLight ? 'border-[#1C1917]/12' : 'border-white/15'
      }`}
    >
      {summary.mode === 'fresh_drop' ? (
        <div
          className={`p-3.5 rounded-xl border space-y-2.5 ${
            isLight
              ? 'bg-[#EFE9DC]/65 border-[#1C1917]/12'
              : 'bg-black/20 border-white/15'
          }`}
        >
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isLight ? 'text-[#C84B28]' : 'text-[#FDBA74]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{summary.headline}</span>
          </div>
          <p
            className={`text-[11px] leading-relaxed ${
              isLight ? 'text-[#57534E]' : 'text-white/80'
            }`}
          >
            {summary.subtitle}
          </p>
          <ActionButton
            variant="secondary"
            surface={surface}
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
              <span
                className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                  isLight ? 'text-[#1A1816]' : 'text-white'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isLight
                      ? 'fill-[#C84B28] text-[#C84B28]'
                      : 'fill-[#FDBA74] text-[#FDBA74]'
                  }`}
                  aria-hidden="true"
                />
                <span>{summary.averageRating.toFixed(1)}</span>
              </span>
              <span
                className={`tabular-nums ${
                  isLight ? 'text-[#57534E]' : 'text-white/75'
                }`}
              >
                · {summary.totalReviews} reseñas
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-mono text-[10px] font-bold tabular-nums ${
                isLight
                  ? 'bg-[#045743]/10 border-[#045743]/25 text-[#045743]'
                  : 'bg-white/10 border-white/15 text-[#86EFAC]'
              }`}
            >
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>{summary.verifiedEscrowCount} Compras Escrow Verificadas</span>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {summary.quickTags.map((tag) => (
              <span
                key={tag}
                className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${
                  isLight
                    ? 'bg-[#EFE9DC] border-[#1C1917]/12 text-[#1A1816]'
                    : 'bg-white/10 border-white/15 text-white/90'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="space-y-2">
            {summary.reviews.map((rev) => (
              <article
                key={rev.id}
                className={`p-2.5 rounded-xl border space-y-1 text-[11px] ${
                  isLight
                    ? 'bg-[#EFE9DC]/55 border-[#1C1917]/12'
                    : 'bg-black/20 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#1A1816]' : 'text-white'
                    }`}
                  >
                    {rev.author} · {rev.city}
                  </span>
                  <span
                    className={`font-mono text-[10px] ${
                      isLight ? 'text-[#045743] font-semibold' : 'text-[#86EFAC]'
                    }`}
                  >
                    ★ {rev.rating.toFixed(1)}
                  </span>
                </div>
                <p
                  className={`leading-relaxed ${
                    isLight ? 'text-[#57534E]' : 'text-white/80'
                  }`}
                >
                  {rev.comment}
                </p>
              </article>
            ))}
          </div>

          <ActionButton
            variant="ghost"
            surface={surface}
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
