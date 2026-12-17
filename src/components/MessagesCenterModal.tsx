import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  MessageSquare,
  Package,
  Send,
  ShieldAlert,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { formatCOP, PRODUCTS } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  AuthSession,
  DbMessageRecord,
  Product,
  UserRole,
} from '../types/store';
import { haptics } from '../utils/haptics';
import {
  MERCHANT_QUICK_REPLIES,
  ensureDemoConversationsSeeded,
  markConversationRead,
  openOrCreateStoreConversation,
  sendConversationMessage,
} from '../utils/merchantChat';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

export interface MessagesModalTarget {
  storeId?: string;
  storeName?: string;
  productId?: string;
  orderNumber?: string;
}

export interface MessagesCenterModalProps {
  isOpen: boolean;
  authSession: AuthSession | null;
  catalogProducts?: Product[];
  initialTarget?: MessagesModalTarget | null;
  onClose: () => void;
}

export function MessagesCenterModal({
  isOpen,
  authSession,
  catalogProducts = PRODUCTS,
  initialTarget = null,
  onClose,
}: MessagesCenterModalProps) {
  const [activeRole, setActiveRole] = useState<UserRole>(
    authSession?.role ?? 'cliente'
  );
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [draft, setDraft] = useState('');
  const [dlpNotice, setDlpNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setActiveRole(authSession?.role ?? 'cliente');
    setDlpNotice(null);
    let cancelled = false;

    void (async () => {
      await ensureDemoConversationsSeeded();
      if (initialTarget?.storeId && !cancelled) {
        const store = await wecomDb.stores.get(initialTarget.storeId);
        const conv = await openOrCreateStoreConversation({
          storeId: initialTarget.storeId,
          storeName:
            initialTarget.storeName ?? store?.name ?? 'Tienda Oficial WECOM',
          buyerId: authSession?.userId ?? 'demo-buyer-01',
          buyerName: authSession?.fullName ?? 'Valeria Ospina',
          productId: initialTarget.productId,
          orderNumber: initialTarget.orderNumber,
        });
        if (!cancelled) {
          setSelectedConvId(conv.id);
          setMobileShowChat(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, initialTarget, authSession]);

  const conversations = useLiveQuery(
    () => wecomDb.conversations.orderBy('updatedAt').reverse().toArray(),
    [],
    []
  );

  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === selectedConvId) ??
      conversations[0] ??
      null,
    [conversations, selectedConvId]
  );

  const messages = useLiveQuery(
    async (): Promise<DbMessageRecord[]> =>
      activeConversation
        ? wecomDb.messages
            .where('conversationId')
            .equals(activeConversation.id)
            .sortBy('createdAt')
        : [],
    [activeConversation?.id],
    [] as DbMessageRecord[]
  );

  useEffect(() => {
    if (!isOpen || !activeConversation) return;
    void markConversationRead(activeConversation.id, activeRole);
  }, [isOpen, activeConversation?.id, activeRole]);

  useEffect(() => {
    const el = messagesEndRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  const linkedProduct = useMemo(() => {
    if (!activeConversation?.productId) return null;
    return (
      catalogProducts.find((p) => p.id === activeConversation.productId) ??
      PRODUCTS.find((p) => p.id === activeConversation.productId) ??
      null
    );
  }, [activeConversation?.productId, catalogProducts]);

  if (!isOpen) return null;

  const senderName =
    activeRole === 'comerciante'
      ? activeConversation?.storeName ??
        authSession?.storeName ??
        'Studio Medellín'
      : authSession?.fullName ??
        activeConversation?.buyerName ??
        'Valeria Ospina';

  const handleSend = async (textToSend: string) => {
    if (!activeConversation || !textToSend.trim()) return;
    setSending(true);
    setDlpNotice(null);
    try {
      const res = await sendConversationMessage({
        conversationId: activeConversation.id,
        senderRole: activeRole,
        senderName,
        rawText: textToSend,
      });
      if (res.ok) {
        setDraft('');
        if (res.sanitizedByDlp) {
          haptics.tick();
          setDlpNotice(
            'Filtro Escrow DLP activo: ocultamos teléfonos o enlaces externos hasta confirmar tu compra.'
          );
        } else {
          haptics.tap();
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend(draft);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="messages-center-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[100dvh] max-h-[100dvh] sm:h-[84dvh] sm:max-h-[90dvh] bg-[#FFFFFF] text-[#1A1816] sm:rounded-3xl border border-[#E6E6E2] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <header className="shrink-0 px-4 sm:px-6 py-3.5 bg-[#FFFFFF] border-b border-[#E6E6E2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquare
              className="w-4 h-4 text-[#C84B28] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="messages-center-title"
                className="text-base font-bold tracking-tight truncate"
              >
                Mensajería Directa WECOM
              </h2>
              <p className="text-[11px] text-[#045743] truncate">
                Conversaciones protegidas · Filtro DLP antes de confirmar compra
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Perspectiva de chat"
              className="hidden sm:inline-flex p-0.5 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeRole === 'cliente'}
                onClick={() => setActiveRole('cliente')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                  activeRole === 'cliente'
                    ? 'bg-[#1A1816] text-white'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                <User className="w-3 h-3" aria-hidden="true" />
                <span>Comprador</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeRole === 'comerciante'}
                onClick={() => setActiveRole('comerciante')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                  activeRole === 'comerciante'
                    ? 'bg-[#045743] text-white'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                <Store className="w-3 h-3" aria-hidden="true" />
                <span>Comercio</span>
              </button>
            </div>

            <ActionButton
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Cerrar centro de mensajes"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          </div>
        </header>

        {/* Maestro-Detalle Responsivo (apilado en móvil 390px) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Columna izquierda: Lista de hilos (23_Mensajes) */}
          <aside
            aria-label="Lista de conversaciones"
            className={`md:col-span-4 border-r border-[#E6E6E2] bg-[#FFFFFF] overflow-y-auto divide-y divide-[#E6E6E2] ${
              mobileShowChat ? 'hidden md:block' : 'block'
            }`}
          >
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#57534E]">
                Aún no tienes conversaciones activas.
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = activeConversation?.id === conv.id;
                const unread =
                  activeRole === 'comerciante'
                    ? conv.unreadSeller
                    : conv.unreadBuyer;
                const counterparty =
                  activeRole === 'comerciante'
                    ? conv.buyerName
                    : conv.storeName;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      haptics.tick();
                      setSelectedConvId(conv.id);
                      setMobileShowChat(true);
                      setDlpNotice(null);
                    }}
                    className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1 ${
                      isSelected ? 'bg-[#F8F9FA]' : 'hover:bg-[#F8F9FA]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1A1816] truncate">
                        {counterparty}
                      </span>
                      {unread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#C84B28] text-white font-mono text-[10px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                          {unread}
                        </span>
                      )}
                    </div>
                    {conv.orderNumber && (
                      <p className="font-mono text-[10px] text-[#045743] font-semibold">
                        Orden {conv.orderNumber}
                      </p>
                    )}
                    <p className="text-[11px] text-[#57534E] line-clamp-2 leading-snug">
                      {conv.lastMessage}
                    </p>
                  </button>
                );
              })
            )}
          </aside>

          {/* Columna derecha: Sala de chat activa (24_Conversacion) */}
          <div
            className={`md:col-span-8 flex flex-col min-h-0 bg-[#F8F9FA] ${
              mobileShowChat ? 'flex' : 'hidden md:flex'
            }`}
          >
            {!activeConversation ? (
              <div className="flex-1 flex items-center justify-center p-6 text-xs text-[#57534E]">
                Selecciona una conversación para leer o responder.
              </div>
            ) : (
              <>
                {/* Barra de contexto visual del producto o pedido */}
                <div className="shrink-0 px-4 py-3 bg-[#FFFFFF] border-b border-[#E6E6E2] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      aria-label="Volver a la lista de conversaciones"
                      className="md:hidden min-w-[36px] min-h-[36px] rounded-lg border border-[#E6E6E2] bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {linkedProduct ? (
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#F8F9FA] border border-[#E6E6E2] shrink-0">
                        <ResilientImage
                          src={linkedProduct.image}
                          alt={linkedProduct.imageAlt}
                          fallbackTitle={linkedProduct.shortLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <span className="w-9 h-9 rounded-lg bg-[#E8F3ED] text-[#045743] inline-flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" aria-hidden="true" />
                      </span>
                    )}

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1816] truncate">
                        {activeRole === 'comerciante'
                          ? activeConversation.buyerName
                          : activeConversation.storeName}
                      </p>
                      <p className="text-[11px] text-[#57534E] truncate tabular-nums">
                        {linkedProduct
                          ? `${linkedProduct.shortLabel} · ${formatCOP(linkedProduct.price)}`
                          : activeConversation.orderNumber
                            ? `Orden confirmada ${activeConversation.orderNumber} · Custodia Escrow`
                            : 'Consulta directa antes de compra'}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-medium text-[#045743] inline-flex items-center gap-1 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {activeConversation.orderNumber
                        ? 'Compra confirmada'
                        : 'DLP activo'}
                    </span>
                  </span>
                </div>

                {/* Historial de mensajes */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-xs text-[#57534E] text-center py-8">
                      Inicia la conversación. Mantén tus acuerdos dentro de WECOM para conservar tu garantía Escrow.
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderRole === activeRole;
                      return (
                        <div
                          key={msg.id ?? `${msg.createdAt}-${msg.senderRole}`}
                          className={`flex flex-col ${
                            isMine ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                              isMine
                                ? 'bg-[#1A1816] text-white border-[#1A1816]'
                                : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2]'
                            }`}
                          >
                            <p className="text-[10px] opacity-75 mb-1">
                              {msg.senderName}
                            </p>
                            <p className="whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                            {msg.sanitizedByDlp && (
                              <p
                                className={`mt-1.5 text-[10px] font-medium inline-flex items-center gap-1 ${
                                  isMine
                                    ? 'text-[#F59E0B]'
                                    : 'text-[#C84B28]'
                                }`}
                              >
                                <ShieldAlert
                                  className="w-3 h-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  Datos de contacto ocultados por protección Escrow
                                </span>
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Respuestas rápidas para el comerciante */}
                {activeRole === 'comerciante' && (
                  <div className="shrink-0 px-4 py-2 bg-[#FFFFFF] border-t border-[#E6E6E2] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {MERCHANT_QUICK_REPLIES.map((reply, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleSend(reply)}
                        className="px-3 py-1.5 rounded-full bg-[#FFFFFF] hover:bg-[#F8F9FA] border border-[#E6E6E2] text-[11px] font-medium text-[#1A1816] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        {reply.slice(0, 44)}…
                      </button>
                    ))}
                  </div>
                )}

                {dlpNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mx-4 mt-2 px-3 py-2 rounded-xl bg-[#C84B28]/10 border border-[#C84B28]/25 text-[11px] font-semibold text-[#9E1B32]"
                  >
                    {dlpNotice}
                  </div>
                )}

                {/* Compositor de mensaje */}
                <form
                  onSubmit={handleSubmit}
                  className="shrink-0 p-3.5 bg-[#FFFFFF] border-t border-[#E6E6E2] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Escribe un mensaje (teléfonos y enlaces se ocultan antes de comprar)..."
                    aria-label="Escribir mensaje"
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] text-xs sm:text-sm text-[#1A1816] placeholder:text-[#57534E] focus:outline-none focus:border-[#1A1816]"
                  />
                  <ActionButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={sending || !draft.trim()}
                    aria-label="Enviar mensaje"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enviar</span>
                  </ActionButton>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
