import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Download,
  Percent,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatCOP } from '../../data/catalog';
import { getOfficialStoreById } from '../../data/officialStores';
import { wecomDb, type DbOrderRecord } from '../../db/wecomDb';
import type { OfficialStoreId } from '../../types/store';
import { formatEscrowStatusLabel } from '../../utils/escrowLabels';
import { ActionButton } from '../ui/ActionButton';

export interface MerchantReportsViewProps {
  storeId: OfficialStoreId;
}

export type ReportRange = 'today' | '7d' | '30d';

const RANGE_OPTIONS: ReadonlyArray<{ id: ReportRange; label: string }> = [
  { id: 'today', label: 'Hoy' },
  { id: '7d', label: '7 días' },
  { id: '30d', label: '30 días' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export function reportRangeStart(range: ReportRange, now = Date.now()): number {
  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  return now - (range === '7d' ? 7 : 30) * DAY_MS;
}

function escapeCsvField(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportOrdersCsv(orders: DbOrderRecord[]): string {
  const header = [
    'id',
    'fecha',
    'ciudad',
    'metodo_pago',
    'subtotal_cop',
    'descuento_cop',
    'total_cop',
    'estado_escrow',
    'pin_entrega',
    'productos',
  ];

  const rows = orders.map((order) =>
    [
      order.id,
      new Date(order.createdAt).toISOString(),
      order.customerCity,
      order.paymentMethod,
      String(order.subtotalCop),
      String(order.discountCop),
      String(order.totalCop),
      formatEscrowStatusLabel(order.escrowStatus),
      order.deliveryPin ?? '',
      order.items
        .map((item) => `${item.quantity}x ${item.productName}`)
        .join(' | '),
    ]
      .map(escapeCsvField)
      .join(',')
  );

  return [header.join(','), ...rows].join('\n');
}

function downloadCsvFile(filename: string, csv: string): void {
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function MerchantReportsView({ storeId }: MerchantReportsViewProps) {
  const store = getOfficialStoreById(storeId);
  const [range, setRange] = useState<ReportRange>('today');
  const [feedback, setFeedback] = useState<string | null>(null);

  const storeOrders = useLiveQuery(
    async () => {
      const all = await wecomDb.orders.toArray();
      return all.filter((order) => order.officialStoreId === storeId);
    },
    [storeId],
    [] as DbOrderRecord[]
  );

  const startMs = useMemo(() => reportRangeStart(range), [range]);

  const ordersInRange = useMemo(
    () =>
      [...storeOrders]
        .filter((order) => (order.createdAt ?? 0) >= startMs)
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [storeOrders, startMs]
  );

  const metrics = useMemo(() => {
    const grossCop = ordersInRange.reduce(
      (sum, order) => sum + (order.totalCop ?? 0),
      0
    );
    const discountCop = ordersInRange.reduce(
      (sum, order) => sum + (order.discountCop ?? 0),
      0
    );
    const count = ordersInRange.length;
    const averageTicketCop = count > 0 ? Math.round(grossCop / count) : 0;
    return { grossCop, discountCop, averageTicketCop, count };
  }, [ordersInRange]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleExport = () => {
    if (ordersInRange.length === 0) {
      setFeedback('No hay pedidos en este rango para exportar.');
      return;
    }
    const csv = exportOrdersCsv(ordersInRange);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`wecom-pedidos-${storeId}-${range}-${stamp}.csv`, csv);
    setFeedback(
      `CSV generado con ${ordersInRange.length} ${
        ordersInRange.length === 1 ? 'pedido' : 'pedidos'
      }.`
    );
  };

  const cards = [
    {
      key: 'gross',
      label: 'Ventas brutas',
      value: formatCOP(metrics.grossCop),
      hint: `${metrics.count} ${
        metrics.count === 1 ? 'pedido' : 'pedidos'
      } en el rango`,
      icon: Wallet,
      tone: 'text-[#1A1816]',
    },
    {
      key: 'discounts',
      label: 'Descuentos',
      value: formatCOP(metrics.discountCop),
      hint: 'Cupones y promociones aplicadas',
      icon: Percent,
      tone: 'text-[#C84B28]',
    },
    {
      key: 'ticket',
      label: 'Ticket promedio',
      value: formatCOP(metrics.averageTicketCop),
      hint: 'Ventas brutas ÷ pedidos',
      icon: TrendingUp,
      tone: 'text-[#045743]',
    },
  ];

  return (
    <section
      aria-label="Reportes de la tienda"
      className="w-full bg-[#F5F1E8] text-[#1A1816] border border-[#1C1917]/12 rounded-2xl p-4 sm:p-6 space-y-5 tabular-nums"
    >
      <header className="flex flex-col gap-4 border-b border-[#1C1917]/12 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reportes de tienda oficial</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A1816]">
              {store?.name ?? 'Mi tienda'}
            </h2>
            <p className="text-xs text-[#57534E]">
              Métricas en pesos colombianos (COP) · rango{' '}
              <span className="font-semibold text-[#045743]">
                {RANGE_OPTIONS.find((option) => option.id === range)?.label}
              </span>
            </p>
          </div>

          <ActionButton
            variant="primary"
            size="md"
            onClick={handleExport}
            disabled={ordersInRange.length === 0}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Descargar CSV</span>
          </ActionButton>
        </div>

        <div
          role="group"
          aria-label="Rango del reporte"
          className="flex flex-wrap gap-2"
        >
          {RANGE_OPTIONS.map((option) => (
            <ActionButton
              key={option.id}
              variant="pill-filter"
              active={range === option.id}
              aria-pressed={range === option.id}
              onClick={() => setRange(option.id)}
            >
              <span>{option.label}</span>
            </ActionButton>
          ))}
        </div>

        <div role="status" aria-live="polite" className="min-h-0">
          {feedback && (
            <p className="text-xs font-medium text-[#045743] bg-[#E8F3ED] border border-[#045743]/20 rounded-lg px-3 py-2">
              {feedback}
            </p>
          )}
        </div>
      </header>

      <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {cards.map((card) => (
          <li
            key={card.key}
            className="bg-white rounded-xl border border-[#1C1917]/12 px-4 py-4 space-y-1.5"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <card.icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{card.label}</span>
            </p>
            <p
              className={`text-xl sm:text-2xl font-bold tracking-tight tabular-nums ${card.tone}`}
            >
              {card.value}
            </p>
            <p className="text-[11px] text-[#57534E]">{card.hint}</p>
          </li>
        ))}
      </ul>

      {ordersInRange.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#1C1917]/20 bg-white/60 px-4 py-10 text-center space-y-1.5">
          <Receipt
            className="w-5 h-5 mx-auto text-[#57534E]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#1A1816]">
            Sin pedidos en este rango
          </p>
          <p className="text-xs text-[#57534E]">
            Cambia el rango o simula pedidos desde el tablero de órdenes.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#1C1917]/12 bg-white">
          <table className="w-full text-xs min-w-[560px]">
            <caption className="sr-only">
              Pedidos de {store?.name ?? 'la tienda'} en el rango seleccionado
            </caption>
            <thead>
              <tr className="bg-[#ECE6DA]/70 text-left">
                <th scope="col" className="px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
                  Pedido
                </th>
                <th scope="col" className="px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
                  Fecha
                </th>
                <th scope="col" className="px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
                  Estado
                </th>
                <th scope="col" className="px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] text-right">
                  Descuento
                </th>
                <th scope="col" className="px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] text-right">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {ordersInRange.map((order) => (
                <tr
                  key={order.id}
                  className="border-t border-[#1C1917]/10 text-[#1A1816]"
                >
                  <td className="px-3 py-2.5 font-semibold">{order.id}</td>
                  <td className="px-3 py-2.5 text-[#57534E] whitespace-nowrap">
                    {order.displayDate}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="font-semibold text-[#045743]">
                      {formatEscrowStatusLabel(order.escrowStatus)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#C84B28] font-semibold">
                    -{formatCOP(order.discountCop ?? 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                    {formatCOP(order.totalCop ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
