import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { PriceLockToken, Product, ProductVariant } from '../types/store';
import { trackEvent } from '../utils/analytics';
import { haptics } from '../utils/haptics';
import {
  createPriceLockToken,
  detectDlpEvasion,
  evaluateOffer,
  formatRemainingCountdown,
  isPriceLockValid,
  SELLER_CURATORS,
} from '../utils/negotiation';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface ChatMessage {
  id: string;
  sender: 'buyer' | 'seller' | 'system';
  text: string;
  offerCop?: number;
  counterCop?: number;
  timestamp: string;
}

interface NegotiationDrawerProps {
  isOpen: boolean;
  product: Product;
  variant: ProductVariant;
  unitPriceCop: number;
  activeToken: PriceLockToken | null;
  onLockPrice: (token: PriceLockToken) => void;
  onAcceptAndAdd: (token: PriceLockToken) => void;
  onClose: () => void;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NegotiationDrawer({
  isOpen,
  product,
  variant,
  unitPriceCop,
  activeToken,
  onLockPrice,
  onAcceptAndAdd,
  onClose,
}: NegotiationDrawerProps) {
  const seller = SELLER_CURATORS[product.categoryId];
  const offerInputRef = useRef<HTMLInputElement>(null);
  useDialogA11y(isOpen, onClose, offerInputRef);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [offerInput, setOfferInput] = useState<string>('');
  const [chatInput, setChatInput] = useState<string>('');
  const [dlpAlert, setDlpAlert] = useState<string | null>(null);
  const [sellerTyping, setSellerTyping] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const suggested = Math.round((unitPriceCop * 0.9) / 100) * 100;
    setOfferInput(String(suggested));
    setDlpAlert(null);
    setSellerTyping(false);
    setMessages([
      {
        id: 'welcome-seller',
        sender: 'seller',
        text: `Hola, soy ${seller.name} (${seller.city}). Esta pieza cuenta con garantía Escrow. Puedes proponer una oferta directa o elegir -10% / -15%.`,
        timestamp: nowTimeLabel(),
      },
    ]);
    trackEvent({
      type: 'negotiation_started',
      productId: product.id,
      category: product.categoryId,
      amountCop: unitPriceCop,
    });

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [isOpen, product.id, variant.id]);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const validToken = isPriceLockValid(activeToken, nowMs) ? activeToken : null;
  const offer10 = Math.round((unitPriceCop * 0.9) / 100) * 100;
  const offer15 = Math.round((unitPriceCop * 0.85) / 100) * 100;

  const handleProposeOffer = (proposedCop: number) => {
    if (!Number.isFinite(proposedCop) || proposedCop <= 0 || sellerTyping) return;
    haptics.tap();
    setDlpAlert(null);

    const buyerMsg: ChatMessage = {
      id: `buyer-${Date.now()}`,
      sender: 'buyer',
      text: `Propongo ${formatCOP(proposedCop)} COP por ${product.shortLabel} (${variant.label}).`,
      offerCop: proposedCop,
      timestamp: nowTimeLabel(),
    };

    setMessages((prev) => [...prev, buyerMsg]);
    setSellerTyping(true);

    const delay = seller.responseLeadMs + Math.round(Math.random() * 280);
    timerRef.current = window.setTimeout(() => {
      const evaluation = evaluateOffer(unitPriceCop, proposedCop);
      setSellerTyping(false);

      if (evaluation.status === 'accepted') {
        const token = createPriceLockToken({
          productId: product.id,
          variantId: variant.id,
          originalUnitPriceCop: unitPriceCop,
          lockedUnitPriceCop: evaluation.agreedPriceCop,
          sellerName: seller.name,
        });
        onLockPrice(token);
        haptics.reward();
        trackEvent({
          type: 'price_lock_accepted',
          productId: product.id,
          category: product.categoryId,
          amountCop: token.lockedUnitPriceCop,
          meta: token.tokenId,
        });
      } else {
        haptics.tick();
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `seller-${Date.now()}`,
          sender: 'seller',
          text: evaluation.reply,
          counterCop:
            evaluation.status !== 'accepted'
              ? evaluation.agreedPriceCop
              : undefined,
          timestamp: nowTimeLabel(),
        },
      ]);
    }, delay);
  };

  const handleAcceptCounter = (counterCop: number) => {
    const token = createPriceLockToken({
      productId: product.id,
      variantId: variant.id,
      originalUnitPriceCop: unitPriceCop,
      lockedUnitPriceCop: counterCop,
      sellerName: seller.name,
    });
    onLockPrice(token);
    haptics.reward();
    trackEvent({
      type: 'price_lock_accepted',
      productId: product.id,
      category: product.categoryId,
      amountCop: token.lockedUnitPriceCop,
      meta: token.tokenId,
    });
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}`,
        sender: 'system',
        text: `Contraoferta aceptada: ${formatCOP(counterCop)} COP bloqueados con ${token.tokenId}.`,
        timestamp: nowTimeLabel(),
      },
    ]);
  };

  const handleSendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = chatInput.trim();
    if (!cleaned || sellerTyping) return;

    const dlp = detectDlpEvasion(cleaned);
    if (dlp.blocked) {
      haptics.tick();
      setDlpAlert(
        dlp.reason ??
          'Por tu garantía Escrow, las negociaciones y pagos deben permanecer dentro de WECOM · OFICIAL.'
      );
      return;
    }

    setDlpAlert(null);
    setChatInput('');
    haptics.tap();
    setMessages((prev) => [
      ...prev,
      {
        id: `chat-b-${Date.now()}`,
        sender: 'buyer',
        text: cleaned,
        timestamp: nowTimeLabel(),
      },
    ]);

    setSellerTyping(true);
    timerRef.current = window.setTimeout(() => {
      setSellerTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `chat-s-${Date.now()}`,
          sender: 'seller',
          text: `Recibido. Todo se despacha con empaque sellado desde ${seller.city} y liberación Escrow al validar tu PIN. ¿Cerramos en ${formatCOP(offer10)} COP?`,
          counterCop: offer10,
          timestamp: nowTimeLabel(),
        },
      ]);
    }, 780);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="negotiation-drawer-title"
      onClick={onClose}
    >
      <m.aside
        initial={{ x: 36, opacity: 0.94 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.8 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[100dvh] max-h-[100dvh] bg-[#FFFFFF] border-l border-[#E6E6E2] flex flex-col justify-between text-[#1A1816]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E6E2] flex items-center justify-between gap-3 bg-[#FFFFFF] shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Negociación Escrow Protegida</span>
            </p>
            <h2
              id="negotiation-drawer-title"
              className="text-base font-bold tracking-tight truncate mt-0.5"
            >
              {seller.name}
            </h2>
            <p className="text-[11px] text-[#57534E]">{seller.badge}</p>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar negociación"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Product Context & Active PriceLock */}
        <div className="px-5 py-3 border-b border-[#E6E6E2] bg-[#F8F9FA] space-y-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#FFFFFF] shrink-0 border border-[#E6E6E2]">
              <ResilientImage
                src={product.image}
                alt={product.imageAlt}
                fallbackTitle={product.shortLabel}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">{product.name}</p>
              <p className="text-[11px] text-[#57534E]">
                {variant.label} · Lista:{' '}
                <strong className="text-[#1A1816] tabular-nums">
                  {formatCOP(unitPriceCop)}
                </strong>
              </p>
            </div>
          </div>

          {validToken && (
            <div className="p-3 rounded-xl bg-[#1E3528] text-white flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A7F3D0] flex items-center gap-1">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>{validToken.tokenId} activo</span>
                </p>
                <p className="text-sm font-bold tabular-nums">
                  {formatCOP(validToken.lockedUnitPriceCop)}{' '}
                  <span className="text-[11px] font-normal text-white/75">
                    (-{validToken.discountPct}%)
                  </span>
                </p>
              </div>
              <div className="text-right shrink-0 space-y-1.5">
                <p className="font-mono text-xs font-bold tabular-nums inline-flex items-center gap-1 text-[#FDBA74]">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{formatRemainingCountdown(validToken.expiresAt, nowMs)}</span>
                </p>
                <div className="block">
                  <ActionButton
                    variant="primary"
                    surface="dark"
                    size="sm"
                    onClick={() => {
                      haptics.success();
                      onAcceptAndAdd(validToken);
                    }}
                  >
                    Agregar con precio bloqueado
                  </ActionButton>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Thread Body */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3 bg-[#F8F9FA]"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'buyer'
                  ? 'items-end'
                  : msg.sender === 'system'
                    ? 'items-center'
                    : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                  msg.sender === 'buyer'
                    ? 'bg-[#1A1816] text-white border-[#1A1816]'
                    : msg.sender === 'system'
                      ? 'bg-[#E8F3ED] text-[#1E3528] border-[#1E3528]/20 font-semibold text-center'
                      : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2]'
                }`}
              >
                <p>{msg.text}</p>

                {msg.counterCop && !validToken && (
                  <div className="mt-2.5">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleAcceptCounter(msg.counterCop!)}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Aceptar {formatCOP(msg.counterCop)}</span>
                    </ActionButton>
                  </div>
                )}
              </div>
              <span className="font-mono text-[10px] text-[#57534E] mt-1 px-1">
                {msg.timestamp}
              </span>
            </div>
          ))}

          {sellerTyping && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] text-[11px] text-[#57534E]">
              <MessageSquare className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
              <span>{seller.name} revisando margen de taller...</span>
            </div>
          )}
        </div>

        {/* DLP Live Alert */}
        {dlpAlert && (
          <div
            role="alert"
            aria-live="polite"
            className="mx-5 mb-2 p-3 rounded-xl bg-[#9E1B32]/10 border border-[#9E1B32]/30 text-[#9E1B32] text-[11px] font-semibold flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{dlpAlert}</span>
          </div>
        )}

        {/* Controls Footer */}
        <div className="px-5 py-4 bg-[#FFFFFF] border-t border-[#E6E6E2] space-y-3 shrink-0">
          {/* Quick Offer Buttons + Custom COP Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#57534E]">
              <span className="font-semibold">Propuesta directa en COP</span>
              <span className="font-mono">Mín. sugerido: -18%</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <ActionButton
                variant="pill-filter"
                disabled={sellerTyping}
                onClick={() => handleProposeOffer(offer10)}
                className="font-mono"
              >
                -10% ({formatCOP(offer10)})
              </ActionButton>
              <ActionButton
                variant="pill-filter"
                disabled={sellerTyping}
                onClick={() => handleProposeOffer(offer15)}
                className="font-mono"
              >
                -15% ({formatCOP(offer15)})
              </ActionButton>
            </div>

            <div className="flex items-center gap-2.5">
              <input
                ref={offerInputRef}
                type="number"
                min={1000}
                step={500}
                aria-label="Monto ofertado en pesos colombianos"
                value={offerInput}
                onChange={(e) => setOfferInput(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-xs font-mono bg-[#F8F9FA] border border-[#E6E6E2] rounded-md focus:outline-none focus:border-[#1A1816]"
              />
              <ActionButton
                variant="primary"
                size="md"
                disabled={sellerTyping}
                onClick={() => handleProposeOffer(Number(offerInput))}
              >
                Enviar oferta
              </ActionButton>
            </div>
          </div>

          {/* Chat Message with DLP Filter */}
          <form onSubmit={handleSendChatMessage} className="flex items-center gap-2.5 pt-2 border-t border-[#E6E6E2]">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Consulta al taller (protegido contra evasión)..."
              aria-label="Mensaje para el vendedor"
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border border-[#E6E6E2] rounded-md focus:outline-none focus:border-[#1A1816]"
            />
            <ActionButton
              type="submit"
              variant="secondary"
              size="icon"
              disabled={sellerTyping || !chatInput.trim()}
              aria-label="Enviar mensaje"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          </form>
        </div>
      </m.aside>
    </div>
  );
}
