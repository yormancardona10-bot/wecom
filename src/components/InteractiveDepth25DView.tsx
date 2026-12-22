import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Move, Sparkles } from 'lucide-react';
import type { ProductDepthMapData } from '../types/store';
import { haptics } from '../utils/haptics';
import { generateDepthMapForImage } from '../utils/multiViewGenerator';
import { ResilientImage } from './ResilientImage';

interface InteractiveDepth25DViewProps {
  imageSrc: string;
  alt: string;
  depthMap?: ProductDepthMapData | null;
  surface?: 'light' | 'dark';
  showAngleControls?: boolean;
  externalTiltX?: number;
  externalTiltY?: number;
  bare?: boolean;
  className?: string;
}

const RENDER_DIM = 220;
const ANGLE_STEPS = [-20, -10, 0, 10, 20];

export function InteractiveDepth25DView({
  imageSrc,
  alt,
  depthMap: externalDepthMap,
  surface = 'light',
  showAngleControls = true,
  externalTiltX,
  externalTiltY,
  bare = false,
  className = '',
}: InteractiveDepth25DViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const srcPixelsRef = useRef<Uint8ClampedArray | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [internalDepthMap, setInternalDepthMap] =
    useState<ProductDepthMapData | null>(externalDepthMap ?? null);
  const [tiltX, setTiltX] = useState(0);
  const [tiltY, setTiltY] = useState(10);
  const draggingRef = useRef(false);

  const reducedMotion = useMemo(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const activeDepthMap = externalDepthMap ?? internalDepthMap;
  const effectiveTiltX = externalTiltX ?? tiltX;
  const effectiveTiltY = externalTiltY ?? tiltY;

  useEffect(() => {
    if (externalDepthMap) {
      setInternalDepthMap(externalDepthMap);
      return;
    }
    if (!imageSrc) return;

    let cancelled = false;
    void generateDepthMapForImage(imageSrc).then((map) => {
      if (!cancelled) setInternalDepthMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [imageSrc, externalDepthMap]);

  // Pre-carga píxeles de imagen base en buffer 220x220 para desplazamiento 60fps
  useEffect(() => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') return;
    if (!imageSrc) return;

    let cancelled = false;
    setCanvasReady(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const off = document.createElement('canvas');
      off.width = RENDER_DIM;
      off.height = RENDER_DIM;
      const octx = off.getContext('2d');
      if (!octx) return;

      const scale = Math.max(
        RENDER_DIM / Math.max(1, img.naturalWidth || img.width),
        RENDER_DIM / Math.max(1, img.naturalHeight || img.height)
      );
      const dw = (img.naturalWidth || img.width) * scale;
      const dh = (img.naturalHeight || img.height) * scale;
      octx.drawImage(img, (RENDER_DIM - dw) / 2, (RENDER_DIM - dh) / 2, dw, dh);
      srcPixelsRef.current = octx.getImageData(0, 0, RENDER_DIM, RENDER_DIM).data;
      setCanvasReady(true);
    };
    img.onerror = () => {
      if (!cancelled) {
        srcPixelsRef.current = null;
        setCanvasReady(false);
      }
    };
    img.src = imageSrc;

    return () => {
      cancelled = true;
      draggingRef.current = false;
      img.onload = null;
      img.onerror = null;
      img.src = '';
      srcPixelsRef.current = null;
    };
  }, [imageSrc]);

  // Renderiza desplazamiento parallax por mapa de profundidad en <canvas>
  useEffect(() => {
    const canvas = canvasRef.current;
    const src = srcPixelsRef.current;
    if (!canvas || !src || !activeDepthMap || !canvasReady) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const outImg = ctx.createImageData(RENDER_DIM, RENDER_DIM);
    const dst = outImg.data;
    const { width: dw, height: dh, values } = activeDepthMap;

    const maxShift = reducedMotion ? 0 : 12;
    const normalizedYaw =
      Math.abs(effectiveTiltY) > 25
        ? Math.sin((effectiveTiltY * Math.PI) / 180)
        : effectiveTiltY / 20;
    const shiftX = normalizedYaw * maxShift;
    const shiftY = (effectiveTiltX / 20) * maxShift;

    for (let y = 0; y < RENDER_DIM; y++) {
      const dy = Math.min(dh - 1, Math.floor((y / RENDER_DIM) * dh));
      for (let x = 0; x < RENDER_DIM; x++) {
        const dx = Math.min(dw - 1, Math.floor((x / RENDER_DIM) * dw));
        const depthNorm = (values[dy * dw + dx] ?? 128) / 255 - 0.35;

        const sx = Math.max(
          0,
          Math.min(RENDER_DIM - 1, Math.round(x - shiftX * depthNorm))
        );
        const sy = Math.max(
          0,
          Math.min(RENDER_DIM - 1, Math.round(y - shiftY * depthNorm))
        );

        const sIdx = (sy * RENDER_DIM + sx) * 4;
        const dIdx = (y * RENDER_DIM + x) * 4;
        // Sutil relieve especular según altura en mapa de profundidad
        const lightBoost =
          depthNorm > 0.25 ? (effectiveTiltY / 20) * depthNorm * 10 : 0;

        dst[dIdx] = Math.max(0, Math.min(255, src[sIdx] + lightBoost));
        dst[dIdx + 1] = Math.max(0, Math.min(255, src[sIdx + 1] + lightBoost));
        dst[dIdx + 2] = Math.max(0, Math.min(255, src[sIdx + 2] + lightBoost));
        dst[dIdx + 3] = 255;
      }
    }

    ctx.putImageData(outImg, 0, 0);
  }, [activeDepthMap, canvasReady, effectiveTiltX, effectiveTiltY, reducedMotion]);

  const updateTiltFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTiltY(Math.max(-20, Math.min(20, Math.round(nx * 20))));
    setTiltX(Math.max(-16, Math.min(16, Math.round(-ny * 16))));
  };

  const isDark = surface === 'dark';

  if (bare) {
    return (
      <div className={`relative w-full h-full ${className}`}>
        <ResilientImage
          src={imageSrc}
          alt={alt}
          className={`w-full h-full object-cover ${
            canvasReady ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <canvas
          ref={canvasRef}
          width={RENDER_DIM}
          height={RENDER_DIM}
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            canvasReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center gap-2.5 w-full ${className}`}>
      <div
        role="region"
        aria-label={`Vista 2.5D interactiva de ${alt}`}
        onPointerDown={(e) => {
          if (externalTiltY !== undefined) return;
          draggingRef.current = true;
          updateTiltFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (externalTiltY !== undefined) return;
          if (draggingRef.current || e.pointerType === 'mouse') {
            updateTiltFromPointer(e);
          }
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
        }}
        style={{ perspective: '900px' }}
        className={`relative w-full aspect-square max-w-[340px] rounded-2xl overflow-hidden border touch-none select-none cursor-grab active:cursor-grabbing ${
          isDark
            ? 'border-white/25 bg-[#111827]/40 shadow-2xl'
            : 'border-[#E5E7EB] bg-[#F7F7F7] shadow-md'
        }`}
      >
        <div
          style={{
            transform: reducedMotion
              ? undefined
              : `rotateX(${(effectiveTiltX * 0.45).toFixed(1)}deg) rotateY(${(
                  effectiveTiltY * 0.55
                ).toFixed(1)}deg) scale(1.04)`,
          }}
          className="w-full h-full transition-transform duration-100 ease-out"
        >
          <ResilientImage
            src={imageSrc}
            alt={alt}
            className={`w-full h-full object-cover ${
              canvasReady ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <canvas
            ref={canvasRef}
            width={RENDER_DIM}
            height={RENDER_DIM}
            aria-hidden="true"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
              canvasReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#1A1816]/70 backdrop-blur-xs border border-white/15 text-[10px] font-mono text-[#F5F1E8] inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3 h-3 text-[#FDBA74]" aria-hidden="true" />
          <span>
            Relieve 2.5D · {effectiveTiltY > 0 ? `+${effectiveTiltY}` : effectiveTiltY}°
          </span>
        </div>

        {externalTiltY === undefined && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#1A1816]/60 text-[10px] font-medium text-[#F5F1E8]/90 inline-flex items-center gap-1"
          >
            <Move className="w-3 h-3" aria-hidden="true" />
            <span>Mueve para inclinar</span>
          </div>
        )}
      </div>

      {showAngleControls && (
        <div
          role="group"
          aria-label="Ángulos de inclinación 2.5D"
          className="flex flex-wrap items-center justify-center gap-1.5"
        >
          {ANGLE_STEPS.map((deg) => {
            const active = Math.abs(effectiveTiltY - deg) <= 3;
            return (
              <button
                key={deg}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  haptics.tick();
                  setTiltX(0);
                  setTiltY(deg);
                }}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-[#FFFFFF] text-[#111827] border-[#FFFFFF]'
                      : 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                    : isDark
                      ? 'bg-white/10 text-white/85 border-white/20 hover:bg-white/20'
                      : 'bg-[#FFFFFF] text-[#111827] border-[#E5E7EB] hover:bg-[#F7F7F7]'
                }`}
              >
                {deg > 0 ? `+${deg}°` : `${deg}°`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
