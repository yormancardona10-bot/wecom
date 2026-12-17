import { useState, type ReactNode } from 'react';
import { Gamepad2 } from 'lucide-react';
import { m, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { haptics } from '../../utils/haptics';

export type KineticRewardVariant = 'ink' | 'terracotta' | 'gold' | 'forest';

export interface KineticRewardButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: KineticRewardVariant;
  mode?: 'action' | 'header-games';
  readyPulse?: boolean;
  fullWidth?: boolean;
  points?: number;
  pendingRewardsCount?: number;
  playsAvailable?: number;
  children?: ReactNode;
}

const VARIANT_CLASSES: Record<KineticRewardVariant, string> = {
  ink: 'bg-[#1A1816] text-[#F5F1E8] border border-[#1A1816] border-b-[3px] border-b-[#0E0D0C] hover:bg-[#2A2623]',
  terracotta:
    'bg-[#C84B28] text-white border border-[#C84B28] border-b-[3px] border-b-[#8C3117] hover:bg-[#B44020]',
  gold: 'bg-[#C49A45] text-[#1A1816] border border-[#C49A45] border-b-[3px] border-b-[#8A6826] hover:bg-[#B88D38]',
  forest:
    'bg-[#045743] text-[#F5F1E8] border border-[#045743] border-b-[3px] border-b-[#02382B] hover:bg-[#034737]',
};

const GAMES_PREVIEW_ITEMS = [
  'Ruleta 3D',
  'Raspa y Gana',
  'Atrapa Cupones',
  'Caja Misteriosa',
  'Mascota',
];

/**
 * Botón de recompensas WECOM:
 * - En modo `header-games` (o sin `children`): Ficha Dorada Editorial "Juegos" para barra superior con vista previa en escritorio.
 * - En modo `action` (con `children`): Botón mecánico editorial con bisel físico 3px y halo magnético para los minijuegos.
 */
export function KineticRewardButton({
  variant = 'ink',
  mode,
  readyPulse = false,
  fullWidth = false,
  points = 0,
  pendingRewardsCount = 0,
  playsAvailable = 3,
  className = '',
  disabled = false,
  onPointerMove,
  onPointerLeave,
  onClick,
  type = 'button',
  children,
  ...rest
}: KineticRewardButtonProps) {
  const prefersReduced = useReducedMotion();
  const [pointer, setPointer] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const resolvedMode = mode ?? (children === undefined ? 'header-games' : 'action');

  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (e) => {
    if (!disabled) {
      haptics.tap();
    }
    onClick?.(e);
  };

  if (resolvedMode === 'header-games') {
    const hasPendingDaily = pendingRewardsCount > 0;
    const badgeValue = hasPendingDaily
      ? pendingRewardsCount
      : points > 0
        ? points
        : playsAvailable;
    const badgeAria = hasPendingDaily
      ? `${pendingRewardsCount} juegos o recompensas pendientes hoy`
      : points > 0
        ? `${points} puntos acumulados`
        : `${playsAvailable} jugadas disponibles`;

    return (
      <div className="relative group shrink-0">
        <m.button
          type={type}
          disabled={disabled}
          onClick={handleClick}
          whileTap={disabled || prefersReduced ? undefined : { scale: 0.97 }}
          aria-label={rest['aria-label'] ?? `Abrir Juegos y Premios 3D (${badgeAria})`}
          title={rest.title ?? 'Arena de Premios WECOM · 3D'}
          className={`h-9 px-2.5 sm:px-3 rounded-full bg-[#C49A45]/12 border border-[#C49A45]/50 text-[#1A1816] text-xs font-semibold tracking-tight hover:bg-[#C49A45]/22 hover:border-[#9A7426] inline-flex items-center gap-1.5 select-none cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] disabled:opacity-45 disabled:cursor-not-allowed ${className}`}
          {...rest}
        >
          <m.span
            className="inline-flex items-center justify-center shrink-0"
            whileHover={
              prefersReduced
                ? undefined
                : {
                    rotate: [-6, 6, 0],
                    transition: { duration: 0.35, ease: 'easeInOut' },
                  }
            }
          >
            <Gamepad2 className="w-4 h-4 text-[#8F6A20]" aria-hidden="true" />
          </m.span>

          <span className="whitespace-nowrap">Juegos</span>

          <span
            aria-label={badgeAria}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#C49A45]/25 text-[#6E4F12] font-mono text-[10px] font-bold leading-none tabular-nums"
          >
            {badgeValue}
            {hasPendingDaily && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#C84B28] shrink-0"
              />
            )}
          </span>
        </m.button>

        {/* Vista previa editorial en hover/foco (solo escritorio lg+, pointer-events-none) */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 absolute right-0 top-full mt-2 w-72 rounded-xl border border-[#1C1917]/14 bg-[#FFFFFF] p-3.5 shadow-lg z-50 text-left"
        >
          <p className="text-xs font-semibold text-[#1A1816] tracking-tight">
            Arena de Premios WECOM · 3D
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#57534E]">
            {GAMES_PREVIEW_ITEMS.join(' · ')}
          </p>
          <p className="mt-2 pt-2 border-t border-[#1C1917]/10 text-[11px] font-semibold text-[#045743]">
            Gana cupones aplicables en COP
          </p>
        </div>
      </div>
    );
  }

  const handlePointerMove: React.PointerEventHandler<HTMLButtonElement> = (e) => {
    if (!disabled && !prefersReduced && e.pointerType === 'mouse') {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setPointer({ x, y, active: true });
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave: React.PointerEventHandler<HTMLButtonElement> = (e) => {
    if (pointer.active) {
      setPointer((prev) => ({ ...prev, active: false }));
    }
    onPointerLeave?.(e);
  };

  const haloColor =
    variant === 'gold' ? 'rgba(255, 255, 255, 0.24)' : 'rgba(196, 154, 69, 0.22)';

  return (
    <m.button
      type={type}
      disabled={disabled}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      whileTap={
        disabled || prefersReduced
          ? undefined
          : {
              y: 2,
              transition: { type: 'spring', stiffness: 520, damping: 28 },
            }
      }
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold tabular-nums select-none cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] disabled:opacity-45 disabled:cursor-not-allowed ${
        fullWidth ? 'w-full' : ''
      } ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {/* Halo radial magnético en escritorio */}
      {pointer.active && !disabled && !prefersReduced && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-150"
          style={{
            background: `radial-gradient(120px circle at ${pointer.x}% ${pointer.y}%, ${haloColor}, transparent 70%)`,
          }}
        />
      )}

      {/* Barrido especular periódico cuando está listo para jugar */}
      {readyPulse && !disabled && !prefersReduced && (
        <m.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 50%, transparent 100%)',
          }}
          initial={{ left: '-65%' }}
          animate={{ left: ['-65%', '140%'] }}
          transition={{
            duration: 1.15,
            repeat: Infinity,
            repeatDelay: 2.65,
            ease: 'easeInOut',
          }}
        />
      )}

      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </m.button>
  );
}
