import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { m, useReducedMotion } from 'motion/react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Disc,
  Flame,
  Gift,
  HelpCircle,
  Lock,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { COUPONS, formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { haptics } from '../utils/haptics';
import { sanitizePlainText } from '../utils/securitySanitizer';
import {
  isSfxEnabled,
  soundFx,
  subscribeSfx,
  toggleSfxEnabled,
} from '../utils/soundFx';
import { tabSyncBus } from '../utils/tabSyncBus';
import { DailyStreakWidget } from './DailyStreakWidget';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';
import { KineticRewardButton } from './ui/KineticRewardButton';

const SpinWheel3D = lazy(() =>
  import('./games3d/SpinWheel3D').then((m) => ({ default: m.SpinWheel3D }))
);
const CouponCatch3D = lazy(() =>
  import('./games3d/CouponCatch3D').then((m) => ({ default: m.CouponCatch3D }))
);
const ScratchCard3D = lazy(() =>
  import('./games3d/ScratchCard3D').then((m) => ({ default: m.ScratchCard3D }))
);

export type HubTab = 'wheel' | 'flash' | 'scratch' | 'streak' | 'prizes';

interface GamificationHubModalProps {
  isOpen: boolean;
  points: number;
  streakCount: number;
  hasCheckedInToday: boolean;
  hasScratchedToday: boolean;
  lastScratchPrize: string | null;
  hasPlayedFlashToday: boolean;
  hasSpunWheelToday?: boolean;
  lastWheelPrize?: string | null;
  catchBestScore?: number;
  cartSubtotal?: number;
  unlockedCoupons: string[];
  activeCouponCode: string | null;
  onClose: () => void;
  onClaimCheckIn: () => {
    ok: boolean;
    earnedPoints: number;
    unlockedCoupon: string | null;
    newStreak: number;
  };
  onCompleteScratch: (code: string, bonusPoints: number) => void;
  onFinishFlashGame: (score: number, prizeCode: string | null) => void;
  onCompleteWheelSpin?: (
    bonusPoints: number,
    prizeCode: string | null,
    prizeLabel: string
  ) => void;
  onApplyCoupon: (code: string) => void;
}

const HUB_TABS: Array<{
  id: HubTab;
  label: string;
  srSuffix?: string;
  Icon: typeof Disc;
}> = [
  { id: 'wheel', label: 'Gira & Gana', Icon: Disc },
  { id: 'flash', label: 'Atrapa Cupones', srSuffix: ' 3D', Icon: Zap },
  { id: 'scratch', label: 'Raspa y Gana', srSuffix: ' 3D', Icon: Sparkles },
  { id: 'streak', label: 'Racha 7 Días', Icon: Flame },
  { id: 'prizes', label: 'Mis Premios', Icon: Tag },
];

const GAME_RULES_COPY: Record<
  Exclude<HubTab, 'prizes'>,
  { step1: string; step2: string; step3: string; detail: string }
> = {
  wheel: {
    step1: '1. Gira gratis hoy',
    step2: '2. Desbloquea puntos o %',
    step3: '3. Aplica en tu bolsa',
    detail:
      'Tienes 1 giro gratuito cada día. El premio cae al instante en tu billetera de Mis Premios y puedes aplicarlo con un clic.',
  },
  flash: {
    step1: '1. Atrapa por 25s',
    step2: '2. Suma combos x2',
    step3: '3. Canjea tu código',
    detail:
      'Mueve la canasta con el ratón, dedo o flechas. Alcanza 60 puntos o más en una partida para desbloquear el cupón FLASH25.',
  },
  scratch: {
    step1: '1. Raspa la lámina',
    step2: '2. Revela tu código',
    step3: '3. Úsalo al pagar',
    detail:
      'Desliza sobre la tarjeta metálica hasta revelar el 55% (o usa el botón accesible debajo) para sumar +40 pts y un cupón diario.',
  },
  streak: {
    step1: '1. Entra cada día',
    step2: '2. Avanza los 7 hitos',
    step3: '3. Gana premios VIP',
    detail:
      'Reclama tu recompensa diaria. Al llegar al Día 3 recibes RACHA15, en el Día 5 Envío Gratis y en el Día 7 el bono RACHA30 + Caja Misteriosa.',
  },
};

const BUYER_TIERS = [
  { id: 'explorer', title: 'Explorador', threshold: 0 },
  { id: 'curator', title: 'Curador Editorial', threshold: 200 },
  { id: 'collector', title: 'Coleccionista WECOM', threshold: 500 },
] as const;

function resolveBuyerRank(points: number): {
  title: string;
  nextTitle: string | null;
  progressPct: number;
  pointsToNext: number;
  levelIndex: number;
} {
  if (points >= 500) {
    return {
      title: 'Coleccionista WECOM',
      nextTitle: null,
      progressPct: 100,
      pointsToNext: 0,
      levelIndex: 2,
    };
  }
  if (points >= 200) {
    return {
      title: 'Curador Editorial',
      nextTitle: 'Coleccionista WECOM',
      progressPct: Math.min(
        100,
        Math.round(50 + ((points - 200) / 300) * 50)
      ),
      pointsToNext: 500 - points,
      levelIndex: 1,
    };
  }
  return {
    title: 'Explorador',
    nextTitle: 'Curador Editorial',
    progressPct: Math.min(50, Math.round((points / 200) * 50)),
    pointsToNext: 200 - points,
    levelIndex: 0,
  };
}

type PrizesSubTab = 'available' | 'locked' | 'applied';

interface CouponOriginMeta {
  origin: string;
  targetTab?: Exclude<HubTab, 'prizes'>;
  unlockHint: string;
}

const COUPON_ORIGIN_META: Record<string, CouponOriginMeta> = {
  WECOM30: {
    origin: 'Bienvenida Club WECOM',
    unlockHint: 'Activo desde el primer día en tu billetera Club WECOM.',
  },
  VELOZA20: {
    origin: 'Gira & Gana',
    targetTab: 'wheel',
    unlockHint: 'Gira la ruleta diaria 3D para desbloquearlo.',
  },
  SCRATCH10: {
    origin: 'Raspa y Gana 3D',
    targetTab: 'scratch',
    unlockHint: 'Raspa la tarjeta metálica 3D al 55%.',
  },
  SCRATCH15: {
    origin: 'Raspa y Gana 3D',
    targetTab: 'scratch',
    unlockHint: 'Raspa la tarjeta metálica 3D al 55%.',
  },
  WECOM25: {
    origin: 'Raspa y Gana 3D',
    targetTab: 'scratch',
    unlockHint: 'Revela la tarjeta privilegiada en Raspa y Gana 3D.',
  },
  FLASH25: {
    origin: 'Atrapa Cupones 3D',
    targetTab: 'flash',
    unlockHint: 'Supera 60 pts atrapando cupones en 25s.',
  },
  RACHA15: {
    origin: 'Racha 7 Días',
    targetTab: 'streak',
    unlockHint: 'Alcanza el Día 3 consecutivo cuidando a tu compañero 3D.',
  },
  ENVIOGRATIS: {
    origin: 'Racha 7 Días',
    targetTab: 'streak',
    unlockHint: 'Alcanza el Día 5 consecutivo en Racha 7 Días.',
  },
  RACHA30: {
    origin: 'Racha 7 Días',
    targetTab: 'streak',
    unlockHint: 'Completa los 7 días de Racha Diaria.',
  },
  MYSTERY35: {
    origin: 'Caja Misteriosa 3D',
    unlockHint: 'Desbloquea la Caja Misteriosa con compras desde $250.000.',
  },
  VELOZA25: {
    origin: 'Gira & Gana',
    targetTab: 'wheel',
    unlockHint: 'Disponible en premios de la ruleta 3D.',
  },
  WECOM35: {
    origin: 'Gira & Gana',
    targetTab: 'wheel',
    unlockHint: 'Premio especial de la ruleta diaria 3D.',
  },
  WECOM40: {
    origin: 'Gira & Gana · VIP',
    targetTab: 'wheel',
    unlockHint: 'Premio mayor VIP de la ruleta 3D.',
  },
  VELOZA35: {
    origin: 'Edición Veloza',
    targetTab: 'wheel',
    unlockHint: 'Premio especial en eventos relámpago.',
  },
  VELOZA40: {
    origin: 'Edición Veloza · VIP',
    targetTab: 'wheel',
    unlockHint: 'Premio VIP exclusivo del Club WECOM.',
  },
  SET12: {
    origin: 'Armar Set Editorial',
    unlockHint: 'Combina 2–3 categorías en el Armador de Sets.',
  },
};

const PET_ACCESSORY_TIERS = [
  { day: 2, label: 'Listón Terracota', color: '#C84B28' },
  { day: 4, label: 'Medalla Latón', color: '#C49A45' },
  { day: 6, label: 'Corona Real', color: '#045743' },
] as const;

export function GamificationHubModal({
  isOpen,
  points,
  streakCount,
  hasCheckedInToday,
  hasScratchedToday,
  lastScratchPrize,
  hasPlayedFlashToday,
  hasSpunWheelToday = false,
  lastWheelPrize = null,
  catchBestScore = 0,
  cartSubtotal = 0,
  unlockedCoupons,
  activeCouponCode,
  onClose,
  onClaimCheckIn,
  onCompleteScratch,
  onFinishFlashGame,
  onCompleteWheelSpin,
  onApplyCoupon,
}: GamificationHubModalProps) {
  const [tab, setTab] = useState<HubTab>('wheel');
  const [prizesSubTab, setPrizesSubTab] = useState<PrizesSubTab>('available');
  const [showRules, setShowRules] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [stampedCoupon, setStampedCoupon] = useState<string | null>(null);
  const [sfxActive, setSfxActive] = useState(isSfxEnabled);
  const prefersReducedMotion = useReducedMotion();
  const copiedTimerRef = useRef<number | null>(null);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    return subscribeSfx((enabled) => setSfxActive(enabled));
  }, []);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const rank = resolveBuyerRank(points);
  const availableTodayCount =
    (hasSpunWheelToday ? 0 : 1) +
    (hasScratchedToday ? 0 : 1) +
    (hasCheckedInToday ? 0 : 1) +
    1; // Atrapa Cupones siempre rejugable

  const handleCopy = async (rawCode: string) => {
    const cleanCode = sanitizePlainText(rawCode, 24).toUpperCase();
    if (!cleanCode) return;
    try {
      await navigator.clipboard.writeText(cleanCode);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopied(cleanCode);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => setCopied(null), 1400);
  };

  const applySanitizedCoupon = (rawCode: string) => {
    const cleanCode = sanitizePlainText(rawCode, 24).toUpperCase();
    if (!cleanCode) return;
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'apply', coupon: cleanCode },
    });
    onApplyCoupon(cleanCode);
  };

  const currentRules = tab !== 'prizes' ? GAME_RULES_COPY[tab] : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gamification-hub-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5 text-[#111827] shadow-[0_24px_80px_rgba(17,24,39,0.18)] max-h-[92vh] flex flex-col overflow-hidden overflow-y-auto custom-modal-scrollbar"
      >
        {/* 1. Cabecera Editorial Bento: Identidad, Saldo y Utilidades */}
        <div className="space-y-4 border-b border-[#E5E7EB] pb-4 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            {/* Columna Izquierda: Rango, Título y Medallón de Saldo */}
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#045743]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C84B28]">
                  Club WECOM · Nivel {rank.title.toUpperCase()}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <h2
                  id="gamification-hub-title"
                  className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]"
                >
                  Centro de Recompensas
                </h2>

                {/* Tarjeta de puntos en carbón satinado (#1A1816) con brillo dorado */}
                <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#1A1816] text-[#F5F1E8] border border-[#C49A45]/30 shadow-xs shrink-0">
                  <div className="w-6 h-6 rounded-full bg-[#C49A45]/20 text-[#E5C158] flex items-center justify-center shrink-0">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-mono text-xs sm:text-sm font-bold text-[#E5C158] leading-tight">
                      <AnimatedCount value={points} suffix=" pts" />
                    </span>
                    <span className="text-[10px] text-[#D1D5DB] leading-none">
                      Canjeable por cupones y envíos gratis
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Píldora disponibilidad, SFX y Botón Cerrar */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
              <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono font-medium text-[#111827] shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#045743]" />
                <span>
                  {availableTodayCount}{' '}
                  {availableTodayCount === 1 ? 'disponible hoy' : 'disponibles hoy'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => toggleSfxEnabled()}
                aria-label={
                  sfxActive
                    ? 'Silenciar efectos de sonido'
                    : 'Activar efectos de sonido'
                }
                aria-pressed={sfxActive}
                className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:bg-[#F7F7F7] text-xs font-mono font-semibold flex items-center gap-1.5 text-[#111827] transition-colors cursor-pointer shadow-xs"
              >
                {sfxActive ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#525252]" aria-hidden="true" />
                )}
                <span>SFX</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar Centro de Recompensas"
                className="w-11 h-11 sm:w-10 sm:h-10 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:bg-[#F7F7F7] hover:rotate-90 transition-all flex items-center justify-center text-[#111827] shadow-xs cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 2. Barra de Progreso con Hitos Conectados */}
          <div className="pt-2">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-mono text-[11px] font-semibold text-[#525252]">
                Progreso de Rango VIP
              </span>
              <span className="font-mono text-[11px] font-bold text-[#C84B28] px-2.5 py-0.5 rounded-full bg-[#F7F7F7] border border-[#E5E7EB] text-right">
                {rank.nextTitle
                  ? `Faltan ${rank.pointsToNext} pts para ${rank.nextTitle}`
                  : 'Nivel máximo desbloqueado ✨'}
              </span>
            </div>

            {/* Pista fina de 2px con nodos conectados */}
            <div className="relative py-2.5">
              {/* Pista base */}
              <div className="absolute top-1/2 left-3 right-3 -translate-y-1/2 h-[2px] bg-[#E5E7EB] rounded-full" />
              {/* Pista activa con degradado cálido */}
              <div
                className="absolute top-1/2 left-3 -translate-y-1/2 h-[2px] bg-gradient-to-r from-[#C84B28] to-[#C49A45] rounded-full transition-all duration-500"
                style={{ width: `calc(${rank.progressPct}% * 0.94)` }}
              />

              {/* 3 Nodos de hitos */}
              <div className="relative flex items-center justify-between">
                {BUYER_TIERS.map((tier, idx) => {
                  const isUnlocked = points >= tier.threshold;
                  const isCurrent = rank.levelIndex === idx;

                  return (
                    <div
                      key={tier.id}
                      className="flex flex-col items-center relative group"
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                          isUnlocked
                            ? 'bg-[#111827] text-[#E5C158] border-2 border-[#C49A45] shadow-xs'
                            : 'bg-[#F3F4F6] text-[#525252] border border-[#E5E7EB]'
                        } ${isCurrent ? 'ring-3 ring-[#C49A45]/30 scale-105' : ''}`}
                      >
                        {isUnlocked ? (
                          <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                        ) : (
                          <span className="font-mono text-[9px]">{idx + 1}</span>
                        )}
                      </div>

                      <div className="absolute top-7 flex flex-col items-center pointer-events-none whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold ${
                            isCurrent
                              ? 'text-[#111827]'
                              : isUnlocked
                                ? 'text-[#525252]'
                                : 'text-[#9CA3AF]'
                          }`}
                        >
                          {tier.title}
                        </span>
                        <span className="font-mono text-[9px] text-[#525252]">
                          {tier.threshold === 0 ? '0 pts' : `${tier.threshold} pts`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Espaciador para la etiqueta inferior de los nodos */}
            <div className="h-4" />
          </div>
        </div>

        {/* 3. Navegación por Pestañas Segmentada */}
        <div className="relative p-1.5 rounded-2xl bg-[#F3F4F6] border border-[#E5E7EB] shrink-0">
          <div
            role="tablist"
            aria-label="Juegos y premios disponibles"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:overflow-visible"
          >
            {HUB_TABS.map(({ id, label, srSuffix, Icon }) => {
              const isSelected = tab === id;
              const isDoneToday =
                id === 'wheel'
                  ? hasSpunWheelToday
                  : id === 'flash'
                    ? hasPlayedFlashToday
                    : id === 'scratch'
                      ? hasScratchedToday
                      : id === 'streak'
                        ? hasCheckedInToday
                        : false;

              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    haptics.tap();
                    setTab(id);
                    setShowRules(false);
                  }}
                  className={`group relative min-h-[44px] flex-shrink-0 sm:flex-1 min-w-0 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer select-none ${
                    isSelected
                      ? 'text-[#FFFFFF]'
                      : 'text-[#525252] hover:text-[#111827] hover:bg-[#FFFFFF]/70'
                  }`}
                >
                  {isSelected && (
                    <m.span
                      layoutId="gamificationActiveTab"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 450, damping: 35 }
                      }
                      className="absolute inset-0 bg-[#111827] rounded-xl shadow-sm"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {label}
                      {srSuffix && <span className="sr-only">{srSuffix}</span>}
                    </span>
                    {id === 'prizes' ? (
                      <span
                        className={`px-1.5 py-0.5 text-[11px] font-semibold rounded-full leading-none shrink-0 ${
                          isSelected
                            ? 'bg-white/15 text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB]'
                        }`}
                      >
                        {unlockedCoupons.length}
                      </span>
                    ) : isDoneToday ? (
                      <span
                        className="inline-flex items-center shrink-0"
                        title="✓ Hoy"
                      >
                        <Check
                          className={`w-3 h-3 stroke-[2] ${
                            isSelected ? 'text-[#C49A45]' : 'text-[#045743]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="sr-only">✓ Hoy</span>
                      </span>
                    ) : (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#045743] shrink-0"
                        title="Listo"
                      >
                        <span className="sr-only">Listo</span>
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Franja Didáctica "Cómo funciona" en 3 micro-pasos */}
        {currentRules && (
          <div className="rounded-2xl border border-[#E5E7EB] bg-[#F7F7F7] px-4 py-2.5 space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] sm:text-[11px] text-[#111827]">
                <span>{currentRules.step1}</span>
                <span className="text-[#C84B28]" aria-hidden="true">
                  →
                </span>
                <span>{currentRules.step2}</span>
                <span className="text-[#C84B28]" aria-hidden="true">
                  →
                </span>
                <span className="font-semibold text-[#045743]">
                  {currentRules.step3}
                </span>
              </div>
              <ActionButton
                variant="ghost"
                size="sm"
                aria-expanded={showRules}
                onClick={() => {
                  haptics.tick();
                  setShowRules((prev) => !prev);
                }}
                className="min-h-[44px] sm:min-h-[34px] font-mono text-[10px] px-2.5"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showRules ? 'Ocultar' : '? Cómo funciona'}</span>
              </ActionButton>
            </div>

            {showRules && (
              <p className="text-xs text-[#525252] leading-relaxed border-t border-[#E5E7EB] pt-2">
                {currentRules.detail}
              </p>
            )}
          </div>
        )}

        {/* 4. Contenido Activo por Pestaña con Transición Suave */}
        <div className="flex-1 min-h-0">
          <m.div
            key={tab}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="h-full"
          >
              {tab === 'wheel' && (
                <Suspense
                  fallback={
                    <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#E5E7EB] bg-[#F7F7F7] flex items-center justify-center text-xs text-[#525252]">
                      Cargando ruleta 3D...
                    </div>
                  }
                >
                  <SpinWheel3D
                    hasSpunToday={hasSpunWheelToday}
                    lastWheelPrize={lastWheelPrize}
                    onCompleteSpin={(bonusPoints, prizeCode, prizeLabel) => {
                      onCompleteWheelSpin?.(bonusPoints, prizeCode, prizeLabel);
                    }}
                    onApplyCoupon={(code) => {
                      applySanitizedCoupon(code);
                      onClose();
                    }}
                    onOpenMyPrizes={() => setTab('prizes')}
                  />
                </Suspense>
              )}

              {tab === 'flash' && (
                <Suspense
                  fallback={
                    <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#E5E7EB] bg-[#F7F7F7] flex items-center justify-center text-xs text-[#525252]">
                      Cargando física 3D...
                    </div>
                  }
                >
                  <CouponCatch3D
                    hasPlayedToday={hasPlayedFlashToday}
                    bestScore={catchBestScore}
                    onFinish={onFinishFlashGame}
                    onApplyCoupon={(code) => {
                      applySanitizedCoupon(code);
                      onClose();
                    }}
                    onOpenPrizes={() => setTab('prizes')}
                  />
                </Suspense>
              )}

              {tab === 'scratch' && (
                <Suspense
                  fallback={
                    <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#E5E7EB] bg-[#F7F7F7] flex items-center justify-center text-xs text-[#525252]">
                      Cargando tarjeta 3D...
                    </div>
                  }
                >
                  <ScratchCard3D
                    hasScratchedToday={hasScratchedToday}
                    lastScratchPrize={lastScratchPrize}
                    onCompleteScratch={onCompleteScratch}
                    onApplyCoupon={(code) => {
                      applySanitizedCoupon(code);
                      onClose();
                    }}
                    onOpenMyPrizes={() => setTab('prizes')}
                  />
                </Suspense>
              )}

              {tab === 'streak' && (
                <DailyStreakWidget
                  streakCount={streakCount}
                  points={points}
                  hasCheckedInToday={hasCheckedInToday}
                  onClaimCheckIn={onClaimCheckIn}
                  onApplyCoupon={(code) => {
                    applySanitizedCoupon(code);
                    onClose();
                  }}
                />
              )}

              {tab === 'prizes' && (() => {
                const availableList = unlockedCoupons.filter((c) => Boolean(COUPONS[c]));
                const lockedEntries = Object.values(COUPONS).filter(
                  (def) => !unlockedCoupons.includes(def.code)
                );
                const appliedCode = activeCouponCode || stampedCoupon;
                const appliedDef = appliedCode ? COUPONS[appliedCode] : null;
                const bestDiscount = availableList.reduce((max, code) => {
                  const pct = COUPONS[code]?.discountPercent ?? 0;
                  return Math.max(max, pct);
                }, 0);
                const hasFreeShipUnlocked = availableList.some(
                  (code) => COUPONS[code]?.freeShipping
                );

                return (
                  <div className="space-y-3.5">
                    {/* Resumen Bento de la Billetera */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB]">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#525252]">
                          Cupones activos
                        </p>
                        <p className="text-lg font-extrabold text-[#111827] tabular-nums mt-0.5">
                          {availableList.length}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB]">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#525252]">
                          Saldo Club
                        </p>
                        <p className="text-lg font-extrabold text-[#C49A45] tabular-nums mt-0.5">
                          <AnimatedCount value={points} suffix=" pts" />
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB]">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#525252]">
                          Mejor beneficio
                        </p>
                        <p className="text-lg font-extrabold text-[#045743] tabular-nums mt-0.5">
                          {bestDiscount > 0
                            ? `-${bestDiscount}%`
                            : hasFreeShipUnlocked
                              ? 'Envío $0'
                              : 'Activo'}
                        </p>
                      </div>
                    </div>

                    {/* Sub-pestañas + Estado de bolsa */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            {
                              id: 'available',
                              label: `Disponibles (${availableList.length})`,
                            },
                            {
                              id: 'locked',
                              label: `Por desbloquear (${lockedEntries.length})`,
                            },
                            {
                              id: 'applied',
                              label: `Aplicados (${appliedDef ? 1 : 0})`,
                            },
                          ] as const
                        ).map((sub) => {
                          const selected = prizesSubTab === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                setPrizesSubTab(sub.id);
                              }}
                              className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                selected
                                  ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                                  : 'bg-[#FFFFFF] text-[#525252] border-[#E5E7EB] hover:text-[#111827]'
                              }`}
                            >
                              {sub.label}
                            </button>
                          );
                        })}
                      </div>

                      <span className="font-mono text-[11px] text-[#045743] font-semibold tabular-nums">
                        {cartSubtotal > 0
                          ? `Tu bolsa actual: ${formatCOP(cartSubtotal)}`
                          : 'Aplica cualquier código en 1 clic'}
                      </span>
                    </div>

                    {/* Lista con estética de voucher perforado editorial */}
                    <div className="space-y-2.5 max-h-68 overflow-y-auto pr-1 custom-modal-scrollbar">
                      {prizesSubTab === 'available' && (
                        <>
                          {availableList.length === 0 ? (
                            <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] text-center space-y-2">
                              <p className="text-xs font-semibold text-[#111827]">
                                Aún no tienes cupones disponibles en esta sesión.
                              </p>
                              <button
                                type="button"
                                onClick={() => setTab('wheel')}
                                className="min-h-[44px] px-4 rounded-full bg-[#C84B28] text-white text-xs font-semibold cursor-pointer"
                              >
                                Jugar Gira & Gana ahora
                              </button>
                            </div>
                          ) : (
                            availableList.map((code) => {
                              const def = COUPONS[code];
                              if (!def) return null;
                              const originMeta = COUPON_ORIGIN_META[code];
                              const isActive =
                                activeCouponCode === code || stampedCoupon === code;
                              const isCopied = copied === code;
                              const meetsMinimum =
                                def.minOrder === 0 || cartSubtotal >= def.minOrder;
                              const missingCop = Math.max(0, def.minOrder - cartSubtotal);

                              return (
                                <div
                                  key={code}
                                  className={`rounded-2xl border overflow-hidden transition-colors ${
                                    isActive
                                      ? 'bg-[#FFFDF9] border-[#045743]/40'
                                      : 'bg-[#FFFFFF] border-[#E5E7EB]'
                                  }`}
                                >
                                  <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0 space-y-1.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#C84B28] px-2.5 py-0.5 rounded bg-[#F7F7F7] border border-dashed border-[#C84B28]/35">
                                          {code}
                                        </span>
                                        <span className="text-xs font-bold text-[#111827]">
                                          {def.freeShipping
                                            ? 'Envío nacional sin costo'
                                            : `-${def.discountPercent}% en tu pedido`}
                                        </span>
                                        <span className="font-mono text-[10px] text-[#525252] px-2 py-0.5 rounded bg-[#F7F7F7]">
                                          {originMeta?.origin || 'Club WECOM'}
                                        </span>
                                      </div>

                                      <p className="text-[11px] text-[#525252]">
                                        {def.description}
                                      </p>

                                      <div className="flex flex-wrap items-center gap-3">
                                        <p
                                          className={`font-mono text-[10px] font-semibold tabular-nums ${
                                            meetsMinimum
                                              ? 'text-[#045743]'
                                              : 'text-[#C84B28]'
                                          }`}
                                        >
                                          {def.minOrder === 0
                                            ? 'Sin monto mínimo · listo para usar'
                                            : meetsMinimum
                                              ? `Cumple el mínimo (${formatCOP(def.minOrder)}) con tu bolsa actual`
                                              : `Te faltan ${formatCOP(missingCop)} en tu bolsa para activarlo`}
                                        </p>
                                        <span className="font-mono text-[9px] text-[#525252]">
                                          Vigente hoy · Club WECOM
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 sm:border-l sm:border-dashed sm:border-[#E5E7EB] sm:pl-3">
                                      <ActionButton
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleCopy(code)}
                                        className="px-2.5 min-h-[44px]"
                                        aria-label={`Copiar código ${code}`}
                                      >
                                        {isCopied ? (
                                          <Check
                                            className="w-3.5 h-3.5 text-[#045743]"
                                            aria-hidden="true"
                                          />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                        )}
                                        <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                                      </ActionButton>

                                        <KineticRewardButton
                                          variant={isActive ? 'forest' : 'ink'}
                                          readyPulse={!isActive && meetsMinimum}
                                          onClick={() => {
                                            haptics.success();
                                            soundFx.playReward();
                                            setStampedCoupon(code);
                                            applySanitizedCoupon(code);
                                            try {
                                              void confetti({
                                                particleCount: 28,
                                                spread: 52,
                                                origin: { y: 0.72 },
                                                colors: ['#C84B28', '#C49A45', '#111827'],
                                              });
                                            } catch {
                                              // ignore in headless test environments
                                            }
                                            onClose();
                                          }}
                                          className="shrink-0"
                                        >
                                          {isActive
                                            ? 'Cupón Aplicado ✓'
                                            : 'Aplicar en mi bolsa ahora'}
                                        </KineticRewardButton>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </>
                        )}

                      {prizesSubTab === 'locked' && (
                        <div className="space-y-2">
                          {lockedEntries.map((def) => {
                            const meta = COUPON_ORIGIN_META[def.code];
                            return (
                              <div
                                key={def.code}
                                className="p-3.5 rounded-2xl bg-[#F7F7F7] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Lock
                                      className="w-3.5 h-3.5 text-[#525252] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="font-mono text-xs font-bold text-[#111827] px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#E5E7EB]">
                                      {def.code}
                                    </span>
                                    <span className="text-xs font-semibold text-[#111827]">
                                      {def.freeShipping
                                        ? 'Envío Gratis Nacional'
                                        : `-${def.discountPercent}% Extra`}
                                    </span>
                                    <span className="font-mono text-[10px] text-[#525252]">
                                      {meta?.origin || 'Juego WECOM'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#525252]">
                                    {meta?.unlockHint || def.description}
                                  </p>
                                </div>

                                {meta?.targetTab && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      haptics.tap();
                                      setTab(meta.targetTab!);
                                    }}
                                    className="min-h-[44px] px-3.5 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#C84B28] hover:text-[#C84B28] text-xs font-semibold text-[#111827] transition-colors shrink-0 cursor-pointer"
                                  >
                                    Ir a {meta.origin}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {prizesSubTab === 'applied' && (
                        <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] space-y-2.5">
                          {appliedDef ? (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-[#045743] px-2.5 py-0.5 rounded bg-[#045743]/10">
                                    {appliedDef.code}
                                  </span>
                                  <span className="text-xs font-bold text-[#111827]">
                                    Cupón activo en tu bolsa
                                  </span>
                                </div>
                                <span className="font-mono text-[11px] text-[#045743] font-semibold">
                                  ✓ En uso
                                </span>
                              </div>
                              <p className="text-xs text-[#525252]">
                                {appliedDef.description}
                                {cartSubtotal > 0 && appliedDef.discountPercent > 0
                                  ? ` · Ahorro estimado hoy: ${formatCOP(
                                      Math.round(
                                        (cartSubtotal * appliedDef.discountPercent) /
                                          100
                                      )
                                    )}`
                                  : ''}
                              </p>
                            </>
                          ) : (
                            <p className="text-xs text-[#525252]">
                              Todavía no has aplicado un cupón en tu bolsa. Elige uno desde{' '}
                              <button
                                type="button"
                                onClick={() => setPrizesSubTab('available')}
                                className="font-semibold text-[#C84B28] underline cursor-pointer"
                              >
                                Disponibles
                              </button>
                              .
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Vitrina de accesorios 3D desbloqueados por Racha */}
                    <div className="p-3 rounded-2xl bg-[#F7F7F7] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Crown
                          className="w-4 h-4 text-[#C49A45] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-semibold text-[#111827]">
                          Accesorios de tu Compañero 3D (Racha {streakCount}d):
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {PET_ACCESSORY_TIERS.map((acc) => {
                          const unlockedAcc = streakCount >= acc.day;
                          return (
                            <span
                              key={acc.label}
                              className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                                unlockedAcc
                                  ? 'bg-[#FFFFFF] border-[#C49A45]/50 text-[#111827] font-semibold'
                                  : 'bg-transparent border-[#E5E7EB] text-[#525252]'
                              }`}
                            >
                              {unlockedAcc ? '✓ ' : `Día ${acc.day}: `}
                              {acc.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <p className="text-[11px] text-[#525252] flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-[#C84B28] shrink-0" aria-hidden="true" />
                      <span>
                        Juega Gira & Gana, Atrapa Cupones 3D, Raspa y Gana 3D o Racha 7 Días para sumar más premios.
                      </span>
                    </p>
                  </div>
                );
              })()}
            </m.div>
        </div>
      </div>
    </div>
  );
}
