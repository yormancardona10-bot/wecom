import { useEffect, useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { SOCIAL_PROOF_EVENTS } from '../data/catalog';
import type { CategoryId } from '../types/store';

interface LiveSocialProofToastProps {
  paused?: boolean;
  onSelectEvent: (categoryId: CategoryId, productId: string) => void;
}

export function LiveSocialProofToast({
  paused = false,
  onSelectEvent,
}: LiveSocialProofToastProps) {
  const [eventIdx, setEventIdx] = useState(0);
  const [visible, setVisible] = useState(false);
  const [silenced, setSilenced] = useState(false);

  useEffect(() => {
    if (silenced || paused) {
      setVisible(false);
      return;
    }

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
  }, [silenced, paused]);

  if (silenced || paused || !visible) return null;

  const current = SOCIAL_PROOF_EVENTS[eventIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 right-3 left-auto md:bottom-4 md:left-[72px] md:right-auto z-30 max-w-xs sm:max-w-sm bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E5E7EB] rounded-2xl shadow-[0_12px_32px_rgba(17,24,39,0.10)] px-3.5 py-2.5 flex items-center gap-3 transition-all duration-300 pointer-events-auto"
    >
      <button
        type="button"
        onClick={() => onSelectEvent(current.categoryId, current.productId)}
        className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer group"
      >
        <span className="w-8 h-8 rounded-full bg-[#111827] text-[#FDBA74] flex items-center justify-center shrink-0">
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
        </span>

        <div className="min-w-0 text-[11px] leading-snug text-[#111827]">
          <p className="line-clamp-2">
            <strong className="font-semibold">
              {current.buyer} en {current.city}
            </strong>{' '}
            acaba de comprar{' '}
            <span className="underline decoration-[#E5E7EB] group-hover:decoration-[#C84B28]">
              {current.productName}
            </span>{' '}
            con <strong className="text-[#C84B28] tabular-nums">{current.discount}% DCTO</strong>
          </p>
          <p className="text-[10px] text-[#525252] mt-0.5">{current.timeAgo}</p>
        </div>
      </button>

      <button
        type="button"
        onClick={() => {
          setVisible(false);
          setSilenced(true);
        }}
        aria-label="Cerrar notificación de compra reciente"
        className="w-6 h-6 rounded-full flex items-center justify-center text-[#525252] hover:bg-[#F3F4F6] hover:text-[#111827] shrink-0 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
