import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  ScanEye,
  X,
  ZoomIn,
} from 'lucide-react';
import type { ProductDerivedView } from '../types/store';
import { haptics } from '../utils/haptics';
import { OpticalLoupe, type OpticalZoomLevel } from './OpticalLoupe';
import { ResilientImage } from './ResilientImage';

export interface EditorialProductShowroomSwatch {
  id: string;
  label: string;
  colorHex: string;
}

export interface EditorialProductShowroomProps {
  views: ProductDerivedView[];
  activeViewId: ProductDerivedView['id'];
  onSelectView: (id: ProductDerivedView['id']) => void;
  productName: string;
  activeImageUrl: string;
  compact?: boolean;
  swatches?: EditorialProductShowroomSwatch[];
  activeSwatchId?: string;
  onSelectSwatch?: (id: string) => void;
  loupeActive?: boolean;
  onToggleLoupe?: () => void;
  nightMode?: boolean;
  hideInternalToolbar?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Convierte terminología técnica 3D en terminología editorial 2D para el showroom.
 */
function toEditorial(text: string | undefined): string {
  if (!text) return '';
  return text
    .replace(/Estudio 3D/g, 'Lámina 01 · Estudio')
    .replace(/Vista 3D/g, 'Previo de imagen')
    .replace(/Modelo 3D/g, 'Lámina')
    .replace(/Relieve 2.5D/g, 'Textura Editorial');
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

export function EditorialProductShowroom({
  views,
  activeViewId,
  onSelectView,
  productName,
  activeImageUrl,
  compact = false,
  swatches,
  activeSwatchId,
  onSelectSwatch,
  loupeActive: controlledLoupeActive,
  onToggleLoupe: externalToggleLoupe,
  nightMode = false,
  hideInternalToolbar = false,
}: EditorialProductShowroomProps) {
  const reducedMotion = usePrefersReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const [compareMode, setCompareMode] = useState(false);
  const [comparePos, setComparePos] = useState(50);
  const [internalLoupeEnabled, setInternalLoupeEnabled] = useState(false);
  const [loupeZoomFactor, setLoupeZoomFactor] = useState<OpticalZoomLevel>(2.2);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isHoveringStage, setIsHoveringStage] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState(1.5);
  const [lightboxPan, setLightboxPan] = useState({ x: 0, y: 0 });
  const lightboxDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const compareDraggingRef = useRef(false);
  const mobileTouchRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const loupeEnabled = controlledLoupeActive ?? internalLoupeEnabled;

  const safeViews = useMemo<ProductDerivedView[]>(() => {
    if (views.length > 0) return views;
    if (activeImageUrl) {
      return [
        {
          id: activeViewId || 'front',
          label: '01 · Estudio',
          image: activeImageUrl,
        },
      ];
    }
    return [];
  }, [views, activeImageUrl, activeViewId]);
  const activeIndex = Math.max(0, safeViews.findIndex((v) => v.id === activeViewId));
  const activeView = safeViews[activeIndex] ?? safeViews[0];
  const resolvedImage = activeImageUrl || activeView?.image || '';
  const isMacro = activeViewId === 'macro';
  const canCompare = isMacro && safeViews.length > 1;
  const compareActive = compareMode && canCompare;

  // Base image for comparator: prefer front view, fallback to first view.
  const compareBaseImage = useMemo(() => {
    const front = safeViews.find((v) => v.id === 'front');
    return front?.image || safeViews.find((v) => v.id !== activeViewId)?.image || resolvedImage;
  }, [safeViews, activeViewId, resolvedImage]);

  useEffect(() => {
    if (!canCompare) setCompareMode(false);
  }, [canCompare]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [lightboxOpen]);

  // Sync mobile carousel scroll position when active view changes externally.
  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    const child = el.children.item(activeIndex) as HTMLElement | null;
    if (!child) return;
    const left = child.offsetLeft - (el.clientWidth - child.clientWidth) / 2;
    if (reducedMotion || typeof el.scrollTo !== 'function') {
      el.scrollLeft = left;
    } else {
      el.scrollTo({ left, behavior: 'smooth' });
    }
  }, [activeIndex, reducedMotion]);

  const selectView = (id: ProductDerivedView['id']) => {
    if (id === activeViewId) return;
    const run = () => {
      onSelectView(id);
      haptics.tick();
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    if (!reducedMotion && typeof doc.startViewTransition === 'function') {
      try {
        doc.startViewTransition(run);
        return;
      } catch {
        // fallback below
      }
    }
    run();
  };

  const moveBy = (delta: number) => {
    if (safeViews.length === 0) return;
    const next = (activeIndex + delta + safeViews.length) % safeViews.length;
    selectView(safeViews[next].id);
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const clampedX = clamp(xPct, 0, 100);
    const clampedY = clamp(yPct, 0, 100);

    if (compareActive && compareDraggingRef.current) {
      setComparePos(clampedX);
    }

    if (!reducedMotion && !compareActive && !loupeEnabled) {
      const nx = (clampedX / 100 - 0.5) * 2;
      const ny = (clampedY / 100 - 0.5) * 2;
      setTilt({ x: clamp(-ny * 3, -3, 3), y: clamp(nx * 3, -3, 3) });
    } else if (loupeEnabled) {
      setTilt({ x: 0, y: 0 });
    }
  };

  const handleStagePointerLeave = () => {
    compareDraggingRef.current = false;
    setIsHoveringStage(false);
    if (!reducedMotion) setTilt({ x: 0, y: 0 });
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!compareActive) return;
    compareDraggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    handleStagePointerMove(e);
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (compareDraggingRef.current) {
      compareDraggingRef.current = false;
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    }
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const children = Array.from(el.children) as HTMLElement[];
    if (children.length === 0) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let closestIndex = 0;
    let closestDist = Infinity;
    children.forEach((child, idx) => {
      const childCenter = child.offsetLeft + child.clientWidth / 2;
      const dist = Math.abs(center - childCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIndex = idx;
      }
    });
    const nextView = safeViews[closestIndex];
    if (nextView && nextView.id !== activeViewId) {
      onSelectView(nextView.id);
    }
  };

  const handleMobileTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (compareActive || loupeEnabled || e.touches.length !== 1) {
      mobileTouchRef.current = null;
      return;
    }
    const touch = e.touches[0];
    mobileTouchRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };
  };

  const handleMobileTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = mobileTouchRef.current;
    mobileTouchRef.current = null;
    if (!start || compareActive || loupeEnabled || e.changedTouches.length !== 1) return;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > 600 || Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.35) {
      return;
    }

    if (dx < 0 && activeIndex < safeViews.length - 1) {
      moveBy(1);
    } else if (dx > 0 && activeIndex > 0) {
      moveBy(-1);
    }
  };

  const onToggleCompare = () => {
    if (!canCompare) return;
    haptics.tick();
    setCompareMode((v) => !v);
    if (controlledLoupeActive && externalToggleLoupe) {
      externalToggleLoupe();
    } else {
      setInternalLoupeEnabled(false);
    }
  };

  const onToggleLoupe = () => {
    haptics.tick();
    if (!loupeEnabled) setCompareMode(false);
    if (externalToggleLoupe) {
      externalToggleLoupe();
    } else {
      setInternalLoupeEnabled((v) => !v);
    }
  };

  const openLightbox = () => {
    haptics.tap();
    setLightboxScale(1.8);
    setLightboxPan({ x: 0, y: 0 });
    setLightboxOpen(true);
  };

  const stageAspectClass = compact ? 'aspect-square' : 'aspect-square';
  const stageMinHeightClass = compact ? 'min-h-[260px]' : '';
  const showSwatches = Array.isArray(swatches) && swatches.length > 0;

  const parallaxStyle =
    reducedMotion || loupeEnabled
      ? undefined
      : {
          transform: `perspective(1200px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`,
          transition: isHoveringStage ? 'transform 120ms ease-out' : 'transform 320ms ease-out',
        };

  return (
    <div className="w-full" data-testid="editorial-product-showroom">
      {/* Desktop layout */}
      <div
        className={`hidden lg:grid gap-0 rounded-2xl overflow-hidden border border-[#E6E6E2] bg-[#FFFFFF] ${
          compact ? 'grid-cols-[66px_minmax(0,1fr)]' : 'grid-cols-[74px_minmax(0,1fr)]'
        }`}
      >
        {/* Riel vertical izquierdo */}
        <div className="flex flex-col gap-2 p-2 border-r border-[#E6E6E2] bg-[#F8F9FA]">
          {safeViews.slice(0, 5).map((view, index) => {
            const isActive = view.id === activeViewId;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => selectView(view.id)}
                aria-label={`Ver ${toEditorial(view.label)}`}
                aria-pressed={isActive}
                className={`relative aspect-square w-full rounded-xl overflow-hidden bg-[#FFFFFF] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] focus-visible:ring-offset-1 cursor-pointer ${
                  isActive
                    ? 'border-2 border-[#1A1816] opacity-100 shadow-xs'
                    : 'border border-[#E6E6E2] opacity-75 hover:opacity-100 hover:border-[#1A1816]/40'
                }`}
                title={toEditorial(view.label)}
              >
                <ResilientImage
                  src={view.image}
                  alt={`${productName} vista ${toEditorial(view.label)}`}
                  className="w-full h-full object-cover"
                  loading={index === 0 ? 'eager' : 'lazy'}
                />
                <span className="absolute bottom-0 left-0 right-0 bg-[#FFFFFF]/92 text-[10px] leading-none font-mono uppercase tracking-[0.04em] text-[#1A1816] py-1 text-center truncate whitespace-nowrap px-0.5 border-t border-[#E6E6E2]/70">
                  {toEditorial(view.label)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Escenario + barras */}
        <div className="flex flex-col min-w-0 bg-[#FFFFFF]">
          {/* Barra superior 1px */}
          <div className="flex items-center justify-between gap-2 px-3 sm:px-4 min-h-[44px] border-b border-[#E6E6E2] bg-[#FFFFFF]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#1A1816] truncate whitespace-nowrap">
                {toEditorial(activeView?.label) || 'Previo de imagen'}
              </span>
              {activeView?.sourceBadge && (
                <span className="hidden xl:inline-flex shrink-0 text-[10px] font-mono uppercase tracking-[0.08em] text-[#57534E] border border-[#E6E6E2] bg-[#F8F9FA] rounded px-1.5 py-0.5">
                  {toEditorial(activeView.sourceBadge)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!hideInternalToolbar && (
                <>
                  <button
                    type="button"
                    onClick={onToggleCompare}
                    disabled={!canCompare}
                    aria-pressed={compareActive}
                    aria-label="Comparar macro"
                    className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg text-[10px] font-mono uppercase tracking-[0.06em] border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] disabled:opacity-40 disabled:cursor-not-allowed ${
                      compareActive
                        ? 'bg-[#1A1816] text-white border-[#1A1816]'
                        : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:bg-[#F8F9FA]'
                    }`}
                    title={canCompare ? 'Comparar macro con vista frontal' : 'Disponible en vista Macro'}
                  >
                    <ScanEye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Comparar Macro</span>
                    <span className="sm:hidden">Comparar</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleLoupe}
                    aria-pressed={loupeEnabled && !compareActive}
                    aria-label="Activar lupa 2.2 aumentos"
                    className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg text-[10px] font-mono uppercase tracking-[0.06em] border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] ${
                      loupeEnabled && !compareActive
                        ? 'bg-[#1A1816] text-white border-[#1A1816]'
                        : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lupa 2.2×</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={openLightbox}
                aria-label="Ampliar imagen en pantalla completa HD"
                title="Ampliar HD"
                className="inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg text-[10px] font-mono uppercase tracking-[0.06em] border border-[#E6E6E2] bg-[#FFFFFF] text-[#1A1816] hover:bg-[#F8F9FA] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>HD</span>
              </button>
            </div>
          </div>

          {/* Escenario principal */}
          <div
            ref={stageRef}
            className={`relative ${stageAspectClass} ${stageMinHeightClass} bg-[#FFFFFF] overflow-hidden select-none`}
            onPointerEnter={() => setIsHoveringStage(true)}
            onPointerLeave={handleStagePointerLeave}
            onPointerMove={handleStagePointerMove}
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
            style={{ touchAction: compareActive || loupeEnabled ? 'none' : 'pan-y pinch-zoom' }}
            aria-label={`Escenario de producto ${productName}`}
          >
            {compareActive ? (
              <div className="absolute inset-0" style={parallaxStyle}>
                <ResilientImage
                  src={compareBaseImage}
                  alt={`${productName} vista base para comparación`}
                  className="absolute inset-0 w-full h-full object-contain p-2"
                  loading="eager"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  aria-hidden="true"
                >
                  <ResilientImage
                    src={resolvedImage}
                    alt=""
                    className="absolute inset-0 w-full h-full object-contain p-2"
                    loading="eager"
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-px bg-[#1A1816]/75 pointer-events-none"
                  style={{ left: `${comparePos}%` }}
                  aria-hidden="true"
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-[#1A1816]/60 bg-[#FFFFFF] shadow-sm flex items-center justify-center">
                    <div className="flex gap-0.5">
                      <span className="w-px h-3 bg-[#1A1816]/60" />
                      <span className="w-px h-3 bg-[#1A1816]/60" />
                    </div>
                  </div>
                </div>
                <div className="absolute top-3 left-3 px-2 py-1 rounded bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                  Macro
                </div>
                <div className="absolute top-3 right-3 px-2 py-1 rounded bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                  Base
                </div>
              </div>
            ) : (
              <OpticalLoupe
                src={resolvedImage}
                active={loupeEnabled}
                nightMode={nightMode}
                objectFit="contain"
                zoomFactor={loupeZoomFactor}
                onChangeZoomFactor={setLoupeZoomFactor}
                onOpenLightbox={openLightbox}
              >
                <div className="w-full h-full p-2" style={parallaxStyle}>
                  <ResilientImage
                    src={resolvedImage}
                    alt={`${productName} - ${toEditorial(activeView?.label) || 'previo'}`}
                    className={`w-full h-full object-contain transition-all duration-300 ${
                      nightMode ? 'brightness-[0.86] contrast-[1.06]' : ''
                    }`}
                    loading="eager"
                  />
                </div>
              </OpticalLoupe>
            )}

            {/* Indicador de índice */}
            <div className="pointer-events-none absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono tracking-[0.08em] text-[#1A1816] tabular-nums z-10">
              {pad2(activeIndex + 1)} / {pad2(safeViews.length || 1)}
            </div>
          </div>

          {/* Barra inferior de swatches */}
          {showSwatches && (
            <div className="flex items-center gap-2 px-3 sm:px-4 min-h-[52px] border-t border-[#E6E6E2] bg-[#F8F9FA]">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#57534E] mr-1">
                Color
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {swatches!.map((swatch) => {
                  const active = swatch.id === activeSwatchId;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => {
                        if (swatch.id === activeSwatchId) return;
                        haptics.tick();
                        onSelectSwatch?.(swatch.id);
                      }}
                      aria-label={`Seleccionar color ${swatch.label}`}
                      aria-pressed={active}
                      className="group relative min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]"
                      title={swatch.label}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full border transition-transform duration-150 ${
                          active
                            ? 'border-[#1A1816] scale-100 ring-2 ring-[#1A1816] ring-offset-2 ring-offset-[#F8F9FA]'
                            : 'border-[#1A1816]/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.colorHex }}
                      />
                      <span className="sr-only">{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
              {activeSwatchId && (
                <span className="ml-auto text-[11px] font-medium text-[#1A1816] truncate max-w-[150px]">
                  {swatches!.find((s) => s.id === activeSwatchId)?.label}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile layout */}
      <div className="lg:hidden rounded-2xl overflow-hidden border border-[#E6E6E2] bg-[#FFFFFF]">
        {/* Barra superior móvil */}
        <div className="flex items-center justify-between gap-2 px-3 min-h-[44px] border-b border-[#E6E6E2] bg-[#FFFFFF]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#1A1816] truncate whitespace-nowrap">
              {toEditorial(activeView?.label) || 'Previo de imagen'}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!hideInternalToolbar && (
              <>
                <button
                  type="button"
                  onClick={onToggleCompare}
                  disabled={!canCompare}
                  aria-pressed={compareActive}
                  aria-label="Comparar macro"
                  className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] disabled:opacity-40 ${
                    compareActive
                      ? 'bg-[#1A1816] text-white border-[#1A1816]'
                      : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2]'
                  }`}
                  title="Comparar macro"
                >
                  <ScanEye className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onToggleLoupe}
                  aria-pressed={loupeEnabled && !compareActive}
                  aria-label="Activar lupa 2.2 aumentos"
                  className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] ${
                    loupeEnabled && !compareActive
                      ? 'bg-[#1A1816] text-white border-[#1A1816]'
                      : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2]'
                  }`}
                  title="Lupa 2.2×"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={openLightbox}
              aria-label="Ampliar imagen en pantalla completa HD"
              className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg border border-[#E6E6E2] bg-[#FFFFFF] text-[#1A1816]"
              title="Ampliar HD"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Carrusel táctil */}
        <div className="relative bg-[#FFFFFF]">
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            onTouchStart={handleMobileTouchStart}
            onTouchEnd={handleMobileTouchEnd}
            className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
            style={{ touchAction: 'pan-y pinch-zoom', WebkitOverflowScrolling: 'touch' }}
            aria-label={`Carrusel de vistas de ${productName}`}
          >
            {safeViews.map((view, index) => {
              const isActive = view.id === activeViewId;
              const isThisCompare = compareActive && isActive && isMacro;
              return (
                <div
                  key={view.id}
                  className="relative flex-none w-full snap-center"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} de ${safeViews.length}`}
                >
                  <div
                    className={`relative ${stageAspectClass} ${stageMinHeightClass} bg-[#FFFFFF] overflow-hidden select-none`}
                    onPointerMove={isActive ? handleStagePointerMove : undefined}
                    onPointerLeave={isActive ? handleStagePointerLeave : undefined}
                    onPointerDown={isActive ? handleStagePointerDown : undefined}
                    onPointerUp={isActive ? handleStagePointerUp : undefined}
                    onPointerEnter={isActive ? () => setIsHoveringStage(true) : undefined}
                    style={{
                      touchAction: isThisCompare || (isActive && loupeEnabled) ? 'none' : 'pan-y pinch-zoom',
                    }}
                  >
                    {isThisCompare ? (
                      <div className="absolute inset-0">
                        <ResilientImage
                          src={compareBaseImage}
                          alt={`${productName} vista base para comparación`}
                          className="absolute inset-0 w-full h-full object-contain p-2"
                          loading={index < 2 ? 'eager' : 'lazy'}
                        />
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                          aria-hidden="true"
                        >
                          <ResilientImage
                            src={view.image}
                            alt=""
                            className="absolute inset-0 w-full h-full object-contain p-2"
                            loading={index < 2 ? 'eager' : 'lazy'}
                          />
                        </div>
                        <div
                          className="absolute top-0 bottom-0 w-px bg-[#1A1816]/75 pointer-events-none"
                          style={{ left: `${comparePos}%` }}
                          aria-hidden="true"
                        >
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-[#1A1816]/60 bg-[#FFFFFF] shadow-sm flex items-center justify-center">
                            <div className="flex gap-0.5">
                              <span className="w-px h-3 bg-[#1A1816]/60" />
                              <span className="w-px h-3 bg-[#1A1816]/60" />
                            </div>
                          </div>
                        </div>
                        <div className="absolute top-3 left-3 px-2 py-1 rounded bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                          Macro
                        </div>
                        <div className="absolute top-3 right-3 px-2 py-1 rounded bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                          Base
                        </div>
                      </div>
                    ) : (
                      <OpticalLoupe
                        src={view.image}
                        active={isActive && loupeEnabled}
                        nightMode={nightMode}
                        objectFit="contain"
                        zoomFactor={loupeZoomFactor}
                        onChangeZoomFactor={setLoupeZoomFactor}
                      >
                        <div className="w-full h-full p-2">
                          <ResilientImage
                            src={view.image}
                            alt={`${productName} - ${toEditorial(view.label)}`}
                            className={`w-full h-full object-contain ${
                              nightMode ? 'brightness-[0.86] contrast-[1.06]' : ''
                            }`}
                            loading={index < 2 ? 'eager' : 'lazy'}
                          />
                        </div>
                      </OpticalLoupe>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Flechas (apoyo, además del swipe) */}
          {safeViews.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => moveBy(-1)}
                aria-label="Vista anterior"
                className="absolute left-2 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[#1A1816] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] z-10"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => moveBy(1)}
                aria-label="Vista siguiente"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[#1A1816] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] z-10"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* Indicador 01 / 05 + puntos */}
        <div className="flex items-center justify-between gap-3 px-3 min-h-[48px] border-t border-[#E6E6E2] bg-[#F8F9FA]">
          <span className="text-[11px] font-mono tracking-[0.08em] text-[#1A1816] tabular-nums">
            {pad2(activeIndex + 1)} / {pad2(safeViews.length || 1)}
          </span>
          <div className="flex items-center gap-1">
            {safeViews.map((view, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => selectView(view.id)}
                  aria-label={`Ir a vista ${index + 1}: ${toEditorial(view.label)}`}
                  aria-current={active ? 'true' : undefined}
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]"
                >
                  <span
                    className={`block rounded-full transition-all duration-200 ${
                      active ? 'w-4 h-1.5 bg-[#1A1816]' : 'w-1.5 h-1.5 bg-[#1A1816]/30'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-[#57534E] min-w-[52px] text-right truncate whitespace-nowrap">
            {toEditorial(activeView?.label)}
          </span>
        </div>

        {/* Swatches móvil */}
        {showSwatches && (
          <div className="flex items-center gap-2 px-3 min-h-[52px] border-t border-[#E6E6E2] bg-[#FFFFFF] overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#57534E] mr-1 shrink-0">
              Color
            </span>
            {swatches!.map((swatch) => {
              const active = swatch.id === activeSwatchId;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => {
                    if (swatch.id === activeSwatchId) return;
                    haptics.tick();
                    onSelectSwatch?.(swatch.id);
                  }}
                  aria-label={`Seleccionar color ${swatch.label}`}
                  aria-pressed={active}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]"
                  title={swatch.label}
                >
                  <span
                    className={`block w-7 h-7 rounded-full border transition-transform duration-150 ${
                      active
                        ? 'border-[#1A1816] ring-2 ring-[#1A1816] ring-offset-2 ring-offset-[#FFFFFF]'
                        : 'border-[#1A1816]/25'
                    }`}
                    style={{ backgroundColor: swatch.colorHex }}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal HD de inspección con zoom y paneo suave */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspección HD de ${productName}`}
          data-lenis-prevent
          className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[90dvh] bg-[#FFFFFF] border border-[#E6E6E2] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 px-4 py-3 border-b border-[#E6E6E2] bg-[#F8F9FA]">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1A1816] truncate">
                  {productName}
                </p>
                <p className="font-mono text-[10px] text-[#57534E] uppercase tracking-wider">
                  {toEditorial(activeView?.label)} · Zoom {lightboxScale.toFixed(1)}× · Arrastra para explorar
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxScale((s) => Math.max(1, Number((s - 0.5).toFixed(1))))
                  }
                  disabled={lightboxScale <= 1}
                  aria-label="Alejar imagen HD"
                  className="w-9 h-9 rounded-xl border border-[#E6E6E2] bg-[#FFFFFF] hover:bg-[#F8F9FA] inline-flex items-center justify-center text-[#1A1816] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-xs font-bold text-[#1A1816] min-w-[44px] text-center tabular-nums">
                  {lightboxScale.toFixed(1)}×
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxScale((s) => Math.min(4, Number((s + 0.5).toFixed(1))))
                  }
                  disabled={lightboxScale >= 4}
                  aria-label="Acercar imagen HD"
                  className="w-9 h-9 rounded-xl border border-[#E6E6E2] bg-[#FFFFFF] hover:bg-[#F8F9FA] inline-flex items-center justify-center text-[#1A1816] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLightboxScale(1);
                    setLightboxPan({ x: 0, y: 0 });
                  }}
                  aria-label="Restablecer zoom HD"
                  className="w-9 h-9 rounded-xl border border-[#E6E6E2] bg-[#FFFFFF] hover:bg-[#F8F9FA] inline-flex items-center justify-center text-[#1A1816] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Cerrar vista HD"
                  className="w-9 h-9 rounded-xl bg-[#1A1816] text-white inline-flex items-center justify-center cursor-pointer ml-1"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              className="relative flex-1 min-h-[280px] h-[58dvh] max-h-[620px] bg-[#FFFFFF] overflow-hidden flex items-center justify-center select-none touch-none cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                lightboxDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  panX: lightboxPan.x,
                  panY: lightboxPan.y,
                };
                e.currentTarget.setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                const drag = lightboxDragRef.current;
                if (!drag) return;
                const maxPan = (lightboxScale - 1) * 180;
                setLightboxPan({
                  x: clamp(drag.panX + (e.clientX - drag.startX), -maxPan, maxPan),
                  y: clamp(drag.panY + (e.clientY - drag.startY), -maxPan, maxPan),
                });
              }}
              onPointerUp={() => {
                lightboxDragRef.current = null;
              }}
              onWheel={(e) => {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.3 : -0.3;
                setLightboxScale((s) =>
                  clamp(Number((s + delta).toFixed(1)), 1, 4)
                );
              }}
            >
              <img
                src={resolvedImage}
                alt={productName}
                draggable={false}
                style={{
                  transform: `translate3d(${lightboxPan.x}px, ${lightboxPan.y}px, 0) scale(${lightboxScale})`,
                }}
                className="max-h-full max-w-full object-contain transition-transform duration-75 ease-out pointer-events-none select-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
