import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  Layers,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { Product, ProductHotspot, ProductVariant } from '../types/store';
import { useLightweightMode } from '../hooks/useLightweightMode';
import { haptics } from '../utils/haptics';
import {
  hasVerifiedRealRear,
  PRODUCT_TRUTH_REAR_HINT,
} from '../utils/multiViewGenerator';
import { InteractiveDepth25DView } from './InteractiveDepth25DView';
import { ResilientImage } from './ResilientImage';

const ModelViewerStage = lazy(() => import('./ModelViewerStage'));

type StudioLightingEnv = 'day' | 'warm' | 'night';
type CameraPresetId = 'front' | 'three-quarter' | 'profile' | 'rear';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  rotX: number;
  rotY: number;
  orbit: string;
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'front',
    label: 'Frente',
    rotX: 0,
    rotY: 0,
    orbit: '0deg 78deg 105%',
  },
  {
    id: 'three-quarter',
    label: '3/4',
    rotX: 6,
    rotY: -24,
    orbit: '-32deg 72deg 105%',
  },
  {
    id: 'profile',
    label: 'Perfil',
    rotX: 2,
    rotY: 62,
    orbit: '68deg 78deg 105%',
  },
  {
    id: 'rear',
    label: 'Atrás',
    rotX: 4,
    rotY: 180,
    orbit: '180deg 78deg 105%',
  },
];

function normalizeYawDeg(deg: number): number {
  let wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && deg > 0) wrapped = 180;
  return wrapped;
}

const LIGHTING_ENV_OPTIONS: Array<{
  id: StudioLightingEnv;
  label: string;
}> = [
  { id: 'day', label: 'Estudio Día' },
  { id: 'warm', label: 'Luz Cálida' },
  { id: 'night', label: 'Noche' },
];

interface ProductStage3DProps {
  product: Product;
  activeVariant?: ProductVariant;
  lightingMode: 'day' | 'night';
  sizeScaleClass: string;
}

function resolveDefaultLighting(
  lightingMode: 'day' | 'night',
  preset?: Product['lightingPreset']
): StudioLightingEnv {
  if (lightingMode === 'night') return 'night';
  if (preset === 'warm') return 'warm';
  return 'day';
}

export default function ProductStage3D({
  product,
  activeVariant,
  lightingMode,
  sizeScaleClass,
}: ProductStage3DProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const modelViewerRef = useRef<HTMLElement | null>(null);
  const draggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const pinchDistanceRef = useRef<number | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );

  const reducedMotion = useMemo(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const [rotX, setRotX] = useState(5);
  const [rotY, setRotY] = useState(-14);
  const targetRotRef = useRef({ x: 5, y: -14 });
  const currentRotRef = useRef({ x: 5, y: -14 });
  const dampRafRef = useRef<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [lightPos, setLightPos] = useState({ x: 35, y: 28 });
  const [hasInteracted, setHasInteracted] = useState(false);
  const { isLightweight2D, setLightweight2D } = useLightweightMode();
  const [autoRotate, setAutoRotate] = useState(!reducedMotion && !isLightweight2D);
  const [activePreset, setActivePreset] =
    useState<CameraPresetId>('three-quarter');
  const [studioLighting, setStudioLighting] = useState<StudioLightingEnv>(() =>
    resolveDefaultLighting(lightingMode, product.lightingPreset)
  );
  const hasVerifiedRear = useMemo(
    () => hasVerifiedRealRear(product),
    [product]
  );
  const [depthReliefOn, setDepthReliefOn] = useState(true);
  const rearImage = useMemo(() => {
    const storedRear = product.galleryViews?.find((v) => v.id === 'rear');
    return storedRear?.image && storedRear.image !== product.image
      ? storedRear.image
      : null;
  }, [product.galleryViews, product.image]);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);

  const rearHotspots: ProductHotspot[] = useMemo(
    () => [
      {
        id: `${product.id}-rear-hs-01`,
        label: '01 · Material y Acabado',
        detail: `${activeVariant?.label ?? 'Acabado de estudio'} · Color sellado con relieve PBR`,
        position: '-0.12m 0.08m -0.05m',
        xPct: 28,
        yPct: 34,
      },
      {
        id: `${product.id}-rear-hs-02`,
        label: '02 · Garantía WECOM 30 días',
        detail: 'Compra protegida en custodia Escrow hasta confirmar satisfacción.',
        position: '0.12m 0m -0.05m',
        xPct: 72,
        yPct: 50,
      },
      {
        id: `${product.id}-rear-hs-03`,
        label: '03 · Envío 24–48h Colombia',
        detail: 'Despacho nacional prioritario asegurado con guía verificada.',
        position: '0m -0.14m -0.05m',
        xPct: 38,
        yPct: 72,
      },
    ],
    [product.id, activeVariant?.label]
  );

  const hotspots: ProductHotspot[] = useMemo(() => {
    if (product.hotspots && product.hotspots.length > 0) {
      return product.hotspots.slice(0, 3);
    }
    return product.specs.slice(0, 3).map((spec, idx) => ({
      id: `${product.id}-auto-hs-${idx}`,
      label:
        idx === 0
          ? 'Arquitectura & Acabado'
          : idx === 1
            ? 'Especificación Clave'
            : 'Calibración & Uso',
      detail: spec,
      position:
        idx === 0
          ? '-0.12m 0.08m 0.05m'
          : idx === 1
            ? '0.12m -0.06m 0.05m'
            : '0m 0.14m -0.04m',
      xPct: idx === 0 ? 32 : idx === 1 ? 68 : 50,
      yPct: idx === 0 ? 36 : idx === 1 ? 64 : 24,
    }));
  }, [product]);

  const activeHotspot =
    [...hotspots, ...rearHotspots].find((h) => h.id === activeHotspotId) ??
    null;

  useEffect(() => {
    setStudioLighting(
      resolveDefaultLighting(lightingMode, product.lightingPreset)
    );
  }, [lightingMode, product.lightingPreset, product.id]);

  useEffect(() => {
    targetRotRef.current = { x: 5, y: -14 };
    currentRotRef.current = { x: 5, y: -14 };
    setRotX(5);
    setRotY(-14);
    setZoom(1);
    setActivePreset('three-quarter');
    setAutoRotate(!reducedMotion && !isLightweight2D);
    setActiveHotspotId(null);
  }, [product.id, reducedMotion, isLightweight2D]);

  useEffect(() => {
    return () => {
      if (dampRafRef.current !== null) {
        window.cancelAnimationFrame(dampRafRef.current);
        dampRafRef.current = null;
      }
    };
  }, []);

  const scheduleDampedOrbit = () => {
    if (isLightweight2D || reducedMotion) {
      currentRotRef.current = { ...targetRotRef.current };
      setRotX(targetRotRef.current.x);
      setRotY(targetRotRef.current.y);
      return;
    }
    if (dampRafRef.current !== null) return;
    const step = () => {
      const cur = currentRotRef.current;
      const tgt = targetRotRef.current;
      const dx = tgt.x - cur.x;
      let dy = ((tgt.y - cur.y + 540) % 360) - 180;
      if (Math.abs(dx) < 0.06 && Math.abs(dy) < 0.06) {
        cur.x = tgt.x;
        cur.y = normalizeYawDeg(tgt.y);
        setRotX(cur.x);
        setRotY(cur.y);
        dampRafRef.current = null;
        return;
      }
      cur.x += dx * 0.18;
      cur.y = normalizeYawDeg(cur.y + dy * 0.18);
      setRotX(cur.x);
      setRotY(cur.y);
      dampRafRef.current = window.requestAnimationFrame(step);
    };
    dampRafRef.current = window.requestAnimationFrame(step);
  };

  // Cierre limpio del hotspot con Escape (en captura para no cerrar la ficha padre) o clic fuera
  useEffect(() => {
    if (!activeHotspotId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setActiveHotspotId(null);
      }
    };

    const handleDocumentPointerDown = (e: MouseEvent | PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (!target.closest('[data-hotspot-control]')) {
        setActiveHotspotId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('pointerdown', handleDocumentPointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('pointerdown', handleDocumentPointerDown);
    };
  }, [activeHotspotId]);

  // Órbita continua 360° real habilitada para todo el catálogo (incluyendo 1 sola foto)
  useEffect(() => {
    if (product.model3dUrl || reducedMotion || isLightweight2D || !autoRotate) {
      return;
    }
    let rafId = 0;
    let prevTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.08, (now - prevTime) / 1000);
      prevTime = now;
      const t = now / 1000;

      setRotY((prev) => {
        const nextY = normalizeYawDeg(prev + dt * 28);
        currentRotRef.current.y = nextY;
        targetRotRef.current.y = nextY;
        return nextY;
      });
      const nextX = Math.cos(t * 0.7) * 5.5;
      currentRotRef.current.x = nextX;
      targetRotRef.current.x = nextX;
      setRotX(nextX);
      setLightPos({
        x: 50 + Math.sin(t * 0.85) * 24,
        y: 34 + Math.cos(t * 0.65) * 14,
      });
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(rafId);
  }, [product.model3dUrl, reducedMotion, isLightweight2D, autoRotate]);

  const markInteracted = () => {
    if (!hasInteracted) setHasInteracted(true);
  };

  const applyCameraPreset = (preset: CameraPreset) => {
    markInteracted();
    haptics.tick();
    setAutoRotate(false);
    setActivePreset(preset.id);
    if (dampRafRef.current !== null) {
      window.cancelAnimationFrame(dampRafRef.current);
      dampRafRef.current = null;
    }
    targetRotRef.current = { x: preset.rotX, y: preset.rotY };
    currentRotRef.current = { x: preset.rotX, y: preset.rotY };
    setRotX(preset.rotX);
    setRotY(preset.rotY);

    if (modelViewerRef.current) {
      modelViewerRef.current.setAttribute('camera-orbit', preset.orbit);
    }
  };

  const adjustZoom = (delta: number) => {
    markInteracted();
    haptics.tick();
    setZoom((z) =>
      Math.min(1.8, Math.max(0.85, Number((z + delta).toFixed(2))))
    );
  };

  const resetOrientation = () => {
    markInteracted();
    haptics.tick();
    setAutoRotate(false);
    setActivePreset('front');
    if (dampRafRef.current !== null) {
      window.cancelAnimationFrame(dampRafRef.current);
      dampRafRef.current = null;
    }
    targetRotRef.current = { x: 0, y: 0 };
    currentRotRef.current = { x: 0, y: 0 };
    setRotX(0);
    setRotY(0);
    setZoom(1);
    setLightPos({ x: 35, y: 28 });

    if (modelViewerRef.current) {
      modelViewerRef.current.setAttribute('camera-orbit', '0deg 78deg 105%');
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-hotspot-control]')) {
      return;
    }
    setActiveHotspotId(null);
    markInteracted();
    setAutoRotate(false);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLDivElement).setPointerCapture?.(e.pointerId);

    if (activePointersRef.current.size === 1) {
      draggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchDistanceRef.current = Math.hypot(
        pts[0].x - pts[1].x,
        pts[0].y - pts[1].y
      );
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      });
    }

    // Pinch-to-zoom con 2 dedos
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDistanceRef.current !== null) {
        const delta = (dist - pinchDistanceRef.current) * 0.005;
        setZoom((z) =>
          Math.min(1.8, Math.max(0.85, Number((z + delta).toFixed(2))))
        );
      }
      pinchDistanceRef.current = dist;
      return;
    }

    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      const lx = Math.max(
        5,
        Math.min(95, ((e.clientX - rect.left) / rect.width) * 100)
      );
      const ly = Math.max(
        5,
        Math.min(95, ((e.clientY - rect.top) / rect.height) * 100)
      );
      setLightPos({ x: lx, y: ly });
    }

    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    targetRotRef.current = {
      x: Math.max(-24, Math.min(24, targetRotRef.current.x - dy * 0.3)),
      y: normalizeYawDeg(targetRotRef.current.y + dx * 0.6),
    };
    scheduleDampedOrbit();
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchDistanceRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      draggingRef.current = false;
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 4) return;
    e.stopPropagation();
    markInteracted();
    const step = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) =>
      Math.min(1.8, Math.max(0.85, Number((z + step).toFixed(2))))
    );
  };

  const isNight = studioLighting === 'night';
  const isWarm = studioLighting === 'warm';
  const modelFov = `${Math.round(45 / zoom)}deg`;
  const activePresetObj = CAMERA_PRESETS.find((p) => p.id === activePreset);

  return (
    <div className="relative flex flex-col items-center justify-center w-full gap-2.5">
      {/* Selector superior de 3 ambientes de iluminación reales */}
      <div
        data-hotspot-control
        role="group"
        aria-label="Ambiente de iluminación del estudio 3D"
        className="inline-flex items-center rounded-full bg-[#FFFFFF] border border-[#E6E6E2] p-0.5 text-[10px] font-mono shadow-xs"
      >
        {LIGHTING_ENV_OPTIONS.map((env) => {
          const isSelected = studioLighting === env.id;
          return (
            <button
              key={env.id}
              type="button"
              onClick={() => {
                markInteracted();
                haptics.tick();
                setStudioLighting(env.id);
              }}
              aria-pressed={isSelected}
              className={`min-h-[30px] px-2.5 rounded-full inline-flex items-center gap-1 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#1A1816] text-white font-bold'
                  : 'text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              {env.id === 'night' ? (
                <Moon className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Sun
                  className={`w-3 h-3 ${env.id === 'warm' ? 'text-[#C49A45]' : ''}`}
                  aria-hidden="true"
                />
              )}
              <span>{env.label}</span>
            </button>
          );
        })}
      </div>

      {/* Escenario 3D con pedestal y sombra de contacto reactiva */}
      <div
        ref={stageRef}
        data-lenis-prevent
        onPointerDown={product.model3dUrl ? markInteracted : handlePointerDown}
        onPointerMove={product.model3dUrl ? undefined : handlePointerMove}
        onPointerUp={product.model3dUrl ? undefined : handlePointerUp}
        onPointerCancel={product.model3dUrl ? undefined : handlePointerUp}
        onWheel={product.model3dUrl ? undefined : handleWheel}
        style={{ perspective: '1150px' }}
        className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] flex items-center justify-center select-none touch-none ${
          product.model3dUrl ? '' : 'cursor-grab active:cursor-grabbing'
        } ${sizeScaleClass} transition-transform duration-300`}
      >
        {/* Base / Pedestal de estudio sutil con aro editorial 1px */}
        <div
          aria-hidden="true"
          style={{
            transform: `rotateX(74deg) rotateZ(${(rotY * 0.4).toFixed(1)}deg) scale(${(
              1 +
              (zoom - 1) * 0.08
            ).toFixed(2)})`,
          }}
          className={`pointer-events-none absolute -bottom-2 w-[84%] h-20 rounded-full border transition-colors duration-300 ${
            isNight
              ? 'border-white/15 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.1)_0%,rgba(0,0,0,0.55)_72%,transparent_100%)]'
              : isWarm
                ? 'border-amber-200/35 bg-[radial-gradient(ellipse_at_center,rgba(254,243,199,0.22)_0%,rgba(28,25,23,0.2)_72%,transparent_100%)]'
                : 'border-white/30 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.22)_0%,rgba(28,25,23,0.18)_72%,transparent_100%)]'
          }`}
        />

        {/* Sombra de contacto dinámica que responde al ángulo y zoom */}
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${(-rotY * 1.1).toFixed(1)}px, ${(
              14 +
              rotX * 0.45
            ).toFixed(1)}px, 0) scale(${(1.04 - (zoom - 1) * 0.12).toFixed(2)})`,
            opacity: isNight ? 0.78 : isWarm ? 0.48 : 0.4,
            filter: `blur(${Math.round(16 + Math.abs(rotX) * 0.35)}px)`,
          }}
          className="pointer-events-none absolute bottom-1 w-3/4 h-9 rounded-full bg-black transition-opacity duration-300"
        />

        {isLightweight2D ? (
          /* Modo Ligero (2D): Fotografía editorial nítida sin WebGL ni auto-giro */
          <div
            style={{ transform: `scale(${zoom})` }}
            className="relative w-full h-full rounded-3xl overflow-hidden border border-white/25 shadow-xl bg-[#1C1917]/30 transition-transform duration-200 ease-out"
          >
            <ResilientImage
              src={
                activePreset === 'rear' && hasVerifiedRear && rearImage
                  ? rearImage
                  : product.image
              }
              alt={product.imageAlt}
              fallbackTitle={product.name}
              className={`w-full h-full object-cover transition-[filter] duration-300 ${
                isNight
                  ? 'brightness-[0.74] contrast-[1.14] saturate-[0.9]'
                  : isWarm
                    ? 'brightness-[1.04] saturate-[1.1] sepia-[0.08]'
                    : 'brightness-[1.02] contrast-[1.02]'
              }`}
            />

            {activeVariant && (
              <div
                aria-hidden="true"
                style={{
                  background: `linear-gradient(135deg, ${activeVariant.colorHex}26 0%, transparent 56%)`,
                }}
                className="pointer-events-none absolute inset-0"
              />
            )}

            {hotspots.map((hs, idx) => {
              const isOpen = activeHotspotId === hs.id;
              const pinCode = String(idx + 1).padStart(2, '0');
              return (
                <button
                  key={hs.id}
                  type="button"
                  data-hotspot-control
                  onClick={(e) => {
                    e.stopPropagation();
                    markInteracted();
                    haptics.tick();
                    setActiveHotspotId(isOpen ? null : hs.id);
                  }}
                  style={{ left: `${hs.xPct}%`, top: `${hs.yPct}%` }}
                  aria-label={`Punto clave ${pinCode}: ${hs.label}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border text-[10px] font-mono font-bold flex items-center justify-center backdrop-blur-md transition-all cursor-pointer z-20 ${
                    isOpen
                      ? 'bg-[#F5F1E8] text-[#1C1917] border-[#F5F1E8] scale-110 shadow-lg'
                      : 'bg-[#1C1917]/75 text-white border-white/75 hover:bg-white hover:text-[#1C1917] hover:scale-110'
                  }`}
                >
                  {pinCode}
                </button>
              );
            })}
          </div>
        ) : product.model3dUrl ? (
          <Suspense
            fallback={
              <div className="relative w-full h-full rounded-3xl overflow-hidden border border-white/25 bg-[#1C1917]/30">
                <ResilientImage
                  src={product.image}
                  alt={product.imageAlt}
                  fallbackTitle={product.name}
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-x-0 bottom-3 flex justify-center">
                  <span className="font-mono text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-black/60 text-white border border-white/20">
                    Cargando modelo 3D...
                  </span>
                </div>
              </div>
            }
          >
            <ModelViewerStage
              modelViewerRef={modelViewerRef}
              product={product}
              activeVariant={activeVariant}
              hotspots={hotspots}
              activeHotspotId={activeHotspotId}
              autoRotate={autoRotate && !reducedMotion}
              cameraOrbit={activePresetObj?.orbit ?? '0deg 78deg 105%'}
              fieldOfView={modelFov}
              studioLighting={studioLighting}
              onToggleHotspot={(id) =>
                setActiveHotspotId((prev) => (prev === id ? null : id))
              }
            />
          </Suspense>
        ) : (
          /* Showroom 3D Doble Cara Extruido 360° (Frontal + Cantos + Posterior 180°) */
          <div
            style={{
              transform: `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(
                2
              )}deg) scale(${zoom})`,
              transformStyle: 'preserve-3d',
            }}
            className="relative w-full h-full rounded-3xl transition-transform duration-75 ease-out will-change-transform"
          >
            {/* Cantos laterales PBR cerrados para volumen real al girar */}
            <div
              aria-hidden="true"
              style={{
                width: '16px',
                transform: 'translateX(-8px) rotateY(-90deg)',
                backgroundColor: activeVariant?.colorHex ?? '#2B2623',
              }}
              className="pointer-events-none absolute inset-y-4 left-0 opacity-90 border-y border-[#C49A45]/45"
            />
            <div
              aria-hidden="true"
              style={{
                width: '16px',
                transform: 'translateX(8px) rotateY(90deg)',
                backgroundColor: activeVariant?.colorHex ?? '#2B2623',
              }}
              className="pointer-events-none absolute inset-y-4 right-0 opacity-90 border-y border-[#C49A45]/45"
            />

            {/* Cara Frontal (0° a ±90°) */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'translateZ(8px)',
              }}
              className="absolute inset-0 rounded-3xl overflow-hidden border border-white/25 shadow-2xl bg-[#1C1917]/30"
            >
              {depthReliefOn ? (
                <InteractiveDepth25DView
                  imageSrc={product.image}
                  alt={product.imageAlt}
                  depthMap={product.depthMap}
                  externalTiltX={rotX}
                  externalTiltY={rotY}
                  bare
                  className={`transition-[filter] duration-300 ${
                    isNight
                      ? 'brightness-[0.74] contrast-[1.14] saturate-[0.9]'
                      : isWarm
                        ? 'brightness-[1.04] saturate-[1.1] sepia-[0.08]'
                        : 'brightness-[1.02] contrast-[1.02]'
                  }`}
                />
              ) : (
                <ResilientImage
                  src={product.image}
                  alt={product.imageAlt}
                  fallbackTitle={product.name}
                  className={`w-full h-full object-cover transition-[filter] duration-300 ${
                    isNight
                      ? 'brightness-[0.74] contrast-[1.14] saturate-[0.9]'
                      : isWarm
                        ? 'brightness-[1.04] saturate-[1.1] sepia-[0.08]'
                        : 'brightness-[1.02] contrast-[1.02]'
                  }`}
                />
              )}

              {/* Halo especular dinámico que sigue al puntero / giro */}
              <div
                aria-hidden="true"
                style={{
                  background: isNight
                    ? `radial-gradient(circle at ${lightPos.x}% ${lightPos.y}%, rgba(226,232,240,0.3) 0%, rgba(15,23,42,0.44) 55%, rgba(0,0,0,0.68) 100%)`
                    : isWarm
                      ? `radial-gradient(circle at ${lightPos.x}% ${lightPos.y}%, rgba(254,243,199,0.4) 0%, rgba(251,191,36,0.08) 46%, rgba(28,25,23,0.22) 100%)`
                      : `radial-gradient(circle at ${lightPos.x}% ${lightPos.y}%, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.05) 48%, rgba(0,0,0,0.14) 100%)`,
                }}
                className="pointer-events-none absolute inset-0 transition-opacity duration-200"
              />

              {/* Reflejo ambiental del acabado / color de variante seleccionada */}
              {activeVariant && (
                <div
                  aria-hidden="true"
                  style={{
                    background: `linear-gradient(135deg, ${activeVariant.colorHex}33 0%, transparent 52%, ${activeVariant.colorHex}1F 100%)`,
                    boxShadow: `inset 0 0 28px ${activeVariant.colorHex}26`,
                  }}
                  className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                />
              )}

              {/* Pines numerados 1px (01, 02, 03) de puntos clave */}
              {hotspots.map((hs, idx) => {
                const isOpen = activeHotspotId === hs.id;
                const pinCode = String(idx + 1).padStart(2, '0');
                return (
                  <button
                    key={hs.id}
                    type="button"
                    data-hotspot-control
                    onClick={(e) => {
                      e.stopPropagation();
                      markInteracted();
                      haptics.tick();
                      setActiveHotspotId(isOpen ? null : hs.id);
                    }}
                    onMouseEnter={() => {
                      if (!hasInteracted) return;
                      setActiveHotspotId(hs.id);
                    }}
                    style={{ left: `${hs.xPct}%`, top: `${hs.yPct}%` }}
                    aria-label={`Punto clave ${pinCode}: ${hs.label}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border text-[10px] font-mono font-bold flex items-center justify-center backdrop-blur-md transition-all cursor-pointer z-20 ${
                      isOpen
                        ? 'bg-[#F5F1E8] text-[#1C1917] border-[#F5F1E8] scale-110 shadow-lg'
                        : 'bg-[#1C1917]/75 text-white border-white/75 hover:bg-white hover:text-[#1C1917] hover:scale-110'
                    }`}
                  >
                    {pinCode}
                  </button>
                );
              })}
            </div>

            {/* Cara Posterior 180° (Foto Real Verificada o Reverso Volumétrico PBR con 3 pines) */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg) translateZ(8px)',
              }}
              className="absolute inset-0 rounded-3xl overflow-hidden border border-[#C49A45]/55 shadow-2xl bg-[#1A1816]"
            >
              {hasVerifiedRear && rearImage ? (
                <>
                  <ResilientImage
                    src={rearImage}
                    alt={`${product.name} · Vista posterior 180°`}
                    fallbackTitle={`${product.name} (Atrás)`}
                    className={`w-full h-full object-cover transition-[filter] duration-300 ${
                      isNight
                        ? 'brightness-[0.72] contrast-[1.12] saturate-[0.88]'
                        : isWarm
                          ? 'brightness-[0.98] saturate-[1.05] sepia-[0.06]'
                          : 'brightness-[0.96] contrast-[1.03]'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25"
                  />
                  <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/65 border border-[#C49A45]/45 text-[10px] font-mono text-white/95">
                    Foto Real Verificada · 180°
                  </div>
                </>
              ) : (
                <div className="relative w-full h-full flex flex-col justify-between p-5 bg-[#1A1816] text-[#F5F1E8]">
                  {/* Relieve sutil posterior del contorno + tono material PBR + borde dorado */}
                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(circle at 50% 44%, ${
                        activeVariant?.colorHex ?? '#C84B28'
                      }38 0%, rgba(26,24,22,0.92) 72%)`,
                      boxShadow: 'inset 0 0 0 1px rgba(196, 154, 69, 0.42)',
                    }}
                    className="pointer-events-none absolute inset-2.5 rounded-2xl"
                  />
                  <img
                    src={product.image}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-8 w-[calc(100%-4rem)] h-[calc(100%-4rem)] object-cover rounded-2xl opacity-[0.14] scale-x-[-1] contrast-125 grayscale"
                  />

                  <div className="relative z-10 flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="px-2.5 py-1 rounded-full bg-[#C49A45]/20 border border-[#C49A45]/45 text-[#FDE68A]">
                      Vista 3D · 1 Foto
                    </span>
                    <span className="text-[#F5F1E8]/75">180° Completo</span>
                  </div>

                  <div className="relative z-10 text-center space-y-1 my-auto px-2">
                    <p className="text-xs font-bold text-[#F5F1E8] truncate">
                      {product.shortLabel}
                    </p>
                    <p className="text-[11px] text-[#F5F1E8]/75">
                      Acabado {activeVariant?.label ?? 'Estudio'} · Garantía Escrow
                    </p>
                  </div>

                  {/* 3 pines interactivos tipo Temu sobre el reverso 180° */}
                  {rearHotspots.map((pin, idx) => {
                    const isOpen = activeHotspotId === pin.id;
                    const pinCode = String(idx + 1).padStart(2, '0');
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        data-hotspot-control
                        onClick={(e) => {
                          e.stopPropagation();
                          markInteracted();
                          haptics.tick();
                          setActiveHotspotId(isOpen ? null : pin.id);
                        }}
                        style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                        aria-label={pin.label}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-full border text-[10px] font-mono font-bold inline-flex items-center gap-1 transition-all cursor-pointer z-20 ${
                          isOpen
                            ? 'bg-[#F5F1E8] text-[#1A1816] border-[#F5F1E8] scale-105'
                            : 'bg-[#1A1816]/85 text-[#FDE68A] border-[#C49A45]/60 hover:bg-[#C49A45] hover:text-[#1A1816]'
                        }`}
                      >
                        <span>{pinCode}</span>
                      </button>
                    );
                  })}

                  <div className="relative z-10 flex items-center justify-between text-[10px] text-[#F5F1E8]/75 border-t border-white/10 pt-2">
                    <span>Garantía WECOM 30 días</span>
                    <span className="text-[#C49A45]">Envío 24–48h Colombia</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Badge superior izquierdo de estado del estudio */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[10px] font-mono uppercase tracking-wider text-white/95 inline-flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-[#FDBA74]" aria-hidden="true" />
          <span>
            {isLightweight2D
              ? 'Modo Ligero · 2D'
              : product.model3dUrl
                ? 'Modelo 3D · 360°'
                : Math.abs(rotY) > 90
                  ? 'Estudio 3D · Vista Atrás'
                  : 'Estudio 3D · 360°'}
          </span>
        </div>

        {/* Etiqueta viva del acabado seleccionado sobre el visor */}
        {activeVariant && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[10px] font-mono text-white/95 inline-flex items-center gap-1.5 max-w-[155px]">
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
              style={{ backgroundColor: activeVariant.colorHex }}
              aria-hidden="true"
            />
            <span className="truncate">Acabado: {activeVariant.label}</span>
          </div>
        )}

        {/* Ficha técnica flotante del punto clave activo */}
        {activeHotspot && (
          <div
            data-hotspot-control
            role="dialog"
            aria-label={`Detalle ${activeHotspot.label}`}
            className="absolute bottom-3 inset-x-3 z-30 rounded-2xl bg-[#1C1917]/95 text-[#F5F1E8] border border-white/25 backdrop-blur-md px-3.5 py-2.5 shadow-xl flex items-start justify-between gap-2.5"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#FDBA74] font-bold">
                {activeHotspot.label}
              </p>
              <p className="font-mono text-[11px] leading-snug text-white/90">
                {activeHotspot.detail}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveHotspotId(null)}
              aria-label="Cerrar ficha técnica"
              className="min-w-[34px] min-h-[34px] rounded-full border border-white/20 flex items-center justify-center hover:bg-white/15 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Barra inferior 1px discreta de cámara y zoom funcional */}
      <div
        data-hotspot-control
        className="w-full max-w-[396px] rounded-2xl border border-[#E6E6E2] bg-[#FFFFFF] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[#1A1816] shadow-xs"
      >
        {/* Ángulos rápidos + Auto-giro */}
        <div className="flex flex-wrap items-center gap-1">
          {CAMERA_PRESETS.map((preset) => {
            const isSelected = !autoRotate && activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.label}
                onClick={() => applyCameraPreset(preset)}
                aria-pressed={isSelected}
                className={`min-h-[30px] px-2 rounded-lg border text-[10px] font-mono inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1A1816] text-white border-[#1A1816] font-bold'
                    : 'border-[#E6E6E2] text-[#1A1816] bg-[#FFFFFF] hover:bg-[#F8F9FA]'
                }`}
              >
                <span>{preset.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              markInteracted();
              haptics.tick();
              setAutoRotate((prev) => !prev);
            }}
            aria-pressed={autoRotate}
            className={`min-h-[30px] px-2 rounded-lg border text-[10px] font-mono inline-flex items-center gap-1 transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-[#C84B28] text-white border-[#C84B28] font-bold'
                : 'border-[#E6E6E2] text-[#1A1816] bg-[#FFFFFF] hover:bg-[#F8F9FA]'
            }`}
          >
            {autoRotate ? (
              <Pause className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3" aria-hidden="true" />
            )}
            <span>Auto-giro 360°</span>
          </button>

          {!product.model3dUrl && (
            <button
              type="button"
              onClick={() => {
                markInteracted();
                haptics.tick();
                setDepthReliefOn((prev) => !prev);
              }}
              aria-pressed={depthReliefOn}
              className={`min-h-[30px] px-2 rounded-lg border text-[10px] font-mono inline-flex items-center gap-1 transition-colors cursor-pointer ${
                depthReliefOn
                  ? 'bg-[#1A1816] text-white border-[#1A1816] font-bold'
                  : 'border-[#E6E6E2] text-[#1A1816] bg-[#FFFFFF] hover:bg-[#F8F9FA]'
              }`}
            >
              <Layers className="w-3 h-3" aria-hidden="true" />
              <span>2.5D</span>
            </button>
          )}
        </div>

        {/* Controles reales de Zoom y Restablecer */}
        <div className="flex items-center gap-0.5 border-l border-[#E6E6E2] pl-1.5">
          <button
            type="button"
            onClick={() => adjustZoom(-0.25)}
            aria-label="Alejar vista 3D"
            disabled={zoom <= 0.85}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#F8F9FA] disabled:opacity-35 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="font-mono text-[10px] font-semibold tabular-nums px-1 min-w-[36px] text-center">
            {zoom.toFixed(1)}×
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(0.25)}
            aria-label="Acercar vista 3D"
            disabled={zoom >= 1.8}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#F8F9FA] disabled:opacity-35 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetOrientation}
            aria-label="Restablecer vista 3D"
            title="Restablecer"
            className="min-h-[28px] px-2 rounded-lg inline-flex items-center gap-1 hover:bg-[#F8F9FA] border-l border-[#E6E6E2] ml-0.5 text-[10px] font-mono cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Restablecer</span>
          </button>
        </div>
      </div>

      {/* Estado discreto (1 Foto vs Foto Real Verificada) y guía de órbita */}
      <div className="min-h-[20px] flex flex-col items-center justify-center gap-1 text-center">
        <p className="text-[11px] font-medium text-[#57534E]">
          {hasVerifiedRear
            ? 'Foto Real Verificada · Rotación 360° completa'
            : PRODUCT_TRUTH_REAR_HINT}
        </p>
        {isLightweight2D ? (
          <button
            type="button"
            onClick={() => setLightweight2D(false)}
            className="font-mono text-[10px] tracking-wide text-[#1A1816] bg-[#FFFFFF] hover:bg-[#F8F9FA] border border-[#E6E6E2] px-3 py-0.5 rounded-full cursor-pointer transition-colors"
          >
            Modo Ligero (2D) activo · Activar vista 3D
          </button>
        ) : (
          !hasInteracted && (
            <p className="font-mono text-[10px] tracking-wide text-[#57534E] bg-[#FFFFFF] border border-[#E6E6E2] px-3 py-0.5 rounded-full">
              Arrastra para girar · Rueda o pellizco para zoom
            </p>
          )
        )}
      </div>
    </div>
  );
}
