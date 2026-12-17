import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { wecomDb } from '../db/wecomDb';

export function PerfDiagnosticsOverlay() {
  const [enabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('perf') === '1';
  });

  const [fps, setFps] = useState(60);
  const [idbMs, setIdbMs] = useState<number>(0);
  const [skuCount, setSkuCount] = useState<number>(0);

  useEffect(() => {
    if (!enabled) return;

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

    const probeDb = async () => {
      const t0 = performance.now();
      try {
        const count = await wecomDb.products.count();
        setSkuCount(count);
      } catch {
        // Ignorar si IndexedDB no está disponible
      } finally {
        setIdbMs(Number((performance.now() - t0).toFixed(2)));
      }
    };

    void probeDb();
    const interval = window.setInterval(() => void probeDb(), 2000);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(interval);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <aside
      aria-label="Diagnóstico de rendimiento WECOM"
      className="fixed top-3 right-3 z-50 px-3 py-1.5 rounded-xl bg-[#1C1917]/95 text-[#F5F1E8] border border-white/15 shadow-xl font-mono text-[10px] flex items-center gap-2.5 tabular-nums"
    >
      <Activity className="w-3.5 h-3.5 text-[#A7F3D0]" aria-hidden="true" />
      <span>{fps} FPS</span>
      <span className="opacity-40">|</span>
      <span>IDB {idbMs} ms</span>
      <span className="opacity-40">|</span>
      <span>{skuCount} SKUs</span>
    </aside>
  );
}
