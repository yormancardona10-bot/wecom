import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { m, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Download,
  Layers,
  MessageSquare,
  Package,
  Plus,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { PRODUCTS, formatCOP } from '../data/catalog';
import { OFFICIAL_STORES, getOfficialStoreById } from '../data/officialStores';
import {
  ensureCatalogSeeded,
  productToDbRecord,
  seedDemoAnalytics,
  wecomDb,
  type DbOrderRecord,
  type DbProductRecord,
} from '../db/wecomDb';
import type { OfficialStoreId } from '../types/store';
import { haptics } from '../utils/haptics';
import { generateDeterministicPin } from '../utils/qrSvg';
import { tabSyncBus } from '../utils/tabSyncBus';
import { MerchantOrdersBoard } from './merchant/MerchantOrdersBoard';
import { MerchantProductsManager } from './merchant/MerchantProductsManager';
import { MerchantPromotionsManager } from './merchant/MerchantPromotionsManager';
import { MerchantReportsView } from './merchant/MerchantReportsView';
import { MerchantStoreProfileForm } from './merchant/MerchantStoreProfileForm';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

export type MerchantTabId =
  | 'overview'
  | 'products'
  | 'orders'
  | 'reports'
  | 'promotions'
  | 'profile'
  | 'settings';

interface MerchantWorkspaceViewProps {
  onBackToStore: () => void;
  onOpenNewProduct: () => void;
  onOpenMessages: (storeId: OfficialStoreId) => void;
  initialStoreId?: OfficialStoreId;
  initialTab?: MerchantTabId;
}

const TABS: Array<{
  id: MerchantTabId;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'overview', label: 'Resumen', icon: BarChart3 },
  { id: 'products', label: 'Catálogo', icon: Package },
  { id: 'orders', label: 'Pedidos Escrow', icon: ShoppingBag },
  { id: 'reports', label: 'Reportes CSV', icon: TrendingUp },
  { id: 'promotions', label: 'Cupones', icon: Tag },
  { id: 'profile', label: 'Perfil de Tienda', icon: Store },
  { id: 'settings', label: 'Ajustes y Datos', icon: Layers },
];

export function MerchantWorkspaceView({
  onBackToStore,
  onOpenNewProduct,
  onOpenMessages,
  initialStoreId = 'studio-medellin',
  initialTab = 'overview',
}: MerchantWorkspaceViewProps) {
  const [activeStoreId, setActiveStoreId] =
    useState<OfficialStoreId>(initialStoreId);
  const [activeTab, setActiveTab] = useState<MerchantTabId>(initialTab);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = (msg: string) => {
    setDemoNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setDemoNotice(null);
    }, 4000);
  };

  const activeStore =
    getOfficialStoreById(activeStoreId) ?? OFFICIAL_STORES[0];

  const storeOrders = useLiveQuery(
    async () => {
      const all = await wecomDb.orders.toArray();
      return all
        .filter((o) => o.officialStoreId === activeStoreId)
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    },
    [activeStoreId],
    [] as DbOrderRecord[]
  );

  const storeProducts = useLiveQuery(
    async () => {
      const all = await wecomDb.products.toArray();
      return all.filter(
        (p) => !p.officialStoreId || p.officialStoreId === activeStoreId
      );
    },
    [activeStoreId],
    [] as DbProductRecord[]
  );

  const escrowMetrics = useMemo(() => {
    const inCustody = storeOrders.filter(
      (o) => (o.escrowStatus ?? 'HELD_IN_ESCROW') !== 'RELEASED'
    );
    const custodyTotalCop = inCustody.reduce(
      (sum, o) => sum + (o.totalCop ?? 0),
      0
    );
    const releasedCount = storeOrders.filter(
      (o) => o.escrowStatus === 'RELEASED'
    ).length;
    const totalSalesCop = storeOrders.reduce(
      (sum, o) => sum + (o.totalCop ?? 0),
      0
    );
    const avgTicket =
      storeOrders.length > 0
        ? Math.round(totalSalesCop / storeOrders.length)
        : 0;
    return {
      activeCount: inCustody.length,
      custodyTotalCop,
      releasedCount,
      totalSalesCop,
      avgTicket,
      totalOrders: storeOrders.length,
    };
  }, [storeOrders]);

  const handleSimulateDemoOrder = async () => {
    haptics.tap();
    const fallbackProduct =
      PRODUCTS.find((p) => p.officialStoreId === activeStoreId) ?? PRODUCTS[0];
    const sample = storeProducts[0];
    const sampleName = sample?.name ?? fallbackProduct.name;
    const samplePrice = sample?.priceCop ?? fallbackProduct.price;
    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = Date.now();

    const newOrder: DbOrderRecord = {
      id: orderId,
      createdAt: now,
      displayDate: new Date(now).toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      items: [
        {
          productName: sampleName,
          variantLabel: 'Edición Curada',
          unitPriceCop: samplePrice,
          quantity: 1,
        },
      ],
      subtotalCop: samplePrice,
      discountCop: 0,
      totalCop: samplePrice,
      couponCode: null,
      paymentMethod: 'pse',
      customerCity: activeStore.city,
      escrowStatus: 'HELD_IN_ESCROW',
      officialStoreId: activeStoreId,
      deliveryPin: generateDeterministicPin(orderId),
      escrowUpdatedAt: now,
    };

    try {
      await wecomDb.orders.put(newOrder);
      tabSyncBus.emit('ORDER_CREATED', {
        table: 'orders',
        action: 'creating',
        meta: { orderId },
      });
      showNotice('¡Pedido demo simulado con éxito en Custodia Escrow!');
    } catch {
      showNotice('No se pudo guardar el pedido demo en IndexedDB.');
    }
  };

  const handleSeedDemoData = async () => {
    haptics.tap();
    await ensureCatalogSeeded();
    await seedDemoAnalytics();
    await handleSimulateDemoOrder();
    showNotice('¡Datos de demostración y catálogo sembrados correctamente!');
  };

  const handleFactoryReset = async () => {
    haptics.tap();
    try {
      await wecomDb.products.clear();
      const now = Date.now();
      await wecomDb.products.bulkPut(PRODUCTS.map((p) => productToDbRecord(p, now)));
      tabSyncBus.emit('DB_MUTATION', { table: 'products' });
      setConfirmFactoryReset(false);
      showNotice('Catálogo restablecido a valores de fábrica.');
    } catch {
      setConfirmFactoryReset(false);
      showNotice('No se pudo restablecer el catálogo local.');
    }
  };

  const revenueChartDays = useMemo(() => {
    const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const baseVal = escrowMetrics.totalSalesCop;
    return days.map((day, idx) => {
      const factor =
        baseVal > 0 ? [0.12, 0.18, 0.14, 0.22, 0.16, 0.12, 0.06][idx] : 0;
      const amount = Math.round(baseVal * factor);
      return {
        day,
        amount,
        ordersCount: amount > 0 ? Math.max(1, Math.round(amount / 150000)) : 0,
      };
    });
  }, [escrowMetrics.totalSalesCop]);

  const maxChartAmount = Math.max(
    100_000,
    ...revenueChartDays.map((d) => d.amount)
  );

  return (
    <section
      aria-label="Centro de Comerciante WECOM"
      className="flex-1 bg-[#F7F7F7] text-[#111827] min-h-[85vh] pb-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {demoNotice && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-2xl bg-[#045743]/10 border border-[#045743]/30 text-[#045743] text-xs font-semibold flex items-center justify-between gap-3"
          >
            <span>{demoNotice}</span>
            <button
              type="button"
              onClick={() => setDemoNotice(null)}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Cabecera SaaS operativa del comerciante */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#525252]">
              <span className="px-2.5 py-0.5 rounded-full bg-[#111827] text-[#FFFFFF] font-bold text-[10px] tracking-widest uppercase">
                Panel de Vendedor
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#045743] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {activeStore.name} ({activeStore.badgeLabel})
                </span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
              Centro del Comerciante · Logística · {activeStore.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#525252] tabular-nums">
              <span>{activeStore.city}</span>
              <span aria-hidden="true">·</span>
              <span>Despacho {activeStore.dispatchSla}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs text-[#045743] font-semibold">
                {escrowMetrics.activeCount} en custodia (
                {formatCOP(escrowMetrics.custodyTotalCop)})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs">
                {escrowMetrics.releasedCount} liberados
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Seleccionar tienda oficial"
              value={activeStoreId}
              onChange={(e) => {
                setActiveStoreId(e.target.value as OfficialStoreId);
                setConfirmFactoryReset(false);
              }}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] text-xs font-semibold text-[#111827] focus:outline-none focus:border-[#111827]"
            >
              {OFFICIAL_STORES.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name} · {store.city}
                </option>
              ))}
            </select>

            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => onOpenMessages(activeStoreId)}
              aria-label="Abrir centro de mensajes"
            >
              <MessageSquare
                className="w-4 h-4 text-[#045743]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Mensajes</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              size="sm"
              onClick={onOpenNewProduct}
              aria-label="Publicar nueva pieza"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Publicar pieza</span>
            </ActionButton>

            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onBackToStore}
              aria-label="Volver a la tienda"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver a la tienda</span>
            </ActionButton>
          </div>
        </header>

        {/* Barra de sub-pestañas */}
        <nav
          aria-label="Módulos del comerciante"
          className="flex flex-wrap gap-1.5 p-1.5 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl w-fit shadow-xs"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => {
                  haptics.tap();
                  setActiveTab(tab.id);
                }}
                className={`relative min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-[#FFFFFF]'
                    : 'text-[#525252] hover:text-[#111827]'
                }`}
              >
                {isSelected && (
                  <m.span
                    layoutId="merchantActiveTab"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 450, damping: 35 }
                    }
                    className="absolute inset-0 rounded-xl bg-[#111827]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" aria-hidden="true" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Contenido activo */}
        <div className="min-h-[420px]">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 1. Tarjetas KPI simétricas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#525252]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">
                      Ventas Acumuladas
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#045743]/10 text-[#045743] flex items-center justify-center">
                      <TrendingUp className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight tabular-nums">
                      {formatCOP(escrowMetrics.totalSalesCop)}
                    </p>
                    <p className="text-[11px] text-[#525252] mt-1 tabular-nums">
                      Ticket promedio: {formatCOP(escrowMetrics.avgTicket)}
                    </p>
                  </div>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#525252]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">
                      Órdenes y Custodia
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#C84B28]/10 text-[#C84B28] flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight tabular-nums">
                      {escrowMetrics.totalOrders} órdenes
                    </p>
                    <p className="text-[11px] text-[#045743] font-semibold mt-1 tabular-nums">
                      {escrowMetrics.activeCount} en custodia Escrow (
                      {formatCOP(escrowMetrics.custodyTotalCop)})
                    </p>
                  </div>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#525252]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">
                      Catálogo Activo
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#C49A45]/15 text-[#8F6A20] flex items-center justify-center">
                      <Package className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight tabular-nums">
                      {storeProducts.length} SKUs
                    </p>
                    <p className="text-[11px] text-[#525252] mt-1">
                      {activeStore.city} · Despacho {activeStore.dispatchSla}
                    </p>
                  </div>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#525252]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">
                      Reputación y Nivel
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#F3F4F6] text-[#111827] flex items-center justify-center">
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight">
                      4.9 ★★★★★
                    </p>
                    <p className="text-[11px] text-[#045743] font-semibold mt-1">
                      {activeStore.badgeLabel}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Gráfica de ingresos de 7 días + Top productos */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 shadow-2xs space-y-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#111827]">
                        Ingresos de los Últimos 7 Días
                      </h2>
                      <p className="text-xs text-[#525252]">
                        Rendimiento diario verificado en COP
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-[#111827]">
                      Modo Operativo Real
                    </span>
                  </div>

                  <div className="relative h-48 sm:h-56 flex items-end justify-between gap-2 pt-6 px-2 border-b border-[#E5E7EB]">
                    <div className="absolute inset-x-0 top-0 h-full flex flex-col justify-between pointer-events-none opacity-60">
                      <div className="w-full border-b border-dashed border-[#E5E7EB]" />
                      <div className="w-full border-b border-dashed border-[#E5E7EB]" />
                      <div className="w-full border-b border-dashed border-[#E5E7EB]" />
                    </div>

                    {escrowMetrics.totalSalesCop === 0 && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#FFFFFF]/85 backdrop-blur-xs p-4 text-center space-y-2.5 rounded-2xl">
                        <p className="text-xs font-semibold text-[#111827]">
                          Aún no hay ventas registradas esta semana
                        </p>
                        <ActionButton
                          variant="primary"
                          size="sm"
                          onClick={() => void handleSeedDemoData()}
                        >
                          Cargar datos de ejemplo
                        </ActionButton>
                      </div>
                    )}

                    {revenueChartDays.map((col) => {
                      const heightPct =
                        maxChartAmount > 0
                          ? Math.max(
                              12,
                              Math.round((col.amount / maxChartAmount) * 100)
                            )
                          : 12;
                      return (
                        <div
                          key={col.day}
                          className="flex-1 flex flex-col items-center gap-2 z-0 group relative h-full justify-end"
                        >
                          <div
                            className="w-full max-w-[42px] bg-[#111827] group-hover:bg-[#C84B28] rounded-t-xl transition-all duration-300 relative"
                            style={{ height: `${heightPct}%` }}
                            title={`${col.day}: ${formatCOP(col.amount)} (${col.ordersCount} órdenes)`}
                          >
                            <div className="absolute -top-7 left-1/2 -translate-x-1/2 hidden group-hover:block bg-[#111827] text-[#FFFFFF] text-[10px] font-mono px-2 py-0.5 rounded shadow-lg whitespace-nowrap z-20">
                              {formatCOP(col.amount)}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-[#525252] font-medium">
                            {col.day}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#525252]">
                    <span>
                      Total semana:{' '}
                      <strong className="text-[#111827] tabular-nums">
                        {formatCOP(escrowMetrics.totalSalesCop)}
                      </strong>
                    </span>
                    <span className="font-mono text-[11px]">
                      Sincronizado con IndexedDB
                    </span>
                  </div>
                </div>

                {/* Top Productos */}
                <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#111827]">
                      Top Productos
                    </h2>
                    <span className="text-xs text-[#525252] font-mono">
                      Más cotizados
                    </span>
                  </div>

                  <div className="space-y-3">
                    {storeProducts.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl border border-[#E5E7EB] bg-[#F7F7F7] hover:bg-[#F3F4F6] flex items-center gap-3 transition-colors"
                      >
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#FFFFFF] shrink-0 border border-[#E5E7EB]">
                          <ResilientImage
                            src={p.image}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#111827] truncate">
                            {p.name}
                          </p>
                          <p className="text-[10px] text-[#525252] mt-0.5">
                            {p.category} · {p.productData?.viewsCount ?? 34} vistas
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="block font-mono text-xs font-bold text-[#111827] tabular-nums">
                            {formatCOP(p.priceCop)}
                          </span>
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-[#045743]/10 text-[#045743] font-mono text-[9px] font-bold">
                            Impulsado
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab('products')}
                    className="w-full justify-center text-xs"
                  >
                    Ver inventario completo →
                  </ActionButton>
                </div>
              </div>

              {/* 3. Pedidos recientes en custodia Escrow */}
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#111827]">
                    Pedidos Recientes en Custodia Escrow
                  </h2>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab('orders')}
                  >
                    Ver todos ({storeOrders.length})
                  </ActionButton>
                </div>

                {storeOrders.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-3 rounded-xl border border-dashed border-[#E5E7EB] bg-[#F7F7F7]">
                    <div className="w-12 h-12 rounded-full bg-[#045743]/10 text-[#045743] flex items-center justify-center mx-auto">
                      <Package className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#111827]">
                        Todavía no tienes pedidos
                      </p>
                      <p className="text-xs text-[#525252] max-w-sm mx-auto mt-0.5">
                        Cuando un cliente compre una de tus piezas, el pago quedará protegido en Escrow y podrás gestionar su despacho aquí.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => void handleSimulateDemoOrder()}
                      >
                        Simular pedido demo
                      </ActionButton>
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={onBackToStore}
                      >
                        Ver catálogo
                      </ActionButton>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {storeOrders.slice(0, 3).map((ord) => (
                      <div
                        key={ord.id}
                        className="p-3.5 rounded-xl border border-[#E5E7EB] bg-[#F7F7F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#111827]">
                              {ord.id}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#045743]/10 text-[#045743] font-mono text-[10px] font-bold">
                              Protegido en Escrow
                            </span>
                          </div>
                          <p className="text-[#525252]">
                            Comprador:{' '}
                            <strong className="text-[#111827]">
                              Cliente WECOM
                            </strong>{' '}
                            ({ord.customerCity}) · {ord.items.length} pza(s)
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono font-extrabold text-sm text-[#111827] tabular-nums">
                            {formatCOP(ord.totalCop)}
                          </span>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveTab('orders')}
                          >
                            Gestionar
                          </ActionButton>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <MerchantProductsManager
              storeId={activeStoreId}
              onOpenNewProduct={onOpenNewProduct}
            />
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-[#111827]">
                    Gestión de Pedidos & Custodia Escrow
                  </h2>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleSimulateDemoOrder()}
                  >
                    Simular pedido demo
                  </ActionButton>
                </div>
                <MerchantOrdersBoard storeId={activeStoreId} />
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <MerchantReportsView storeId={activeStoreId} />
          )}

          {activeTab === 'promotions' && (
            <MerchantPromotionsManager storeId={activeStoreId} />
          )}

          {activeTab === 'profile' && (
            <MerchantStoreProfileForm storeId={activeStoreId} />
          )}

          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 shadow-2xs space-y-4">
                <h2 className="text-base font-bold text-[#111827]">
                  Portabilidad de Datos & Respaldo JSON
                </h2>
                <p className="text-xs text-[#525252]">
                  Exporta un respaldo completo del inventario en formato JSON o siembra datos de demostración en cualquier momento.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      haptics.tap();
                      void wecomDb.products.toArray().then((prods) => {
                        const blob = new Blob([JSON.stringify(prods, null, 2)], {
                          type: 'application/json',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `wecom-store-export-${new Date()
                          .toISOString()
                          .slice(0, 10)}.json`;
                        a.click();
                        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                        showNotice('Respaldo JSON de inventario descargado.');
                      });
                    }}
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Exportar inventario JSON</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleSeedDemoData()}
                  >
                    <RefreshCcw
                      className="w-4 h-4 text-[#045743]"
                      aria-hidden="true"
                    />
                    <span>Sembrar datos de demostración</span>
                  </ActionButton>
                </div>
              </div>

              <div className="bg-[#FFFFFF] border border-[#9E1B32]/30 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 text-[#9E1B32]">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  <h2 className="text-base font-bold">
                    Zona de Precaución · Acciones Destructivas
                  </h2>
                </div>
                <p className="text-xs text-[#525252]">
                  Reiniciar el catálogo restaurará las piezas predeterminadas de WECOM y eliminará modificaciones locales de productos en esta sesión.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {!confirmFactoryReset ? (
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmFactoryReset(true)}
                    >
                      <Trash2
                        className="w-4 h-4 text-[#9E1B32]"
                        aria-hidden="true"
                      />
                      <span>Restablecer catálogo a fábrica</span>
                    </ActionButton>
                  ) : (
                    <>
                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => void handleFactoryReset()}
                        className="bg-[#9E1B32] hover:bg-[#7D1527]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Confirmar restablecimiento</span>
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmFactoryReset(false)}
                      >
                        Cancelar
                      </ActionButton>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
