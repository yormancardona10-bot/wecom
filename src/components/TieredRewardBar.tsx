import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Gift,
  Plus,
  Sparkles,
  Truck,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import {
  FREE_SHIPPING_THRESHOLD,
  formatCOP,
  PRODUCTS,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { haptics } from '../utils/haptics';
import { getSmartCartAddons } from '../utils/recommender';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface TieredRewardBarProps {
  subtotal: number;
  cartProductIds: string[];
  streakCount: number;
  mysteryBoxClaimed: boolean;
  onTierCrossed: (tier: number) => void;
  onQuickAddAddon: (productId: string, variantId: string) => void;
  onOpenMysteryBox: () => void;
}

export function TieredRewardBar({
  subtotal,
  cartProductIds,
  streakCount,
  mysteryBoxClaimed,
  onTierCrossed,
  onQuickAddAddon,
  onOpenMysteryBox,
}: TieredRewardBarProps) {
  const [addonsExpanded, setAddonsExpanded] = useState(false);

  const tier1Unlocked = subtotal >= FREE_SHIPPING_THRESHOLD;
  const tier2Unlocked = subtotal >= TIER_2_EXTRA_DISCOUNT_THRESHOLD;
  const tier3BySubtotal = subtotal >= TIER_3_MYSTERY_BOX_THRESHOLD;
  const tier3Unlocked = tier3BySubtotal || streakCount >= 3;

  const prevTiersRef = useRef({
    t1: tier1Unlocked,
    t2: tier2Unlocked,
    t3: tier3BySubtotal,
  });

  useEffect(() => {
    if (tier1Unlocked) onTierCrossed(1);
    if (tier2Unlocked) onTierCrossed(2);
    if (tier3BySubtotal) onTierCrossed(3);

    const prev = prevTiersRef.current;
    if (
      (!prev.t1 && tier1Unlocked) ||
      (!prev.t2 && tier2Unlocked) ||
      (!prev.t3 && tier3BySubtotal)
    ) {
      haptics.reward();
    }
    prevTiersRef.current = {
      t1: tier1Unlocked,
      t2: tier2Unlocked,
      t3: tier3BySubtotal,
    };
  }, [tier1Unlocked, tier2Unlocked, tier3BySubtotal]);

  const progressPct = Math.min(
    100,
    Math.round((subtotal / TIER_3_MYSTERY_BOX_THRESHOLD) * 100)
  );

  let statusText = `Faltan ${formatCOP(
    FREE_SHIPPING_THRESHOLD - subtotal
  )} para Envío Gratis`;
  if (tier1Unlocked && !tier2Unlocked) {
    statusText = `Envío Gratis activo · Faltan ${formatCOP(
      TIER_2_EXTRA_DISCOUNT_THRESHOLD - subtotal
    )} para 10% Extra`;
  } else if (tier2Unlocked && subtotal < TIER_3_MYSTERY_BOX_THRESHOLD) {
    statusText = `Envío + 10% activos · Faltan ${formatCOP(
      TIER_3_MYSTERY_BOX_THRESHOLD - subtotal
    )} para Caja Misteriosa`;
  } else if (subtotal >= TIER_3_MYSTERY_BOX_THRESHOLD) {
    statusText = '¡Los 3 beneficios activos: Envío Gratis + 10% + Caja!';
  }

  const addons = useMemo(
    () => getSmartCartAddons(PRODUCTS, cartProductIds, subtotal, 4),
    [cartProductIds, subtotal]
  );

  return (
    <div className="p-3 bg-[#FFFFFF] rounded-2xl border border-[#E6E6E2] space-y-2.5">
      {/* Franja compacta de 1 línea + barra delgada + 3 hitos */}
      <div className="space-y-2">
        <p
          aria-live="polite"
          className="text-xs font-semibold text-[#1A1816] tabular-nums truncate"
          title={statusText}
        >
          {statusText}
        </p>

        <div className="h-1.5 w-full bg-[#E6E6E2] rounded-full overflow-hidden">
          <m.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="h-full bg-[#045743] rounded-full"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          <div
            className={`flex items-center gap-1 font-semibold ${
              tier1Unlocked ? 'text-[#045743]' : 'text-[#57534E]'
            }`}
          >
            {tier1Unlocked ? (
              <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
            ) : (
              <Truck className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">Envío $80k</span>
          </div>

          <div
            className={`flex items-center justify-center gap-1 font-semibold ${
              tier2Unlocked ? 'text-[#045743]' : 'text-[#57534E]'
            }`}
          >
            {tier2Unlocked ? (
              <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">10% $160k</span>
          </div>

          <div
            className={`flex items-center justify-end gap-1 font-semibold ${
              tier3Unlocked ? 'text-[#E84A27]' : 'text-[#57534E]'
            }`}
          >
            <Gift className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">Caja $250k</span>
          </div>
        </div>
      </div>

      {/* Acceso compacto a Caja Misteriosa cuando está desbloqueada */}
      {tier3Unlocked && (
        <ActionButton
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => {
            haptics.tap();
            onOpenMysteryBox();
          }}
          className="justify-between bg-[#FDECE8] border-[#E84A27]/35 text-[#E84A27] hover:bg-[#FADAD2] hover:text-[#B13D1D] rounded-xl"
        >
          <span className="inline-flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {mysteryBoxClaimed
                ? 'Caja Misteriosa abierta (ver regalo)'
                : '¡Caja Misteriosa lista! Toca para abrir'}
            </span>
          </span>
          <span>Abrir →</span>
        </ActionButton>
      )}

      {/* Divulgación progresiva: carrusel de add-ons < $50.000 oculto por defecto */}
      {subtotal < TIER_3_MYSTERY_BOX_THRESHOLD && addons.length > 0 && (
        <div className="pt-1 border-t border-[#E6E6E2]">
          <button
            type="button"
            aria-expanded={addonsExpanded}
            onClick={() => {
              haptics.tick();
              setAddonsExpanded((prev) => !prev);
            }}
            className="w-full min-h-[34px] flex items-center justify-between gap-2 text-[11px] font-semibold text-[#045743] hover:text-[#1A1816] transition-colors cursor-pointer rounded-md px-1 focus-visible:outline-2 focus-visible:outline-[#1A1816]"
          >
            <span>+ Completar envío gratis / ver recomendados</span>
            {addonsExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>

          <AnimatePresence initial={false}>
            {addonsExpanded && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="pt-2 space-y-2">
                  <p className="text-[11px] text-[#57534E]">
                    Completa tu hito en 1 clic (&lt; $50.000 COP):
                  </p>
                  <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                    {addons.map((addon) => {
                      const firstVar = addon.variants[0];
                      if (!firstVar) return null;
                      return (
                        <ActionButton
                          key={addon.id}
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            haptics.tap();
                            onQuickAddAddon(addon.id, firstVar.id);
                          }}
                          className="shrink-0 min-h-[48px] px-3 py-1.5 rounded-xl bg-[#F8F9FA] hover:bg-[#FFFFFF] border-[#E6E6E2] text-left justify-start"
                        >
                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#FFFFFF] border border-[#E6E6E2] shrink-0">
                            <ResilientImage
                              src={addon.image}
                              alt={addon.shortLabel}
                              fallbackTitle={addon.shortLabel}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-[#1A1816] truncate max-w-[92px]">
                              {addon.shortLabel}
                            </p>
                            <p className="text-[11px] font-semibold text-[#045743] tabular-nums">
                              {formatCOP(addon.price)}
                            </p>
                          </div>
                          <Plus
                            className="w-3.5 h-3.5 text-[#1A1816] shrink-0"
                            aria-hidden="true"
                          />
                        </ActionButton>
                      );
                    })}
                  </div>
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
