import { lazy, Suspense, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { m, useReducedMotion } from 'motion/react';
import {
  Check,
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
  Icon: typeof Disc;
}> = [
  { id: 'wheel', label: 'Gira & Gana', Icon: Disc },
  { id: 'flash', label: 'Atrapa Cupones 3D', Icon: Zap },
  { id: 'scratch', label: 'Raspa y Gana 3D', Icon: Sparkles },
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

function resolveBuyerRank(points: number): {
  title: string;
  nextTitle: string | null;
  progressPct: number;
  pointsToNext: number;
} {
  if (points >= 500) {
    return {
      title: 'Coleccionista WECOM',
      nextTitle: null,
      progressPct: 100,
      pointsToNext: 0,
    };
  }
  if (points >= 200) {
    return {
      title: 'Curador Editorial',
      nextTitle: 'Coleccionista WECOM',
      progressPct: Math.min(
        100,
        Math.round(((points - 200) / 300) * 100)
      ),
      pointsToNext: 500 - points,
    };
  }
  return {
    title: 'Explorador',
    nextTitle: 'Curador Editorial',
    progressPct: Math.min(100, Math.round((points / 200) * 100)),
    pointsToNext: 200 - points,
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
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gamification-hub-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#F5F1E8] border border-[#1C1917]/15 rounded-3xl p-4 sm:p-6 space-y-4 text-[#1A1816] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden overflow-y-auto"
      >
        {/* Cabecera Editorial de Progreso */}
        <div className="space-y-3 border-b border-[#1C1917]/12 pb-4 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C84B28]">
                  Club WECOM · {rank.title}
                </span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#1C1917]/12 text-[#2F5E4E] font-semibold">
                  {availableTodayCount}{' '}
                  {availableTodayCount === 1
                    ? 'juego disponible hoy'
                    : 'juegos disponibles hoy'}
                </span>
              </div>
              <h2
                id="gamification-hub-title"
                className="text-xl sm:text-2xl font-bold tracking-tight mt-1 flex flex-wrap items-baseline gap-2"
              >
                <span>Centro de Recompensas</span>
                <span className="font-mono text-sm font-bold text-[#C84B28]">
                  <AnimatedCount value={points} suffix=" pts" />
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => toggleSfxEnabled()}
                aria-label={
                  sfxActive
                    ? 'Silenciar efectos de sonido'
                    : 'Activar efectos de sonido'
                }
                aria-pressed={sfxActive}
                className="font-mono text-[10px]"
              >
                {sfxActive ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#2F5E4E]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                )}
                <span>SFX</span>
              </ActionButton>

              <ActionButton
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Cerrar Centro de Recompensas"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          {/* Barra 1px de Nivel */}
          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#57534E]">
              <span>Explorador · Curador · Coleccionista WECOM</span>
              <span>
                {rank.nextTitle
                  ? `Faltan ${rank.pointsToNext} pts para ${rank.nextTitle}`
                  : 'Nivel máximo desbloqueado'}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={rank.progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso de nivel del comprador"
              className="h-1.5 w-full rounded-full bg-[#1C1917]/10 overflow-hidden"
            >
              <div
                className="h-full bg-[#C84B28] transition-[width] duration-300"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Navegación por Pestañas Cinéticas 1px */}
        <div
          role="tablist"
          aria-label="Juegos y premios disponibles"
          className="flex shrink-0 overflow-x-auto no-scrollbar border border-[#1C1917]/15 rounded-xl divide-x divide-[#1C1917]/15 bg-white"
        >
          {HUB_TABS.map(({ id, label, Icon }) => {
            const isSelected = tab === id;
            const statusLabel =
              id === 'wheel'
                ? hasSpunWheelToday
                  ? '✓ Hoy'
                  : 'Listo'
                : id === 'flash'
                  ? hasPlayedFlashToday
                    ? '✓ Hoy'
                    : 'Listo'
                  : id === 'scratch'
                    ? hasScratchedToday
                      ? '✓ Hoy'
                      : 'Listo'
                    : id === 'streak'
                      ? hasCheckedInToday
                        ? '✓ Hoy'
                        : 'Listo'
                      : `${unlockedCoupons.length}`;
            const isDoneToday = statusLabel === '✓ Hoy';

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
                className={`group relative min-h-[44px] flex-1 shrink-0 whitespace-nowrap px-3 py-2 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-[#F5F1E8]'
                    : 'text-[#57534E] hover:bg-[#F5F1E8]/80 hover:text-[#1A1816]'
                }`}
              >
                {isSelected && (
                  <m.span
                    layoutId="wecom-rewards-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 bg-[#1A1816] border-b-2 border-[#C49A45]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <m.span
                    aria-hidden="true"
                    className="inline-flex shrink-0"
                    whileHover={
                      prefersReducedMotion
                        ? undefined
                        : id === 'wheel'
                          ? { rotate: 45 }
                          : id === 'flash'
                            ? { scale: [1, 1.2, 1] }
                            : { y: -1.5 }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </m.span>
                  <span>{label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-mono text-[9px] font-bold leading-none ${
                      isDoneToday
                        ? 'bg-[#045743] text-[#F5F1E8]'
                        : isSelected
                          ? 'bg-[#C49A45] text-[#1A1816]'
                          : 'bg-[#F5F1E8] text-[#C84B28] border border-[#C84B28]/25'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Franja Didáctica "Cómo funciona" en 3 micro-pasos */}
        {currentRules && (
          <div className="rounded-2xl border border-[#1C1917]/12 bg-white/75 px-3.5 py-2.5 space-y-2">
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
                <span className="font-semibold text-[#2F5E4E]">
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
              <p className="text-xs text-[#57534E] leading-relaxed border-t border-[#1C1917]/10 pt-2">
                {currentRules.detail}
              </p>
            )}
          </div>
        )}

        {/* Contenido Activo por Pestaña (un solo contexto WebGL activo a la vez) */}
        {tab === 'wheel' && (
          <Suspense
            fallback={
              <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#1A1816]/15 bg-[#EAE3D5]/60 flex items-center justify-center text-xs text-[#57534E]">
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
              <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#1A1816]/15 bg-[#EAE3D5]/60 flex items-center justify-center text-xs text-[#57534E]">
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
              <div className="h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#1A1816]/15 bg-[#EAE3D5]/60 flex items-center justify-center text-xs text-[#57534E]">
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
            <div className="p-3.5 rounded-2xl bg-white border border-[#1C1917]/12 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                  Billetera unificada de beneficios
                </p>
                <p className="text-sm font-bold text-[#1A1816]">
                  {unlockedCoupons.length} cupones desbloqueados ·{' '}
                  <AnimatedCount value={points} suffix=" pts" />
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#2F5E4E] font-semibold">
                {cartSubtotal > 0
                  ? `Tu bolsa actual: ${formatCOP(cartSubtotal)}`
                  : 'Aplica cualquier código en 1 clic'}
              </span>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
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
                    className="p-3.5 bg-white rounded-2xl border border-[#1C1917]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#C84B28] px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#1C1917]/12">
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
                              className="w-3.5 h-3.5 text-[#2F5E4E]"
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
                          meetsMinimum ? 'text-[#2F5E4E]' : 'text-[#C84B28]'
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
      </div>
    </div>
  );
}
