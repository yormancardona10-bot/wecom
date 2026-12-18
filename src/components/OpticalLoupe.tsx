import { useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

interface OpticalLoupeProps {
  src: string;
  active: boolean;
  nightMode?: boolean;
  children: ReactNode;
}

export function OpticalLoupe({
  src,
  active,
  nightMode = false,
  children,
}: OpticalLoupeProps) {
  const [coords, setCoords] = useState({ x: 50, y: 50 });
  const [pointerInside, setPointerInside] = useState(false);

  const updateFromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setCoords({ x, y });
  };

  return (
    <div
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
          e.currentTarget.setPointerCapture(e.pointerId);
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
        active ? 'cursor-crosshair touch-none' : ''
      }`}
    >
      {children}

      {active && (
        <>
          {/* Retícula de precisión y lente macro 2.2× */}
          <div
            aria-hidden="true"
            style={{
              left: `${coords.x}%`,
              top: `${coords.y}%`,
              backgroundImage: `url(${src})`,
              backgroundSize: '220% 220%',
              backgroundPosition: `${coords.x}% ${coords.y}%`,
              backgroundRepeat: 'no-repeat',
            }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-32 h-32 sm:w-36 sm:h-36 rounded-full border border-white/85 shadow-2xl overflow-hidden transition-opacity duration-150 motion-reduce:transition-none ${
              pointerInside ? 'opacity-100' : 'opacity-85'
            } ${nightMode ? 'brightness-[0.86] contrast-[1.08]' : ''}`}
          >
            {/* Retícula milimétrica 1px */}
            <div className="absolute inset-0 border border-black/30 rounded-full" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/45" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/45" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-[#C84B28]" />
          </div>

          {/* Indicador técnico monospace */}
          <div
            aria-live="polite"
            className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 border border-white/25 text-white font-mono text-[10px] tracking-wider tabular-nums backdrop-blur-xs"
          >
            ZOOM 2.2× · X:{Math.round(coords.x)}% Y:{Math.round(coords.y)}%
          </div>
        </>
      )}
    </div>
  );
}
