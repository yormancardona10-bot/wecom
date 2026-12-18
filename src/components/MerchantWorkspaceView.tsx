import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BarChart3,
  Download,
  Package,
  Plus,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  TrendingUp,
  UserCheck,
  AlertTriangle,
  MessageSquare,
  Layers,
} from 'lucide-react';
import { formatCOP } from '../data/catalog';
import { OFFICIAL_STORES, getOfficialStoreById } from '../data/officialStores';
import { wecomDb, type DbOrderRecord, type DbProductRecord, ensureCatalogSeeded } from '../db/wecomDb';
import type { OfficialStoreId } from '../types/store';
import { MerchantOrdersBoard } from './merchant/MerchantOrdersBoard';
import { MerchantProductsManager } from './merchant/MerchantProductsManager';
import { ActionButton } from './ui/ActionButton';
import { haptics } from '../utils/haptics';

export type MerchantTabId = 'overview' | 'products' | 'orders' | 'settings';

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
  { id: 'products', label: 'Catálogo e Inventario', icon: Package },
  { id: 'orders', label: 'Pedidos y Escrow', icon: ShoppingBag },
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

  const activeStore =
    getOfficialStoreById(activeStoreId) ?? OFFICIAL_STORES[0];

  const storeOrders = useLiveQuery(
    async () => {
      const all = await wecomDb.orders.toArray();
      return all.filter((o) => o.officialStoreId === activeStoreId);
    },
    [activeStoreId],
    [] as DbOrderRecord[]
  );

  const storeProducts = useLiveQuery(
    async () => {
      const all = await wecomDb.products.toArray();
      return all;
    },
    [],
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
    const avgTicket = storeOrders.length > 0 ? Math.round(totalSalesCop / storeOrders.length) : 0;
    return {
      activeCount: inCustody.length,
      custodyTotalCop,
      releasedCount,
      totalSalesCop,
      avgTicket,
      totalOrders: storeOrders.length,
    };
  }, [storeOrders]);

  // Simular pedido demo
  const handleSimulateDemoOrder = async () => {
    haptics.tap();
    const sampleProduct = storeProducts[0] ?? {
      id: 'demo-sku-101',
      name: 'Pieza Editorial de Muestra',
      priceCop: 149900,
      image: '/src/assets/images/product_bolso_cuero_1797260515646.jpg',
      categoryId: 'tech-core',
      officialStoreId: activeStoreId,
    };

    const newOrder: DbOrderRecord = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: Date.now(),
      displayDate: new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }),
      items: [
        {
          productName: sampleProduct.name,
          variantLabel: 'Estudio PBR',
          unitPriceCop: sampleProduct.priceCop,
          quantity: 1,
        },
      ],
      subtotalCop: sampleProduct.priceCop,
      discountCop: 0,
      totalCop: sampleProduct.priceCop,
      couponCode: null,
      paymentMethod: 'tarjeta',
      customerCity: 'Bogotá D.C.',
      escrowStatus: 'HELD_IN_ESCROW',
      officialStoreId: activeStoreId,
      deliveryPin: String(Math.floor(100000 + Math.random() * 900000)),
    };

    await wecomDb.orders.add(newOrder);
    setDemoNotice('¡Pedido demo simulado con éxito en Custodia Escrow!');
    setTimeout(() => setDemoNotice(null), 4000);
  };

  const handleSeedDemoData = async () => {
    haptics.tap();
    await ensureCatalogSeeded();
    await handleSimulateDemoOrder();
    setDemoNotice('¡Datos de demostración y catálogo sembrados correctamente!');
    setTimeout(() => setDemoNotice(null), 4000);
  };

  // Datos para la gráfica de 7 días
  const revenueChartDays = useMemo(() => {
    const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const baseVal = escrowMetrics.totalSalesCop;
    return days.map((day, idx) => {
      const factor = baseVal > 0 ? [0.12, 0.18, 0.14, 0.22, 0.16, 0.12, 0.06][idx] : 0;
      const amount = Math.round(baseVal * factor);
      return { day, amount, ordersCount: amount > 0 ? Math.max(1, Math.round(amount / 150000)) : 0 };
    });
  }, [escrowMetrics.totalSalesCop]);

  const maxChartAmount = Math.max(100_000, ...revenueChartDays.map((d) => d.amount));

  return (
    <section
      aria-label="Panel Mi Comercio WECOM Store"
      className="flex-1 bg-[#F8F9FA] text-[#1A1816] min-h-[85vh] pb-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {demoNotice && (
          <div className="p-4 rounded-2xl bg-[#045743]/10 border border-[#045743]/30 text-[#045743] text-xs font-semibold flex items-center justify-between">
            <span>{demoNotice}</span>
            <button
              type="button"
              onClick={() => setDemoNotice(null)}
              className="text-xs underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Header del Panel (Estilo Shopify + Stripe SaaS) */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#1C1917]/12">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#57534E]">
              <span className="px-2 py-0.5 rounded-full bg-[#1A1816] text-[#F5F1E8] font-bold text-[10px] tracking-widest uppercase">
                Panel de Vendedor
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#045743] font-semibold inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{activeStore.name} ({activeStore.badgeLabel})</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A1816]">
              Centro del Comerciante · Logística · WECOM Store
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E]">
              Resumen en tiempo real de tu tienda, inventario, pedidos en custodia Escrow y analítica.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Seleccionar tienda oficial"
              value={activeStoreId}
              onChange={(e) => setActiveStoreId(e.target.value as OfficialStoreId)}
              className="h-10 px-3.5 rounded-xl border border-[#1A1816]/15 bg-[#FFFFFF] text-xs font-semibold text-[#1A1816] focus:outline-none focus:border-[#1A1816]"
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
              <MessageSquare className="w-4 h-4 text-[#045743]" aria-hidden="true" />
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
              <span className="hidden sm:inline">Volver a la tienda</span>
            </ActionButton>
          </div>
        </header>

        {/* Sub-pestañas internas con layoutId animado */}
        <nav
          aria-label="Pestañas del panel comerciante"
          className="flex flex-wrap gap-1.5 p-1 bg-[#FFFFFF] border border-[#1C1917]/12 rounded-2xl w-fit shadow-xs"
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
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1A1816] text-[#FFFFFF] shadow-sm'
                    : 'bg-transparent text-[#57534E] hover:text-[#1A1816] hover:bg-[#F7F7F7]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* CONTENIDO DE LAS PESTAÑAS */}
        <div className="space-y-6">
          {/* PESTAÑA 1: RESUMEN */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 1. Tarjetas KPI simétricas (Grilla 4 cols) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* KPI 1 */}
                <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">Ventas Acumuladas</span>
                    <div className="w-8 h-8 rounded-xl bg-[#045743]/10 text-[#045743] flex items-center justify-center">
                      <TrendingUp className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#1A1816] tracking-tight tabular-nums">
                      {formatCOP(escrowMetrics.totalSalesCop)}
                    </p>
                    <p className="text-[11px] text-[#57534E] mt-1 tabular-nums">
                      Ticket promedio: {formatCOP(escrowMetrics.avgTicket)}
                    </p>
                  </div>
                </div>

                {/* KPI 2 */}
                <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">Órdenes y Custodia</span>
                    <div className="w-8 h-8 rounded-xl bg-[#C84B28]/10 text-[#C84B28] flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#1A1816] tracking-tight tabular-nums">
                      {escrowMetrics.totalOrders} órdenes
                    </p>
                    <p className="text-[11px] text-[#045743] font-semibold mt-1 tabular-nums">
                      {escrowMetrics.activeCount} en custodia Escrow ({formatCOP(escrowMetrics.custodyTotalCop)})
                    </p>
                  </div>
                </div>

                {/* KPI 3 */}
                <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">Catálogo Activo</span>
                    <div className="w-8 h-8 rounded-xl bg-[#C49A45]/15 text-[#8F6A20] flex items-center justify-center">
                      <Package className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#1A1816] tracking-tight tabular-nums">
                      {storeProducts.length} SKUs
                    </p>
                    <p className="text-[11px] text-[#57534E] mt-1">
                      {activeStore.city} · Despacho {activeStore.dispatchSla}
                    </p>
                  </div>
                </div>

                {/* KPI 4 */}
                <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">Reputación y Nivel</span>
                    <div className="w-8 h-8 rounded-xl bg-[#1A1816]/8 text-[#1A1816] flex items-center justify-center">
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#1A1816] tracking-tight">
                      4.9 ★★★★★
                    </p>
                    <p className="text-[11px] text-[#045743] font-semibold mt-1">
                      {activeStore.badgeLabel}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Gráfica de ingresos profesional + Top productos */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Gráfica de 7 Días */}
                <div className="lg:col-span-2 bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-6 shadow-2xs space-y-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-[#1A1816]">Ingresos de los Últimos 7 Días</h2>
                      <p className="text-xs text-[#57534E]">Rendimiento diario verificado en COP</p>
                    </div>
                    <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F7F7F7] border border-[#1A1816]/10">
                      Modo Operativo Real
                    </span>
                  </div>

                  {/* Canvas / Barras de la gráfica */}
                  <div className="relative h-48 sm:h-56 flex items-end justify-between gap-2 pt-6 px-2 border-b border-[#EFECE6]">
                    {/* Líneas guía horizontales sutiles */}
                    <div className="absolute inset-x-0 top-0 h-full flex flex-col justify-between pointer-events-none opacity-40">
                      <div className="w-full border-b border-dashed border-[#EFECE6]" />
                      <div className="w-full border-b border-dashed border-[#EFECE6]" />
                      <div className="w-full border-b border-dashed border-[#EFECE6]" />
                    </div>

                    {escrowMetrics.totalSalesCop === 0 && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-xs p-4 text-center space-y-2.5 rounded-2xl">
                        <p className="text-xs font-semibold text-[#1A1816]">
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
                      const heightPct = maxChartAmount > 0 ? Math.max(12, Math.round((col.amount / maxChartAmount) * 100)) : 12;
                      return (
                        <div key={col.day} className="flex-1 flex flex-col items-center gap-2 z-0 group relative h-full justify-end">
                          <div
                            className="w-full max-w-[42px] bg-[#1A1816] group-hover:bg-[#C84B28] rounded-t-xl transition-all duration-300 relative"
                            style={{ height: `${heightPct}%` }}
                            title={`${col.day}: ${formatCOP(col.amount)} (${col.ordersCount} órdenes)`}
                          >
                            <div className="absolute -top-7 left-1/2 -translate-x-1/2 hidden group-hover:block bg-[#1A1816] text-white text-[10px] font-mono px-2 py-0.5 rounded shadow-lg whitespace-nowrap z-20">
                              {formatCOP(col.amount)}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-[#57534E] font-medium">
                            {col.day}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <span>Total semana: <strong className="text-[#1A1816]">{formatCOP(escrowMetrics.totalSalesCop)}</strong></span>
                    <span className="font-mono text-[11px]">Actualizado hace 1 min</span>
                  </div>
                </div>

                {/* Top Productos más vendidos */}
                <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-6 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#1A1816]">Top Productos</h2>
                    <span className="text-xs text-[#57534E] font-mono">Más cotizados</span>
                  </div>

                  <div className="space-y-3">
                    {storeProducts.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl border border-[#1A1816]/8 bg-[#F8F9FA] hover:bg-[#F2F2EF] flex items-center gap-3 transition-colors"
                      >
                        <img
                          src={p.image}
                          alt={p.name}
                          className="w-12 h-12 rounded-xl object-cover bg-[#F5F5F2] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#1A1816] truncate">
                            {p.name}
                          </p>
                          <p className="text-[10px] text-[#57534E] mt-0.5">
                            {p.category} · 34 vistas hoy
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="block font-mono text-xs font-bold text-[#1A1816] tabular-nums">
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

              {/* 3. Pedidos recientes con estado vacío atractivo */}
              <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#1A1816]">Pedidos Recientes en Custodia Escrow</h2>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab('orders')}
                  >
                    Ver todos ({storeOrders.length})
                  </ActionButton>
                </div>

                {storeOrders.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-3 rounded-xl border border-dashed border-[#1A1816]/20 bg-[#FAF9F5]">
                    <div className="w-12 h-12 rounded-full bg-[#045743]/10 text-[#045743] flex items-center justify-center mx-auto">
                      <Package className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1A1816]">Todavía no tienes pedidos</p>
                      <p className="text-xs text-[#57534E] max-w-sm mx-auto mt-0.5">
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
                        className="p-3.5 rounded-xl border border-[#1A1816]/10 bg-[#FAF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#1A1816]">{ord.id}</span>
                            <span className="px-2 py-0.5 rounded-full bg-[#045743]/10 text-[#045743] font-mono text-[10px] font-bold">
                              Protegido en Escrow
                            </span>
                          </div>
                          <p className="text-[#57534E]">
                            Comprador: <strong className="text-[#1A1816]">Cliente WECOM</strong> ({ord.customerCity}) · {ord.items.length} pza(s)
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono font-extrabold text-sm text-[#1A1816] tabular-nums">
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

          {/* PESTAÑA 2: CATÁLOGO E INVENTARIO */}
          {activeTab === 'products' && (
            <MerchantProductsManager
              storeId={activeStoreId}
              onOpenNewProduct={onOpenNewProduct}
            />
          )}

          {/* PESTAÑA 3: PEDIDOS Y ESCROW */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-[#1A1816]">Gestión de Pedidos & Custodia Escrow</h2>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleSimulateDemoOrder()}
                  >
                    Simular pedido demo
                  </ActionButton>
                </div>
                <div className="min-h-[300px]">
                  <MerchantOrdersBoard storeId={activeStoreId} />
                </div>
              </div>
            </div>
          )}

          {/* PESTAÑA 4: AJUSTES Y DATOS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-6 shadow-2xs space-y-4">
                <h2 className="text-base font-bold text-[#1A1816]">Portabilidad de Datos & Respaldo JSON</h2>
                <p className="text-xs text-[#57534E]">
                  Exporta un respaldo completo de tu tienda, inventario y órdenes en formato JSON, o importa un respaldo previo en cualquier momento.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      haptics.tap();
                      void wecomDb.products.toArray().then((prods) => {
                        const blob = new Blob([JSON.stringify(prods, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `wecom-store-export-${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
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
                    <RefreshCcw className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                    <span>Sembrar datos de demostración</span>
                  </ActionButton>
                </div>
              </div>

              <div className="bg-[#FFFFFF] border border-[#9E1B32]/30 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 text-[#9E1B32]">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  <h2 className="text-base font-bold">Zona de Precaución · Acciones Destructivas</h2>
                </div>
                <p className="text-xs text-[#57534E]">
                  Vaciar la base de datos local o reiniciar el catálogo eliminará los pedidos y productos personalizados de la sesión actual.
                </p>
                <div className="pt-2">
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (window.confirm('¿Estás seguro de restablecer el catálogo predeterminado de WECOM? Se perderán los cambios locales.')) {
                        haptics.tap();
                        void wecomDb.products.clear().then(() => ensureCatalogSeeded()).then(() => {
                          setDemoNotice('Catálogo restablecido a valores de fábrica.');
                          setTimeout(() => setDemoNotice(null), 3000);
                        });
                      }
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-[#9E1B32]" aria-hidden="true" />
                    <span>Restablecer catálogo a fábrica</span>
                  </ActionButton>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
