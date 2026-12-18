import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { haptics } from '../utils/haptics';

export const ANNOUNCEMENT_DISMISS_STORAGE_KEY =
  'wecom_announcement_marquee_dismissed_v1';

export const ANNOUNCEMENT_ITEMS = [
  'Envío 24–48 h en el Valle de Aburrá',
  'Retiro gratis en tienda hoy ($0 COP)',
  'Compra Protegida con Custodia Escrow y PIN',
  '5 días hábiles de retracto legal en Colombia',
  'Cupones activos en tu bolsa',
] as const;

interface AnnouncementMarqueeProps {
  /** Ocultar en Centro del Comerciante / Logística */
  hidden?: boolean;
  tone?: 'ink' | 'escrow';
  onOpenFlashDeals?: () => void;
  onOpenEscrowGuarantee?: () => void;
  onOpenRewardsHub?: () => void;
}

function readInitialDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AnnouncementMarquee({
  hidden = false,
  tone = 'ink',
  onOpenFlashDeals,
  onOpenEscrowGuarantee,
  onOpenRewardsHub,
}: AnnouncementMarqueeProps) {
  const [dismissed, setDismissed] = useState<boolean>(readInitialDismissed);

  if (hidden || dismissed) return null;

  const handleDismiss = () => {
    haptics.tick();
    setDismissed(true);
    try {
      window.sessionStorage.setItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  };

  const bgClass =
    tone === 'escrow'
      ? 'bg-[#045743] border-b border-[#034232]'
      : 'bg-[#1A1816] border-b border-[#111827]';

  return (
    <div
      role="region"
      aria-label="Anuncios de envío, custodia Escrow y beneficios WECOM"
      className={`group relative h-8 w-full overflow-hidden text-[#FFFFFF] select-none flex items-center ${bgClass}`}
    >
      {/* Modo estático legible bajo prefers-reduced-motion: reduce */}
      <div className="wecom-marquee-static hidden w-full items-center justify-center gap-2 pl-4 pr-10 text-[11px] sm:text-xs font-medium tracking-wide truncate">
        <Sparkles className="w-3 h-3 text-[#C49A45] shrink-0" aria-hidden="true" />
        <span className="truncate">
          Envío 24–48 h en el Valle de Aburrá · Retiro gratis hoy ($0 COP) · Compra Protegida Escrow
        </span>
      </div>

      {/* Pista infinita GPU con doble copia (aria-hidden en la copia) */}
      <div className="wecom-marquee-track flex w-max items-center whitespace-nowrap will-change-transform group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] pr-8">
        {[0, 1].map((dupIdx) => (
          <div
            key={dupIdx}
            aria-hidden={dupIdx === 1}
            className="flex items-center shrink-0"
          >
            {ANNOUNCEMENT_ITEMS.map((text, idx) => {
              const isActionableEscrow =
                dupIdx === 0 && idx === 2 && Boolean(onOpenEscrowGuarantee);
              const isActionableCoupons =
                dupIdx === 0 && idx === 4 && Boolean(onOpenRewardsHub);
              const isActionableShipping =
                dupIdx === 0 && idx === 0 && Boolean(onOpenFlashDeals);

              return (
                <span
                  key={`${dupIdx}-${idx}`}
                  className="inline-flex items-center gap-3 px-4 sm:px-5 text-[11px] sm:text-xs font-medium tracking-wide"
                >
                  {isActionableEscrow ? (
                    <button
                      type="button"
                      onClick={onOpenEscrowGuarantee}
                      className="inline-flex items-center gap-1.5 text-[#FFFFFF] hover:text-[#E5F7EE] underline-offset-2 hover:underline transition-colors cursor-pointer"
                    >
                      <span>{text}</span>
                    </button>
                  ) : isActionableCoupons ? (
                    <button
                      type="button"
                      onClick={onOpenRewardsHub}
                      className="inline-flex items-center gap-1.5 text-[#FDE8B8] hover:text-[#FFFFFF] underline-offset-2 hover:underline transition-colors cursor-pointer"
                    >
                      <span>{text}</span>
                    </button>
                  ) : isActionableShipping ? (
                    <button
                      type="button"
                      onClick={onOpenFlashDeals}
                      className="inline-flex items-center gap-1.5 text-[#FFFFFF] hover:text-[#C49A45] underline-offset-2 hover:underline transition-colors cursor-pointer"
                    >
                      <span>{text}</span>
                    </button>
                  ) : (
                    <span>{text}</span>
                  )}
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-1.5 rounded-full bg-[#C49A45]"
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* Botón discreto para cerrar la franja durante la sesión */}
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Cerrar anuncios de la franja superior"
        className={`absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full flex items-center justify-center text-[#FFFFFF]/80 hover:text-[#FFFFFF] hover:bg-white/15 transition-colors cursor-pointer ${
          tone === 'escrow' ? 'bg-[#045743]' : 'bg-[#1A1816]'
        }`}
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
