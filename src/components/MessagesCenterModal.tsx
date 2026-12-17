import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  MessageCircle,
  Package,
  Send,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { ensureConversationsSeeded, wecomDb } from '../db/wecomDb';
import { getOfficialStoreById } from '../data/officialStores';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { ChatMessageRecord, ConversationRecord, OfficialStoreId } from '../types/store';
import { haptics } from '../utils/haptics';
import { sanitizeExternalUrl, sanitizePlainText } from '../utils/securitySanitizer';
import { ActionButton } from './ui/ActionButton';

export interface MessagesCenterModalProps {
  isOpen: boolean;
  storeId?: OfficialStoreId;
  initialProductId?: string;
  initialOrderId?: string;
  onClose: () => void;
}

const QUICK_REPLIES = [
  'Confirmar disponibilidad hoy',
  'Horario de recogida en Provenza',
  'Envío urbano en 2–4 h',
] as const;

const COLOMBIAN_PHONE_REGEX =
  /(?:\+?57[\s.-]?)?(?:\(?3\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}|3\d{9})\b/g;
const EXTERNAL_LINK_REGEX =
  /(?:https?:\/\/|www\.)[^\s]+|wa\.me\/[^\s]+/gi;
const CENSOR_TOKEN = '[dato protegido por Escrow]';

const DANGEROUS_SCHEME_REGEX = /(?:javascript|vbscript|data:text\/html):[^\s]*/gi;

export function sanitizeDlpMessage(text: string): { sanitized: string; censored: boolean } {
  const clean = sanitizePlainText(text, 1000);
  let sanitized = clean.replace(DANGEROUS_SCHEME_REGEX, (match) =>
    sanitizeExternalUrl(match) === null ? CENSOR_TOKEN : match
  );
  sanitized = sanitized.replace(EXTERNAL_LINK_REGEX, CENSOR_TOKEN);
  sanitized = sanitized.replace(COLOMBIAN_PHONE_REGEX, CENSOR_TOKEN);
  return { sanitized, censored: sanitized !== clean || clean !== text.trim() };
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatConversationDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return formatMessageTime(timestamp);
  return date.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
}

export function MessagesCenterModal({
  isOpen,
  storeId,
  initialProductId,
  initialOrderId,
  onClose,
}: MessagesCenterModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useDialogA11y(isOpen, onClose, closeButtonRef);

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    void ensureConversationsSeeded();
  }, [isOpen]);

  const conversations = useLiveQuery(async () => {
    const all = await wecomDb.conversations.orderBy('updatedAt').reverse().toArray();
    return storeId ? all.filter((c) => c.storeId === storeId) : all;
  }, [storeId, isOpen], [] as ConversationRecord[]);

  useEffect(() => {
    if (!isOpen || conversations.length === 0) return;
    setSelectedConversationId((current) => {
      if (current && conversations.some((c) => c.id === current)) return current;
      const byOrder = initialOrderId
        ? conversations.find((c) => c.orderId === initialOrderId)
        : undefined;
      const byProduct = initialProductId
        ? conversations.find((c) => c.productId === initialProductId)
        : undefined;
      return (byOrder ?? byProduct ?? conversations[0]).id;
    });
  }, [isOpen, conversations, initialOrderId, initialProductId]);

  useEffect(() => {
    if (!isOpen) {
      setDraft('');
      setMobileDetailOpen(false);
    }
  }, [isOpen]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId]
  );

  const messages = useLiveQuery(async () => {
    if (!selectedConversationId) return [] as ChatMessageRecord[];
    return wecomDb.messages
      .where('conversationId')
      .equals(selectedConversationId)
      .sortBy('createdAt');
  }, [selectedConversationId], [] as ChatMessageRecord[]);

  const selectedStore = selectedConversation
    ? getOfficialStoreById(selectedConversation.storeId)
    : null;

  const handleSelectConversation = (conversationId: string) => {
    haptics.tap();
    setSelectedConversationId(conversationId);
    setMobileDetailOpen(true);
    void wecomDb.conversations.update(conversationId, { unreadCount: 0 });
  };

  const handleSend = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || !selectedConversation) return;

    const { sanitized, censored } = sanitizeDlpMessage(trimmed);
    const now = Date.now();
    const message: ChatMessageRecord = {
      conversationId: selectedConversation.id,
      sender: 'merchant',
      body: sanitized,
      censored,
      createdAt: now,
    };

    await wecomDb.messages.add(message);
    await wecomDb.conversations.update(selectedConversation.id, {
      lastMessage: sanitized,
      unreadCount: 0,
      updatedAt: now,
    });

    setDraft('');
    haptics.tap();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="messages-center-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-[88vh] max-h-[88vh] bg-[#F5F1E8] border border-[#1C1917]/12 rounded-3xl shadow-2xl text-[#1A1816] flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1C1917]/10 px-5 sm:px-6 py-4 bg-[#F5F1E8]">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mensajería protegida · Escrow WECOM</span>
            </p>
            <h2 id="messages-center-title" className="text-2xl font-bold tracking-tight text-[#1A1816]">
              Centro de mensajes
            </h2>
            <p className="text-xs text-[#57534E]">
              Negocia y coordina dentro de WECOM. Los datos de contacto externos se censuran por seguridad.
            </p>
          </div>
          <ActionButton
            ref={closeButtonRef}
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar centro de mensajes"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          <aside
            className={`w-full md:w-[340px] md:shrink-0 border-b md:border-b-0 md:border-r border-[#1C1917]/10 bg-[#FBF8F2] flex flex-col min-h-0 ${
              mobileDetailOpen ? 'hidden md:flex' : 'flex'
            }`}
            aria-label="Lista de conversaciones"
          >
            <div className="px-4 py-3 border-b border-[#1C1917]/10">
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#57534E]">
                Conversaciones {storeId ? '· Tienda seleccionada' : ''}
              </p>
            </div>
            <div className="overflow-y-auto min-h-0 flex-1" data-lenis-prevent>
              {conversations.length === 0 ? (
                <div className="p-6 text-sm text-[#57534E]">
                  No hay conversaciones todavía.
                </div>
              ) : (
                <ul className="p-2 space-y-2">
                  {conversations.map((conversation) => {
                    const isActive = conversation.id === selectedConversationId;
                    const store = getOfficialStoreById(conversation.storeId);
                    return (
                      <li key={conversation.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectConversation(conversation.id)}
                          className={`w-full text-left p-3 rounded-2xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                            isActive
                              ? 'bg-white border-[#1C1917]/25 shadow-sm'
                              : 'bg-transparent border-transparent hover:bg-white/70 hover:border-[#1C1917]/10'
                          }`}
                          aria-current={isActive ? 'true' : undefined}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#1A1816] truncate">
                                {conversation.customerName}
                              </p>
                              <p className="text-[11px] text-[#57534E] truncate inline-flex items-center gap-1">
                                <Store className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{store?.name ?? 'Tienda oficial'}</span>
                              </p>
                            </div>
                            <div className="shrink-0 text-right space-y-1">
                              <p className="font-mono text-[10px] text-[#78716C]">
                                {formatConversationDate(conversation.updatedAt)}
                              </p>
                              {conversation.unreadCount > 0 && (
                                <span className="inline-flex min-w-5 h-5 px-1.5 items-center justify-center rounded-full bg-[#C84B28] text-white text-[10px] font-bold">
                                  {conversation.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-2 text-xs text-[#57534E] line-clamp-2">
                            {conversation.lastMessage}
                          </p>
                          {(conversation.productName || conversation.orderId) && (
                            <p className="mt-2 font-mono text-[10px] text-[#045743] truncate">
                              {conversation.orderId ? `Pedido ${conversation.orderId}` : 'Producto'}
                              {conversation.productName ? ` · ${conversation.productName}` : ''}
                            </p>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          <section
            className={`flex-1 min-w-0 min-h-0 flex flex-col bg-[#F5F1E8] ${
              mobileDetailOpen ? 'flex' : 'hidden md:flex'
            }`}
            aria-label="Detalle de conversación"
          >
            {selectedConversation ? (
              <>
                <div className="px-4 sm:px-5 py-4 border-b border-[#1C1917]/10 bg-white/60">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      className="md:hidden mt-0.5 inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md border border-[#1C1917]/15 bg-white text-[#1A1816]"
                      onClick={() => setMobileDetailOpen(false)}
                      aria-label="Volver a conversaciones"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="text-base font-bold text-[#1A1816] truncate">
                          {selectedConversation.customerName}
                        </p>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F3ED] text-[#1E3528] border border-[#1E3528]/15 font-mono text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#045743]" aria-hidden="true" />
                          Canal verificado
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] mt-1">
                        {selectedStore?.name ?? 'Tienda oficial'} · Respuesta asistida por el comercio
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                        {selectedConversation.productName && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#1C1917]/10 text-[#1A1816]">
                            <Package className="w-3 h-3 text-[#C84B28]" aria-hidden="true" />
                            <span className="truncate max-w-[220px] sm:max-w-[340px]">
                              {selectedConversation.productName}
                            </span>
                          </span>
                        )}
                        {selectedConversation.orderId && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#1C1917]/10 font-mono text-[#045743]">
                            Pedido {selectedConversation.orderId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-3" data-lenis-prevent>
                  {messages.length === 0 ? (
                    <div className="h-full min-h-[180px] flex items-center justify-center text-center">
                      <div className="space-y-2 max-w-sm">
                        <MessageCircle className="w-8 h-8 mx-auto text-[#1C1917]/25" aria-hidden="true" />
                        <p className="text-sm text-[#57534E]">
                          Aún no hay mensajes. Usa una respuesta rápida para iniciar la conversación.
                        </p>
                      </div>
                    </div>
                  ) : (
                    messages.map((message) => {
                      const isMerchant = message.sender === 'merchant';
                      return (
                        <div
                          key={message.id ?? `${message.conversationId}-${message.createdAt}`}
                          className={`flex ${isMerchant ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[88%] sm:max-w-[75%] rounded-2xl px-4 py-3 border ${
                              isMerchant
                                ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] rounded-br-md'
                                : 'bg-white text-[#1A1816] border-[#1C1917]/10 rounded-bl-md'
                            }`}
                          >
                            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                              {message.body}
                            </p>
                            <div className={`mt-2 flex items-center gap-2 text-[10px] font-mono ${
                              isMerchant ? 'text-[#F5F1E8]/70' : 'text-[#78716C]'
                            }`}>
                              <span>{formatMessageTime(message.createdAt)}</span>
                              {message.censored && <span>· Dato protegido</span>}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t border-[#1C1917]/10 bg-white/70 px-4 sm:px-5 py-4 space-y-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#57534E] mb-2">
                      Respuestas rápidas del comercio
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_REPLIES.map((reply) => (
                        <ActionButton
                          key={reply}
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleSend(reply)}
                          className="!min-h-[36px]"
                        >
                          {reply}
                        </ActionButton>
                      ))}
                    </div>
                  </div>

                  <form
                    className="flex flex-col sm:flex-row gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSend(draft);
                    }}
                  >
                    <label htmlFor="messages-center-draft" className="sr-only">
                      Escribe un mensaje para el cliente
                    </label>
                    <textarea
                      id="messages-center-draft"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={2}
                      placeholder="Escribe una respuesta segura para el cliente…"
                      className="flex-1 min-h-[72px] sm:min-h-[44px] rounded-xl border border-[#1C1917]/15 bg-white px-3 py-2.5 text-sm text-[#1A1816] placeholder:text-[#78716C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] resize-y"
                    />
                    <ActionButton
                      type="submit"
                      variant="primary"
                      size="md"
                      className="sm:self-end"
                      disabled={!draft.trim()}
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Enviar</span>
                    </ActionButton>
                  </form>
                  <p className="text-[11px] text-[#57534E]">
                    Por seguridad Escrow, teléfonos y enlaces externos se reemplazan por “{CENSOR_TOKEN}”.
                  </p>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-center">
                <div className="max-w-sm space-y-2">
                  <MessageCircle className="w-10 h-10 mx-auto text-[#1C1917]/20" aria-hidden="true" />
                  <p className="text-base font-semibold text-[#1A1816]">Selecciona una conversación</p>
                  <p className="text-sm text-[#57534E]">
                    Elige un hilo para ver la referencia del producto o pedido y responder al cliente.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
