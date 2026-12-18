import { useEffect, useRef, useState } from 'react';
import { formatCOP } from '../../data/catalog';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function formatAnimatedCOPValue(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return formatCOP(safe);
}

export function formatAnimatedCountValue(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('es-CO');
}

interface AnimatedNumberBaseProps {
  value: number;
  durationMs?: number;
  formatter: (val: number) => string;
  className?: string;
}

function useAnimatedValue(
  target: number,
  durationMs = 280
): number {
  const [displayValue, setDisplayValue] = useState<number>(target);
  const currentRef = useRef<number>(target);

  useEffect(() => {
    const safeTarget = Number.isFinite(target) ? target : 0;
    if (
      typeof window === 'undefined' ||
      prefersReducedMotion() ||
      durationMs <= 0 ||
      Math.abs(safeTarget - currentRef.current) < 1
    ) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const startValue = currentRef.current;
    const delta = safeTarget - startValue;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = startValue + delta * eased;
      currentRef.current = nextVal;
      setDisplayValue(nextVal);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, durationMs]);

  return displayValue;
}

export function AnimatedNumber({
  value,
  durationMs = 280,
  formatter,
  className = '',
}: AnimatedNumberBaseProps) {
  const animated = useAnimatedValue(value, durationMs);
  return (
    <span className={`tabular-nums ${className}`}>
      {formatter(animated)}
    </span>
  );
}

export function AnimatedCOP({
  value,
  durationMs = 280,
  prefix = '',
  className = '',
}: {
  value: number;
  durationMs?: number;
  prefix?: string;
  className?: string;
}) {
  return (
    <AnimatedNumber
      value={value}
      durationMs={durationMs}
      formatter={(v) => `${prefix}${formatAnimatedCOPValue(v)}`}
      className={className}
    />
  );
}

export function AnimatedCount({
  value,
  durationMs = 240,
  suffix = '',
  className = '',
}: {
  value: number;
  durationMs?: number;
  suffix?: string;
  className?: string;
}) {
  const animated = useAnimatedValue(value, durationMs);
  const [pulsing, setPulsing] = useState(false);
  const prevValRef = useRef(value);

  useEffect(() => {
    if (prevValRef.current !== value) {
      prevValRef.current = value;
      setPulsing(true);
      const timer = setTimeout(() => setPulsing(false), 400);
      return () => clearTimeout(timer);
    }
  }, [value]);

  return (
    <span
      className={`tabular-nums inline-block transition-transform duration-300 ${
        pulsing ? 'scale-125 text-[#C84B28]' : 'scale-100'
      } ${className}`}
    >
      {formatAnimatedCountValue(animated)}{suffix}
    </span>
  );
}
