import { useEffect, useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { SOCIAL_PROOF_EVENTS } from '../data/catalog';
import type { CategoryId } from '../types/store';

interface LiveSocialProofToastProps {
  onSelectEvent: (categoryId: CategoryId, productId: string) => void;
  hideOnMobile?: boolean;
}

export function LiveSocialProofToast({
  onSelectEvent,
  hideOnMobile = false,
}: LiveSocialProofToastProps) {
  const [eventIdx, setEventIdx] = useState(0);
  const [visible, setVisible] = useState(false);
  const [silenced, setSilenced] = useState(false);

  useEffect(() => {
    if (silenced) return;

    let hideTimeout: number | undefined;

    // Primera aparición discreta a los 5 segundos
    const initialTimeout = window.setTimeout(() => {
      setVisible(true);
      hideTimeout = window.setTimeout(() => setVisible(false), 5500);
    }, 5000);

    // Ciclo cada 12 segundos
    const cycleInterval = window.setInterval(() => {
      setEventIdx((prev) => (prev + 1) % SOCIAL_PROOF_EVENTS.length);
      setVisible(true);
      if (hideTimeout) window.clearTimeout(hideTimeout);
      hideTimeout = window.setTimeout(() => setVisible(false), 5500);
    }, 12000);

    return () => {
      window.clearTimeout(initialTimeout);
      if (hideTimeout) window.clearTimeout(hideTimeout);
      window.clearInterval(cycleInterval);
    };
  }, [silenced]);

  if (silenced || !visible) return null;

  const current = SOCIAL_PROOF_EVENTS[eventIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-24 right-3 left-auto md:bottom-4 md:left-[72px] md:right-auto z-30 max-w-xs sm:max-w-sm bg-[#F5F1E8]/95 backdrop-blur-md border border-[#1C1917]/15 rounded-2xl shadow-xl px-3.5 py-2.5 ${
        hideOnMobile ? 'hidden md:flex' : 'flex'
      } items-center gap-3 transition-all duration-300 pointer-events-none`}
    >
      <button
        type="button"
        onClick={() => onSelectEvent(current.categoryId, current.productId)}
        className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer group pointer-events-auto"
      >
        <span className="w-8 h-8 rounded-full bg-[#1C1917] text-[#FDBA74] flex items-center justify-center shrink-0">
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
        </span>

        <div className="min-w-0 text-[11px] leading-snug text-[#1C1917]">
          <p className="line-clamp-2">
            <strong className="font-semibold">
              {current.buyer} en {current.city}
            </strong>{' '}
            acaba de comprar{' '}
            <span className="underline decoration-[#1C1917]/30 group-hover:decoration-[#C84B28]">
              {current.productName}
            </span>{' '}
            con <strong className="text-[#9E1B32]">{current.discount}% DCTO</strong>
          </p>
          <p className="text-[10px] text-[#78716C] mt-0.5">{current.timeAgo}</p>
        </div>
      </button>

      <button
        type="button"
        onClick={() => {
          setVisible(false);
          setSilenced(true);
        }}
        aria-label="Cerrar notificación de compra reciente"
        className="w-6 h-6 rounded-full flex items-center justify-center text-[#78716C] hover:bg-[#1C1917]/10 hover:text-[#1C1917] shrink-0 cursor-pointer pointer-events-auto"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
