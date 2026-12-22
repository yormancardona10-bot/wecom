import { useEffect, type ReactNode } from 'react';

interface SmoothScrollProviderProps {
  children: ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (mediaQuery?.matches) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let destroyLenis: (() => void) | null = null;
    let handleMotionChange: ((e: MediaQueryListEvent) => void) | null = null;

    const timerId = window.setTimeout(() => {
      void import('lenis')
        .then(({ default: Lenis }) => {
          if (cancelled || mediaQuery?.matches) return;

          const lenis = new Lenis({
            lerp: 0.1,
            smoothWheel: true,
            prevent: (node) => {
              if (!(node instanceof HTMLElement)) return false;
              return Boolean(
                node.closest('[data-lenis-prevent], [role="dialog"], [aria-modal="true"]')
              );
            },
          });

          const raf = (time: number) => {
            lenis.raf(time);
            rafId = window.requestAnimationFrame(raf);
          };

          rafId = window.requestAnimationFrame(raf);

          handleMotionChange = (e: MediaQueryListEvent) => {
            if (e.matches) {
              window.cancelAnimationFrame(rafId);
              lenis.destroy();
            }
          };

          mediaQuery?.addEventListener('change', handleMotionChange);
          destroyLenis = () => {
            if (handleMotionChange) {
              mediaQuery?.removeEventListener('change', handleMotionChange);
            }
            window.cancelAnimationFrame(rafId);
            lenis.destroy();
          };
        })
        .catch(() => {
          // Fallback silencioso a scroll nativo
        });
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      destroyLenis?.();
    };
  }, []);

  return <>{children}</>;
}
