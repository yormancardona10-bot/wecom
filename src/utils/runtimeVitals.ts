export interface RuntimeVitalEvent {
  id: string;
  kind: 'LCP' | 'CLS' | 'INP' | 'TTFB' | 'ERROR' | 'REJECTION';
  value?: number;
  message?: string;
  timestamp: number;
}

export interface RuntimeVitalsSnapshot {
  lcpMs: number | null;
  clsScore: number | null;
  inpMs: number | null;
  ttfbMs: number | null;
  heapUsedMb: number | null;
  events: RuntimeVitalEvent[];
}

const MAX_RING_EVENTS = 50;
const ringEvents: RuntimeVitalEvent[] = [];
const listeners = new Set<() => void>();

let initialized = false;
let lcpMs: number | null = null;
let clsScore: number | null = null;
let inpMs: number | null = null;
let ttfbMs: number | null = null;

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Silencioso
    }
  }
}

export function recordRuntimeEvent(
  event: Omit<RuntimeVitalEvent, 'id' | 'timestamp'>
): void {
  const entry: RuntimeVitalEvent = {
    ...event,
    id: `vit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  ringEvents.unshift(entry);
  if (ringEvents.length > MAX_RING_EVENTS) {
    ringEvents.length = MAX_RING_EVENTS;
  }
  notifyListeners();
}

export function getRuntimeVitalsSnapshot(): RuntimeVitalsSnapshot {
  let heapUsedMb: number | null = null;
  if (typeof performance !== 'undefined') {
    const perfWithMem = performance as Performance & {
      memory?: { usedJSHeapSize?: number };
    };
    if (typeof perfWithMem.memory?.usedJSHeapSize === 'number') {
      heapUsedMb =
        Math.round((perfWithMem.memory.usedJSHeapSize / (1024 * 1024)) * 10) /
        10;
    }
  }

  return {
    lcpMs,
    clsScore,
    inpMs,
    ttfbMs,
    heapUsedMb,
    events: [...ringEvents],
  };
}

export function subscribeRuntimeVitals(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initRuntimeVitals(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // TTFB desde Navigation Timing
  try {
    const navEntries = performance.getEntriesByType?.('navigation');
    const nav = navEntries?.[0] as PerformanceNavigationTiming | undefined;
    if (nav && typeof nav.responseStart === 'number') {
      ttfbMs = Math.round(nav.responseStart - nav.requestStart);
      recordRuntimeEvent({ kind: 'TTFB', value: ttfbMs });
    }
  } catch {
    // Silencioso
  }

  // PerformanceObserver para LCP, CLS e INP/event
  if (typeof PerformanceObserver === 'function') {
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) {
          lcpMs = Math.round(last.startTime);
          recordRuntimeEvent({ kind: 'LCP', value: lcpMs });
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // No soportado en este navegador
    }

    try {
      let clsAccum = 0;
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            value?: number;
            hadRecentInput?: boolean;
          };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            clsAccum += shift.value;
          }
        }
        clsScore = Math.round(clsAccum * 1000) / 1000;
        recordRuntimeEvent({ kind: 'CLS', value: clsScore });
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch {
      // No soportado
    }

    try {
      const inpObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (typeof entry.duration === 'number') {
            inpMs = Math.max(inpMs ?? 0, Math.round(entry.duration));
          }
        }
        if (inpMs !== null) {
          recordRuntimeEvent({ kind: 'INP', value: inpMs });
        }
      });
      inpObserver.observe({ type: 'event', buffered: true });
    } catch {
      // No soportado
    }
  }

  window.addEventListener('error', (event) => {
    recordRuntimeEvent({
      kind: 'ERROR',
      message: event.message || 'Error de ejecución en ventana',
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason =
      event.reason instanceof Error
        ? event.reason.message
        : String(event.reason ?? 'Promesa rechazada sin capturar');
    recordRuntimeEvent({
      kind: 'REJECTION',
      message: reason,
    });
  });
}
