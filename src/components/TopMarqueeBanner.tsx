import { Sparkles } from 'lucide-react';

interface TopMarqueeBannerProps {
  /** Ocultar en Centro del Comerciante / Logística */
  hidden?: boolean;
  onOpenFlashDeals?: () => void;
}

const MARQUEE_ITEMS = [
  'ENVÍO GRATIS EN PEDIDOS DESDE $99.000 COP',
  'COMPRA PROTEGIDA CON CUSTODIA ESCROW + PIN QR',
  'DESPACHO 24–48 H EN MEDELLÍN Y TODA COLOMBIA',
  'OFERTAS RELÁMPAGO VELOZA · HASTA 35% OFF HOY',
  'TIENDAS OFICIALES VERIFICADAS · GARANTÍA DIRECTA',
];

export function TopMarqueeBanner({
  hidden = false,
  onOpenFlashDeals,
}: TopMarqueeBannerProps) {
  if (hidden) return null;

  return (
    <div
      role="region"
      aria-label="Promociones y beneficios WECOM"
      className="group relative h-[30px] w-full overflow-hidden bg-[#1A1816] text-[#FFFFFF] border-b border-[#1A1816] select-none flex items-center"
    >
      {/* Versión estática accesible para prefers-reduced-motion */}
      <div className="wecom-marquee-static hidden w-full items-center justify-center gap-2 px-4 text-[11px] font-semibold tracking-[0.08em] uppercase truncate">
        <Sparkles className="w-3 h-3 text-[#C49A45] shrink-0" aria-hidden="true" />
        <span className="truncate">
          Envío gratis desde $99.000 COP · Compra protegida Escrow · Despacho 24–48 h
        </span>
      </div>

      {/* Pista continua infinita */}
      <div className="wecom-marquee-track flex w-max items-center whitespace-nowrap will-change-transform group-hover:[animation-play-state:paused]">
        {[0, 1].map((dupIdx) => (
          <div
            key={dupIdx}
            aria-hidden={dupIdx === 1}
            className="flex items-center shrink-0"
          >
            {MARQUEE_ITEMS.map((text, idx) => (
              <span
                key={`${dupIdx}-${idx}`}
                className="inline-flex items-center gap-3 px-5 text-[10.5px] sm:text-[11px] font-semibold tracking-[0.09em] uppercase"
              >
                {onOpenFlashDeals && idx === 3 && dupIdx === 0 ? (
                  <button
                    type="button"
                    onClick={onOpenFlashDeals}
                    className="inline-flex items-center gap-1.5 text-[#FDECE8] hover:text-[#C49A45] transition-colors cursor-pointer focus-visible:outline-1 focus-visible:outline-white"
                  >
                    <span>{text}</span>
                  </button>
                ) : (
                  <span>{text}</span>
                )}
                <span
                  aria-hidden="true"
                  className="inline-block w-1.5 h-1.5 rounded-full bg-[#C84B28]"
                />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
