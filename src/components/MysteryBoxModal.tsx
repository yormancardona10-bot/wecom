import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Sparkles, Tag, X } from 'lucide-react';
import { m } from 'motion/react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { fireEditorialConfetti } from '../hooks/useGamificationStore';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import {
  probeWebGLCapabilities,
  useReducedMotionPreference,
} from '../utils/webglSupport';
import type { MysteryRarity } from './three/MysteryBox3DCanvas';
import { ActionButton } from './ui/ActionButton';

const MysteryBox3DCanvas = lazy(() => import('./three/MysteryBox3DCanvas'));

interface MysteryBoxModalProps {
  isOpen: boolean;
  alreadyClaimed: boolean;
  claimedGiftName: string | null;
  onClose: () => void;
  onClaimBox: (giftName: string, bonusCoupon: string) => void;
  onApplyCoupon: (code: string) => void;
}

export function MysteryBoxModal({
  isOpen,
  alreadyClaimed,
  claimedGiftName,
  onClose,
  onClaimBox,
  onApplyCoupon,
}: MysteryBoxModalProps) {
  const reducedMotion = useReducedMotionPreference();
  const webgl = useMemo(() => probeWebGLCapabilities(), []);
  const use3D = webgl.supported && !reducedMotion;

  const [boxState, setBoxState] = useState<'idle' | 'shaking' | 'revealed'>(
    alreadyClaimed ? 'revealed' : 'idle'
  );
  const [sealTaps, setSealTaps] = useState(0);
  const sealTapsRef = useRef(0);
  const revealTimerRef = useRef<number | null>(null);
  const rarity: MysteryRarity = 'Edición Dorada';

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    return () => {
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
    };
  }, []);

  if (!isOpen) return null;

  const giftLabel =
    claimedGiftName || 'Set Portacables en Cuero + Cupón MYSTERY35';

  const triggerReveal = () => {
    if (boxState !== 'idle') return;
    setBoxState('shaking');
    haptics.tap();
    soundFx.playBoxBreak(3);
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setBoxState('revealed');
      haptics.reward();
      soundFx.playReward();
      fireEditorialConfetti();
      onClaimBox(giftLabel, 'MYSTERY35');
    }, 850);
  };

  const handleBoxTap = () => {
    if (boxState !== 'idle') return;
    if (sealTapsRef.current >= 3) return;
    const nextTaps = sealTapsRef.current + 1;
    sealTapsRef.current = nextTaps;
    setSealTaps(nextTaps);
    if (nextTaps < 3) {
      haptics.tick();
      soundFx.playBoxBreak(nextTaps);
      return;
    }
    triggerReveal();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mystery-box-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden bg-[#F5F1E8] border border-[#1C1917]/15 rounded-3xl text-center text-[#1A1816] shadow-2xl"
      >
        <div className="px-6 pt-5 pb-3 flex items-center justify-between border-b border-[#1C1917]/10">
          <span
            id="mystery-box-title"
            className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2F5E4E]"
          >
            Caja Misteriosa · Edición WECOM
          </span>
          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar Caja Misteriosa"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        <div
          data-lenis-prevent
          className="overflow-y-auto p-6 space-y-5"
        >
        <div className="py-1 flex flex-col items-center gap-4">
          {/* Caja editorial 3D con lazo dorado o respaldo 2D */}
          {(() => {
            const box2DFallback = (
              <div className="relative">
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleBoxTap}
                  aria-label={
                    boxState === 'revealed'
                      ? 'Caja Misteriosa abierta'
                      : 'Tocar para romper el sello de la Caja Misteriosa'
                  }
                  animate={
                    boxState === 'shaking'
                      ? { rotate: [-5, 6, -6, 5, 0], scale: [1, 1.08, 1.08, 1] }
                      : boxState === 'revealed'
                        ? { scale: [0.95, 1.05, 1] }
                        : { y: [0, -3, 0] }
                  }
                  transition={{
                    duration: boxState === 'shaking' ? 0.65 : 2,
                    repeat: boxState === 'idle' ? Infinity : 0,
                  }}
                  className={`relative w-28 h-28 rounded-3xl border border-[#1C1917]/20 flex items-center justify-center shadow-lg cursor-pointer overflow-hidden ${
                    boxState === 'revealed'
                      ? 'bg-[#2F5E4E] text-[#F5F1E8]'
                      : 'bg-[#C84B28] text-[#F5F1E8]'
                  }`}
                >
                  {boxState !== 'revealed' && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-[#F5F1E8]/60"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#F5F1E8]/60"
                      />
                    </>
                  )}
                  {boxState === 'revealed' ? (
                    <Sparkles className="w-10 h-10" aria-hidden="true" />
                  ) : (
                    <Gift className="w-10 h-10 relative z-10" aria-hidden="true" />
                  )}
                </m.button>

                {boxState === 'idle' && (
                  <span className="mt-2 inline-block font-mono text-[11px] font-semibold text-[#57534E] tabular-nums">
                    Sello: {sealTaps}/3 toques
                  </span>
                )}
              </div>
            );

            if (!use3D) return box2DFallback;

            return (
              <div className="w-full space-y-2">
                <Suspense fallback={box2DFallback}>
                  <MysteryBox3DCanvas
                    boxState={boxState}
                    sealTaps={sealTaps}
                    rarity={rarity}
                    onTapBox={handleBoxTap}
                    fallback2d={box2DFallback}
                    overlay={
                      <div className="p-3 flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-black/55 text-[#F5F1E8] border border-white/15">
                          Caja 3D · {rarity}
                        </span>
                        {boxState === 'idle' && (
                          <span className="font-mono text-[10px] font-bold px-2.5 py-1 rounded-md bg-black/60 text-[#FDBA74] border border-white/15">
                            Sello: {sealTaps}/3 toques
                          </span>
                        )}
                      </div>
                    }
                  />
                </Suspense>
              </div>
            );
          })()}

          {boxState !== 'revealed' ? (
            <div className="space-y-3 w-full">
              <div className="space-y-1">
                <h2 className="text-xl font-bold">Tu Caja Misteriosa está lista</h2>
                <p className="text-xs text-[#57534E] max-w-[34ch] mx-auto">
                  Toca la caja 3 veces para romper el sello o pulsa el botón para abrirla ahora.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono text-[#57534E]">
                <span className="px-2 py-1.5 rounded-lg bg-white border border-[#1C1917]/10">
                  Hasta 35% OFF
                </span>
                <span className="px-2 py-1.5 rounded-lg bg-white border border-[#1C1917]/10">
                  Envío Gratis
                </span>
                <span className="px-2 py-1.5 rounded-lg bg-white border border-[#1C1917]/10">
                  +60 Pts Bonus
                </span>
              </div>

              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={triggerReveal}
                disabled={boxState === 'shaking'}
                loading={boxState === 'shaking'}
              >
                {boxState === 'shaking'
                  ? 'Rompiendo sello...'
                  : 'Abrir Caja Misteriosa'}
              </ActionButton>
            </div>
          ) : (
            <div className="space-y-3 w-full">
              <div className="p-4 bg-white rounded-2xl border border-[#1C1917]/15 space-y-1.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8F6B1E]">
                  Rareza: Edición Dorada
                </p>
                <p className="text-xs font-bold text-[#2F5E4E] pt-1">
                  ¡Regalo incluido en tu pedido ($0) + 60 pts!
                </p>
                <p className="text-sm font-bold text-[#1A1816]">{giftLabel}</p>
                <p className="font-mono text-xs text-[#C84B28] font-bold pt-0.5">
                  Código VIP: MYSTERY35
                </p>
              </div>

              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  haptics.tap();
                  onApplyCoupon('MYSTERY35');
                  onClose();
                }}
              >
                <Tag className="w-4 h-4" aria-hidden="true" />
                <span>Aplicar en mi bolsa</span>
              </ActionButton>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
