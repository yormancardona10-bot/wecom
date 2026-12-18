import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronDown,
  MapPin,
  Package,
  PlusCircle,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { PRODUCTS, formatCOP } from '../../data/catalog';
import {
  filterProductsByOfficialStore,
  getOfficialStoreById,
} from '../../data/officialStores';
import {
  updateOrderEscrowStatus,
  verifyAndReleaseEscrow,
  wecomDb,
  type DbOrderRecord,
} from '../../db/wecomDb';
import type { EscrowStatus, OfficialStoreId } from '../../types/store';
import {
  ESCROW_STATUS_LABELS,
  formatEscrowStatusLabel,
} from '../../utils/escrowLabels';
import { generateDeterministicPin } from '../../utils/qrSvg';
import { ActionButton } from '../ui/ActionButton';
import { tabSyncBus } from '../../utils/tabSyncBus';

export interface MerchantOrdersBoardProps {
  storeId: OfficialStoreId;
}

const ORDER_TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'HELD_IN_ESCROW', label: 'En custodia' },
  { id: 'IN_TRANSIT', label: 'En preparación' },
  { id: 'DELIVERY_PIN_READY', label: 'En ruta' },
  { id: 'RELEASED', label: 'Entregados' },
] as const;

type OrdersTabId = (typeof ORDER_TABS)[number]['id'];

const NEXT_STATUS: Partial<Record<EscrowStatus, EscrowStatus>> = {
  HELD_IN_ESCROW: 'IN_TRANSIT',
  IN_TRANSIT: 'DELIVERY_PIN_READY',
};

const STATUS_BADGE_CLASSES: Record<EscrowStatus, string> = {
  HELD_IN_ESCROW: 'bg-[#E8E1D3] text-[#1A1816]',
  IN_TRANSIT: 'bg-[#FDECE8] text-[#C84B28]',
  DELIVERY_PIN_READY: 'bg-[#E8F3ED] text-[#045743]',
  RELEASED: 'bg-[#1E3528] text-[#F5F1E8]',
  DISPUTE_FROZEN: 'bg-[#FDECE8] text-[#9E1B32]',
};

const PAYMENT_LABELS: Record<string, string> = {
  pse: 'PSE',
  nequi_daviplata: 'Nequi / Daviplata',
  tarjeta: 'Tarjeta',
  contraentrega: 'Contraentrega',
};

function buildSimulatedOrder(storeId: OfficialStoreId): DbOrderRecord {
  const now = Date.now();
  const id = `WCM-${now.toString(36).toUpperCase()}`;
  const deliveryPin = generateDeterministicPin(id);

  const catalog = filterProductsByOfficialStore(PRODUCTS, storeId);
  const picks = catalog.slice(0, 2);
  const items =
    picks.length > 0
      ? picks.map((product) => ({
          productName: product.name,
          variantLabel: product.variants[0]?.label ?? 'Estándar',
          quantity: 1,
          unitPriceCop: product.price,
        }))
      : [
          {
            productName: 'Pieza curada WECOM',
            variantLabel: 'Edición estándar',
            quantity: 1,
            unitPriceCop: 89900,
          },
        ];

  const subtotalCop = items.reduce(
    (sum, item) => sum + item.unitPriceCop * item.quantity,
    0
  );
  const discountCop = items.length > 1 ? Math.round(subtotalCop * 0.1) : 0;
  const store = getOfficialStoreById(storeId);

  return {
    id,
    items,
    subtotalCop,
    discountCop,
    totalCop: subtotalCop - discountCop,
    couponCode: discountCop > 0 ? 'WECOM30' : null,
    paymentMethod: 'contraentrega',
    customerCity: store?.city ?? 'Medellín',
    createdAt: now,
    displayDate: new Date(now).toLocaleDateString('es-CO'),
    escrowStatus: 'HELD_IN_ESCROW',
    deliveryPin,
    escrowUpdatedAt: now,
    escrowHistory: [
      {
        status: 'HELD_IN_ESCROW',
        label: ESCROW_STATUS_LABELS.HELD_IN_ESCROW,
        timestamp: now,
      },
    ],
    officialStoreId: storeId,
  };
}

export function MerchantOrdersBoard({ storeId }: MerchantOrdersBoardProps) {
  const store = getOfficialStoreById(storeId);
  const [activeTab, setActiveTab] = useState<OrdersTabId>('todos');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pinDrafts, setPinDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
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

  const storeOrders = useLiveQuery(
    async () => {
      void syncTick;
      const all = await wecomDb.orders.toArray();
      return all.filter((order) => order.officialStoreId === storeId);
    },
    [storeId, syncTick],
    [] as DbOrderRecord[]
  );

  const orders = useMemo(
    () =>
      [...storeOrders].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [storeOrders]
  );

  const visibleOrders = useMemo(() => {
    if (activeTab === 'todos') return orders;
    return orders.filter((order) => (order.escrowStatus ?? 'HELD_IN_ESCROW') === activeTab);
  }, [orders, activeTab]);

  const tabCounts = useMemo(() => {
    const counts: Record<OrdersTabId, number> = {
      todos: orders.length,
      HELD_IN_ESCROW: 0,
      IN_TRANSIT: 0,
      DELIVERY_PIN_READY: 0,
      RELEASED: 0,
    };
    for (const order of orders) {
      const status = order.escrowStatus ?? 'HELD_IN_ESCROW';
      if (status in counts) counts[status as OrdersTabId] += 1;
    }
    return counts;
  }, [orders]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleSimulate = async () => {
    setBusy(true);
    try {
      const record = buildSimulatedOrder(storeId);
      await wecomDb.orders.put(record);
      setExpandedId(record.id);
      setFeedback(
        `Pedido ${record.id} recibido en custodia · PIN de entrega ${record.deliveryPin}`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAdvance = async (order: DbOrderRecord) => {
    const current = order.escrowStatus ?? 'HELD_IN_ESCROW';
    const next = NEXT_STATUS[current];
    if (!next) return;
    setBusy(true);
    try {
      const updated = await updateOrderEscrowStatus(order.id, next);
      setFeedback(
        updated
          ? `Pedido ${order.id} avanzó a ${formatEscrowStatusLabel(next)}.`
          : 'No fue posible actualizar el estado del pedido.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPin = async (order: DbOrderRecord) => {
    const pin = (pinDrafts[order.id] ?? '').trim();
    if (!/^\d{6}$/.test(pin)) {
      setFeedback('El PIN debe tener exactamente 6 dígitos.');
      return;
    }
    setBusy(true);
    try {
      const result = await verifyAndReleaseEscrow(order.id, pin);
      setFeedback(result.message);
      if (result.ok) {
        setPinDrafts((prev) => {
          const next = { ...prev };
          delete next[order.id];
          return next;
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePinChange = (orderId: string, raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setPinDrafts((prev) => ({ ...prev, [orderId]: digits }));
  };

  return (
    <section
      aria-label="Tablero de pedidos de la tienda"
      className="w-full bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-5 tabular-nums"
    >
      <header className="flex flex-col gap-4 border-b border-[#1C1917]/12 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Escrow WECOM · Tablero de pedidos</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827]">
              {store?.name ?? 'Mi tienda'}
            </h2>
            <p className="text-xs text-[#57534E]">
              {orders.length}{' '}
              {orders.length === 1 ? 'pedido registrado' : 'pedidos registrados'}{' '}
              ·{' '}
              <span className="text-[#045743] font-semibold">
                {tabCounts.RELEASED} liberados
              </span>{' '}
              ·{' '}
              <span className="text-[#C84B28] font-semibold">
                {tabCounts.HELD_IN_ESCROW} en custodia
              </span>
            </p>
          </div>

          <ActionButton
            variant="primary"
            size="md"
            onClick={handleSimulate}
            loading={busy}
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>[ Simular pedido entrante ]</span>
          </ActionButton>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar pedidos por estado"
          className="flex flex-wrap gap-2"
        >
          {ORDER_TABS.map((tab) => (
            <ActionButton
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              variant="pill-filter"
              active={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>
                {tab.label} ({tabCounts[tab.id]})
              </span>
            </ActionButton>
          ))}
        </div>

        <div role="status" aria-live="polite" className="min-h-0 flex items-center gap-2">
          {feedback && (
            <p className="text-xs font-medium text-[#045743] bg-[#E8F3ED] border border-[#045743]/20 rounded-lg px-3 py-2">
              {feedback}
            </p>
          )}
          <span
            className="text-[10px] font-mono font-bold tracking-wider text-[#111827] bg-[#F7F7F7] border border-[#E5E7EB]/50 px-2 py-1 rounded-full"
            title="Sincronizado entre pestañas"
          >
            Sincronizado entre pestañas
          </span>
        </div>
      </header>

      {visibleOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#1C1917]/20 bg-white/60 px-4 py-10 text-center space-y-1.5">
          <Package
            className="w-5 h-5 mx-auto text-[#57534E]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#1A1816]">
            Sin pedidos en esta pestaña
          </p>
          <p className="text-xs text-[#57534E]">
            Usa «[ Simular pedido entrante ]» para recibir un pedido real en
            IndexedDB.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {visibleOrders.map((order) => {
            const status = order.escrowStatus ?? 'HELD_IN_ESCROW';
            const expanded = expandedId === order.id;
            const next = NEXT_STATUS[status];
            const pin = pinDrafts[order.id] ?? '';

            return (
              <li
                key={order.id}
                className="bg-white rounded-xl border border-[#1C1917]/12 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedId(expanded ? null : order.id)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#57534E] transition-transform shrink-0 ${
                        expanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[#1A1816] truncate">
                        {order.id}
                      </span>
                      <span className="block text-[11px] text-[#57534E] truncate">
                        {order.displayDate} · {order.items.length}{' '}
                        {order.items.length === 1 ? 'ítem' : 'ítems'} ·{' '}
                        {PAYMENT_LABELS[order.paymentMethod] ??
                          order.paymentMethod}
                      </span>
                    </span>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${STATUS_BADGE_CLASSES[status]}`}
                    >
                      {formatEscrowStatusLabel(status)}
                    </span>
                    <span className="text-sm font-bold text-[#1A1816]">
                      {formatCOP(order.totalCop)}
                    </span>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-[#E5E7EB] px-4 py-4 space-y-4 bg-[#F7F7F7]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
                          Ítems del pedido
                        </p>
                        <ul className="space-y-1.5">
                          {order.items.map((item, index) => (
                            <li
                              key={`${order.id}-${index}`}
                              className="flex items-baseline justify-between gap-3 text-xs bg-white border border-[#1C1917]/12 rounded-lg px-3 py-2"
                            >
                              <span className="min-w-0">
                                <span className="font-semibold text-[#1A1816]">
                                  {item.quantity}× {item.productName}
                                </span>
                                <span className="block text-[#57534E]">
                                  {item.variantLabel}
                                </span>
                              </span>
                              <span className="font-semibold text-[#1A1816] shrink-0">
                                {formatCOP(item.unitPriceCop * item.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <span className="text-[#57534E]">Subtotal</span>
                          <span className="font-semibold">
                            {formatCOP(order.subtotalCop)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <span className="text-[#57534E]">Descuento</span>
                          <span className="font-semibold text-[#C84B28]">
                            -{formatCOP(order.discountCop)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 text-xs border-t border-[#1C1917]/12 pt-2">
                          <span className="font-semibold">Total</span>
                          <span className="font-bold">
                            {formatCOP(order.totalCop)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Dirección de entrega</span>
                          </p>
                          <p className="text-xs bg-white border border-[#1C1917]/12 rounded-lg px-3 py-2 text-[#1A1816]">
                            {order.customerCity} · Ciudad de destino registrada
                            en checkout
                          </p>
                          <p className="text-[11px] text-[#57534E]">
                            Cupón:{' '}
                            {order.couponCode ? (
                              <span className="font-semibold text-[#C84B28]">
                                {order.couponCode}
                              </span>
                            ) : (
                              'Sin cupón'
                            )}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Historial Escrow</span>
                          </p>
                          <ol className="space-y-1.5">
                            {(order.escrowHistory ?? []).map((entry, index) => (
                              <li
                                key={`${order.id}-hist-${index}`}
                                className="text-[11px] bg-white border border-[#1C1917]/12 rounded-lg px-3 py-2"
                              >
                                <span className="font-semibold text-[#1A1816]">
                                  {formatEscrowStatusLabel(entry.status)}
                                </span>
                                <span className="block text-[#57534E]">
                                  {entry.label} ·{' '}
                                  {new Date(entry.timestamp).toLocaleString(
                                    'es-CO'
                                  )}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-3 border-t border-[#1C1917]/12 pt-4">
                      {next && (
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={() => handleAdvance(order)}
                          loading={busy}
                        >
                          <span>
                            Avanzar a {formatEscrowStatusLabel(next)}
                          </span>
                        </ActionButton>
                      )}

                      {status === 'DELIVERY_PIN_READY' && (
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="space-y-1">
                            <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
                              PIN de entrega (6 dígitos)
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              value={pin}
                              onChange={(e) =>
                                handlePinChange(order.id, e.target.value)
                              }
                              placeholder="······"
                              aria-label={`PIN de entrega de la orden ${order.id}`}
                              className="w-36 min-h-[44px] px-3 py-2 text-sm font-mono tracking-[0.3em] text-center bg-white border border-[#1C1917]/20 rounded-md focus:border-[#045743] focus:ring-1 focus:ring-[#045743] outline-none"
                            />
                          </label>
                          <ActionButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleVerifyPin(order)}
                            loading={busy}
                            disabled={pin.length !== 6}
                          >
                            <ShieldCheck
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Validar PIN y liberar Escrow</span>
                          </ActionButton>
                        </div>
                      )}

                      {status === 'RELEASED' && (
                        <p className="text-xs font-semibold text-[#045743] inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Escrow liberado
                            {order.deliveryPin
                              ? ` · PIN ${order.deliveryPin} validado`
                              : ''}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
