import { lazy, Suspense, useEffect, useState } from 'react';
import { Check, Coins, Flame, Gift, Heart, Pencil, Sparkles, Truck, Utensils } from 'lucide-react';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { ActionButton } from './ui/ActionButton';
import { KineticRewardButton } from './ui/KineticRewardButton';
import type { PetSpecies } from './games3d/StreakPet3D';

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

function readDailyPetCare(fallback: boolean): { fed: boolean; petted: boolean } {
  try {
    const raw = window.localStorage.getItem('wecom_pet_care_v1');
    if (!raw) return { fed: fallback, petted: fallback };
    const parsed = JSON.parse(raw) as { date?: string; fed?: boolean; petted?: boolean };
    if (parsed.date === getLocalTodayISO()) {
      return {
        fed: Boolean(parsed.fed || fallback),
        petted: Boolean(parsed.petted || fallback),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { fed: fallback, petted: fallback };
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
      return window.localStorage.getItem('wecom_pet_name') || 'Max';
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
  const [feedTrigger, setFeedTrigger] = useState(0);
  const [petTrigger, setPetTrigger] = useState(0);

  useEffect(() => {
    try {
      window.localStorage.setItem('wecom_pet_species', species);
      window.localStorage.setItem('wecom_pet_name', petName);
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
        })
      );
    } catch {
      // ignore
    }
  }, [fedToday, pettedToday]);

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 p-4 bg-white rounded-2xl border border-[#1C1917]/15">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#FDECE8] text-[#C84B28] flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 fill-[#C84B28]" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#1A1816] tabular-nums">
              Tu racha actual: {streakCount} de 7 días
            </p>
            <p className="text-xs text-[#57534E]">
              Día 3: RACHA15 (15%) · Día 5: Envío Gratis · Día 7: RACHA30 (30%) + 100 pts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECE6DA] text-xs font-bold text-[#1A1816] tabular-nums shrink-0">
          <Coins className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
          <span>{points} pts</span>
        </div>
      </div>

      {/* Mascota Virtual 3D WECOM */}
      <div className="p-4 bg-white rounded-2xl border border-[#1C1917]/15 space-y-3">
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
                className={`min-h-[34px] px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  species === opt.id
                    ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                    : 'bg-[#F5F1E8] text-[#57534E] border-[#1A1816]/15 hover:text-[#1A1816]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F5F1E8] border border-[#1A1816]/15 rounded-lg focus-within:border-[#C84B28]">
            <Pencil className="w-3 h-3 text-[#57534E] shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={petName}
              maxLength={16}
              onChange={(e) => setPetName(e.target.value)}
              aria-label="Nombre de tu mascota"
              className="w-20 bg-transparent text-xs font-bold text-[#1A1816] text-center focus:outline-none"
            />
          </label>
        </div>

        <Suspense
          fallback={
            <div className="h-[245px] sm:h-[280px] w-full rounded-2xl border border-[#1A1816]/15 bg-[#EAE3D5]/60 flex items-center justify-center text-xs text-[#57534E]">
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
            onTapPet={() => {
              haptics.tap();
              soundFx.playTick();
              setPettedToday(true);
              setPetTrigger((c) => c + 1);
            }}
          />
        </Suspense>

        {/* Indicadores Energía & Felicidad */}
        <div className="grid grid-cols-2 gap-3 px-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#57534E]">
              <span>Energía</span>
              <span className="font-mono font-bold text-[#1A1816] tabular-nums">
                {fedToday ? '100%' : '55%'}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#ECE6DA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C84B28] transition-all duration-300"
                style={{ width: fedToday ? '100%' : '55%' }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#57534E]">
              <span>Felicidad</span>
              <span className="font-mono font-bold text-[#1A1816] tabular-nums">
                {pettedToday ? '100%' : '60%'}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#ECE6DA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#045743] transition-all duration-300"
                style={{ width: pettedToday ? '100%' : '60%' }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ActionButton
            variant={fedToday ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => {
              haptics.success();
              soundFx.playDrop();
              setFedToday(true);
              setFeedTrigger((c) => c + 1);
            }}
          >
            <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
            {fedToday ? 'Energía 100% ✓' : 'Alimentar'}
          </ActionButton>
          <ActionButton
            variant={pettedToday ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => {
              haptics.reward();
              soundFx.playTick();
              setPettedToday(true);
              setPetTrigger((c) => c + 1);
            }}
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            {pettedToday ? 'Felicidad 100% ✓' : 'Acariciar / Jugar'}
          </ActionButton>
        </div>

        {hasCheckedInToday && (
          <p className="text-[11px] text-center text-[#045743] font-medium flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            ¡{petName} está feliz y al 100%! Vuelve mañana para mantener tu racha de {streakCount} días.
          </p>
        )}
      </div>

      {/* Ruta visual de 7 nodos conectados */}
      <div className="relative pt-1">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-1/2 left-6 right-6 h-px bg-[#1C1917]/15 -translate-y-1/2"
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
                    ? 'bg-[#2F5E4E] text-white border-[#2F5E4E]'
                    : isCurrent
                      ? 'bg-[#FDECE8] text-[#C84B28] border-[#C84B28] ring-2 ring-[#C84B28]/35'
                      : item.highlight
                        ? 'bg-white text-[#1A1816] border-[#C84B28]/40'
                        : 'bg-white text-[#57534E] border-[#1C1917]/12'
                }`}
              >
                <span className="text-[10px] font-mono font-semibold">
                  Día {item.day}
                </span>

                {completed ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : item.kind === 'shipping' ? (
                  <Truck className="w-4 h-4 text-[#2F5E4E]" aria-hidden="true" />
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
        <div className="p-3.5 rounded-xl bg-[#2F5E4E]/10 border border-[#2F5E4E]/25 text-xs text-[#2F5E4E] flex items-center justify-between gap-2">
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
              className="border-[#2F5E4E]/35 text-[#2F5E4E] hover:bg-[#2F5E4E]/15"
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
        <p className="text-center font-mono text-[10px] text-[#57534E]">
          {hasCheckedInToday
            ? `Si regresas mañana avanzarás al Día ${nextDayNumber} (${nextDayPreview}).`
            : `Al reclamar hoy aseguras ${nextDayPreview} sin perder tu avance.`}
        </p>
      </div>
    </div>
  );
}
