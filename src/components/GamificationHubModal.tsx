import { lazy, Suspense, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  Check,
  Coins,
  Copy,
  Disc,
  Flame,
  Gift,
  HelpCircle,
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
import {
  isSfxEnabled,
  soundFx,
  subscribeSfx,
  toggleSfxEnabled,
} from '../utils/soundFx';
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
  const [showRules, setShowRules] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [stampedCoupon, setStampedCoupon] = useState<string | null>(null);
  const [sfxActive, setSfxActive] = useState(isSfxEnabled);
  const prefersReducedMotion = useReducedMotion();

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    return subscribeSfx((enabled) => setSfxActive(enabled));
  }, []);

  if (!isOpen) return null;

  const rank = resolveBuyerRank(points);
  const availableTodayCount =
    (hasSpunWheelToday ? 0 : 1) +
    (hasScratchedToday ? 0 : 1) +
    (hasCheckedInToday ? 0 : 1) +
    1; // Atrapa Cupones siempre rejugable

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopied(code);
    window.setTimeout(() => setCopied(null), 1400);
  };

  const currentRules = tab !== 'prizes' ? GAME_RULES_COPY[tab] : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gamification-hub-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#FFFFFF] border border-[#E6E6E2] rounded-3xl p-4 sm:p-7 space-y-4 sm:space-y-5 text-[#1A1816] shadow-[0_24px_80px_rgba(26,24,22,0.18)] max-h-[90dvh] flex flex-col overflow-hidden overflow-y-auto custom-modal-scrollbar"
      >
        {/* 1. Cabecera Editorial Bento: Identidad, Saldo y Utilidades */}
        <div className="space-y-4 border-b border-[#E6E6E2] pb-4 shrink-0">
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
                  className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A1816]"
                >
                  Centro de Recompensas
                </h2>

                {/* Tarjeta de puntos en carbón satinado (#1A1816) con brillo dorado */}
                <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#1A1816] text-white border border-[#C49A45]/30 shadow-xs shrink-0">
                  <div className="w-6 h-6 rounded-full bg-[#C49A45]/20 text-[#E5C158] flex items-center justify-center shrink-0">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-mono text-xs sm:text-sm font-bold text-[#E5C158] leading-tight">
                      <AnimatedCount value={points} suffix=" pts" />
                    </span>
                    <span className="text-[10px] text-white/75 leading-none">
                      Canjeable por cupones y envíos gratis
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Píldora disponibilidad, SFX y Botón Cerrar */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
              <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-[#1A1816]/10 text-xs font-mono font-medium text-[#1A1816] shadow-xs">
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
                className="h-10 px-3 rounded-full border border-[#1A1816]/12 bg-white/80 hover:bg-white text-xs font-mono font-semibold flex items-center gap-1.5 text-[#1A1816] transition-colors cursor-pointer shadow-xs"
              >
                {sfxActive ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                )}
                <span>SFX</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar Centro de Recompensas"
                className="w-10 h-10 rounded-full border border-[#1A1816]/12 bg-white/80 hover:bg-white hover:rotate-90 transition-all flex items-center justify-center text-[#1A1816] shadow-xs cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 2. Barra de Progreso con Hitos Conectados */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[11px] font-semibold text-[#57534E]">
                Progreso de Rango VIP
              </span>
              <span className="font-mono text-[11px] font-bold text-[#C84B28] px-2.5 py-0.5 rounded-full bg-white/80 border border-[#1A1816]/10">
                {rank.nextTitle
                  ? `Faltan ${rank.pointsToNext} pts para ${rank.nextTitle}`
                  : 'Nivel máximo desbloqueado ✨'}
              </span>
            </div>

            {/* Pista fina de 2px con nodos conectados */}
            <div className="relative py-2.5">
              {/* Pista base */}
              <div className="absolute top-1/2 left-3 right-3 -translate-y-1/2 h-[2px] bg-[#1A1816]/12 rounded-full" />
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
                  const labelPositionClass =
                    idx === 0
                      ? 'left-0 items-start text-left'
                      : idx === BUYER_TIERS.length - 1
                        ? 'right-0 items-end text-right'
                        : 'left-1/2 -translate-x-1/2 items-center text-center';

                  return (
                    <div
                      key={tier.id}
                      className="flex flex-col items-center relative group"
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                          isUnlocked
                            ? 'bg-[#1A1816] text-[#E5C158] border-2 border-[#C49A45] shadow-xs'
                            : 'bg-[#F8F9FA] text-[#57534E] border border-[#E6E6E2]'
                        } ${isCurrent ? 'ring-3 ring-[#C49A45]/30 scale-105' : ''}`}
                      >
                        {isUnlocked ? (
                          <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                        ) : (
                          <span className="font-mono text-[10px]">{idx + 1}</span>
                        )}
                      </div>

                      <div
                        className={`absolute top-7 flex flex-col pointer-events-none whitespace-nowrap ${labelPositionClass}`}
                      >
                        <span
                          className={`text-[11px] font-bold ${
                            isCurrent
                              ? 'text-[#1A1816]'
                              : isUnlocked
                                ? 'text-[#57534E]'
                                : 'text-[#57534E]/80'
                          }`}
                        >
                          {tier.title}
                        </span>
                        <span className="font-mono text-[10px] text-[#57534E]">
                          {tier.threshold === 0 ? '0 pts' : `${tier.threshold} pts`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Espaciador para la etiqueta inferior de los nodos */}
            <div className="h-5" />
          </div>
        </div>

        {/* 3. Navegación por Pestañas Segmentada */}
        <div className="relative p-1.5 rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] shrink-0">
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
                  className={`group relative flex-shrink-0 sm:flex-1 min-w-0 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer select-none ${
                    isSelected
                      ? 'text-white'
                      : 'text-[#57534E] hover:text-[#1A1816] hover:bg-[#FFFFFF]'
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
                      className="absolute inset-0 bg-[#1A1816] rounded-xl shadow-sm"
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
                            ? 'bg-white/15 text-white'
                            : 'bg-[#E6E6E2] text-[#1A1816]'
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
          <div className="rounded-2xl border border-[#1A1816]/10 bg-white/80 px-4 py-2.5 space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] sm:text-[11px] text-[#1A1816]">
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
                className="font-mono text-[10px] px-2"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showRules ? 'Ocultar' : '? Cómo funciona'}</span>
              </ActionButton>
            </div>

            {showRules && (
              <p className="text-xs text-[#57534E] leading-relaxed border-t border-[#1A1816]/10 pt-2">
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
                    <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#E6E6E2] bg-[#F8F9FA] flex items-center justify-center text-xs text-[#57534E]">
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
                      onApplyCoupon(code);
                      onClose();
                    }}
                  />
                </Suspense>
              )}

              {tab === 'flash' && (
                <Suspense
                  fallback={
                    <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#E6E6E2] bg-[#F8F9FA] flex items-center justify-center text-xs text-[#57534E]">
                      Cargando física 3D...
                    </div>
                  }
                >
                  <CouponCatch3D
                    hasPlayedToday={hasPlayedFlashToday}
                    bestScore={catchBestScore}
                    onFinish={onFinishFlashGame}
                    onApplyCoupon={(code) => {
                      onApplyCoupon(code);
                      onClose();
                    }}
                  />
                </Suspense>
              )}

              {tab === 'scratch' && (
                <Suspense
                  fallback={
                    <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#E6E6E2] bg-[#F8F9FA] flex items-center justify-center text-xs text-[#57534E]">
                      Cargando tarjeta 3D...
                    </div>
                  }
                >
                  <ScratchCard3D
                    hasScratchedToday={hasScratchedToday}
                    lastScratchPrize={lastScratchPrize}
                    onCompleteScratch={onCompleteScratch}
                    onApplyCoupon={(code) => {
                      onApplyCoupon(code);
                      onClose();
                    }}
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
                    onApplyCoupon(code);
                    onClose();
                  }}
                />
              )}

              {tab === 'prizes' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/10 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                        Billetera unificada de beneficios
                      </p>
                      <p className="text-sm font-bold text-[#1A1816]">
                        {unlockedCoupons.length} cupones desbloqueados ·{' '}
                        <AnimatedCount value={points} suffix=" pts" />
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#045743] font-semibold">
                      {cartSubtotal > 0
                        ? `Tu bolsa actual: ${formatCOP(cartSubtotal)}`
                        : 'Aplica cualquier código en 1 clic'}
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 custom-modal-scrollbar">
                    {unlockedCoupons.map((code) => {
                      const def = COUPONS[code];
                      if (!def) return null;
                      const isActive = activeCouponCode === code;
                      const isCopied = copied === code;
                      const meetsMinimum =
                        def.minOrder === 0 || cartSubtotal >= def.minOrder;
                      const missingCop = Math.max(0, def.minOrder - cartSubtotal);

                      return (
                        <div
                          key={code}
                          className="p-3.5 bg-white rounded-2xl border border-[#1A1816]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#C84B28] px-2 py-0.5 rounded bg-[#F8F9FA] border border-[#E6E6E2]">
                                {code}
                              </span>
                              <span className="text-xs font-bold text-[#1A1816]">
                                {def.freeShipping
                                  ? 'Envío nacional sin costo'
                                  : `-${def.discountPercent}% en tu pedido`}
                              </span>
                              <ActionButton
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCopy(code)}
                                className="px-2 min-h-[32px]"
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
                            </div>

                            <p className="text-[11px] text-[#57534E]">
                              {def.description}
                            </p>

                            <p
                              className={`font-mono text-[10px] font-semibold ${
                                meetsMinimum ? 'text-[#045743]' : 'text-[#C84B28]'
                              }`}
                            >
                              {def.minOrder === 0
                                ? 'Sin monto mínimo · listo para usar'
                                : meetsMinimum
                                  ? `Cumple el mínimo (${formatCOP(def.minOrder)}) con tu bolsa actual`
                                  : `Te faltan ${formatCOP(missingCop)} en tu bolsa para activarlo`}
                            </p>
                          </div>

                          <KineticRewardButton
                            variant={isActive || stampedCoupon === code ? 'forest' : 'ink'}
                            readyPulse={!isActive && stampedCoupon !== code && meetsMinimum}
                            onClick={() => {
                              haptics.success();
                              soundFx.playReward();
                              setStampedCoupon(code);
                              onApplyCoupon(code);
                              try {
                                void confetti({
                                  particleCount: 28,
                                  spread: 52,
                                  origin: { y: 0.72 },
                                  colors: ['#C84B28', '#C49A45', '#1A1816'],
                                });
                              } catch {
                                // ignore in headless test environments
                              }
                              onClose();
                            }}
                            className="shrink-0"
                          >
                            {isActive || stampedCoupon === code
                              ? 'Cupón Aplicado ✓'
                              : 'Aplicar en mi bolsa ahora'}
                          </KineticRewardButton>
                        </div>
                      );
                    })}

                    <p className="text-[11px] text-[#57534E] flex items-center gap-1.5 pt-1">
                      <Gift className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>
                        Juega Gira & Gana, Atrapa Cupones 3D, Raspa y Gana 3D o Racha 7 Días para sumar más premios.
                      </span>
                    </p>
                  </div>
                </div>
              )}
            </m.div>
        </div>
      </div>
    </div>
  );
}
