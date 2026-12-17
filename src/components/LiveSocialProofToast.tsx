import { useEffect, useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { SOCIAL_PROOF_EVENTS } from '../data/catalog';
import type { CategoryId } from '../types/store';

interface LiveSocialProofToastProps {
  onSelectEvent: (categoryId: CategoryId, productId: string) => void;
  hideOnMobile?: boolean;
  suppressed?: boolean;
}

export function LiveSocialProofToast({
  onSelectEvent,
  hideOnMobile = false,
  suppressed = false,
}: LiveSocialProofToastProps) {
  const [eventIdx, setEventIdx] = useState(0);
  const [visible, setVisible] = useState(false);
  const [silenced, setSilenced] = useState(false);

  useEffect(() => {
    if (silenced || suppressed) return;

    let hideTimeout: number | undefined;

    // Primera aparición discreta a los 8 segundos
    const initialTimeout = window.setTimeout(() => {
      setVisible(true);
      hideTimeout = window.setTimeout(() => setVisible(false), 4500);
    }, 8000);

    // Ciclo cada 16 segundos
    const cycleInterval = window.setInterval(() => {
      setEventIdx((prev) => (prev + 1) % SOCIAL_PROOF_EVENTS.length);
      setVisible(true);
      if (hideTimeout) window.clearTimeout(hideTimeout);
      hideTimeout = window.setTimeout(() => setVisible(false), 4500);
    }, 16000);

    return () => {
      window.clearTimeout(initialTimeout);
      if (hideTimeout) window.clearTimeout(hideTimeout);
      window.clearInterval(cycleInterval);
    };
  }, [silenced, suppressed]);

  if (silenced || suppressed || !visible) return null;

  const current = SOCIAL_PROOF_EVENTS[eventIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 right-3 left-auto md:bottom-4 md:left-[72px] md:right-auto z-30 max-w-[280px] text-xs bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E6E6E2] rounded-2xl shadow-xl px-3 py-2 ${
        hideOnMobile ? 'hidden md:flex' : 'flex'
      } items-center gap-2.5 transition-all duration-300 pointer-events-none`}
    >
      <button
        type="button"
        onClick={() => onSelectEvent(current.categoryId, current.productId)}
        className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer group pointer-events-auto"
      >
        <span className="w-8 h-8 rounded-full bg-[#1A1816] text-[#FDBA74] flex items-center justify-center shrink-0">
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
        </span>

        <div className="min-w-0 text-[11px] leading-snug text-[#1A1816]">
          <p className="line-clamp-2">
            <strong className="font-semibold">
              {current.buyer} en {current.city}
            </strong>{' '}
            acaba de comprar{' '}
            <span className="underline decoration-[#1A1816]/30 group-hover:decoration-[#C84B28]">
              {current.productName}
            </span>{' '}
            con <strong className="text-[#C84B28]">{current.discount}% DCTO</strong>
          </p>
          <p className="text-[10px] text-[#57534E] mt-0.5">{current.timeAgo}</p>
        </div>
      </button>

      <button
        type="button"
        onClick={() => {
          setVisible(false);
          setSilenced(true);
        }}
        aria-label="Cerrar notificación de compra reciente"
        className="min-w-[36px] min-h-[36px] rounded-full inline-flex items-center justify-center text-[#57534E] hover:bg-[#F8F9FA] hover:text-[#1A1816] shrink-0 cursor-pointer pointer-events-auto"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
