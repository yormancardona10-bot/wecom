import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  PackageCheck,
  Search,
  ShieldCheck,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { formatCOP } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { formatPaymentMethodLabel } from '../utils/checkout';
import { haptics } from '../utils/haptics';
import { searchHelpFaq } from '../utils/helpFaq';
import { OrderEscrowTracker } from './OrderEscrowTracker';
import { ActionButton } from './ui/ActionButton';

export type HelpConciergeTab = 'faq' | 'orders' | 'guarantee';

interface HelpConciergeDrawerProps {
  isOpen: boolean;
  initialTab?: HelpConciergeTab;
  onClose: () => void;
  onApplyCoupon?: (code: string) => void;
}

const QUICK_TOPICS = [
  'Envíos 24–48h',
  'Escrow',
  'PIN',
  'Devoluciones',
  'WECOM30',
  'VELOZA35',
  'ENVIOGRATIS',
];

const FEATURED_COUPONS = [
  { code: 'WECOM30', label: '-30% desde $60.000 COP' },
  { code: 'VELOZA35', label: '-35% desde $50.000 COP' },
  { code: 'ENVIOGRATIS', label: 'Envío $0 COP' },
] as const;

export function HelpConciergeDrawer({
  isOpen,
  initialTab = 'faq',
  onClose,
  onApplyCoupon,
}: HelpConciergeDrawerProps) {
  const [activeTab, setActiveTab] = useState<HelpConciergeTab>(initialTab);
  const [query, setQuery] = useState('');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(
    'faq-escrow-custody'
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const dbOrders = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );

  const faqResults = useMemo(() => searchHelpFaq(query), [query]);

  if (!isOpen) return null;

  const handleCopyCoupon = (code: string) => {
    haptics.tick();
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // Clipboard unavailable in headless environments
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-concierge-title"
      onClick={onClose}
    >
      <m.aside
        initial={{ x: 40, opacity: 0.92 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[#F5F1E8] border-l border-[#1C1917]/15 flex flex-col text-[#1A1816]"
      >
        {/* Cabecera arquitectónica #F5F1E8 con sello Escrow #045743 */}
        <div className="px-5 sm:px-6 pt-5 pb-4 bg-[#F5F1E8] border-b border-[#1C1917]/12 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#045743]/10 border border-[#045743]/25 text-[#045743] font-mono text-[10px] font-bold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Protección Escrow Activa</span>
              </span>
              <h2
                id="help-concierge-title"
                className="text-lg font-bold tracking-tight text-[#1A1816]"
              >
                Centro de Ayuda y Mediación
              </h2>
              <p className="text-xs text-[#57534E]">
                Soporte 100% dentro de WECOM · Cero chats externos
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Centro de ayuda"
              className="w-10 h-10 rounded-full border border-[#1C1917]/15 bg-[#FFFFFF] hover:bg-[#EFE9DC] flex items-center justify-center text-[#1A1816] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#1A1816]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Barra de pestañas sin truncamiento */}
          <div
            role="tablist"
            aria-label="Secciones del Centro de Ayuda"
            className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFE9DC] rounded-xl border border-[#1C1917]/10"
          >
            {(
              [
                { id: 'faq', label: 'Respuestas' },
                { id: 'orders', label: 'Mis Órdenes' },
                { id: 'guarantee', label: 'Garantía' },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    haptics.tick();
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A1816] ${
                    selected
                      ? 'bg-[#FFFFFF] text-[#1A1816] shadow-xs border border-[#1C1917]/12'
                      : 'text-[#57534E] hover:text-[#1A1816]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cuerpo scrollable */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {activeTab === 'faq' && (
            <div className="space-y-4">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Busca envío 24–48h, Escrow, PIN/QR, WECOM30..."
                  aria-label="Buscar en respuestas rápidas"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs bg-white border border-[#1C1917]/15 rounded-full focus:outline-none focus:border-[#1A1816]"
                />
              </div>

              {/* Atajos de tema */}
              <div className="flex flex-wrap gap-2">
                {QUICK_TOPICS.map((topic) => (
                  <ActionButton
                    key={topic}
                    variant="pill-filter"
                    active={query === topic}
                    onClick={() => {
                      haptics.tick();
                      setQuery((prev) => (prev === topic ? '' : topic));
                    }}
                  >
                    {topic}
                  </ActionButton>
                ))}
              </div>

              {/* Cupones rápidos copiables y aplicables */}
              <div className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/12 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                  <span>Cupones vigentes en COP</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {FEATURED_COUPONS.map((c) => (
                    <div
                      key={c.code}
                      className="p-2.5 rounded-xl bg-[#F5F1E8] border border-[#1C1917]/12 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="font-mono text-xs font-bold text-[#1A1816]">
                          {c.code}
                        </p>
                        <p className="text-[10px] text-[#57534E]">{c.label}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyCoupon(c.code)}
                          className="flex-1 min-h-[28px] px-2 rounded-lg bg-white border border-[#1C1917]/14 text-[10px] font-semibold text-[#1A1816] inline-flex items-center justify-center gap-1 cursor-pointer hover:border-[#1A1816]"
                        >
                          {copiedCode === c.code ? (
                            <>
                              <Check className="w-3 h-3 text-[#045743]" aria-hidden="true" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                        {onApplyCoupon && (
                          <button
                            type="button"
                            onClick={() => {
                              haptics.success();
                              onApplyCoupon(c.code);
                              onClose();
                            }}
                            className="min-h-[28px] px-2 rounded-lg bg-[#1A1816] text-[#F5F1E8] text-[10px] font-semibold cursor-pointer hover:bg-[#C84B28]"
                          >
                            Usar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Acordeón de Preguntas Frecuentes */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Preguntas Frecuentes
                </p>
                {faqResults.length === 0 ? (
                  <div className="p-5 rounded-xl bg-white border border-[#1C1917]/12 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#1A1816]">
                      Sin coincidencias directas para &ldquo;{query}&rdquo;
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      Prueba con &ldquo;Escrow&rdquo;, &ldquo;PIN&rdquo;, &ldquo;devoluciones&rdquo; o consulta tus órdenes activas.
                    </p>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setQuery('')}
                    >
                      Ver todas las respuestas
                    </ActionButton>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {faqResults.map((item) => {
                      const isExpanded =
                        query.trim().length > 0 || expandedFaqId === item.id;
                      return (
                        <article
                          key={item.id}
                          className="rounded-xl bg-white border border-[#1C1917]/12 overflow-hidden"
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => {
                              haptics.tick();
                              setExpandedFaqId((prev) =>
                                prev === item.id ? null : item.id
                              );
                            }}
                            className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAF7F0] transition-colors"
                          >
                            <h3 className="text-xs font-bold text-[#1A1816]">
                              {item.title}
                            </h3>
                            <ChevronDown
                              className={`w-4 h-4 text-[#57534E] shrink-0 transition-transform duration-200 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>

                          {isExpanded && (
                            <div className="px-4 pb-3.5 pt-1 border-t border-[#1C1917]/8 space-y-2.5">
                              <p className="text-xs text-[#44403C] leading-relaxed">
                                {item.answer}
                              </p>
                              {item.couponCode && onApplyCoupon && (
                                <ActionButton
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    haptics.success();
                                    onApplyCoupon(item.couponCode!);
                                    onClose();
                                  }}
                                >
                                  <Tag
                                    className="w-3.5 h-3.5 text-[#C84B28]"
                                    aria-hidden="true"
                                  />
                                  <span>Aplicar cupón {item.couponCode}</span>
                                </ActionButton>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-white border border-[#1C1917]/12 text-xs text-[#44403C] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PackageCheck
                    className="w-4 h-4 text-[#045743] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Consulta tu estado Escrow en vivo, valida tu <strong>PIN/QR</strong> de entrega o abre una mediación sin salir de WECOM.
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFE9DC] text-[#1A1816] tabular-nums shrink-0">
                  {dbOrders.length} orden(es)
                </span>
              </div>

              {dbOrders.length === 0 ? (
                <div className="p-6 rounded-xl bg-white border border-[#1C1917]/12 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#1A1816]">
                    Aún no tienes órdenes registradas en este navegador
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Al confirmar una compra desde Tu Selección aparecerá aquí con su PIN, QR y botón de mediación Escrow.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dbOrders.map((ord) => (
                    <article
                      key={ord.id}
                      className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#1A1816]">
                            {ord.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFE9DC] text-[10px] font-semibold">
                            {formatPaymentMethodLabel(ord.paymentMethod)}
                          </span>
                        </div>
                        <span className="font-bold tabular-nums text-[#1A1816]">
                          {formatCOP(ord.totalCop)} COP
                        </span>
                      </div>

                      <p className="text-[11px] text-[#57534E]">
                        {ord.customerCity} · {ord.displayDate} ·{' '}
                        {ord.items
                          .map((it) => `${it.quantity}× ${it.productName}`)
                          .join(' · ')}
                      </p>

                      <OrderEscrowTracker order={ord} />
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'guarantee' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-[#045743]/25 space-y-3">
                <div className="flex items-center gap-2 text-[#045743]">
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-bold">
                    Cómo funciona Escrow en WECOM
                  </h3>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Toda compra en WECOM · Veloza cuenta con retención Escrow verificada y resolución directa dentro de la plataforma, sin derivaciones a canales externos.
                </p>

                <ol className="relative space-y-3 pt-2 border-t border-[#1C1917]/10">
                  {[
                    {
                      step: '01 · Pago resguardado',
                      desc: 'Tu dinero queda bloqueado en la bóveda Escrow hasta que recibas tu paquete y valides que corresponde a la ficha.',
                      icon: ShieldCheck,
                    },
                    {
                      step: '02 · Envío verificado',
                      desc: 'Las tiendas oficiales despachan en 24–48h o en punto local con trazabilidad completa en Colombia.',
                      icon: Truck,
                    },
                    {
                      step: '03 · Liberación con PIN',
                      desc: 'Solo entregas tu PIN de 6 dígitos o código QR al confirmar satisfacción física. Si hay novedad, congelas los fondos con un toque.',
                      icon: KeyRound,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <li
                        key={item.step}
                        className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#1C1917]/12 flex items-start gap-3"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[#FFFFFF] border border-[#1C1917]/12 flex items-center justify-center text-[#045743] shrink-0">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-[#1A1816]">
                            {item.step}
                          </p>
                          <p className="text-xs text-[#57534E] leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                className="w-full whitespace-normal text-center leading-snug bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D]"
                onClick={() => {
                  haptics.tap();
                  setActiveTab('orders');
                }}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Abrir Órdenes y Mediación Escrow</span>
              </ActionButton>
            </div>
          )}
        </div>

        {/* Footer fijo */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#FFFFFF] border-t border-[#1C1917]/12">
          <ActionButton
            variant="secondary"
            size="md"
            fullWidth
            className="w-full whitespace-normal text-center leading-snug"
            onClick={() => {
              haptics.tap();
              setActiveTab('orders');
            }}
          >
            <ShieldCheck className="w-4 h-4 text-[#045743] shrink-0" aria-hidden="true" />
            <span>Abrir Mis Órdenes y Seguimiento Escrow</span>
          </ActionButton>
        </div>
      </m.aside>
    </div>
  );
}
