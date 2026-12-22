import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Check,
  CircleDot,
  Coins,
  Crown,
  Flame,
  Gift,
  Heart,
  Moon,
  Pencil,
  Sparkles,
  Truck,
  Utensils,
  Zap,
} from 'lucide-react';
import { haptics } from '../utils/haptics';
import { sanitizePlainText } from '../utils/securitySanitizer';
import { soundFx } from '../utils/soundFx';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';
import { ActionButton } from './ui/ActionButton';
import { KineticRewardButton } from './ui/KineticRewardButton';
import type { PetActionCommand, PetActionType, PetSpecies } from './games3d/StreakPet3D';

const StreakPet3D = lazy(() =>
  import('./games3d/StreakPet3D').then((m) => ({ default: m.StreakPet3D }))
);

const PET_OPTIONS: Array<{ id: PetSpecies; label: string; defaultName: string }> = [
  { id: 'caballo', label: 'Caballo', defaultName: 'Tornado' },
  { id: 'gato', label: 'Gato', defaultName: 'Luna' },
  { id: 'perro', label: 'Perro', defaultName: 'Max' },
  { id: 'conejo', label: 'Conejo', defaultName: 'Copo' },
];

interface DailyStreakWidgetProps {
  streakCount: number;
  points: number;
  hasCheckedInToday: boolean;
  onClaimCheckIn: () => {
    ok: boolean;
    earnedPoints: number;
    unlockedCoupon: string | null;
    newStreak: number;
  };
  onApplyCoupon: (code: string) => void;
}

const DAYS = [
  { day: 1, reward: '+10 pts', kind: 'points' as const },
  { day: 2, reward: '+15 pts', kind: 'points' as const },
  { day: 3, reward: 'RACHA15 (15%)', kind: 'coupon' as const, highlight: true },
  { day: 4, reward: '+20 pts', kind: 'points' as const },
  { day: 5, reward: 'Envío Gratis', kind: 'shipping' as const, highlight: true },
  { day: 6, reward: '+35 pts', kind: 'points' as const },
  {
    day: 7,
    reward: 'RACHA30 (30%)',
    kind: 'mystery' as const,
    highlight: true,
  },
];

function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readDailyPetCare(fallback: boolean): { fed: boolean; petted: boolean; played: boolean } {
  try {
    const raw = window.localStorage.getItem('wecom_pet_care_v1');
    if (!raw) return { fed: fallback, petted: fallback, played: false };
    const parsed = JSON.parse(raw) as {
      date?: string;
      fed?: boolean;
      petted?: boolean;
      played?: boolean;
    };
    if (parsed.date === getLocalTodayISO()) {
      return {
        fed: Boolean(parsed.fed || fallback),
        petted: Boolean(parsed.petted || fallback),
        played: Boolean(parsed.played),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { fed: fallback, petted: fallback, played: false };
}

export function DailyStreakWidget({
  streakCount,
  points,
  hasCheckedInToday,
  onClaimCheckIn,
  onApplyCoupon,
}: DailyStreakWidgetProps) {
  const [feedback, setFeedback] = useState<{
    points: number;
    coupon: string | null;
  } | null>(null);
  const [species, setSpecies] = useState<PetSpecies>(() => {
    try {
      const saved = window.localStorage.getItem('wecom_pet_species');
      if (saved === 'caballo' || saved === 'gato' || saved === 'perro' || saved === 'conejo') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'perro';
  });
  const [petName, setPetName] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem('wecom_pet_name');
      const cleaned = sanitizePlainText(saved ?? '', 16);
      return cleaned || 'Max';
    } catch {
      return 'Max';
    }
  });
  const [fedToday, setFedToday] = useState(
    () => readDailyPetCare(hasCheckedInToday).fed
  );
  const [pettedToday, setPettedToday] = useState(
    () => readDailyPetCare(hasCheckedInToday).petted
  );
  const [playedToday, setPlayedToday] = useState(
    () => readDailyPetCare(hasCheckedInToday).played
  );
  const [resting, setResting] = useState(false);
  const [feedTrigger, setFeedTrigger] = useState(0);
  const [petTrigger, setPetTrigger] = useState(0);
  const [actionCommand, setActionCommand] = useState<PetActionCommand>({ type: 'pet', seq: 0 });
  const [lastActionNote, setLastActionNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('wecom_pet_species', species);
      const cleanName = sanitizePlainText(petName, 16) || 'Max';
      window.localStorage.setItem('wecom_pet_name', cleanName);
    } catch {
      // ignore
    }
  }, [species, petName]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'wecom_pet_care_v1',
        JSON.stringify({
          date: getLocalTodayISO(),
          fed: fedToday,
          petted: pettedToday,
          played: playedToday,
        })
      );
    } catch {
      // ignore
    }
  }, [fedToday, pettedToday, playedToday]);

  const dispatchAction = (type: PetActionType) => {
    setActionCommand((prev) => ({ type, seq: prev.seq + 1 }));
    if (type === 'rest') {
      const nextRest = !resting;
      setResting(nextRest);
      setLastActionNote(nextRest ? `${petName} tomó una siesta cálida.` : `${petName} despertó con energía.`);
      haptics.tap();
      return;
    }

    setResting(false);
    if (type === 'pet') {
      haptics.reward();
      soundFx.playTick();
      setPettedToday(true);
      setPetTrigger((c) => c + 1);
      setLastActionNote(`${petName} disfruta tus caricias.`);
    } else if (type === 'feed') {
      haptics.success();
      soundFx.playDrop();
      setFedToday(true);
      setFeedTrigger((c) => c + 1);
      setLastActionNote(`${petName} saboreó su plato fresco.`);
    } else if (type === 'play') {
      haptics.success();
      soundFx.playCatchCombo(2);
      setPlayedToday(true);
      setPettedToday(true);
      setLastActionNote(`${petName} persigue la pelota 3D.`);
    } else if (type === 'trick') {
      haptics.reward();
      soundFx.playTick();
      setPlayedToday(true);
      setLastActionNote(`${petName} ejecutó un salto ágil.`);
    }
  };

  const handleClaim = () => {
    const res = onClaimCheckIn();
    if (res.ok) {
      if (res.unlockedCoupon) {
        haptics.reward();
        soundFx.playReward();
      } else {
        haptics.success();
        soundFx.playDrop();
      }
      setFeedback({ points: res.earnedPoints, coupon: res.unlockedCoupon });
    }
  };

  const nextDayNumber = hasCheckedInToday
    ? streakCount >= 7
      ? 1
      : streakCount + 1
    : streakCount;
  const nextDayPreview =
    DAYS.find((d) => d.day === nextDayNumber)?.reward ?? '+25 pts';

  const hungerPct = fedToday ? 100 : 52;
  const moodPct = pettedToday && playedToday ? 100 : pettedToday || playedToday ? 84 : 60;
  const energyPct = resting ? 100 : fedToday ? 92 : 66;
  const streakPct = Math.min(100, Math.round((Math.max(1, streakCount) / 7) * 100));
  const accessoryLabel =
    streakCount >= 6
      ? 'Corona dorada WECOM'
      : streakCount >= 4
        ? 'Collar + dije latón'
        : streakCount >= 2
          ? 'Pañoleta terracota'
          : 'Desbloquea cinta en Día 2';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-4 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#FDECE8] text-[#C84B28] flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 fill-[#C84B28]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#111827] tabular-nums">
              Tu racha actual: {streakCount} de 7 días
            </p>
            <p className="text-xs text-[#525252]">
              Día 3: RACHA15 (15%) · Día 5: Envío Gratis · Día 7: RACHA30 (30%) + 100 pts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] text-xs font-bold text-[#111827] tabular-nums shrink-0">
          <Coins className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
          <span>{points} pts</span>
        </div>
      </div>

      {/* Mascota Virtual 3D WECOM */}
      <div className="p-4 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Elegir mascota">
            {PET_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={species === opt.id}
                onClick={() => {
                  haptics.tick();
                  setSpecies(opt.id);
                  setPetName(opt.defaultName);
                }}
                className={`min-h-[44px] sm:min-h-[38px] px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  species === opt.id
                    ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                    : 'bg-[#F7F7F7] text-[#525252] border-[#E5E7EB] hover:text-[#111827]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#F7F7F7] border border-[#E5E7EB] text-[10px] font-medium text-[#525252]">
              <Crown className="w-3 h-3 text-[#C49A45]" aria-hidden="true" />
              {accessoryLabel}
            </span>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#F7F7F7] border border-[#E5E7EB] rounded-lg focus-within:border-[#C84B28]">
              <Pencil className="w-3 h-3 text-[#525252] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={petName}
                maxLength={16}
                onChange={(e) =>
                  setPetName(
                    e.target.value.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 16)
                  )
                }
                onBlur={() => {
                  const clean = sanitizePlainText(petName, 16);
                  const fallback =
                    PET_OPTIONS.find((o) => o.id === species)?.defaultName ?? 'Max';
                  setPetName(clean || fallback);
                }}
                aria-label="Nombre de tu mascota"
                className="w-20 bg-transparent text-xs font-bold text-[#111827] text-center focus:outline-none"
              />
            </label>
          </div>
        </div>

        <ModuleErrorBoundary moduleName="Mascota 3D WECOM">
          <Suspense
            fallback={
              <div className="h-[245px] sm:h-[280px] w-full rounded-2xl border border-[#E5E7EB] bg-[#F7F7F7] flex items-center justify-center text-xs text-[#525252]">
                Cargando mascota 3D...
              </div>
            }
          >
            <StreakPet3D
              species={species}
              fedToday={fedToday}
              pettedToday={pettedToday}
              hasCheckedInToday={hasCheckedInToday}
              feedTrigger={feedTrigger}
              petTrigger={petTrigger}
              actionCommand={actionCommand}
              resting={resting}
              streakCount={streakCount}
              onTapPet={() => dispatchAction('pet')}
            />
          </Suspense>
        </ModuleErrorBoundary>

        {/* Indicadores Hambre, Ánimo, Energía & Racha */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#525252]">
              <span>Hambre</span>
              <span className="font-mono font-bold text-[#111827] tabular-nums">{hungerPct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C84B28] transition-all duration-300"
                style={{ width: `${hungerPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#525252]">
              <span>Ánimo</span>
              <span className="font-mono font-bold text-[#111827] tabular-nums">{moodPct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#045743] transition-all duration-300"
                style={{ width: `${moodPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#525252]">
              <span>Energía</span>
              <span className="font-mono font-bold text-[#111827] tabular-nums">{energyPct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C49A45] transition-all duration-300"
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#525252]">
              <span>Racha</span>
              <span className="font-mono font-bold text-[#111827] tabular-nums">
                Día {streakCount}/7
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#111827] transition-all duration-300"
                style={{ width: `${streakPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* 5 acciones reales 3D */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <ActionButton
            variant={pettedToday ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => dispatchAction('pet')}
            className="min-h-[44px]"
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            Acariciar
          </ActionButton>
          <ActionButton
            variant={fedToday ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => dispatchAction('feed')}
            className="min-h-[44px]"
          >
            <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
            {fedToday ? 'Servido ✓' : 'Alimentar'}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => dispatchAction('play')}
            className="min-h-[44px]"
          >
            <CircleDot className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
            Jugar
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => dispatchAction('trick')}
            className="min-h-[44px]"
          >
            <Zap className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            Truco
          </ActionButton>
          <ActionButton
            variant={resting ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => dispatchAction('rest')}
            className="min-h-[44px] col-span-2 sm:col-span-1"
          >
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            {resting ? 'Despertar' : 'Descansar'}
          </ActionButton>
        </div>

        {(lastActionNote || hasCheckedInToday) && (
          <p className="text-[11px] text-center text-[#045743] font-medium flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {lastActionNote ??
              `¡${petName} está feliz y al 100%! Vuelve mañana para mantener tu racha de ${streakCount} días.`}
          </p>
        )}
      </div>

      {/* Ruta visual de 7 nodos conectados */}
      <div className="relative pt-1">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-1/2 left-6 right-6 h-px bg-[#E5E7EB] -translate-y-1/2"
        />

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-7 gap-2">
          {DAYS.map((item) => {
            const completed =
              item.day < streakCount ||
              (item.day === streakCount && hasCheckedInToday);
            const isCurrent = item.day === streakCount && !hasCheckedInToday;

            return (
              <div
                key={item.day}
                className={`p-2 rounded-xl border text-center flex flex-col items-center justify-between gap-1.5 min-h-[84px] transition-colors ${
                  completed
                    ? 'bg-[#045743] text-[#FFFFFF] border-[#045743]'
                    : isCurrent
                      ? 'bg-[#FDECE8] text-[#C84B28] border-[#C84B28] ring-2 ring-[#C84B28]/35'
                      : item.highlight
                        ? 'bg-[#FFFFFF] text-[#111827] border-[#C84B28]/40'
                        : 'bg-[#FFFFFF] text-[#525252] border-[#E5E7EB]'
                }`}
              >
                <span className="text-[10px] font-mono font-semibold">
                  Día {item.day}
                </span>

                {completed ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : item.kind === 'shipping' ? (
                  <Truck className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                ) : item.highlight ? (
                  <Gift className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
                ) : (
                  <Coins className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                )}

                <span className="text-[10px] font-bold leading-tight">
                  {item.reward}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#045743]/10 border border-[#045743]/25 text-xs text-[#045743] flex items-center justify-between gap-2">
          <span>
            ¡Recompensa reclamada! Ganaste{' '}
            <strong>+{feedback.points} pts</strong>
            {feedback.coupon
              ? ` y desbloqueaste el código ${feedback.coupon}`
              : '.'}
          </span>
          {feedback.coupon && (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => onApplyCoupon(feedback.coupon!)}
              className="min-h-[44px] border-[#045743]/35 text-[#045743] hover:bg-[#045743]/15"
            >
              Aplicar
            </ActionButton>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <KineticRewardButton
          variant="terracotta"
          fullWidth
          readyPulse={!hasCheckedInToday}
          disabled={hasCheckedInToday}
          onClick={handleClaim}
        >
          {hasCheckedInToday
            ? 'Recompensa de hoy reclamada · Vuelve mañana'
            : 'Reclamar recompensa de hoy'}
        </KineticRewardButton>
        <p className="text-center font-mono text-[10px] text-[#525252]">
          {hasCheckedInToday
            ? `Si regresas mañana avanzarás al Día ${nextDayNumber} (${nextDayPreview}).`
            : `Al reclamar hoy aseguras ${nextDayPreview} sin perder tu avance.`}
        </p>
      </div>
    </div>
  );
}
