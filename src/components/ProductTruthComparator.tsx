import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { formatCOP } from '../data/catalog';
import type { AiVideoModelId, Product } from '../types/store';
import {
  getAiVideoModel,
  isPlayableVideoUrl,
  type AiVideoGenerationResult,
} from '../utils/aiVideoProviders';
import { haptics } from '../utils/haptics';
import { ActionButton } from './ui/ActionButton';

export const PRODUCT_TRUTH_CHECKS = [
  'Silueta y proporciones fieles',
  'Color y marca intactos',
  'Precio en COP correcto',
] as const;

export type ProductTruthCheckLabel =
  (typeof PRODUCT_TRUTH_CHECKS)[number];

export interface ApprovePromoVideoPayload {
  productId: string;
  promoVideoUrl: string;
  promoVideoProvider: AiVideoModelId;
}

interface ProductTruthComparatorProps {
  product: Product;
  result: AiVideoGenerationResult | null;
  generating?: boolean;
  onRegenerate: () => void;
  onApprove: (payload: ApprovePromoVideoPayload) => void | Promise<void>;
}

export function ProductTruthComparator({
  product,
  result,
  generating = false,
  onRegenerate,
  onApprove,
}: ProductTruthComparatorProps) {
  const [checks, setChecks] = useState<Record<ProductTruthCheckLabel, boolean>>({
    'Silueta y proporciones fieles': false,
    'Color y marca intactos': false,
    'Precio en COP correcto': false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [approved, setApproved] = useState(false);

  const resultKey = result
    ? `${product.id}:${result.model}:${result.takeSeed}:${result.videoUrl}`
    : `${product.id}:empty`;

  useEffect(() => {
    setChecks({
      'Silueta y proporciones fieles': false,
      'Color y marca intactos': false,
      'Precio en COP correcto': false,
    });
    setApproved(false);
  }, [resultKey]);

  const allChecked = useMemo(
    () => PRODUCT_TRUTH_CHECKS.every((label) => checks[label]),
    [checks]
  );

  const playable = Boolean(result && isPlayableVideoUrl(result.videoUrl));
  const modelSpec = result
    ? getAiVideoModel(result.model)
    : product.promoVideoProvider
      ? getAiVideoModel(product.promoVideoProvider)
      : null;

  const toggleCheck = (label: ProductTruthCheckLabel) => {
    haptics.tick();
    setChecks((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const handleApprove = async () => {
    if (!result || !allChecked || submitting) return;
    setSubmitting(true);
    try {
      await onApprove({
        productId: product.id,
        promoVideoUrl: result.videoUrl,
        promoVideoProvider: result.model,
      });
      setApproved(true);
      haptics.success();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono font-bold text-[#C84B28] uppercase tracking-wider">
            Product Truth · Comparador Visual de Fidelidad
          </p>
          <p className="text-[11px] text-[#57534E]">
            Verifica la pieza generada contra la foto real y el precio del SKU{' '}
            <span className="font-mono font-semibold">{product.code}</span> antes
            de publicarla en la ficha.
          </p>
        </div>
        {modelSpec && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A1816] text-[#F5F1E8] text-[10px] font-mono font-semibold">
            <Sparkles className="w-3 h-3 text-[#C49A45]" aria-hidden="true" />
            {modelSpec.label} · {modelSpec.scenario}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Columna Izquierda: Referencia Real + 3 Checks */}
        <div className="rounded-2xl bg-white border border-[#1A1816]/12 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1A1816]">
              Referencia Real
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#045743]/10 text-[#045743] text-[10px] font-mono font-bold">
              SKU {product.code}
            </span>
          </div>

          <div className="rounded-xl overflow-hidden bg-[#F5F1E8] border border-[#1A1816]/10 aspect-square max-w-[240px] mx-auto">
            <img
              src={product.image}
              alt={`Referencia real de ${product.shortLabel}`}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="text-center space-y-0.5">
            <p className="text-sm font-bold text-[#1A1816]">
              {product.shortLabel}
            </p>
            <p className="text-xs font-mono font-semibold text-[#C84B28]">
              {formatCOP(product.price)} COP
            </p>
          </div>

          <fieldset className="space-y-2 border-t border-[#1A1816]/10 pt-3">
            <legend className="text-[11px] font-bold text-[#57534E] uppercase tracking-wide">
              Checks de Fidelidad del SKU
            </legend>
            {PRODUCT_TRUTH_CHECKS.map((label) => (
              <label
                key={label}
                className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  checks[label]
                    ? 'bg-[#045743]/10 border-[#045743]/35 text-[#045743]'
                    : 'bg-[#F5F1E8]/70 border-[#1A1816]/10 text-[#1A1816]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checks[label]}
                  onChange={() => toggleCheck(label)}
                  aria-label={label}
                  className="w-4 h-4 accent-[#045743] cursor-pointer"
                />
                <Check
                  className={`w-3.5 h-3.5 shrink-0 ${
                    checks[label] ? 'opacity-100' : 'opacity-0'
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        </div>

        {/* Columna Derecha: Resultado Generado (HTML5) + Regenerar */}
        <div className="rounded-2xl bg-[#1A1816] text-[#F5F1E8] border border-[#1A1816]/20 p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">Resultado Generado</span>
            {result?.mode === 'simulation' && (
              <span className="px-2 py-0.5 rounded-full bg-[#C49A45]/20 text-[#FDE68A] text-[10px] font-mono font-bold">
                Simulación local offline
              </span>
            )}
            {result?.mode === 'gateway' && (
              <span className="px-2 py-0.5 rounded-full bg-[#045743]/40 text-[#A7F3D0] text-[10px] font-mono font-bold">
                Gateway {result.gateway}
              </span>
            )}
          </div>

          <div className="rounded-xl overflow-hidden bg-black/50 border border-white/15 aspect-square max-w-[260px] w-full mx-auto relative">
            {result ? (
              <>
                <video
                  key={resultKey}
                  data-testid="promo-result-video"
                  aria-label="Reproductor HTML5 del resultado generado"
                  src={playable ? result.videoUrl : undefined}
                  poster={result.posterUrl || product.image}
                  controls={playable}
                  autoPlay={playable}
                  loop={playable}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                {!playable && (
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-mono text-[#FDE68A] border border-white/15 pointer-events-none">
                    Toma simulada offline · Poster fiel
                  </span>
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 gap-2">
                <Sparkles
                  className="w-6 h-6 text-[#C49A45]"
                  aria-hidden="true"
                />
                <p className="text-xs text-white/75">
                  {generating
                    ? 'Generando toma Image-to-Video con las 4 vistas del SKU...'
                    : 'Sin toma generada todavía.'}
                </p>
              </div>
            )}
          </div>

          {result && (
            <div className="text-[11px] text-white/70 space-y-1">
              <p>
                {result.mediaKind === 'video'
                  ? 'Clip HTML5 listo para reproducción en bucle.'
                  : 'Animatic local con marco real del SKU (poster fiel).'}
              </p>
              <p className="font-mono text-[10px] text-white/55">
                {result.mediaKind === 'video' ? 'Video' : 'Poster'} ·{' '}
                {result.aspectRatio} · {result.durationSec}s
                {result.nativeAudio ? ' · Audio nativo' : ''}
              </p>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-2">
            <ActionButton
              variant="secondary"
              surface="dark"
              size="md"
              fullWidth
              loading={generating}
              disabled={generating}
              onClick={() => {
                haptics.tap();
                onRegenerate();
              }}
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Regenerar toma</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              surface="dark"
              size="md"
              fullWidth
              loading={submitting}
              disabled={!allChecked || !result || !result.videoUrl || approved}
              onClick={() => void handleApprove()}
            >
              <ThumbsUp className="w-4 h-4" aria-hidden="true" />
              <span>
                {approved
                  ? 'Video aprobado y publicado en ficha'
                  : 'Aprobar y publicar video en ficha'}
              </span>
            </ActionButton>

            {!allChecked && (
              <p className="text-[10px] text-white/55 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                Marca los 3 checks para habilitar la publicación en la ficha.
              </p>
            )}
            {approved && (
              <p className="text-[10px] text-[#A7F3D0] font-semibold">
                Guardado en Dexie y publicado en la ficha del producto.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
