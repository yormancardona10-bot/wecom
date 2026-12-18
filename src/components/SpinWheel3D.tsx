import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Coins, Gift, Sparkles, Tag } from 'lucide-react';
import { COUPONS } from '../data/catalog';
import { WHEEL_SLICES, type WheelSlice } from '../data/wheelSlices';
import { fireEditorialConfetti } from '../hooks/useGamificationStore';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import {
  probeWebGLCapabilities,
  useReducedMotionPreference,
} from '../utils/webglSupport';
import { EditorialWheel } from './EditorialWheel';
import { ActionButton } from './ui/ActionButton';

const SpinWheel3DCanvas = lazy(() => import('./three/SpinWheel3DCanvas'));

export interface SpinWheel3DProps {
  hasSpunToday: boolean;
  lastWheelPrize: string | null;
  onCompleteSpin: (
    bonusPoints: number,
    prizeCode: string | null,
    prizeLabel: string
  ) => void;
  onApplyCoupon: (code: string) => void;
  onOpenMyPrizes: () => void;
  onNavigateAlternativeGame: () => void;
}

function formatCountdownToMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(
    0,
    Math.floor((midnight.getTime() - now.getTime()) / 1000)
  );
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export function SpinWheel3D({
  hasSpunToday,
  lastWheelPrize,
  onCompleteSpin,
  onApplyCoupon,
  onOpenMyPrizes,
  onNavigateAlternativeGame,
}: SpinWheel3DProps) {
  const reducedMotion = useReducedMotionPreference();
  const webgl = useMemo(() => probeWebGLCapabilities(), []);
  const use3D = webgl.supported && !reducedMotion;

  const [spinTriggerId, setSpinTriggerId] = useState(0);
  const [targetSliceIndex, setTargetSliceIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5.0);
  const [countdown, setCountdown] = useState(formatCountdownToMidnight);
  const [wonSliceIndex, setWonSliceIndex] = useState<number | null>(() => {
    if (!hasSpunToday || !lastWheelPrize) return null;
    const idx = WHEEL_SLICES.findIndex(
      (s) => s.couponCode === lastWheelPrize || s.title === lastWheelPrize
    );
    return idx >= 0 ? idx : 0;
  });

  const pendingSliceIndexRef = useRef<number>(0);

  useEffect(() => {
    if (!hasSpunToday) return;
    const timer = window.setInterval(() => {
      setCountdown(formatCountdownToMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasSpunToday]);

  const wonSlice: WheelSlice | null =
    wonSliceIndex !== null ? WHEEL_SLICES[wonSliceIndex] ?? null : null;

  const start3DSpin = () => {
    if (spinning || hasSpunToday) return;
    haptics.tap();
    const chosenIdx = Math.floor(Math.random() * WHEEL_SLICES.length);
    pendingSliceIndexRef.current = chosenIdx;
    setTargetSliceIndex(chosenIdx);
    setWonSliceIndex(null);
    setSecondsLeft(5.0);
    setSpinning(true);
    setSpinTriggerId((n) => n + 1);
  };

  const handle3DSpinEnd = () => {
    const idx = pendingSliceIndexRef.current;
    const chosen = WHEEL_SLICES[idx] ?? WHEEL_SLICES[0];
    setSpinning(false);
    setWonSliceIndex(idx);
    haptics.reward();
    soundFx.playReward();
    fireEditorialConfetti();
    onCompleteSpin(chosen.bonusPoints, chosen.couponCode, chosen.title);
  };

  const fallback2DNode = (
    <EditorialWheel
      hasSpunToday={hasSpunToday}
      lastWheelPrize={lastWheelPrize}
      onCompleteSpin={onCompleteSpin}
      onApplyCoupon={onApplyCoupon}
      onOpenMyPrizes={onOpenMyPrizes}
      onNavigateAlternativeGame={onNavigateAlternativeGame}
    />
  );

  if (!use3D) {
    return fallback2DNode;
  }

  return (
    <div className="space-y-3.5">
      <Suspense
        fallback={
          <div className="h-[320px] sm:h-[380px] rounded-2xl border border-[#1C1917]/15 bg-[#1A1816] text-[#F5F1E8] flex flex-col items-center justify-center gap-2 text-center p-4">
            <span className="font-mono text-xs uppercase tracking-wider text-[#C49A45]">
              Cargando escenario 3D...
            </span>
            <span className="text-xs text-[#F5F1E8]/70">
              Preparando Gira &amp; Gana de WECOM · Veloza
            </span>
          </div>
        }
      >
        <SpinWheel3DCanvas
          spinTriggerId={spinTriggerId}
          targetSliceIndex={targetSliceIndex}
          isSpinning={spinning}
          wonSliceIndex={wonSliceIndex}
          hasSpunToday={hasSpunToday}
          onPinCross={() => {
            haptics.tick();
            soundFx.playWheelPin();
          }}
          onCountdownUpdate={(sec) => setSecondsLeft(sec)}
          onSpinEnd={handle3DSpinEnd}
          onRequestSpin={start3DSpin}
          fallback2d={fallback2DNode}
          overlay={
            <div className="w-full h-full flex flex-col justify-between p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-black/55 text-[#F5F1E8] border border-white/15">
                  Gira &amp; Gana 3D
                </span>
                <span
                  aria-live="polite"
                  className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-md bg-black/60 text-[#FDBA74] border border-white/15 tabular-nums"
                >
                  {spinning
                    ? `Deteniendo en ${secondsLeft.toFixed(1)}s`
                    : wonSlice
                      ? '¡Premio!'
                      : 'Desliza la ruleta o pulsa girar'}
                </span>
              </div>
            </div>
          }
        />
      </Suspense>

      {wonSlice ? (
        <div className="p-4 rounded-2xl bg-white border border-[#1C1917]/15 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-bold text-[#2F5E4E]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>¡Premio revelado! (+{wonSlice.bonusPoints} pts)</span>
              </span>
              <h3 className="text-base font-bold text-[#1A1816]">
                {wonSlice.title}
              </h3>
              <p className="text-xs text-[#57534E]">
                {wonSlice.couponCode && COUPONS[wonSlice.couponCode]
                  ? COUPONS[wonSlice.couponCode].description
                  : wonSlice.description}
              </p>
            </div>
            {wonSlice.couponCode ? (
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#1C1917]/15 text-[#C84B28] shrink-0">
                {wonSlice.couponCode}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#1C1917]/15 text-[#1A1816] shrink-0">
                <Coins className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                +{wonSlice.bonusPoints} pts
              </span>
            )}
          </div>

          {wonSlice.couponCode ? (
            <ActionButton
              variant="primary"
              size="md"
              fullWidth
              onClick={() => {
                haptics.tap();
                onApplyCoupon(wonSlice.couponCode!);
              }}
            >
              <Tag className="w-4 h-4" aria-hidden="true" />
              <span>Aplicar en mi bolsa ahora</span>
            </ActionButton>
          ) : (
            <ActionButton
              variant="primary"
              size="md"
              fullWidth
              onClick={() => {
                haptics.tap();
                onOpenMyPrizes();
              }}
            >
              <Gift className="w-4 h-4" aria-hidden="true" />
              <span>Guardar en Mis Premios</span>
            </ActionButton>
          )}
        </div>
      ) : (
        <ActionButton
          variant="primary"
          size="md"
          fullWidth
          loading={spinning}
          disabled={spinning || hasSpunToday}
          onClick={start3DSpin}
        >
          {spinning
            ? `Girando ruleta (${secondsLeft.toFixed(1)}s)...`
            : 'Girar Ruleta'}
        </ActionButton>
      )}

      {hasSpunToday && !spinning && (
        <div className="p-3 rounded-xl bg-[#ECE6DA]/70 border border-[#1C1917]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-mono text-[#57534E] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>Próximo giro gratis en {countdown}</span>
          </span>
          <ActionButton
            variant="ghost"
            size="sm"
            onClick={onNavigateAlternativeGame}
          >
            <span>Jugar Atrapa Cupones 3D →</span>
          </ActionButton>
        </div>
      )}
    </div>
  );
}
