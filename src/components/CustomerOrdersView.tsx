import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  KeyRound,
  MapPin,
  MessageCircle,
  Package,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { formatCOP } from '../data/catalog';
import { wecomDb, type DbOrderItem, type DbOrderRecord } from '../db/wecomDb';
import type { EscrowStatus } from '../types/store';
import { formatPaymentMethodLabel } from '../utils/checkout';
import { formatEscrowStatusLabel } from '../utils/escrowLabels';
import { ActionButton } from './ui/ActionButton';
import { tabSyncBus } from '../utils/tabSyncBus';

export interface CustomerOrdersViewProps {
  onBackToStore: () => void;
  onReorder: (items: DbOrderItem[]) => void;
  onOpenMessages?: () => void;
}

type OrderFilter = 'Todos' | 'En custodia' | 'En ruta' | 'Entregados';

const FILTERS: OrderFilter[] = ['Todos', 'En custodia', 'En ruta', 'Entregados'];

const TIMELINE_STEPS: Array<{
  status: EscrowStatus;
  label: string;
  icon: typeof ShieldCheck;
}> = [
  { status: 'HELD_IN_ESCROW', label: 'Pago en custodia', icon: ShieldCheck },
  { status: 'IN_TRANSIT', label: 'En ruta', icon: Truck },
  { status: 'DELIVERY_PIN_READY', label: 'Listo para entrega', icon: KeyRound },
  { status: 'RELEASED', label: 'Entregado y liberado', icon: CheckCircle2 },
];

function matchesFilter(order: DbOrderRecord, filter: OrderFilter): boolean {
  const status = order.escrowStatus ?? 'HELD_IN_ESCROW';
  if (filter === 'Todos') return true;
  if (filter === 'En custodia') return status === 'HELD_IN_ESCROW' || status === 'DISPUTE_FROZEN';
  if (filter === 'En ruta') return status === 'IN_TRANSIT' || status === 'DELIVERY_PIN_READY';
  if (filter === 'Entregados') return status === 'RELEASED';
  return true;
}

function getStepIndex(status: EscrowStatus): number {
  const idx = TIMELINE_STEPS.findIndex((step) => step.status === status);
  if (idx >= 0) return idx;
  if (status === 'DISPUTE_FROZEN') return 0;
  return 0;
}

function formatOrderDate(order: DbOrderRecord): string {
  if (order.displayDate) return order.displayDate;
  return new Date(order.createdAt).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function statusTone(status: EscrowStatus): string {
  if (status === 'RELEASED') return 'text-[#045743] bg-[#045743]/[0.08] border-[#045743]/20';
  if (status === 'DISPUTE_FROZEN') return 'text-[#C84B28] bg-[#C84B28]/[0.08] border-[#C84B28]/20';
  if (status === 'DELIVERY_PIN_READY') return 'text-[#1A1816] bg-[#E8E1D3] border-[#1A1816]/15';
  return 'text-[#57534E] bg-white border-[#1C1917]/12';
}

export function CustomerOrdersView({
  onBackToStore,
  onReorder,
  onOpenMessages,
}: CustomerOrdersViewProps) {
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('Todos');
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const unsubscribe = tabSyncBus.subscribe((event) => {
      const isRelevant =
        event.type === 'ORDER_CREATED' ||
        event.type === 'VAULT_RESTORED' ||
        (event.type === 'DB_MUTATION' && event.table === 'orders') ||
        (event.type === 'CACHE_UPDATED' && event.meta?.domain === 'escrow');
      if (isRelevant) {
        setSyncTick((t) => t + 1);
      }
    });
    return unsubscribe;
  }, []);

  const orders = useLiveQuery(
    () => {
      void syncTick;
      return wecomDb.orders.orderBy('createdAt').reverse().toArray();
    },
    [syncTick],
    [] as DbOrderRecord[]
  );

  const filteredOrders = useMemo(
    () => orders.filter((order) => matchesFilter(order, activeFilter)),
    [orders, activeFilter]
  );

  const counts = useMemo(() => {
    return {
      Todos: orders.length,
      'En custodia': orders.filter((o) => matchesFilter(o, 'En custodia')).length,
      'En ruta': orders.filter((o) => matchesFilter(o, 'En ruta')).length,
      Entregados: orders.filter((o) => matchesFilter(o, 'Entregados')).length,
    } as Record<OrderFilter, number>;
  }, [orders]);

  return (
    <main className="min-h-screen bg-[#FFFFFF] text-[#1A1816]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <header className="border-b border-[#1C1917]/12 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-3">
              <ActionButton variant="ghost" size="sm" onClick={onBackToStore} className="!px-0">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Volver a la tienda
              </ActionButton>
              <p className="text-[11px] tracking-[0.28em] uppercase text-[#57534E]">
                Cuenta cliente · WECOM
              </p>
              <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-[#1A1816]">
                Mis pedidos
              </h1>
              <p className="text-sm text-[#57534E] max-w-2xl leading-relaxed">
                Seguimiento editorial de tus compras, custodia Escrow y entregas en Colombia.
                Cada orden conserva su PIN de liberación y su historial paso a paso.
              </p>
              <span
                className="text-[10px] font-mono font-bold tracking-wider text-[#111827] bg-[#F7F7F7] border border-[#E5E7EB]/50 px-2 py-1 rounded-full inline-block mt-2"
                title="Sincronizado entre pestañas"
              >
                Sincronizado entre pestañas
              </span>
            </div>
            {onOpenMessages && (
              <ActionButton variant="secondary" size="sm" onClick={onOpenMessages}>
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Mensajes
              </ActionButton>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 border border-[#E5E5E5] bg-[#F7F7F7] rounded-xl divide-x divide-[#E5E5E5]">
            <div className="p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                Órdenes totales
              </p>
              <p className="mt-1 text-xl font-bold text-[#1A1816] tabular-nums">
                {orders.length}
              </p>
            </div>
            <div className="p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                Activas / En camino
              </p>
              <p className="mt-1 text-xl font-bold text-[#045743] tabular-nums">
                {counts['En custodia'] + counts['En ruta']}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 border-t sm:border-t-0 border-[#E5E5E5] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                Entregadas
              </p>
              <p className="mt-1 text-xl font-bold text-[#1A1816] tabular-nums">
                {counts.Entregados}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filtros de pedidos">
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(filter)}
                  className={`min-h-[44px] px-4 rounded-full border text-xs font-semibold tracking-wide transition-colors tabular-nums ${
                    active
                      ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                      : 'bg-transparent text-[#1A1816] border-[#1C1917]/15 hover:border-[#1A1816]/40 hover:bg-[#F6F6F6]'
                  }`}
                >
                  {filter}
                  <span className={`ml-2 tabular-nums ${active ? 'text-[#FFFFFF]/70' : 'text-[#57534E]'}`}>
                    {counts[filter]}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        <section className="mt-8 space-y-5" aria-label="Listado de pedidos">
          {filteredOrders.length === 0 ? (
            <div className="border border-[#E5E5E5] bg-[#F7F7F7] rounded-xl p-8 sm:p-10 text-center">
              <div className="mx-auto w-12 h-12 rounded-full border border-[#E5E5E5] bg-[#FFFFFF] flex items-center justify-center">
                <Package className="w-5 h-5 text-[#57534E]" aria-hidden="true" />
              </div>
              <p className="mt-4 text-lg font-serif text-[#1A1816]">No hay pedidos en esta vista</p>
              <p className="mt-2 text-sm text-[#57534E] max-w-md mx-auto leading-relaxed">
                {orders.length === 0
                  ? 'Cuando completes una compra, aparecerá aquí con su estado Escrow y su PIN de entrega.'
                  : 'Prueba otro filtro para ver más órdenes de tu historial.'}
              </p>
              {orders.length === 0 && (
                <div className="mt-6">
                  <ActionButton variant="primary" size="sm" onClick={onBackToStore}>
                    Explorar la tienda
                  </ActionButton>
                </div>
              )}
            </div>
          ) : (
            filteredOrders.map((order) => {
              const status: EscrowStatus = order.escrowStatus ?? 'HELD_IN_ESCROW';
              const activeIdx = getStepIndex(status);
              const isDispute = status === 'DISPUTE_FROZEN';
              const pin = order.deliveryPin || '------';
              const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

              return (
                <article
                  key={order.id}
                  className="border border-[#E5E5E5] bg-[#F7F7F7] rounded-xl overflow-hidden"
                >
                  <div className="p-5 sm:p-6 border-b border-[#1C1917]/10">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="text-[11px] tracking-[0.22em] uppercase text-[#57534E]">
                            Orden
                          </p>
                          <span className="font-mono text-sm text-[#1A1816] tabular-nums">
                            {order.id}
                          </span>
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold tracking-tight ${statusTone(status)}`}
                          >
                            {formatEscrowStatusLabel(status)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatOrderDate(order)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            {order.customerCity}
                          </span>
                          <span className="tabular-nums">
                            {itemCount} {itemCount === 1 ? 'artículo' : 'artículos'}
                          </span>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-[11px] tracking-[0.18em] uppercase text-[#57534E]">Total</p>
                        <p className="mt-1 text-2xl font-serif text-[#1A1816] tabular-nums">
                          {formatCOP(order.totalCop)}
                        </p>
                        <p className="mt-1 text-[11px] text-[#57534E] tabular-nums">
                          Subtotal {formatCOP(order.subtotalCop)}
                          {order.discountCop > 0 ? ` · Ahorro ${formatCOP(order.discountCop)}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 sm:p-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <div className="space-y-5">
                      <div>
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <p className="text-[11px] tracking-[0.22em] uppercase text-[#57534E]">
                            Línea de tiempo
                          </p>
                          {isDispute && (
                            <span className="text-[11px] font-medium text-[#C84B28]">
                              Disputa en revisión · fondos congelados
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {TIMELINE_STEPS.map((step, idx) => {
                            const completed = !isDispute && idx <= activeIdx;
                            const current = !isDispute && idx === activeIdx;
                            const Icon = step.icon;
                            return (
                              <div
                                key={step.status}
                                className={`relative rounded-lg border p-3 min-h-[88px] transition-colors ${
                                  isDispute
                                    ? 'border-[#C84B28]/20 bg-white/70 text-[#57534E]'
                                    : completed
                                      ? 'border-[#045743]/25 bg-white text-[#1A1816]'
                                      : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#57534E]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                                    0{idx + 1}
                                  </span>
                                  <Icon
                                    className={`w-3.5 h-3.5 ${
                                      completed ? 'text-[#045743]' : 'text-[#57534E]/70'
                                    }`}
                                    aria-hidden="true"
                                  />
                                </div>
                                <p className={`mt-2 text-[11px] leading-snug ${current ? 'font-semibold' : 'font-medium'}`}>
                                  {step.label}
                                </p>
                                {current && !isDispute && (
                                  <span className="mt-2 inline-block text-[10px] tracking-wide uppercase text-[#045743]">
                                    Estado actual
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#1C1917]/10 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] tracking-[0.22em] uppercase text-[#57534E]">
                              PIN Escrow de entrega
                            </p>
                            <p className="mt-1 text-xs text-[#57534E] leading-relaxed max-w-md">
                              Comparte este código de 6 dígitos solo al recibir tu pedido. Al validarlo,
                              WECOM libera los fondos al taller.
                            </p>
                          </div>
                          <div className="shrink-0 rounded-md border border-[#E5E5E5] bg-[#F7F7F7] px-4 py-3">
                            <p className="text-[10px] tracking-[0.18em] uppercase text-[#57534E] text-center">
                              PIN
                            </p>
                            <p className="mt-1 font-mono text-2xl tracking-[0.28em] text-[#1A1816] tabular-nums">
                              {pin}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-lg border border-[#1C1917]/10 bg-white p-4">
                        <p className="text-[11px] tracking-[0.22em] uppercase text-[#57534E] mb-3">
                          Detalle del pedido
                        </p>
                        <ul className="space-y-3">
                          {order.items.map((item, index) => (
                            <li
                              key={`${order.id}-${item.productName}-${index}`}
                              className="flex items-start justify-between gap-3 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="text-[#1A1816] leading-snug">{item.productName}</p>
                                <p className="mt-0.5 text-[11px] text-[#57534E]">
                                  {item.variantLabel} · Cant. <span className="tabular-nums">{item.quantity}</span>
                                </p>
                              </div>
                              <p className="shrink-0 font-mono text-xs text-[#1A1816] tabular-nums">
                                {formatCOP(item.unitPriceCop * item.quantity)}
                              </p>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-4 pt-3 border-t border-[#1C1917]/10 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-3 text-[#57534E]">
                            <span>Método de pago</span>
                            <span className="text-[#1A1816]">{formatPaymentMethodLabel(order.paymentMethod)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-[#57534E]">
                            <span>Ciudad</span>
                            <span className="text-[#1A1816]">{order.customerCity}</span>
                          </div>
                          {order.couponCode && (
                            <div className="flex items-center justify-between gap-3 text-[#57534E]">
                              <span>Cupón</span>
                              <span className="font-mono text-[#045743] tabular-nums">{order.couponCode}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <ActionButton
                          variant="primary"
                          size="sm"
                          onClick={() => onReorder(order.items)}
                          aria-label={`Volver a pedir la orden ${order.id}`}
                        >
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                          <span>Volver a pedir</span>
                        </ActionButton>
                        <div className="text-[11px] text-[#57534E] leading-relaxed">
                          Repite esta compra con los mismos artículos.
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <footer className="mt-8 pt-5 border-t border-[#1C1917]/10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#57534E]">
          <p className="tracking-wide">
            WECOM Escrow · Pagos protegidos hasta confirmar entrega.
          </p>
          <p className="font-mono tabular-nums">
            {filteredOrders.length} / {orders.length} pedidos
          </p>
        </footer>
      </div>
    </main>
  );
}
