import type { ReactNode } from 'react';
import { m, type HTMLMotionProps } from 'motion/react';

export type ActionButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'pill-filter';
export type ActionButtonSurface = 'light' | 'dark';
export type ActionButtonSize = 'md' | 'sm' | 'icon';

export interface ActionButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ActionButtonVariant;
  surface?: ActionButtonSurface;
  size?: ActionButtonSize;
  active?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<
  ActionButtonSurface,
  Record<ActionButtonVariant, string>
> = {
  light: {
    primary:
      'rounded-md bg-[#1A1816] text-[#F5F1E8] border border-[#1A1816] hover:bg-[#C84B28] hover:border-[#C84B28] shadow-sm',
    secondary:
      'rounded-md bg-transparent text-[#1A1816] border border-[#1A1816]/20 hover:border-[#1A1816]/50 hover:bg-[#ECE6DA]',
    ghost:
      'rounded-md bg-transparent text-[#1A1816]/75 border border-transparent hover:text-[#1A1816] hover:bg-[#1A1816]/[0.06] hover:underline underline-offset-4 decoration-1',
    danger:
      'rounded-md bg-transparent text-[#D9381E] border border-[#D9381E]/35 hover:bg-[#D9381E] hover:border-[#D9381E] hover:text-white',
    'pill-filter':
      'rounded-full bg-[#E8E1D3] text-[#1A1816] border border-transparent hover:bg-[#DED5C3]',
  },
  dark: {
    primary:
      'rounded-md bg-white text-[#1C1917] border border-white hover:bg-[#F5F1E8] shadow-lg',
    secondary:
      'rounded-md bg-transparent text-white border border-white/25 hover:border-white/55 hover:bg-white/12',
    ghost:
      'rounded-md bg-transparent text-white/80 border border-transparent hover:text-white hover:bg-white/12',
    danger:
      'rounded-md bg-[#D9381E]/15 text-[#FCA5A5] border border-[#D9381E]/45 hover:bg-[#D9381E] hover:border-[#D9381E] hover:text-white',
    'pill-filter':
      'rounded-full bg-white/15 text-white border border-transparent hover:bg-white/25',
  },
};

const ACTIVE_PILL_CLASSES: Record<ActionButtonSurface, string> = {
  light:
    'rounded-full bg-[#1A1816] text-[#F5F1E8] border border-transparent hover:bg-[#1A1816]',
  dark: 'rounded-full bg-white text-[#1C1917] border border-transparent hover:bg-white',
};

const SIZE_CLASSES: Record<ActionButtonSize, string> = {
  md: 'min-h-[44px] px-5 py-2.5 text-[13px] font-semibold gap-2',
  sm: 'min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-medium gap-2',
  icon: 'min-h-[44px] min-w-[44px] p-2 justify-center gap-2',
};

export function ActionButton({
  variant = 'secondary',
  surface = 'light',
  size = 'md',
  active = false,
  loading = false,
  fullWidth = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: ActionButtonProps) {
  const isDisabled = disabled || loading;
  const resolvedVariantClass =
    variant === 'pill-filter' && active
      ? ACTIVE_PILL_CLASSES[surface]
      : VARIANT_CLASSES[surface][variant];
  const resolvedSizeClass =
    variant === 'pill-filter' && size !== 'icon'
      ? 'min-h-[44px] sm:h-9 sm:min-h-[36px] px-4 text-xs font-medium gap-2'
      : SIZE_CLASSES[size];
  const focusRingClass =
    surface === 'dark'
      ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
      : 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]';

  return (
    <m.button
      type={type}
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      className={`inline-flex items-center justify-center transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums ${focusRingClass} disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${resolvedVariantClass} ${resolvedSizeClass} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="w-3.5 h-3.5 rounded-full border border-current border-t-transparent animate-spin motion-reduce:animate-none shrink-0"
        />
      )}
      {children}
    </m.button>
  );
}
