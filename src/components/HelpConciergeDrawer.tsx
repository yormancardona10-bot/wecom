import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  HelpCircle,
  KeyRound,
  PackageCheck,
  Search,
  ShieldCheck,
  Tag,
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
  onContactStoreForOrder?: (orderId: string) => void;
}

const QUICK_TOPICS = ['Envíos 24–48h', 'Escrow', 'PIN', 'Devoluciones', 'WECOM30', 'VELOZA35', 'ENVIOGRATIS'];

export function HelpConciergeDrawer({
  isOpen,
  initialTab = 'faq',
  onClose,
  onApplyCoupon,
  onContactStoreForOrder,
}: HelpConciergeDrawerProps) {
  const [activeTab, setActiveTab] = useState<HelpConciergeTab>(initialTab);
  const [query, setQuery] = useState('');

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
        className="w-full max-w-lg h-full bg-[#F5F1E8] border-l border-[#1C1917]/15 flex flex-col text-[#1C1917]"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#1C1917]/12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <HelpCircle className="w-4 h-4 text-[#C84B28] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="help-concierge-title" className="text-base font-bold tracking-tight truncate">
                Concierge &amp; Garantías WECOM
              </h2>
              <p className="font-mono text-[10px] text-[#045743] uppercase tracking-wider">
                Soporte 100% In-App · Cero chats externos
              </p>
            </div>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar Centro de ayuda"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* 3 Pestañas Editoriales */}
        <div
          role="tablist"
          aria-label="Secciones del Centro de Ayuda"
          className="px-4 sm:px-6 py-2.5 bg-[#ECE6DA]/60 border-b border-[#1A1816]/12 grid grid-cols-3 gap-2.5"
        >
          {(
            [
              { id: 'faq', label: 'Respuestas Rápidas' },
              { id: 'orders', label: `Mis Órdenes (${dbOrders.length})` },
              { id: 'guarantee', label: 'Garantía WECOM' },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <ActionButton
                key={tab.id}
                role="tab"
                aria-selected={selected}
                variant="pill-filter"
                active={selected}
                onClick={() => {
                  haptics.tick();
                  setActiveTab(tab.id);
                }}
                className="w-full px-2.5 text-center"
              >
                <span className="truncate">{tab.label}</span>
              </ActionButton>
            );
          })}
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
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs bg-white border border-[#1C1917]/15 rounded-full focus:outline-none focus:border-[#1C1917]"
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

              {/* Resultados */}
              {faqResults.length === 0 ? (
                <div className="p-5 rounded-xl bg-white border border-[#1C1917]/12 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#1C1917]">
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
                <div className="space-y-3">
                  {faqResults.map((item) => (
                    <article
                      key={item.id}
                      className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-2"
                    >
                      <h3 className="text-xs font-bold text-[#1C1917]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#44403C] leading-relaxed">
                        {item.answer}
                      </p>
                      {item.couponCode && onApplyCoupon && (
                        <div className="pt-1">
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              haptics.success();
                              onApplyCoupon(item.couponCode!);
                              onClose();
                            }}
                          >
                            <Tag className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                            <span>Aplicar cupón {item.couponCode}</span>
                          </ActionButton>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-white border border-[#1C1917]/12 text-xs text-[#44403C] flex items-center gap-2.5">
                <PackageCheck className="w-4 h-4 text-[#045743] shrink-0" aria-hidden="true" />
                <span>
                  Consulta el estado en vivo en IndexedDB, valida tu <strong>PIN/QR</strong> de entrega o abre una mediación sin salir de WECOM.
                </span>
              </div>

              {dbOrders.length === 0 ? (
                <div className="p-6 rounded-xl bg-white border border-[#1C1917]/12 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#1C1917]">
                    Aún no tienes órdenes registradas en este navegador
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Al confirmar una compra desde Tu Selección o sembrar datos demo, aparecerá aquí con su PIN, QR y botón de mediación Escrow.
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
                          <span className="font-mono font-bold text-[#1C1917]">
                            {ord.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ECE6DA] text-[10px] font-semibold">
                            {formatPaymentMethodLabel(ord.paymentMethod)}
                          </span>
                        </div>
                        <span className="font-bold tabular-nums text-[#1C1917]">
                          {formatCOP(ord.totalCop)}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#57534E]">
                        {ord.customerCity} · {ord.displayDate} ·{' '}
                        {ord.items.map((it) => `${it.quantity}× ${it.productName}`).join(' · ')}
                      </p>

                      <OrderEscrowTracker
                        order={ord}
                        onContactStore={
                          onContactStoreForOrder
                            ? (orderId) => {
                                onContactStoreForOrder(orderId);
                                onClose();
                              }
                            : undefined
                        }
                      />
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'guarantee' && (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-white border border-[#1E3528]/20 space-y-3">
                <div className="flex items-center gap-2 text-[#1E3528]">
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-bold">
                    Protección al Comprador WECOM · 3 Pasos
                  </h3>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Toda compra en WECOM · Veloza cuenta con retención Escrow verificada y resolución directa dentro de la plataforma, sin derivaciones a canales externos.
                </p>
              </div>

              <ol className="space-y-3">
                {[
                  {
                    step: '01',
                    title: 'Fondos en Custodia Escrow',
                    desc: 'Tu pago queda bloqueado en cuenta protegida hasta que recibas tu paquete y valides que corresponde a la ficha 3D.',
                    icon: ShieldCheck,
                  },
                  {
                    step: '02',
                    title: 'Despacho 24–48h & Verificación PIN/QR',
                    desc: 'Cada envío genera un código QR y PIN único de 6 dígitos. Solo entregas ese PIN al confirmar satisfacción física.',
                    icon: KeyRound,
                  },
                  {
                    step: '03',
                    title: 'Mediación In-App Instantánea',
                    desc: 'Si algo no coincide, congelas los fondos con un toque desde "Mis Órdenes y Escrow" (En revisión) para reintegro directo.',
                    icon: CheckCircle2,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.step}
                      className="p-4 rounded-xl bg-white border border-[#1C1917]/12 flex items-start gap-3"
                    >
                      <span className="font-mono text-xs font-bold px-2 py-1 rounded-lg bg-[#F5F1E8] border border-[#1C1917]/15 text-[#C84B28] shrink-0">
                        {item.step}
                      </span>
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                          <span>{item.title}</span>
                        </p>
                        <p className="text-xs text-[#57534E] leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  haptics.tap();
                  setActiveTab('orders');
                }}
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Ir a Mis Órdenes y Mediación Escrow</span>
              </ActionButton>
            </div>
          )}
        </div>
      </m.aside>
    </div>
  );
}
