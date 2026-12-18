export function runViewTransition(update: () => void): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    update();
    return;
  }

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reducedMotion && typeof document.startViewTransition === 'function') {
    document.startViewTransition(() => {
      update();
    });
    return;
  }

  update();
}
