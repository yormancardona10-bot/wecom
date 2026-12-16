import { useState, type ReactNode } from 'react';
import { m, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { haptics } from '../../utils/haptics';

export type KineticRewardVariant = 'ink' | 'terracotta' | 'gold' | 'forest';

export interface KineticRewardButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: KineticRewardVariant;
  readyPulse?: boolean;
  fullWidth?: boolean;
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

/**
 * Botón mecánico editorial con bisel físico 3px, barrido especular periódico
 * y halo magnético en escritorio. Respeta prefers-reduced-motion.
 */
export function KineticRewardButton({
  variant = 'ink',
  readyPulse = false,
  fullWidth = false,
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

  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (e) => {
    if (!disabled) {
      haptics.tap();
    }
    onClick?.(e);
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
