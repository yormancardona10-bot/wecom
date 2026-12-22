import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight, ScanEye, ZoomIn } from 'lucide-react';
import type { ProductDerivedView } from '../types/store';
import { haptics } from '../utils/haptics';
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
  heroTransitionName?: string;
  stageFooter?: ReactNode;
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
  heroTransitionName,
  stageFooter,
}: EditorialProductShowroomProps) {
  const reducedMotion = usePrefersReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const [compareMode, setCompareMode] = useState(false);
  const [comparePos, setComparePos] = useState(50);
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [loupePos, setLoupePos] = useState({ x: 50, y: 50 });
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isHoveringStage, setIsHoveringStage] = useState(false);
  const compareDraggingRef = useRef(false);

  const safeViews = views.length > 0 ? views : [];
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

    if (loupeEnabled && !compareActive) {
      setLoupePos({ x: clampedX, y: clampedY });
    }

    if (!reducedMotion && !compareActive) {
      const nx = (clampedX / 100 - 0.5) * 2;
      const ny = (clampedY / 100 - 0.5) * 2;
      // ±4deg
      setTilt({ x: clamp(-ny * 4, -4, 4), y: clamp(nx * 4, -4, 4) });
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

  const onToggleCompare = () => {
    if (!canCompare) return;
    haptics.tick();
    setCompareMode((v) => !v);
    setLoupeEnabled(false);
  };

  const onToggleLoupe = () => {
    haptics.tick();
    setLoupeEnabled((v) => !v);
    if (!loupeEnabled) setCompareMode(false);
  };

  const stageAspectClass = compact ? 'aspect-[4/5]' : 'aspect-[4/5] lg:aspect-square';
  const stageMinHeightClass = compact ? 'min-h-[260px]' : '';
  const showSwatches = Array.isArray(swatches) && swatches.length > 0;

  const parallaxStyle = reducedMotion
    ? undefined
    : {
        transform: `perspective(1200px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`,
        transition: isHoveringStage ? 'transform 120ms ease-out' : 'transform 320ms ease-out',
      };

  return (
    <div className="w-full" data-testid="editorial-product-showroom">
      {/* Desktop layout */}
      <div className={`hidden lg:grid gap-0 border border-[#E5E5E5] bg-[#FFFFFF] ${compact ? 'grid-cols-[64px_minmax(0,1fr)]' : 'grid-cols-[72px_minmax(0,1fr)]'}`}>
        {/* Riel vertical izquierdo */}
        <div className="flex flex-col gap-2 p-2 border-r border-[#E5E5E5] bg-[#FFFFFF]">
          {safeViews.slice(0, 5).map((view, index) => {
            const isActive = view.id === activeViewId;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => selectView(view.id)}
                aria-label={`Ver ${toEditorial(view.label)}`}
                aria-pressed={isActive}
                className={`relative aspect-square w-full overflow-hidden bg-[#F7F7F7] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] focus-visible:ring-offset-1 ${
                  isActive
                    ? 'border border-[#1A1816] opacity-100'
                    : 'border border-[#1A1816]/15 opacity-70 hover:opacity-100 hover:border-[#1A1816]/40'
                }`}
                title={toEditorial(view.label)}
              >
                <ResilientImage
                  src={view.image}
                  alt={`${productName} vista ${toEditorial(view.label)}`}
                  className="w-full h-full object-cover"
                  loading={index === 0 ? 'eager' : 'lazy'}
                />
                <span className="absolute bottom-0 left-0 right-0 bg-[#FFFFFF]/92 text-[8px] leading-none font-mono uppercase tracking-[0.08em] text-[#1A1816]/80 py-1 text-center truncate whitespace-nowrap px-0.5">
                  {toEditorial(view.label)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Escenario + barras */}
        <div className="flex flex-col min-w-0">
          {/* Barra superior 1px */}
          <div className="flex items-center justify-between gap-3 px-3 sm:px-4 min-h-[44px] border-b border-[#E5E5E5] bg-[#FFFFFF]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#57534E] whitespace-nowrap">
                {toEditorial(activeView?.label) || 'Previo de imagen'}
              </span>
              {activeView?.sourceBadge && (
                <span className="hidden xl:inline-flex text-[9px] font-mono uppercase tracking-[0.08em] text-[#8A847C] border border-[#1A1816]/10 px-1.5 py-0.5">
                  {toEditorial(activeView.sourceBadge)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={onToggleCompare}
                disabled={!canCompare}
                aria-pressed={compareActive}
                aria-label="Comparar macro"
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 text-[10px] font-mono uppercase tracking-[0.08em] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] disabled:opacity-40 disabled:cursor-not-allowed ${
                  compareActive
                    ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                    : 'bg-transparent text-[#1A1816] border-[#1A1816]/15 hover:border-[#1A1816]/40'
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
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 text-[10px] font-mono uppercase tracking-[0.08em] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] ${
                  loupeEnabled && !compareActive
                    ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                    : 'bg-transparent text-[#1A1816] border-[#1A1816]/15 hover:border-[#1A1816]/40'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lupa 2.2×</span>
              </button>
            </div>
          </div>

          {/* Escenario principal */}
          <div
            ref={stageRef}
            className={`relative ${stageAspectClass} ${stageMinHeightClass} bg-[#F8F8F8] overflow-hidden touch-none select-none`}
            onPointerEnter={() => setIsHoveringStage(true)}
            onPointerLeave={handleStagePointerLeave}
            onPointerMove={handleStagePointerMove}
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
            style={{
              touchAction: compareActive ? 'none' : 'pan-y pinch-zoom',
              viewTransitionName: heroTransitionName,
            }}
            aria-label={`Escenario de producto ${productName}`}
          >
            <div className="absolute inset-0" style={parallaxStyle}>
              {compareActive ? (
                <>
                  {/* Base (frontal) */}
                  <ResilientImage
                    src={compareBaseImage}
                    alt={`${productName} vista base para comparación`}
                    className="absolute inset-0 w-full h-full object-contain"
                    loading="eager"
                  />
                  {/* Overlay macro recortado */}
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                    aria-hidden="true"
                  >
                    <ResilientImage
                      src={resolvedImage}
                      alt=""
                      className="absolute inset-0 w-full h-full object-contain"
                      loading="eager"
                    />
                  </div>
                  {/* Línea divisoria */}
                  <div
                    className="absolute top-0 bottom-0 w-px bg-[#1A1816]/70 pointer-events-none"
                    style={{ left: `${comparePos}%` }}
                    aria-hidden="true"
                  >
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-[#1A1816]/60 bg-[#FFFFFF]/95 shadow-sm flex items-center justify-center">
                      <div className="flex gap-0.5">
                        <span className="w-px h-3 bg-[#1A1816]/60" />
                        <span className="w-px h-3 bg-[#1A1816]/60" />
                      </div>
                    </div>
                  </div>
                  <div className="absolute top-3 left-3 px-2 py-1 bg-[#FFFFFF]/92 border border-[#1A1816]/10 text-[9px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                    Macro
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-1 bg-[#FFFFFF]/92 border border-[#1A1816]/10 text-[9px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                    Base
                  </div>
                </>
              ) : (
                <ResilientImage
                  src={resolvedImage}
                  alt={`${productName} - ${toEditorial(activeView?.label) || 'previo'}`}
                  className="absolute inset-0 w-full h-full object-contain"
                  loading="eager"
                />
              )}
            </div>

            {/* Lupa 2.2x */}
            {loupeEnabled && !compareActive && (
              <div
                className="absolute pointer-events-none rounded-full border border-[#1A1816]/30 shadow-[0_8px_24px_rgba(26,24,22,0.18)]"
                style={{
                  width: compact ? 140 : 180,
                  height: compact ? 140 : 180,
                  left: `calc(${loupePos.x}% - ${(compact ? 140 : 180) / 2}px)`,
                  top: `calc(${loupePos.y}% - ${(compact ? 140 : 180) / 2}px)`,
                  backgroundColor: '#FFFFFF',
                  backgroundImage: `url(${resolvedImage})`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '220% 220%',
                  backgroundPosition: `${loupePos.x}% ${loupePos.y}%`,
                }}
                aria-hidden="true"
              >
                <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-mono uppercase tracking-[0.08em] text-[#57534E] bg-[#FFFFFF]/95 px-1.5 py-0.5 border border-[#1A1816]/10">
                  2.2×
                </span>
              </div>
            )}

            {/* Indicador de índice (desktop sutil) */}
            <div className="absolute bottom-3 right-3 px-2 py-1 bg-[#FFFFFF]/92 border border-[#1A1816]/10 text-[10px] font-mono tracking-[0.08em] text-[#1A1816]">
              {pad2(activeIndex + 1)} / {pad2(safeViews.length || 1)}
            </div>
          </div>

          {/* Barra inferior de swatches */}
          {showSwatches && (
            <div className="flex items-center gap-2 px-3 sm:px-4 min-h-[52px] border-t border-[#E5E5E5] bg-[#FFFFFF]">
              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#57534E] mr-1">
                Color
              </span>
              <div className="flex items-center gap-2 flex-wrap">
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
                      className={`group relative min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]`}
                      title={swatch.label}
                    >
                      <span
                        className={`block w-7 h-7 rounded-full border transition-transform duration-150 ${
                          active
                            ? 'border-[#1A1816] scale-100 ring-2 ring-[#1A1816] ring-offset-2 ring-offset-[#FFFFFF]'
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
                <span className="ml-auto text-[10px] font-mono text-[#57534E] truncate max-w-[140px]">
                  {swatches!.find((s) => s.id === activeSwatchId)?.label}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile layout */}
      <div className="lg:hidden border border-[#E5E5E5] bg-[#FFFFFF]">
        {/* Barra superior móvil */}
        <div className="flex items-center justify-between gap-2 px-3 min-h-[44px] border-b border-[#E5E5E5] bg-[#FFFFFF]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#57534E] whitespace-nowrap">
              {toEditorial(activeView?.label) || 'Previo de imagen'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleCompare}
              disabled={!canCompare}
              aria-pressed={compareActive}
              aria-label="Comparar macro"
              className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] disabled:opacity-40 ${
                compareActive ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]' : 'bg-transparent text-[#1A1816] border-[#1A1816]/15'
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
              className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28] ${
                loupeEnabled && !compareActive ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]' : 'bg-transparent text-[#1A1816] border-[#1A1816]/15'
              }`}
              title="Lupa 2.2×"
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Carrusel táctil */}
        <div className="relative bg-[#F8F8F8]">
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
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
                    className={`relative ${stageAspectClass} ${stageMinHeightClass} bg-[#F8F8F8] overflow-hidden select-none`}
                    onPointerMove={isActive ? handleStagePointerMove : undefined}
                    onPointerLeave={isActive ? handleStagePointerLeave : undefined}
                    onPointerDown={isActive ? handleStagePointerDown : undefined}
                    onPointerUp={isActive ? handleStagePointerUp : undefined}
                    onPointerEnter={isActive ? () => setIsHoveringStage(true) : undefined}
                    style={{ touchAction: isThisCompare ? 'none' : 'pan-y pinch-zoom' }}
                  >
                    <div className="absolute inset-0" style={isActive ? parallaxStyle : undefined}>
                      {isThisCompare ? (
                        <>
                          <ResilientImage
                            src={compareBaseImage}
                            alt={`${productName} vista base para comparación`}
                            className="absolute inset-0 w-full h-full object-contain"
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
                              className="absolute inset-0 w-full h-full object-contain"
                              loading={index < 2 ? 'eager' : 'lazy'}
                            />
                          </div>
                          <div
                            className="absolute top-0 bottom-0 w-px bg-[#1A1816]/70 pointer-events-none"
                            style={{ left: `${comparePos}%` }}
                            aria-hidden="true"
                          >
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-[#1A1816]/60 bg-[#FFFFFF]/95 shadow-sm flex items-center justify-center">
                              <div className="flex gap-0.5">
                                <span className="w-px h-3 bg-[#1A1816]/60" />
                                <span className="w-px h-3 bg-[#1A1816]/60" />
                              </div>
                            </div>
                          </div>
                          <div className="absolute top-3 left-3 px-2 py-1 bg-[#FFFFFF]/92 border border-[#1A1816]/10 text-[9px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                            Macro
                          </div>
                          <div className="absolute top-3 right-3 px-2 py-1 bg-[#FFFFFF]/92 border border-[#1A1816]/10 text-[9px] font-mono uppercase tracking-[0.1em] text-[#1A1816]">
                            Base
                          </div>
                        </>
                      ) : (
                        <ResilientImage
                          src={view.image}
                          alt={`${productName} - ${toEditorial(view.label)}`}
                          className="absolute inset-0 w-full h-full object-contain"
                          loading={index < 2 ? 'eager' : 'lazy'}
                        />
                      )}
                    </div>

                    {/* Lupa móvil (solo en slide activa) */}
                    {isActive && loupeEnabled && !isThisCompare && (
                      <div
                        className="absolute pointer-events-none rounded-full border border-[#1A1816]/30 shadow-[0_8px_24px_rgba(26,24,22,0.18)]"
                        style={{
                          width: 140,
                          height: 140,
                          left: `calc(${loupePos.x}% - 70px)`,
                          top: `calc(${loupePos.y}% - 70px)`,
                          backgroundColor: '#FFFFFF',
                          backgroundImage: `url(${view.image})`,
                          backgroundRepeat: 'no-repeat',
                          backgroundSize: '220% 220%',
                          backgroundPosition: `${loupePos.x}% ${loupePos.y}%`,
                        }}
                        aria-hidden="true"
                      >
                        <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-mono uppercase tracking-[0.08em] text-[#57534E] bg-[#FFFFFF]/95 px-1.5 py-0.5 border border-[#1A1816]/10">
                          2.2×
                        </span>
                      </div>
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
                className="absolute left-2 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-[#FFFFFF]/92 border border-[#1A1816]/15 text-[#1A1816] backdrop-blur-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => moveBy(1)}
                aria-label="Vista siguiente"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-[#FFFFFF]/92 border border-[#1A1816]/15 text-[#1A1816] backdrop-blur-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* Indicador 01 / 05 + puntos */}
        <div className="flex items-center justify-between gap-3 px-3 min-h-[52px] border-t border-[#E5E5E5] bg-[#FFFFFF]">
          <span className="text-[11px] font-mono tracking-[0.08em] text-[#1A1816]">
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
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B28]"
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
          <span className="text-[9px] font-mono uppercase tracking-[0.1em] text-[#57534E] min-w-[52px] text-right truncate whitespace-nowrap">
            {toEditorial(activeView?.label)}
          </span>
        </div>

        {/* Swatches móvil */}
        {showSwatches && (
          <div className="flex items-center gap-2 px-3 min-h-[52px] border-t border-[#E5E5E5] bg-[#FFFFFF] overflow-x-auto no-scrollbar">
            <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#57534E] mr-1 shrink-0">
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
        {/* Barra discreta inferior del showroom (p.ej. 2D/3D y Probar en vivo) */}
        {stageFooter && (
          <div className="px-3 py-2 border-t border-[#E5E5E5] bg-[#FFFFFF]">
            {stageFooter}
          </div>
        )}
      </div>
      {stageFooter && (
        <div className="hidden lg:block px-3 py-2 border-x border-b border-[#E5E5E5] bg-[#FFFFFF]">
          {stageFooter}
        </div>
      )}
    </div>
  );
}
