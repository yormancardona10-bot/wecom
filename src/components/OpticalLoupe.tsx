import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Maximize2 } from 'lucide-react';

export type OpticalZoomLevel = 2.2 | 3.2;

interface OpticalLoupeProps {
  src: string;
  active: boolean;
  nightMode?: boolean;
  objectFit?: 'contain' | 'cover';
  zoomFactor?: OpticalZoomLevel;
  onChangeZoomFactor?: (zoom: OpticalZoomLevel) => void;
  onOpenLightbox?: () => void;
  children: ReactNode;
}

interface StageMetrics {
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
}

export function OpticalLoupe({
  src,
  active,
  nightMode = false,
  objectFit = 'contain',
  zoomFactor = 2.2,
  onChangeZoomFactor,
  onOpenLightbox,
  children,
}: OpticalLoupeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState({ x: 50, y: 50 });
  const [pointerInside, setPointerInside] = useState(false);
  const [internalZoom, setInternalZoom] = useState<OpticalZoomLevel>(zoomFactor);
  const [metrics, setMetrics] = useState<StageMetrics>({
    width: 380,
    height: 380,
    naturalWidth: 1,
    naturalHeight: 1,
  });

  const effectiveZoom = onChangeZoomFactor ? zoomFactor : internalZoom;
  const setZoom = (next: OpticalZoomLevel) => {
    setInternalZoom(next);
    onChangeZoomFactor?.(next);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setMetrics((prev) => ({
          ...prev,
          width: rect.width,
          height: rect.height,
        }));
      }
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [active, src]);

  useEffect(() => {
    if (!src || typeof Image === 'undefined') return;
    let cancelled = false;
    const probe = new Image();
    probe.onload = () => {
      if (cancelled) return;
      if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
        setMetrics((prev) => ({
          ...prev,
          naturalWidth: probe.naturalWidth,
          naturalHeight: probe.naturalHeight,
        }));
      }
    };
    probe.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  const updateFromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    setMetrics((prev) =>
      prev.width === rect.width && prev.height === rect.height
        ? prev
        : { ...prev, width: rect.width, height: rect.height }
    );
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setCoords({ x, y });
  };

  // Exact fitted image dimensions matching CSS object-contain / object-cover
  const stageW = Math.max(1, metrics.width);
  const stageH = Math.max(1, metrics.height);
  const natW = Math.max(1, metrics.naturalWidth);
  const natH = Math.max(1, metrics.naturalHeight);
  const fitScale =
    objectFit === 'cover'
      ? Math.max(stageW / natW, stageH / natH)
      : Math.min(stageW / natW, stageH / natH);
  const fitW = natW * fitScale;
  const fitH = natH * fitScale;
  const offX = (stageW - fitW) / 2;
  const offY = (stageH - fitH) / 2;

  const lensSize = stageW < 300 ? 136 : 168;
  const lensRadius = lensSize / 2;
  const cursorX = (coords.x / 100) * stageW;
  const cursorY = (coords.y / 100) * stageH;

  const zoomedW = fitW * effectiveZoom;
  const zoomedH = fitH * effectiveZoom;
  const imgLeft = lensRadius - (cursorX - offX) * effectiveZoom;
  const imgTop = lensRadius - (cursorY - offY) * effectiveZoom;

  return (
    <div
      ref={containerRef}
      onPointerEnter={(e) => {
        if (!active) return;
        setPointerInside(true);
        updateFromEvent(e);
      }}
      onPointerDown={(e) => {
        if (!active) return;
        setPointerInside(true);
        updateFromEvent(e);
        if (e.pointerType === 'touch') {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }
      }}
      onPointerMove={(e) => {
        if (!active) return;
        setPointerInside(true);
        updateFromEvent(e);
      }}
      onPointerLeave={() => {
        setPointerInside(false);
      }}
      className={`relative w-full h-full ${
        active ? 'cursor-crosshair touch-none select-none' : ''
      }`}
    >
      {children}

      {active && (
        <>
          {/* Lente de precisión con imagen real escalada 1:1 al puntero (cero distorsión) */}
          <div
            data-testid="optical-loupe-lens"
            aria-hidden="true"
            style={{
              width: lensSize,
              height: lensSize,
              left: `${cursorX}px`,
              top: `${cursorY}px`,
            }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFFFFF] border-2 border-[#1A1816]/85 shadow-[0_18px_42px_-8px_rgba(26,24,22,0.38)] ring-2 ring-white/90 overflow-hidden transition-opacity duration-150 motion-reduce:transition-none z-20 ${
              pointerInside ? 'opacity-100' : 'opacity-90'
            } ${nightMode ? 'brightness-[0.88] contrast-[1.06]' : ''}`}
          >
            {src && (
              <img
                src={src}
                alt=""
                draggable={false}
                style={{
                  width: `${zoomedW}px`,
                  height: `${zoomedH}px`,
                  left: `${imgLeft}px`,
                  top: `${imgTop}px`,
                }}
                className="absolute max-w-none pointer-events-none select-none"
              />
            )}

            {/* Retícula milimétrica de enfoque central */}
            <div className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgba(26,24,22,0.12)]" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-[#1A1816]/20" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#1A1816]/20" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border border-[#C84B28] bg-[#C84B28]/10" />
          </div>

          {/* Controles superiores de aumento y pantalla completa */}
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 z-30 pointer-events-none"
          >
            <div
              aria-live="polite"
              className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-[#1A1816]/90 border border-white/20 px-2 py-1 text-white font-mono text-[10px] tracking-wider tabular-nums shadow-md"
            >
              <span>LUPA {effectiveZoom.toFixed(1)}×</span>
              <span className="text-white/40">·</span>
              <button
                type="button"
                onClick={() => setZoom(effectiveZoom === 2.2 ? 3.2 : 2.2)}
                className="px-1.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-bold transition-colors cursor-pointer"
                aria-label="Cambiar nivel de aumento de lupa"
              >
                {effectiveZoom === 2.2 ? '3.2×' : '2.2×'}
              </button>
              <span className="hidden sm:inline text-white/65 pl-0.5">
                X:{Math.round(coords.x)}% Y:{Math.round(coords.y)}%
              </span>
            </div>

            {onOpenLightbox && (
              <button
                type="button"
                onClick={onOpenLightbox}
                aria-label="Abrir inspección en pantalla completa"
                className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF]/95 hover:bg-[#FFFFFF] border border-[#E6E6E2] text-[#1A1816] font-mono text-[10px] font-semibold shadow-sm cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" aria-hidden="true" />
                <span>HD</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
