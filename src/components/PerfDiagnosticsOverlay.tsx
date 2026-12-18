import { useEffect, useState } from 'react';
import { Activity, EyeOff, Wifi, WifiOff } from 'lucide-react';
import { wecomDb } from '../db/wecomDb';
import {
  getRuntimeVitalsSnapshot,
  subscribeRuntimeVitals,
  type RuntimeVitalsSnapshot,
} from '../utils/runtimeVitals';
import { tabSyncBus } from '../utils/tabSyncBus';

interface PerfDiagnosticsOverlayProps {
  forceEnabled?: boolean;
}

function formatMs(value: number | null): string {
  return value === null ? '—' : `${value} ms`;
}

function formatCls(value: number | null): string {
  return value === null ? '—' : value.toFixed(3);
}

export function PerfDiagnosticsOverlay({
  forceEnabled = false,
}: PerfDiagnosticsOverlayProps) {
  const [queryEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('perf') === '1';
  });
  const enabled = forceEnabled || queryEnabled;

  const [hidden, setHidden] = useState(false);
  const [fps, setFps] = useState(60);
  const [idbMs, setIdbMs] = useState<number>(0);
  const [skuCount, setSkuCount] = useState<number>(0);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [connectedTabs, setConnectedTabs] = useState<number>(() =>
    tabSyncBus.getConnectedTabsCount()
  );
  const [vitals, setVitals] = useState<RuntimeVitalsSnapshot>(() =>
    getRuntimeVitalsSnapshot()
  );

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let frames = 0;
    let lastSample = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastSample;
      if (elapsed >= 500) {
        setFps(Math.round((frames * 1000) / elapsed));
        frames = 0;
        lastSample = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    const syncVitals = () => {
      setVitals(getRuntimeVitalsSnapshot());
    };
    syncVitals();
    const unsubscribeVitals = subscribeRuntimeVitals(syncVitals);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const syncTabs = () => {
      setConnectedTabs(tabSyncBus.getConnectedTabsCount());
    };
    syncTabs();
    const tabsInterval = window.setInterval(syncTabs, 3000);

    const probeDb = async () => {
      const t0 = performance.now();
      try {
        const count = await wecomDb.products.count();
        if (!cancelled) setSkuCount(count);
      } catch {
        // Ignorar si IndexedDB no está disponible
      } finally {
        if (!cancelled) {
          setIdbMs(Number((performance.now() - t0).toFixed(2)));
        }
      }
    };

    void probeDb();
    const dbInterval = window.setInterval(() => void probeDb(), 2000);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearInterval(dbInterval);
      window.clearInterval(tabsInterval);
      unsubscribeVitals();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [enabled]);

  if (!enabled) return null;

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => setHidden(false)}
        aria-label="Mostrar diagnóstico de rendimiento"
        className="fixed top-3 right-3 z-50 px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#525252] border border-[#E5E7EB] shadow-md font-mono text-[10px] font-semibold uppercase tracking-wider tabular-nums hover:text-[#045743] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#045743] cursor-pointer"
      >
        Perf
      </button>
    );
  }

  return (
    <aside
      aria-label="Diagnóstico de rendimiento WECOM"
      className="fixed top-3 right-3 z-50 max-w-[calc(100vw-1.5rem)] px-3 py-1.5 rounded-xl bg-[#FFFFFF]/97 text-[#111827] border border-[#E5E7EB] shadow-xl font-mono text-[10px] flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums"
    >
      <Activity className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />

      <span className="font-semibold">{fps} FPS</span>
      <span aria-hidden="true" className="text-[#E5E7EB]">|</span>

      <span className="text-[#525252]">IDB {idbMs} ms</span>
      <span aria-hidden="true" className="text-[#E5E7EB]">|</span>

      <span className="text-[#525252]">{skuCount} SKUs</span>

      {vitals.lcpMs !== null && (
        <>
          <span aria-hidden="true" className="text-[#E5E7EB]">|</span>
          <span className="text-[#525252]">LCP {formatMs(vitals.lcpMs)}</span>
        </>
      )}

      {vitals.clsScore !== null && (
        <>
          <span aria-hidden="true" className="text-[#E5E7EB]">|</span>
          <span className="text-[#525252]">CLS {formatCls(vitals.clsScore)}</span>
        </>
      )}

      {vitals.inpMs !== null && (
        <>
          <span aria-hidden="true" className="text-[#E5E7EB]">|</span>
          <span className="text-[#525252]">INP {formatMs(vitals.inpMs)}</span>
        </>
      )}

      <span aria-hidden="true" className="text-[#E5E7EB]">|</span>
      <span
        className={`inline-flex items-center gap-1 font-semibold ${
          isOnline ? 'text-[#045743]' : 'text-[#C84B28]'
        }`}
      >
        {isOnline ? (
          <Wifi className="w-3 h-3" aria-hidden="true" />
        ) : (
          <WifiOff className="w-3 h-3" aria-hidden="true" />
        )}
        {isOnline ? 'Online' : 'Offline'}
      </span>

      <span aria-hidden="true" className="text-[#E5E7EB]">|</span>
      <span
        className="text-[#525252]"
        title="Pestañas activas con sincronización"
      >
        {connectedTabs} pestañas
      </span>

      <button
        type="button"
        onClick={() => setHidden(true)}
        aria-label="Ocultar diagnóstico de rendimiento"
        title="Ocultar diagnóstico de rendimiento"
        className="ml-0.5 inline-flex items-center justify-center rounded-md p-1 text-[#525252] hover:text-[#045743] hover:bg-[#045743]/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#045743] cursor-pointer"
      >
        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </aside>
  );
}
