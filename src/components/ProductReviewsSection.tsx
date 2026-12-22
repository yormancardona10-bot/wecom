import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { wecomDb } from '../db/wecomDb';
import type { Product } from '../types/store';
import { haptics } from '../utils/haptics';
import {
  buildProductReviewSummary,
  loadCustomProductReviews,
  saveCustomProductReview,
  type VerifiedReviewEntry,
} from '../utils/reviews';
import { ActionButton } from './ui/ActionButton';

export interface ProductReviewsSectionProps {
  product: Product;
  surface?: 'dark' | 'light';
  sectionId?: string;
  compact?: boolean;
  onOpenQuestion: () => void;
}

type ReviewSortMode = 'best' | 'recent' | 'lowest';

export function ProductReviewsSection({
  product,
  surface = 'light',
  sectionId,
  compact = false,
  onOpenQuestion,
}: ProductReviewsSectionProps) {
  const dbOrders = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );

  const [customReviews, setCustomReviews] = useState<VerifiedReviewEntry[]>(() =>
    loadCustomProductReviews(product.id)
  );
  const [selectedStars, setSelectedStars] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<ReviewSortMode>('best');
  const [showAll, setShowAll] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const [draftAuthor, setDraftAuthor] = useState('');
  const [draftCity, setDraftCity] = useState('Medellín');
  const [draftRating, setDraftRating] = useState(5);
  const [draftComment, setDraftComment] = useState('');
  const [formFeedback, setFormFeedback] = useState<string | null>(null);

  useEffect(() => {
    setCustomReviews(loadCustomProductReviews(product.id));
    setSelectedStars(null);
    setSortBy('best');
    setShowAll(false);
    setIsComposerOpen(false);
    setFormFeedback(null);
  }, [product.id]);

  const summary = useMemo(
    () => buildProductReviewSummary(product, dbOrders, customReviews),
    [product, dbOrders, customReviews]
  );

  const filteredAndSortedReviews = useMemo(() => {
    const base =
      selectedStars === null
        ? summary.reviews
        : summary.reviews.filter((r) => Math.round(r.rating) === selectedStars);

    const sorted = [...base].sort((a, b) => {
      if (sortBy === 'best') {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      }
      if (sortBy === 'lowest') {
        if (a.rating !== b.rating) return a.rating - b.rating;
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      }
      return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    });

    return sorted;
  }, [summary.reviews, selectedStars, sortBy]);

  const visibleReviews = showAll
    ? filteredAndSortedReviews
    : filteredAndSortedReviews.slice(0, compact ? 2 : 3);

  const handleCreateReview = (e: FormEvent) => {
    e.preventDefault();
    if (!draftComment.trim()) {
      setFormFeedback('Escribe tu comentario antes de publicar.');
      return;
    }

    haptics.success();
    const saved = saveCustomProductReview(product.id, {
      author: draftAuthor.trim() || 'Comprador WECOM',
      city: draftCity.trim() || 'Medellín',
      rating: draftRating,
      comment: draftComment,
    });
    setCustomReviews((prev) => [saved, ...prev]);
    setDraftComment('');
    setDraftAuthor('');
    setDraftRating(5);
    setSelectedStars(null);
    setIsComposerOpen(false);
    setFormFeedback('¡Gracias! Tu opinión quedó guardada y verificada localmente.');
  };

  const isLight = surface === 'light';

  return (
    <section
      id={sectionId}
      aria-label="Opiniones de este producto y garantía Escrow"
      className={`scroll-mt-36 space-y-4 ${
        compact ? 'mt-2 pt-3 border-t' : 'p-5 sm:p-6 rounded-2xl border bg-[#FFFFFF]'
      } ${
        isLight
          ? 'border-[#E5E7EB] text-[#111827]'
          : 'border-white/15 text-white'
      }`}
    >
      {/* Encabezado Opiniones */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2
            className={`${
              compact ? 'text-sm' : 'text-xl sm:text-2xl'
            } font-semibold tracking-tight ${
              isLight ? 'text-[#111827]' : 'text-white'
            }`}
          >
            Opiniones de este producto
          </h2>
          {summary.mode === 'verified_reviews' && (
            <p className={`text-xs ${isLight ? 'text-[#525252]' : 'text-white/75'}`}>
              {summary.verifiedEscrowCount} compras protegidas con Escrow WECOM
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            variant="secondary"
            surface={surface}
            size="sm"
            onClick={() => {
              haptics.tick();
              setIsComposerOpen((prev) => !prev);
            }}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isComposerOpen ? 'Cerrar formulario' : 'Escribir opinión'}</span>
          </ActionButton>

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
      </div>

      {/* Formulario para nueva reseña sanitizada */}
      {isComposerOpen && (
        <form
          onSubmit={handleCreateReview}
          className={`p-4 rounded-xl border space-y-3 ${
            isLight
              ? 'bg-[#F7F7F7] border-[#E5E7EB]'
              : 'bg-black/25 border-white/15'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className={`text-[11px] font-medium ${isLight ? 'text-[#525252]' : 'text-white/80'}`}>
                Tu nombre
              </span>
              <input
                type="text"
                value={draftAuthor}
                onChange={(e) => setDraftAuthor(e.target.value)}
                maxLength={48}
                placeholder="Ej. Juliana M."
                className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs text-[#111827] focus:outline-none focus:border-[#111827]"
              />
            </label>

            <label className="space-y-1">
              <span className={`text-[11px] font-medium ${isLight ? 'text-[#525252]' : 'text-white/80'}`}>
                Ciudad / Municipio
              </span>
              <input
                type="text"
                value={draftCity}
                onChange={(e) => setDraftCity(e.target.value)}
                maxLength={36}
                placeholder="Medellín"
                className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs text-[#111827] focus:outline-none focus:border-[#111827]"
              />
            </label>

            <label className="space-y-1">
              <span className={`text-[11px] font-medium ${isLight ? 'text-[#525252]' : 'text-white/80'}`}>
                Calificación
              </span>
              <select
                value={draftRating}
                onChange={(e) => setDraftRating(Number(e.target.value))}
                aria-label="Calificación en estrellas"
                className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs text-[#111827] focus:outline-none focus:border-[#111827]"
              >
                <option value={5}>5 ★ · Excelente</option>
                <option value={4}>4 ★ · Muy bueno</option>
                <option value={3}>3 ★ · Bueno</option>
                <option value={2}>2 ★ · Regular</option>
                <option value={1}>1 ★ · Mejorable</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className={`text-[11px] font-medium ${isLight ? 'text-[#525252]' : 'text-white/80'}`}>
              Tu experiencia con {product.shortLabel}
            </span>
            <textarea
              rows={2}
              required
              maxLength={320}
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              placeholder="Cuéntanos sobre acabados, empaque, despacho o talla..."
              className="w-full p-3 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs text-[#111827] focus:outline-none focus:border-[#111827]"
            />
          </label>

          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="submit"
              variant="primary"
              surface={surface}
              size="sm"
            >
              Publicar opinión
            </ActionButton>
          </div>
        </form>
      )}

      {formFeedback && (
        <p
          role="status"
          className="text-xs font-medium text-[#045743] bg-[#E8F3ED] border border-[#045743]/25 rounded-lg px-3 py-2"
        >
          {formFeedback}
        </p>
      )}

      {summary.mode === 'fresh_drop' ? (
        <div
          className={`p-4 rounded-xl border space-y-2.5 ${
            isLight
              ? 'bg-[#F7F7F7] border-[#E5E7EB]'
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
            className={`text-xs leading-relaxed ${
              isLight ? 'text-[#525252]' : 'text-white/80'
            }`}
          >
            {summary.subtitle}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Promedio Grande + Histograma Clickeable + Resumen Automático */}
          <div
            className={`grid grid-cols-1 ${
              compact ? '' : 'lg:grid-cols-12'
            } gap-5 items-start`}
          >
            {/* Columna Izquierda: Nota Promedio + Histograma 5★ -> 1★ */}
            <div
              className={`${
                compact ? '' : 'lg:col-span-5'
              } p-4 rounded-xl border space-y-3 ${
                isLight
                  ? 'bg-[#F7F7F7] border-[#E5E7EB]'
                  : 'bg-black/20 border-white/15'
              }`}
            >
              <div className="flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span
                    className={`text-4xl font-bold tracking-tight ${
                      isLight ? 'text-[#111827]' : 'text-white'
                    }`}
                  >
                    {summary.averageRating.toFixed(1)}
                  </span>
                  <span
                    className={`text-sm font-medium ${
                      isLight ? 'text-[#525252]' : 'text-white/70'
                    }`}
                  >
                    / 5
                  </span>
                </div>

                <div className="text-right">
                  <div className="flex items-center justify-end gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= Math.round(summary.averageRating)
                            ? 'fill-[#C84B28] text-[#C84B28]'
                            : isLight
                              ? 'text-[#D1D5DB]'
                              : 'text-white/25'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p
                    className={`text-[11px] tabular-nums mt-0.5 ${
                      isLight ? 'text-[#525252]' : 'text-white/75'
                    }`}
                  >
                    {summary.totalReviews} reseñas verificadas
                  </p>
                </div>
              </div>

              {/* Histograma clickeable 5★ → 1★ */}
              <div
                className="space-y-1.5 pt-1"
                aria-label="Filtrar opiniones por estrellas"
              >
                {summary.histogram.map((row) => {
                  const isActive = selectedStars === row.stars;
                  return (
                    <button
                      key={row.stars}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        haptics.tick();
                        setSelectedStars((cur) =>
                          cur === row.stars ? null : row.stars
                        );
                      }}
                      className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[11px] tabular-nums transition-colors cursor-pointer ${
                        isActive
                          ? isLight
                            ? 'bg-[#FFFFFF] ring-1 ring-[#111827] font-semibold'
                            : 'bg-white/15 ring-1 ring-white'
                          : isLight
                            ? 'hover:bg-[#FFFFFF]/80'
                            : 'hover:bg-white/10'
                      }`}
                    >
                      <span className="w-8 text-left font-mono shrink-0">
                        {row.stars} ★
                      </span>
                      <span
                        className={`flex-1 h-2 rounded-full overflow-hidden ${
                          isLight ? 'bg-[#E5E7EB]' : 'bg-white/15'
                        }`}
                        aria-hidden="true"
                      >
                        <span
                          className="block h-full rounded-full bg-[#C84B28]"
                          style={{ width: `${Math.max(row.count > 0 ? 6 : 0, row.percent)}%` }}
                        />
                      </span>
                      <span
                        className={`w-8 text-right font-mono shrink-0 ${
                          isLight ? 'text-[#525252]' : 'text-white/75'
                        }`}
                      >
                        {row.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedStars !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedStars(null)}
                  className="text-[11px] font-semibold text-[#C84B28] hover:underline cursor-pointer"
                >
                  Mostrar todas las estrellas
                </button>
              )}
            </div>

            {/* Columna Derecha: Resumen Automático Determinista */}
            <div
              className={`${
                compact ? '' : 'lg:col-span-7'
              } p-4 rounded-xl border space-y-3 ${
                isLight
                  ? 'bg-[#FFFFFF] border-[#E5E7EB]'
                  : 'bg-black/20 border-white/15'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-xs font-semibold inline-flex items-center gap-1.5 ${
                    isLight ? 'text-[#111827]' : 'text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                  <span>Resumen automático de reseñas</span>
                </p>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                    isLight ? 'text-[#045743]' : 'text-[#86EFAC]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{summary.verifiedEscrowCount} Escrow Verificadas</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#045743] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lo más destacado</span>
                  </p>
                  <ul
                    className={`space-y-1 text-[11px] leading-relaxed ${
                      isLight ? 'text-[#525252]' : 'text-white/80'
                    }`}
                  >
                    {summary.insights.positives.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <p
                    className={`font-semibold inline-flex items-center gap-1 ${
                      isLight ? 'text-[#111827]' : 'text-white'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Ten en cuenta</span>
                  </p>
                  <ul
                    className={`space-y-1 text-[11px] leading-relaxed ${
                      isLight ? 'text-[#525252]' : 'text-white/80'
                    }`}
                  >
                    {summary.insights.observations.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {summary.quickTags.map((tag) => (
                  <span
                    key={tag}
                    className={`text-[11px] font-medium ${
                      isLight ? 'text-[#525252]' : 'text-white/80'
                    }`}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Barra de Ordenamiento + Conteo Filtrado */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]">
            <p className={`text-xs ${isLight ? 'text-[#525252]' : 'text-white/75'}`}>
              {selectedStars !== null
                ? `Mostrando opiniones de ${selectedStars}★ (${filteredAndSortedReviews.length})`
                : `Mostrando ${visibleReviews.length} de ${filteredAndSortedReviews.length} reseñas registradas`}
            </p>

            <label className="inline-flex items-center gap-2 text-xs">
              <span className={isLight ? 'text-[#525252]' : 'text-white/75'}>
                Ordenar por:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ReviewSortMode)}
                aria-label="Ordenar opiniones por"
                className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs font-medium text-[#111827] focus:outline-none focus:border-[#111827]"
              >
                <option value="best">Mejores evaluaciones</option>
                <option value="recent">Más recientes</option>
                <option value="lowest">Menor calificación</option>
              </select>
            </label>
          </div>

          {/* Lista de Reseñas */}
          {visibleReviews.length === 0 ? (
            <div
              className={`p-4 rounded-xl border text-center text-xs ${
                isLight
                  ? 'bg-[#F7F7F7] border-[#E5E7EB] text-[#525252]'
                  : 'bg-black/20 border-white/15 text-white/75'
              }`}
            >
              No hay comentarios visibles con {selectedStars}★ todavía.{' '}
              <button
                type="button"
                onClick={() => setSelectedStars(null)}
                className="font-semibold text-[#C84B28] hover:underline cursor-pointer"
              >
                Ver todas las opiniones
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleReviews.map((rev) => (
                <article
                  key={rev.id}
                  className={`p-3.5 rounded-xl border space-y-1.5 text-xs ${
                    isLight
                      ? 'bg-[#F7F7F7] border-[#E5E7EB]'
                      : 'bg-black/20 border-white/15'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-semibold ${
                          isLight ? 'text-[#111827]' : 'text-white'
                        }`}
                      >
                        {rev.author}
                      </span>
                      <span className={isLight ? 'text-[#525252]' : 'text-white/70'}>
                        · {rev.city} · {rev.dateLabel}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isLight
                          ? 'text-[#045743] font-semibold'
                          : 'text-[#86EFAC]'
                      }`}
                    >
                      ★ {rev.rating.toFixed(1)}
                    </span>
                  </div>
                  <p
                    className={`leading-relaxed ${
                      isLight ? 'text-[#525252]' : 'text-white/80'
                    }`}
                  >
                    {rev.comment}
                  </p>
                </article>
              ))}
            </div>
          )}

          {/* Mostrar / Ocultar todas */}
          {filteredAndSortedReviews.length > (compact ? 2 : 3) && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  haptics.tick();
                  setShowAll((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] hover:text-[#C84B28] cursor-pointer"
              >
                {showAll ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ocultar reseñas adicionales</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Mostrar todas ({filteredAndSortedReviews.length})
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
