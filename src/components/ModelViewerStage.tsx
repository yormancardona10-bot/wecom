import '@google/model-viewer';
import type { DetailedHTMLProps, HTMLAttributes, RefObject } from 'react';
import type { Product, ProductHotspot, ProductVariant } from '../types/store';
import { haptics } from '../utils/haptics';

type ModelViewerElementProps = DetailedHTMLProps<
  HTMLAttributes<HTMLElement>,
  HTMLElement
> & {
  src?: string;
  alt?: string;
  poster?: string;
  loading?: 'auto' | 'lazy' | 'eager';
  'camera-controls'?: boolean;
  'auto-rotate'?: boolean;
  'camera-orbit'?: string;
  'min-camera-orbit'?: string;
  'max-camera-orbit'?: string;
  'interpolation-decay'?: string;
  'interaction-prompt'?: 'auto' | 'none';
  'field-of-view'?: string;
  'variant-name'?: string;
  'shadow-intensity'?: string;
  exposure?: string;
  ar?: boolean;
  'ar-modes'?: string;
  'touch-action'?: string;
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerElementProps;
    }
  }
}

interface ModelViewerStageProps {
  modelViewerRef: RefObject<HTMLElement | null>;
  product: Product;
  activeVariant?: ProductVariant;
  hotspots: ProductHotspot[];
  activeHotspotId: string | null;
  autoRotate: boolean;
  cameraOrbit: string;
  fieldOfView: string;
  studioLighting: 'day' | 'warm' | 'night';
  onToggleHotspot: (id: string) => void;
}

export default function ModelViewerStage({
  modelViewerRef,
  product,
  activeVariant,
  hotspots,
  activeHotspotId,
  autoRotate,
  cameraOrbit,
  fieldOfView,
  studioLighting,
  onToggleHotspot,
}: ModelViewerStageProps) {
  const isNight = studioLighting === 'night';
  const isWarm = studioLighting === 'warm';

  return (
    <div className="relative w-full h-full rounded-3xl overflow-hidden border border-white/25 bg-transparent">
      <model-viewer
        ref={modelViewerRef}
        src={product.model3dUrl}
        alt={product.imageAlt}
        poster={product.image}
        loading="eager"
        camera-controls
        auto-rotate={autoRotate}
        camera-orbit={cameraOrbit}
        min-camera-orbit="auto 22deg 75%"
        max-camera-orbit="auto 86deg 165%"
        interpolation-decay="95"
        interaction-prompt="none"
        field-of-view={fieldOfView}
        variant-name={activeVariant?.label}
        shadow-intensity={isNight ? '1.25' : '1'}
        exposure={isNight ? '0.68' : isWarm ? '1.14' : '1.02'}
        ar
        ar-modes="webxr scene-viewer quick-look"
        touch-action="none"
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: 'transparent',
        }}
      >
        {hotspots.map((hs, idx) => {
          const isOpen = activeHotspotId === hs.id;
          const pinCode = String(idx + 1).padStart(2, '0');
          return (
            <button
              key={hs.id}
              type="button"
              slot={`hotspot-${hs.id}`}
              data-position={hs.position}
              data-normal="0m 1m 0m"
              data-hotspot-control
              onClick={() => {
                haptics.tick();
                onToggleHotspot(hs.id);
              }}
              aria-label={`Punto clave ${pinCode}: ${hs.label}`}
              className={`w-7 h-7 rounded-full border text-[10px] font-mono font-bold flex items-center justify-center transition-all cursor-pointer ${
                isOpen
                  ? 'bg-[#F5F1E8] text-[#1C1917] border-[#F5F1E8] scale-110'
                  : 'bg-[#1C1917]/80 text-white border-white/75 hover:scale-110'
              }`}
            >
              {pinCode}
            </button>
          );
        })}
      </model-viewer>
    </div>
  );
}
