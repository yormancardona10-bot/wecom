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
  surface = 'light',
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
      data-testid="product-reviews-section"
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
        isLight
          ? 'bg-[#FFFFFF] border-[#E6E6E2] text-[#1A1816]'
          : 'bg-black/20 border-white/15 text-white'
      }`}
    >
      {summary.mode === 'fresh_drop' ? (
        <div className="space-y-2.5">
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isLight ? 'text-[#C84B28]' : 'text-[#FDBA74]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{summary.headline}</span>
          </div>
          <p
            className={`text-xs leading-relaxed ${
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
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-4 items-center">
            {/* Promedio grande */}
            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                isLight
                  ? 'bg-[#F8F9FA] border-[#E6E6E2]'
                  : 'bg-white/5 border-white/15'
              }`}
            >
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-3xl font-bold text-[#1A1816]">
                  {summary.averageRating.toFixed(1)}
                </span>
                <span className="text-xs font-medium text-[#57534E]">/ 5</span>
              </div>
              <div className="flex items-center gap-0.5" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <Star
                    key={starIdx}
                    className={`w-3.5 h-3.5 ${
                      starIdx <= Math.round(summary.averageRating)
                        ? 'fill-[#C49A45] text-[#C49A45]'
                        : 'text-[#E6E6E2]'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-[#57534E] tabular-nums">
                Basado en {summary.totalReviews} reseñas
              </p>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold tabular-nums ${
                  isLight
                    ? 'bg-[#E8F3ED] border-[#045743]/20 text-[#045743]'
                    : 'bg-white/10 border-white/15 text-[#86EFAC]'
                }`}
              >
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>{summary.verifiedEscrowCount} Escrow</span>
              </span>
            </div>

            {/* Barras horizontales 1 a 5 estrellas */}
            <div
              data-testid="reviews-star-bars"
              className="space-y-1.5"
              aria-label="Desglose por estrellas de 5 a 1"
            >
              {summary.starDistribution.map((row) => (
                <div
                  key={row.stars}
                  className="grid grid-cols-[44px_minmax(0,1fr)_40px] items-center gap-2 text-xs tabular-nums"
                >
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1A1816]">
                    <span>{row.stars}</span>
                    <Star
                      className="w-3 h-3 fill-[#C49A45] text-[#C49A45]"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="h-2 rounded-full bg-[#F8F9FA] border border-[#E6E6E2] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C49A45] transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="text-right text-[11px] font-mono text-[#57534E]">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Aspectos destacados + tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            {summary.highlights.map((item) => (
              <span
                key={item}
                className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
                  isLight
                    ? 'bg-[#F8F9FA] border-[#E6E6E2] text-[#1A1816]'
                    : 'bg-white/10 border-white/15 text-white'
                }`}
              >
                ★ {item}
              </span>
            ))}
            {summary.quickTags.map((tag) => (
              <span
                key={tag}
                className={`px-2 py-1 rounded-full border text-[10px] font-medium ${
                  isLight
                    ? 'bg-[#FFFFFF] border-[#E6E6E2] text-[#57534E]'
                    : 'bg-white/10 border-white/15 text-white/90'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Comentarios verificados */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {summary.reviews.map((rev) => (
              <article
                key={rev.id}
                className={`p-3 rounded-xl border space-y-1 text-xs ${
                  isLight
                    ? 'bg-[#F8F9FA] border-[#E6E6E2]'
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
                  className={`leading-relaxed text-[11px] ${
                    isLight ? 'text-[#57534E]' : 'text-white/80'
                  }`}
                >
                  {rev.comment}
                </p>
              </article>
            ))}
          </div>

          <div className="flex justify-start">
            <ActionButton
              variant="secondary"
              surface={surface}
              size="sm"
              onClick={onOpenQuestion}
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hacer una pregunta al vendedor</span>
            </ActionButton>
          </div>
        </div>
      )}
    </section>
  );
}
