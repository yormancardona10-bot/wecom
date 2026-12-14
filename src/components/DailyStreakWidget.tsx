import { useState } from 'react';
import { Check, Coins, Flame, Gift, Truck } from 'lucide-react';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { ActionButton } from './ui/ActionButton';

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
  { day: 3, reward: '+25 pts · 15%', kind: 'coupon' as const, highlight: true },
  { day: 4, reward: '+20 pts', kind: 'points' as const },
  { day: 5, reward: 'Envío Gratis', kind: 'shipping' as const, highlight: true },
  { day: 6, reward: '+35 pts', kind: 'points' as const },
  {
    day: 7,
    reward: 'Caja + 30%',
    kind: 'mystery' as const,
    highlight: true,
  },
];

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
              Racha actual: {streakCount} {streakCount === 1 ? 'día' : 'días'} de 7
            </p>
            <p className="text-xs text-[#57534E]">
              Día 3: RACHA15 · Día 5: Envío Gratis · Día 7: Caja Misteriosa + 30%
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECE6DA] text-xs font-bold text-[#1A1816] tabular-nums shrink-0">
          <Coins className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
          <span>{points} pts</span>
        </div>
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
                      ? 'bg-[#FDECE8] text-[#C84B28] border-[#C84B28] ring-2 ring-[#C84B28]/25 animate-pulse motion-reduce:animate-none'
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
        <ActionButton
          variant="primary"
          size="md"
          fullWidth
          disabled={hasCheckedInToday}
          onClick={handleClaim}
        >
          {hasCheckedInToday
            ? 'Recompensa de hoy reclamada · Vuelve mañana'
            : 'Reclamar recompensa de hoy'}
        </ActionButton>
        <p className="text-center font-mono text-[10px] text-[#57534E]">
          {hasCheckedInToday
            ? `Si regresas mañana avanzarás al Día ${nextDayNumber} (${nextDayPreview}).`
            : `Al reclamar hoy aseguras ${nextDayPreview} sin perder tu avance.`}
        </p>
      </div>
    </div>
  );
}
