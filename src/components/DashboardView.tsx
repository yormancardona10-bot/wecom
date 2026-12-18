import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Eye,
  Layers,
  Megaphone,
  PackageCheck,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import {
  clearAnalyticsData,
  dbRecordToProduct,
  ensureCatalogSeeded,
  restoreBaseCatalog24,
  seedDemoAnalytics,
  seedScaledCatalog200,
  wecomDb,
} from '../db/wecomDb';
import type { CategoryId, Product } from '../types/store';
import { formatPaymentMethodLabel } from '../utils/checkout';
import { formatEscrowStatusLabel } from '../utils/escrowLabels';
import { haptics } from '../utils/haptics';
import { buildWecomSnapshot, restoreWecomSnapshot } from '../utils/snapshot';
import { OrderEscrowTracker } from './OrderEscrowTracker';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCOP, AnimatedCount } from './ui/AnimatedNumber';
import { pushEditorialToast } from './ui/EditorialToast';
import { VaultBackupPanel } from './VaultBackupPanel';

interface DashboardViewProps {
  onBackToStore: () => void;
  onInspectProduct: (categoryId: CategoryId, productId: string) => void;
  onOpenPublish: () => void;
  onOpenPromoStudio?: (product: Product) => void;
  onOpenMerchantWorkspace?: () => void;
  onOpenMessages?: () => void;
}

const WEEK_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function DashboardView({
  onBackToStore,
  onInspectProduct,
  onOpenPublish,
  onOpenPromoStudio,
  onOpenMerchantWorkspace,
  onOpenMessages,
}: DashboardViewProps) {
  const [busyAction, setBusyAction] = useState<
    'seed' | 'clear' | 'scale200' | 'restore24' | 'export' | 'import' | null
  >(null);
  const [pendingDangerAction, setPendingDangerAction] = useState<
    'clear' | 'restore24' | null
  >(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [snapshotStatus, setSnapshotStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    void ensureCatalogSeeded();
  }, []);

  const dbProducts = useLiveQuery(() => wecomDb.products.toArray(), [], []);
  const dbProductsCount = dbProducts.length;
  const dbEvents = useLiveQuery(() => wecomDb.events.toArray(), [], []);
  const dbOrders = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );
  const dbSearchLogs = useLiveQuery(() => wecomDb.searchLogs.toArray(), [], []);

  const hasAnalyticsData = dbOrders.length > 0 || dbEvents.length > 0;

  const metrics = useMemo(() => {
    const totalSalesCop = dbOrders.reduce((sum, o) => sum + o.totalCop, 0);
    const totalOrders = dbOrders.length;
    const avgTicketCop =
      totalOrders > 0 ? Math.round(totalSalesCop / totalOrders) : 0;

    const viewsCount = dbEvents.filter((e) => e.type === 'view_product').length;
    const checkoutsCount = dbEvents.filter(
      (e) => e.type === 'checkout_completed'
    ).length;
    const conversionPct =
      viewsCount > 0
        ? Math.min(100, Number(((checkoutsCount / viewsCount) * 100).toFixed(1)))
        : 0;

    const couponsApplied = dbEvents.filter(
      (e) => e.type === 'coupon_applied'
    ).length;
    const gamesPlayed = dbEvents.filter((e) => e.type === 'game_played').length;
    const aiInteractions = dbEvents.filter(
      (e) => e.type === 'tryon_used' || e.type === 'visual_search'
    ).length;

    const catCounter = new Map<CategoryId, number>();
    for (const ev of dbEvents) {
      if (ev.category) {
        catCounter.set(ev.category, (catCounter.get(ev.category) ?? 0) + 1);
      }
    }
    let topCategory = CATEGORIES[0];
    let maxCatHits = 0;
    for (const [catId, count] of catCounter.entries()) {
      if (count > maxCatHits) {
        const found = CATEGORIES.find((c) => c.id === catId);
        if (found) {
          topCategory = found;
          maxCatHits = count;
        }
      }
    }

    const releasedCount = dbOrders.filter(
      (o) => o.escrowStatus === 'RELEASED'
    ).length;

    return {
      totalSalesCop,
      totalOrders,
      avgTicketCop,
      releasedCount,
      viewsCount,
      conversionPct,
      couponsApplied,
      gamesPlayed,
      aiInteractions,
      topCategory,
      maxCatHits,
    };
  }, [dbEvents, dbOrders]);

  const weeklyBars = useMemo(() => {
    const today = new Date();
    const buckets: Array<{
      key: string;
      day: string;
      amount: number;
      orders: number;
    }> = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      buckets.push({
        key,
        day: WEEK_DAYS_ES[d.getDay()],
        amount: 0,
        orders: 0,
      });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const ord of dbOrders) {
      const d = new Date(ord.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.amount += ord.totalCop;
        bucket.orders += 1;
      }
    }

    const maxAmount = Math.max(1, ...buckets.map((b) => b.amount));
    return { buckets, maxAmount };
  }, [dbOrders]);

  const topProducts = useMemo(() => {
    const liveViews = new Map<string, number>();
    const liveAdds = new Map<string, number>();

    for (const ev of dbEvents) {
      if (!ev.productId) continue;
      if (ev.type === 'view_product') {
        liveViews.set(ev.productId, (liveViews.get(ev.productId) ?? 0) + 1);
      } else if (ev.type === 'add_to_cart') {
        liveAdds.set(ev.productId, (liveAdds.get(ev.productId) ?? 0) + 1);
      }
    }

    const sourceList =
      dbProducts.length > 0
        ? dbProducts.map(dbRecordToProduct)
        : PRODUCTS;

    return [...sourceList]
      .map((prod) => ({
        prod,
        views: liveViews.get(prod.id) ?? 0,
        adds: liveAdds.get(prod.id) ?? 0,
      }))
      .sort((a, b) => {
        const scoreA = a.adds * 3 + a.views;
        const scoreB = b.adds * 3 + b.views;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return b.prod.viewsCount - a.prod.viewsCount;
      })
      .slice(0, 5);
  }, [dbEvents, dbProducts]);

  const handleSeedDemo = async () => {
    haptics.tap();
    setBusyAction('seed');
    await seedDemoAnalytics();
    haptics.success();
    setBusyAction(null);
  };

  const handleClearAnalytics = async () => {
    haptics.tick();
    setBusyAction('clear');
    await clearAnalyticsData();
    setPendingDangerAction(null);
    setBusyAction(null);
  };

  const handleScale200 = async () => {
    haptics.tap();
    setBusyAction('scale200');
    await seedScaledCatalog200();
    haptics.success();
    setBusyAction(null);
  };

  const handleRestore24 = async () => {
    haptics.tick();
    setBusyAction('restore24');
    await restoreBaseCatalog24();
    setPendingDangerAction(null);
    setBusyAction(null);
  };

  const handleExportSnapshot = async () => {
    haptics.tap();
    setBusyAction('export');
    try {
      const payload = await buildWecomSnapshot();
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wecom-veloza-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      const successMsg = `Snapshot exportado (${payload.dexie.products.length} SKUs, ${payload.dexie.orders.length} órdenes).`;
      setSnapshotStatus({
        ok: true,
        message: successMsg,
      });
      pushEditorialToast({
        title: 'Snapshot JSON exportado',
        description: `${payload.dexie.products.length} SKUs · ${payload.dexie.orders.length} órdenes`,
        tone: 'success',
      });
    } catch {
      setSnapshotStatus({
        ok: false,
        message: 'No pudimos generar el archivo Snapshot JSON.',
      });
      pushEditorialToast({
        title: 'Error al exportar Snapshot',
        description: 'No pudimos generar el archivo .json.',
        tone: 'warning',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportSnapshot = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyAction('import');
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const result = await restoreWecomSnapshot(parsed);
      setSnapshotStatus({ ok: result.ok, message: result.message });
      pushEditorialToast({
        title: result.ok ? 'Snapshot restaurado en Dexie' : 'Snapshot inválido',
        description: result.message,
        tone: result.ok ? 'success' : 'warning',
      });
      if (result.ok) haptics.reward();
    } catch {
      setSnapshotStatus({
        ok: false,
        message: 'Archivo JSON corrupto o ilegible.',
      });
      pushEditorialToast({
        title: 'Archivo JSON inválido',
        description: 'Verifica que el respaldo pertenezca a WECOM · Veloza.',
        tone: 'warning',
      });
    } finally {
      setBusyAction(null);
      e.target.value = '';
    }
  };

  return (
    <section className="px-5 sm:px-10 py-8 max-w-[1440px] mx-auto space-y-8 w-full">
      {/* Header: 1 único primary CTA (Volver a la tienda), sin acciones destructivas aquí */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1C1917]/10 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#C84B28]">
              IndexedDB · Dexie useLiveQuery
            </p>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-[#1C1917]/15 text-[#57534E] inline-flex items-center gap-1">
              <Database className="w-3 h-3" aria-hidden="true" />
              <span>{dbProductsCount} SKUs indexados</span>
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#1C1917] mt-1">
            WECOM STORE
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenMerchantWorkspace && (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                haptics.tap();
                onOpenMerchantWorkspace();
              }}
            >
              <PackageCheck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
              <span>Centro Comerciante</span>
            </ActionButton>
          )}

          {onOpenMessages && (
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => {
                haptics.tap();
                onOpenMessages();
              }}
            >
              <span>Mensajes</span>
            </ActionButton>
          )}

          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => {
              haptics.tap();
              onOpenPublish();
            }}
          >
            <Plus className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>Publicar pieza</span>
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="sm"
            loading={busyAction === 'seed'}
            disabled={busyAction !== null}
            onClick={() => void handleSeedDemo()}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>
              {busyAction === 'seed' ? 'Sembrando...' : 'Sembrar demo'}
            </span>
          </ActionButton>

          <ActionButton variant="primary" size="md" onClick={onBackToStore}>
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver a la tienda</span>
          </ActionButton>
        </div>
      </div>

      {/* Tarjetas KPI Conectadas en Vivo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Ventas acumuladas</span>
            <TrendingUp className="w-4 h-4 text-[#1E3528]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            <AnimatedCOP value={metrics.totalSalesCop} />
          </p>
          <p className="text-[11px] font-semibold text-[#1E3528] tabular-nums">
            Ticket promedio: <AnimatedCOP value={metrics.avgTicketCop} />
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Órdenes &amp; Conversión</span>
            <PackageCheck className="w-4 h-4 text-[#0F1D3A]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            <AnimatedCount value={metrics.totalOrders} />{' '}
            <span className="text-sm font-semibold text-[#57534E]">
              ({metrics.conversionPct}% conv.)
            </span>
          </p>
          <p className="text-[11px] text-[#57534E] tabular-nums">
            {metrics.viewsCount} vistas de ficha · {metrics.releasedCount} liberadas Escrow
          </p>
        </div>

        <div
          style={{ backgroundColor: metrics.topCategory.bgColor }}
          className="p-5 text-white rounded-2xl space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-white/75">
            <span>Categoría líder</span>
            <span className="font-mono">{metrics.topCategory.number}</span>
          </div>
          <p className="text-2xl font-bold">{metrics.topCategory.name}</p>
          <p className="text-[11px] text-white/75 tabular-nums">
            {metrics.maxCatHits > 0
              ? `${metrics.maxCatHits} interacciones registradas`
              : 'Explora fichas para medir demanda'}
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Cupones, Juegos &amp; IA</span>
            <Tag className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            <AnimatedCount value={metrics.couponsApplied + metrics.gamesPlayed} />
          </p>
          <p className="text-[11px] text-[#57534E] tabular-nums">
            {metrics.couponsApplied} cupones · {metrics.gamesPlayed} juegos ·{' '}
            {metrics.aiInteractions} IA ({dbSearchLogs.length} búsquedas)
          </p>
        </div>
      </div>

      {/* Gráfica Semanal + Top Productos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 bg-white rounded-2xl border border-[#1C1917]/[0.08] flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">
                Ingresos reales últimos 7 días (COP)
              </h2>
              <p className="text-xs text-[#57534E]">
                Actualización automática desde IndexedDB al completar compras
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#F3F4F6] text-[#111827] tabular-nums shrink-0">
              {formatCOP(metrics.totalSalesCop)}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-56 pt-4">
            {weeklyBars.buckets.map((bar) => {
              const heightPct =
                bar.amount > 0
                  ? Math.max(10, Math.round((bar.amount / weeklyBars.maxAmount) * 100))
                  : 4;
              const isPeak =
                bar.amount > 0 && bar.amount === weeklyBars.maxAmount;
              return (
                <div
                  key={bar.key}
                  className="flex flex-col items-center justify-end h-full gap-2 group"
                >
                  <span className="text-[10px] font-mono text-[#525252] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                    {bar.orders} ord
                  </span>
                  <div className="w-full max-w-[44px] h-40 bg-[#F3F4F6] rounded-xl flex items-end overflow-hidden p-1">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-lg transition-all duration-300 ${
                        isPeak
                          ? 'bg-[#C84B28]'
                          : bar.amount > 0
                            ? 'bg-[#1C1917]'
                            : 'bg-[#1C1917]/15'
                      }`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#1C1917]">
                    {bar.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1917]">
              Top Productos (Sesión + Catálogo)
            </h2>
            <Eye className="w-4 h-4 text-[#78716C]" aria-hidden="true" />
          </div>

          <ul className="divide-y divide-[#1C1917]/[0.06]">
            {topProducts.map(({ prod, views, adds }) => {
              const cat = CATEGORIES.find((c) => c.id === prod.categoryId);
              return (
                <li key={prod.id} className="py-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectProduct(prod.categoryId, prod.id)}
                    className="flex-1 min-w-0 min-h-[52px] py-1 flex items-center justify-between gap-3 text-left hover:bg-[#F7F7F7] px-2 rounded-xl transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#F7F7F7] shrink-0">
                        <ResilientImage
                          src={prod.image}
                          alt={prod.name}
                          fallbackTitle={prod.shortLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111827] truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-[#525252] tabular-nums">
                          {cat?.name} ·{' '}
                          {views > 0 || adds > 0
                            ? `${views} vistas · ${adds} bolsas`
                            : `${prod.viewsCount.toLocaleString('es-CO')} vistas base`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold tabular-nums text-[#111827]">
                        {formatCOP(prod.price)}
                      </span>
                      <ArrowUpRight
                        className="w-3.5 h-3.5 text-[#525252] group-hover:text-[#C84B28]"
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {onOpenPromoStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onOpenPromoStudio(prod);
                      }}
                      title={`Crear publicidad para ${prod.shortLabel}`}
                      aria-label={`Crear publicidad para ${prod.shortLabel}`}
                      className="shrink-0 min-h-[36px] px-2.5 rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] hover:bg-[#F3F4F6] text-[11px] font-semibold text-[#111827] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Megaphone className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span className="hidden sm:inline">Publicidad</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Visor de Órdenes Recientes con Seguimiento Escrow y QR/PIN */}
      <div className="p-6 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#1C1917]">
              Órdenes &amp; Custodia Escrow (IndexedDB)
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            {dbOrders.length} orden(es)
          </span>
        </div>

        {dbOrders.length === 0 ? (
          <div className="py-8 px-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-center space-y-3">
            <p className="text-xs text-[#525252]">
              Aún no hay compras guardadas en IndexedDB. Completa una orden en el carrito o siembra datos de demostración.
            </p>
            <ActionButton
              variant="secondary"
              size="sm"
              loading={busyAction === 'seed'}
              onClick={() => void handleSeedDemo()}
            >
              Sembrar datos de demostración
            </ActionButton>
          </div>
        ) : (
          <div
            data-lenis-prevent
            className="max-h-[540px] overflow-y-auto divide-y divide-[#E5E7EB]"
          >
            {dbOrders.map((ord, idx) => {
              const isExpanded =
                expandedOrderId === ord.id ||
                (expandedOrderId === null && idx === 0);
              const escrowState = ord.escrowStatus ?? 'HELD_IN_ESCROW';
              return (
                <div key={ord.id} className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#111827]">
                          {ord.id}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[10px] font-semibold uppercase">
                          {formatPaymentMethodLabel(ord.paymentMethod)}
                        </span>
                        <span
                          title={`Código interno: ${escrowState}`}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                            escrowState === 'DISPUTE_FROZEN'
                              ? 'bg-[#9E1B32]/12 text-[#9E1B32]'
                              : 'bg-[#E8F3ED] text-[#1E3528]'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          <span>{formatEscrowStatusLabel(escrowState)}</span>
                        </span>
                        {ord.couponCode && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FDECE8] text-[#C84B28] font-mono text-[10px] font-bold">
                            {ord.couponCode}
                          </span>
                        )}
                        <span className="text-[#57534E]">
                          {ord.customerCity} · {ord.displayDate}
                        </span>
                      </div>
                      <p className="text-[#57534E] truncate">
                        {ord.items
                          .map((it) => `${it.quantity}× ${it.productName}`)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <div className="text-left sm:text-right">
                        <p className="font-bold text-sm text-[#1C1917]">
                          {formatCOP(ord.totalCop)}
                        </p>
                        {ord.discountCop > 0 && (
                          <p className="text-[11px] text-[#045743]">
                            Ahorro -{formatCOP(ord.discountCop)}
                          </p>
                        )}
                      </div>

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setExpandedOrderId(isExpanded ? '__none__' : ord.id)
                        }
                        aria-expanded={isExpanded}
                      >
                        <span>Escrow</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </ActionButton>
                    </div>
                  </div>

                  {isExpanded && <OrderEscrowTracker order={ord} />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Portabilidad de Datos (Exportar / Importar Snapshot JSON) */}
      <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Portabilidad de Datos · 100% Local</span>
            </p>
            <p className="text-sm font-semibold text-[#1C1917]">
              Respalda o restaura catálogo, favoritos, órdenes Escrow y gamificación
            </p>
            <p className="text-xs text-[#57534E]">
              Incluye Dexie (products, orders, events, favorites) y ec_gamify_v1 en un único archivo .json validado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <ActionButton
              variant="secondary"
              size="sm"
              loading={busyAction === 'export'}
              disabled={busyAction !== null}
              onClick={() => void handleExportSnapshot()}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar Snapshot .json</span>
            </ActionButton>

            <label className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-md border border-[#E5E7EB] bg-white hover:border-[#111827]/35 hover:bg-[#F3F4F6] text-[#111827] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer focus-within:outline-2 focus-within:outline-[#111827]">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Importar Snapshot</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportSnapshot(e)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {snapshotStatus && (
          <p
            role="status"
            aria-live="polite"
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              snapshotStatus.ok
                ? 'bg-[#E8F3ED] text-[#1E3528] border-[#1E3528]/20'
                : 'bg-[#9E1B32]/10 text-[#9E1B32] border-[#9E1B32]/25'
            }`}
          >
            {snapshotStatus.message}
          </p>
        )}
      </div>

      <VaultBackupPanel />

      {/* Tarjeta inferior separada: Utilidades de Sistema y Acciones de Riesgo (confirmación simple) */}
      <div className="p-6 bg-white rounded-2xl border border-[#1C1917]/15 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Utilidades de Sistema · Escala &amp; Mantenimiento</span>
            </p>
            <p className="text-sm font-semibold text-[#1C1917]">
              Catálogo activo: {dbProductsCount} SKUs indexados (
              {dbProductsCount > 24 ? 'Modo Escala 200+ SKUs' : 'Catálogo Base 24 SKUs'})
            </p>
            <p className="text-xs text-[#57534E]">
              Expande a 216 SKUs para pruebas de rendimiento o administra el reinicio controlado de IndexedDB.
            </p>
          </div>

          <ActionButton
            variant="secondary"
            size="sm"
            loading={busyAction === 'scale200'}
            disabled={busyAction !== null || dbProductsCount >= 200}
            onClick={() => void handleScale200()}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {busyAction === 'scale200'
                ? 'Poblando...'
                : 'Poblar catálogo a 200+ SKUs'}
            </span>
          </ActionButton>
        </div>

        {/* Zona de peligro separada >= 16px (pt-4 mt-4 border-t) */}
        <div className="pt-4 mt-4 border-t border-[#D9381E]/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#D9381E] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Zona de reinicio de datos locales</span>
              </p>
              <p className="text-[11px] text-[#57534E]">
                Estas acciones eliminan métricas o restauran el catálogo base de 24 piezas en tu navegador.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <ActionButton
                variant="danger"
                size="sm"
                loading={busyAction === 'restore24'}
                disabled={busyAction !== null || dbProductsCount <= 24}
                onClick={() => setPendingDangerAction('restore24')}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restaurar 24 SKUs</span>
              </ActionButton>

              <ActionButton
                variant="danger"
                size="sm"
                loading={busyAction === 'clear'}
                disabled={busyAction !== null || !hasAnalyticsData}
                onClick={() => setPendingDangerAction('clear')}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Limpiar analítica</span>
              </ActionButton>
            </div>
          </div>

          {pendingDangerAction && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[#FDECE8] border border-[#D9381E]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="text-xs font-semibold text-[#1C1917]">
                {pendingDangerAction === 'clear'
                  ? '¿Confirmas eliminar todas las órdenes, eventos y búsquedas guardadas en IndexedDB?'
                  : '¿Confirmas restaurar el catálogo a los 24 SKUs base (se eliminarán SKUs escalados/publicados)?'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => setPendingDangerAction(null)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton
                  variant="danger"
                  size="sm"
                  loading={busyAction === pendingDangerAction}
                  onClick={() =>
                    void (pendingDangerAction === 'clear'
                      ? handleClearAnalytics()
                      : handleRestore24())
                  }
                >
                  Confirmar
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
