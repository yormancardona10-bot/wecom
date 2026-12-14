import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Coins,
  Gift,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import { COUPONS } from '../data/catalog';
import { fireEditorialConfetti } from '../hooks/useGamificationStore';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { ActionButton } from './ui/ActionButton';

export interface WheelSlice {
  id: string;
  shortLabel: string;
  title: string;
  description: string;
  couponCode: string | null;
  bonusPoints: number;
  fill: string;
  textColor: string;
  icon: 'tag' | 'coins' | 'truck' | 'gift';
}

export const WHEEL_SLICES: WheelSlice[] = [
  {
    id: 'veloza25',
    shortLabel: '25% OFF',
    title: '25% Extra Directo',
    description: 'Aplica en toda la tienda sin monto mínimo hoy.',
    couponCode: 'VELOZA25',
    bonusPoints: 20,
    fill: '#C84B28',
    textColor: '#F5F1E8',
    icon: 'tag',
  },
  {
    id: 'pts60',
    shortLabel: '+60 PTS',
    title: '+60 Puntos Club Veloza',
    description: 'Se suman de inmediato a tu nivel de coleccionista.',
    couponCode: null,
    bonusPoints: 60,
    fill: '#EAE3D5',
    textColor: '#1A1816',
    icon: 'coins',
  },
  {
    id: 'envio',
    shortLabel: 'ENVÍO $0',
    title: 'Envío Nacional Gratis',
    description: 'Despacho sin costo a cualquier ciudad de Colombia.',
    couponCode: 'ENVIOGRATIS',
    bonusPoints: 15,
    fill: '#2F5E4E',
    textColor: '#F5F1E8',
    icon: 'truck',
  },
  {
    id: 'wecom30',
    shortLabel: '30% OFF',
    title: '30% Extra Editorial',
    description: 'Válido en compras desde $60.000 COP.',
    couponCode: 'WECOM30',
    bonusPoints: 25,
    fill: '#1A1816',
    textColor: '#F5F1E8',
    icon: 'tag',
  },
  {
    id: 'pts100',
    shortLabel: '+100 PTS',
    title: '+100 Puntos Dorados',
    description: 'Impulso rápido hacia tu Caja Misteriosa.',
    couponCode: null,
    bonusPoints: 100,
    fill: '#C49A45',
    textColor: '#1A1816',
    icon: 'coins',
  },
  {
    id: 'veloza35',
    shortLabel: '35% VIP',
    title: '35% Descuento VIP',
    description: 'Aplica en pedidos desde $50.000 COP.',
    couponCode: 'VELOZA35',
    bonusPoints: 30,
    fill: '#F5F1E8',
    textColor: '#1A1816',
    icon: 'gift',
  },
];

interface EditorialWheelProps {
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

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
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

export function EditorialWheel({
  hasSpunToday,
  lastWheelPrize,
  onCompleteSpin,
  onApplyCoupon,
  onOpenMyPrizes,
  onNavigateAlternativeGame,
}: EditorialWheelProps) {
  const reducedMotion = useMemo(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [pointerKick, setPointerKick] = useState(false);
  const [countdown, setCountdown] = useState(formatCountdownToMidnight);
  const [wonSlice, setWonSlice] = useState<WheelSlice | null>(() => {
    if (!hasSpunToday || !lastWheelPrize) return null;
    return (
      WHEEL_SLICES.find(
        (s) => s.couponCode === lastWheelPrize || s.title === lastWheelPrize
      ) ?? WHEEL_SLICES[0]
    );
  });

  const rafRef = useRef<number | null>(null);
  const pointerTimeoutRef = useRef<number | null>(null);
  const rotationRef = useRef(0);

  useEffect(() => {
    if (!hasSpunToday) return;
    const timer = window.setInterval(() => {
      setCountdown(formatCountdownToMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasSpunToday]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (pointerTimeoutRef.current !== null) {
        window.clearTimeout(pointerTimeoutRef.current);
      }
    };
  }, []);

  const triggerPinFeedback = () => {
    haptics.tick();
    soundFx.playWheelPin();
    setPointerKick(true);
    if (pointerTimeoutRef.current !== null) {
      window.clearTimeout(pointerTimeoutRef.current);
    }
    pointerTimeoutRef.current = window.setTimeout(() => {
      setPointerKick(false);
    }, 75);
  };

  const handleSpin = () => {
    if (spinning || hasSpunToday) return;

    haptics.tap();
    const sliceAngle = 360 / WHEEL_SLICES.length;
    const winningIdx = Math.floor(Math.random() * WHEEL_SLICES.length);
    const chosen = WHEEL_SLICES[winningIdx];

    // El puntero está a las 12 en punto (0°). Para centrar winningIdx bajo 0°,
    // rotamos hasta (360 - (winningIdx + 0.5) * sliceAngle).
    const sliceCenter = (winningIdx + 0.5) * sliceAngle;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.42);
    const targetMod = (360 - sliceCenter + jitter + 360) % 360;
    const startRot = rotationRef.current;
    const currentMod = ((startRot % 360) + 360) % 360;
    const deltaMod = (targetMod - currentMod + 360) % 360;
    const extraTurns = 6 * 360;
    const totalTargetRot = startRot + extraTurns + deltaMod;

    if (reducedMotion) {
      rotationRef.current = totalTargetRot;
      setRotationDeg(totalTargetRot);
      setWonSlice(chosen);
      haptics.reward();
      soundFx.playReward();
      onCompleteSpin(chosen.bonusPoints, chosen.couponCode, chosen.title);
      return;
    }

    setSpinning(true);
    setWonSlice(null);

    const durationMs = 4200;
    const startTime = performance.now();
    let lastSliceIndex = Math.floor(startRot / sliceAngle);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Desaceleración física suave (quintic ease-out)
      const eased = 1 - Math.pow(1 - progress, 5);
      const currentRot = startRot + (totalTargetRot - startRot) * eased;

      rotationRef.current = currentRot;
      setRotationDeg(currentRot);

      const currentSliceIndex = Math.floor(currentRot / sliceAngle);
      if (currentSliceIndex !== lastSliceIndex) {
        lastSliceIndex = currentSliceIndex;
        triggerPinFeedback();
      }

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        setSpinning(false);
        setWonSlice(chosen);
        haptics.reward();
        soundFx.playReward();
        fireEditorialConfetti();
        onCompleteSpin(chosen.bonusPoints, chosen.couponCode, chosen.title);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  };

  const sliceAngle = 360 / WHEEL_SLICES.length;

  return (
    <div className="space-y-4">
      <div className="relative flex flex-col items-center justify-center py-2">
        {/* Puntero superior con micro-rebote físico al cruzar cada gajo */}
        <div
          aria-hidden="true"
          className={`relative z-20 -mb-3 transition-transform duration-75 ${
            pointerKick ? '-rotate-12 scale-105' : 'rotate-0 scale-100'
          }`}
        >
          <svg width="28" height="32" viewBox="0 0 28 32" fill="none">
            <path
              d="M14 31L3 7C2.2 5.2 3.5 3 5.5 3H22.5C24.5 3 25.8 5.2 25 7L14 31Z"
              fill="#C84B28"
              stroke="#1A1816"
              strokeWidth="1.5"
            />
            <circle cx="14" cy="9" r="3" fill="#F5F1E8" />
          </svg>
        </div>

        {/* Rueda SVG Editorial 1px */}
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-full border border-[#1C1917]/20 bg-[#ECE6DA] p-2 shadow-lg">
          <svg
            viewBox="0 0 240 240"
            className="w-full h-full overflow-visible"
            style={{
              transform: `rotate(${rotationDeg.toFixed(2)}deg)`,
            }}
            role="img"
            aria-label="Ruleta editorial WECOM Veloza de 6 premios"
          >
            <circle
              cx="120"
              cy="120"
              r="116"
              fill="#F5F1E8"
              stroke="#1C1917"
              strokeOpacity="0.2"
              strokeWidth="1"
            />
            {WHEEL_SLICES.map((slice, idx) => {
              const startAngle = idx * sliceAngle;
              const endAngle = (idx + 1) * sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const labelPos = polarToCartesian(120, 120, 74, midAngle);
              const keepUpright =
                midAngle > 90 && midAngle < 270 ? midAngle + 180 : midAngle;

              return (
                <g key={slice.id}>
                  <path
                    d={buildWedgePath(120, 120, 114, startAngle, endAngle)}
                    fill={slice.fill}
                    stroke="#1C1917"
                    strokeOpacity="0.22"
                    strokeWidth="1"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    fill={slice.textColor}
                    fontSize="10.5"
                    fontWeight="800"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${keepUpright}, ${labelPos.x}, ${labelPos.y})`}
                  >
                    {slice.shortLabel}
                  </text>
                </g>
              );
            })}
            {/* Centro metálico editorial */}
            <circle
              cx="120"
              cy="120"
              r="22"
              fill="#F5F1E8"
              stroke="#1C1917"
              strokeWidth="1.25"
            />
            <text
              x="120"
              y="120"
              fill="#1A1816"
              fontSize="8.5"
              fontWeight="800"
              fontFamily="JetBrains Mono, monospace"
              textAnchor="middle"
              dominantBaseline="central"
            >
              VELOZA
            </text>
          </svg>
        </div>
      </div>

      {/* Estado posterior al giro o botón de giro */}
      {wonSlice ? (
        <div className="p-4 rounded-2xl bg-white border border-[#1C1917]/15 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-bold text-[#2F5E4E]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Premio revelado (+{wonSlice.bonusPoints} pts)</span>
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
          onClick={handleSpin}
        >
          {spinning ? 'Girando ruleta...' : 'Girar Ruleta Gratis'}
        </ActionButton>
      )}

      {/* Cuenta regresiva diaria y sugerencia de otro juego */}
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
            <span>Jugar Atrapa Cupones →</span>
          </ActionButton>
        </div>
      )}
    </div>
  );
}
