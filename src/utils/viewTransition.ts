export function runViewTransition(update: () => void): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    update();
    return false;
  }

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      finished?: Promise<unknown>;
      updateCallbackDone?: Promise<unknown>;
    };
  };

  if (!reducedMotion && typeof doc.startViewTransition === 'function') {
    try {
      const transition = doc.startViewTransition(() => {
        update();
      });
      transition?.finished?.catch?.(() => {
        // Ignorar abortos por navegación rápida
      });
      transition?.updateCallbackDone?.catch?.(() => {
        // Ignorar si el DOM cambia antes del frame siguiente
      });
      return true;
    } catch {
      // Fallback directo si startViewTransition falla en el entorno actual
    }
  }

  update();
  return false;
}
