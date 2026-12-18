import { lazy, Suspense, useRef, useState } from 'react';
import { Gift, RotateCcw, Sparkles, Tag, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { fireEditorialConfetti } from '../hooks/useGamificationStore';
import { trackEvent } from '../utils/analytics';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { ActionButton } from './ui/ActionButton';
import { KineticRewardButton } from './ui/KineticRewardButton';

const MysteryBox3D = lazy(() =>
  import('./games3d/MysteryBox3D').then((m) => ({ default: m.MysteryBox3D }))
);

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
  const [opened, setOpened] = useState(alreadyClaimed);
  const [sealTaps, setSealTaps] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const sealTapsRef = useRef(0);
  const claimedOnceRef = useRef(alreadyClaimed);

  useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const giftLabel =
    claimedGiftName || 'Set Portacables en Cuero + Cupón MYSTERY35';

  const triggerReveal = () => {
    if (opened) return;
    setOpened(true);
    haptics.reward();
    soundFx.playReward();
    fireEditorialConfetti();
    if (!claimedOnceRef.current) {
      claimedOnceRef.current = true;
      onClaimBox(giftLabel, 'MYSTERY35');
      trackEvent({
        type: 'game_played',
        meta: JSON.stringify({
          game: 'mystery_box_3d',
          prize: giftLabel,
          coupon: 'MYSTERY35',
        }),
      });
    }
  };

  const handleBoxTap = () => {
    if (opened) return;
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

  const handleReplay = () => {
    haptics.tick();
    sealTapsRef.current = 0;
    setSealTaps(0);
    setOpened(false);
    setReplayKey((k) => k + 1);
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
        className="w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden bg-[#F5F1E8] border border-[#1A1816]/15 rounded-3xl text-center text-[#1A1816] shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-[#1A1816]/10">
          <span
            id="mystery-box-title"
            className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#045743]"
          >
            Caja Misteriosa 3D · Edición WECOM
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
          <Suspense
            fallback={
              <div className="h-[260px] sm:h-[300px] w-full rounded-2xl border border-[#1A1816]/15 bg-[#EAE3D5]/60 flex items-center justify-center text-xs text-[#57534E]">
                Cargando escena 3D...
              </div>
            }
          >
            <MysteryBox3D
              key={replayKey}
              taps={sealTaps}
              opened={opened}
              onTapBox={handleBoxTap}
            />
          </Suspense>

          {!opened ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-xs text-[#57534E]">
                  Toca la caja 3 veces (Sello: {sealTaps}/3 toques) o ábrela directamente para revelar tu regalo.
                </p>
                <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                  {[1, 2, 3].map((step) => (
                    <span
                      key={step}
                      className={`h-1.5 w-8 rounded-full transition-colors ${
                        sealTaps >= step ? 'bg-[#C49A45]' : 'bg-[#1A1816]/12'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <KineticRewardButton
                  variant="terracotta"
                  fullWidth
                  readyPulse
                  onClick={handleBoxTap}
                  aria-label="Tocar para romper el sello de la Caja Misteriosa"
                >
                  Romper sello ({sealTaps}/3)
                </KineticRewardButton>
                <ActionButton
                  variant="secondary"
                  size="md"
                  fullWidth
                  onClick={triggerReveal}
                >
                  <Gift className="w-4 h-4" aria-hidden="true" />
                  Abrir Caja Misteriosa
                </ActionButton>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-white border border-[#C49A45]/40 space-y-3 text-left">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#C49A45]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Rareza: Edición Dorada
                </span>
                <span className="text-[11px] font-mono text-[#045743] font-semibold">
                  MYSTERY35
                </span>
              </div>
              <p className="text-sm font-bold text-[#1A1816]">{giftLabel}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <ActionButton
                  variant="secondary"
                  size="md"
                  onClick={handleReplay}
                  className="sm:w-auto shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Repetir 3D
                </ActionButton>
                <KineticRewardButton
                  variant="forest"
                  fullWidth
                  readyPulse
                  onClick={() => {
                    soundFx.playReward();
                    haptics.success();
                    onApplyCoupon('MYSTERY35');
                    onClose();
                  }}
                >
                  <Tag className="w-4 h-4" aria-hidden="true" />
                  Aplicar en mi bolsa ahora
                </KineticRewardButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
