import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  KeyRound,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Store,
  Tag,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORIES, formatCOP } from '../data/catalog';
import {
  VALLE_ABURRA_MUNICIPALITIES,
  dbRecordToProduct,
  ensureCatalogSeeded,
  ensureMarketplaceSeeded,
  wecomDb,
  type DbOrderRecord,
} from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  AuthSession,
  CategoryId,
  EscrowStatus,
  Product,
  ProductVariant,
} from '../types/store';
import { formatPaymentMethodLabel } from '../utils/checkout';
import { formatEscrowStatusLabel } from '../utils/escrowLabels';
import { haptics } from '../utils/haptics';
import {
  advanceMerchantOrderStage,
  computeSalesReport,
  createStorePromotion,
  downloadOrdersReportCsv,
  getNextOrderStage,
  releaseMerchantOrderWithPin,
  simulateIncomingOrder,
  toggleProductPaused,
  toggleStorePromotionActive,
  updateMerchantProduct,
  updateMerchantStoreProfile,
  type ReportRangeId,
} from '../utils/merchantOps';
import { generateDeterministicPin } from '../utils/qrSvg';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { pushEditorialToast } from './ui/EditorialToast';

export type MerchantWorkspaceTab =
  | 'resumen'
  | 'productos'
  | 'pedidos'
  | 'reportes'
  | 'promociones'
  | 'perfil';

type OrderFilterTab =
  | 'all'
  | 'custodia'
  | 'preparacion'
  | 'ruta'
  | 'entregados';

export interface MerchantWorkspaceViewProps {
  authSession: AuthSession | null;
  unreadMessagesCount?: number;
  initialTab?: MerchantWorkspaceTab;
  onBackToStore: () => void;
  onOpenPublish: () => void;
  onOpenDashboardAnalytics: () => void;
  onOpenMessages: (opts?: { storeId?: string; orderNumber?: string }) => void;
}

const SUBNAV_ITEMS: Array<{ id: MerchantWorkspaceTab; label: string }> = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'productos', label: 'Productos' },
  { id: 'pedidos', label: 'Pedidos' },
  { id: 'reportes', label: 'Reportes' },
  { id: 'promociones', label: 'Promociones' },
  { id: 'perfil', label: 'Perfil Tienda' },
];

const ORDER_TABS: Array<{ id: OrderFilterTab; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'custodia', label: 'En custodia' },
  { id: 'preparacion', label: 'En preparación' },
  { id: 'ruta', label: 'En ruta' },
  { id: 'entregados', label: 'Entregados' },
];

const INPUT_CLASS =
  'w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E6E6E2] text-xs sm:text-sm text-[#1A1816] placeholder:text-[#57534E] focus:outline-none focus:border-[#1A1816] transition-colors';

function matchesOrderTab(order: DbOrderRecord, tab: OrderFilterTab): boolean {
  const status: EscrowStatus = order.escrowStatus ?? 'HELD_IN_ESCROW';
  switch (tab) {
    case 'all':
      return true;
    case 'custodia':
      return status === 'HELD_IN_ESCROW' || status === 'DISPUTE_FROZEN';
    case 'preparacion':
      return status === 'IN_TRANSIT';
    case 'ruta':
      return status === 'DELIVERY_PIN_READY';
    case 'entregados':
      return status === 'RELEASED';
  }
}

export function MerchantWorkspaceView({
  authSession,
  unreadMessagesCount = 0,
  initialTab = 'resumen',
  onBackToStore,
  onOpenPublish,
  onOpenDashboardAnalytics,
  onOpenMessages,
}: MerchantWorkspaceViewProps) {
  const [activeTab, setActiveTab] = useState<MerchantWorkspaceTab>(initialTab);

  // Productos (16 + 17)
  const [productQuery, setProductQuery] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<CategoryId>('tech-core');
  const [editPrice, setEditPrice] = useState('0');
  const [editOriginalPrice, setEditOriginalPrice] = useState('0');
  const [editIsFlash, setEditIsFlash] = useState(false);
  const [editPaused, setEditPaused] = useState(false);
  const [editVariants, setEditVariants] = useState<ProductVariant[]>([]);
  const [savingProduct, setSavingProduct] = useState(false);

  // Pedidos (18 + 19)
  const [orderTab, setOrderTab] = useState<OrderFilterTab>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [busyOrderAction, setBusyOrderAction] = useState(false);

  // Reportes (20)
  const [reportRange, setReportRange] = useState<ReportRangeId>('30d');

  // Promociones (22)
  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent');
  const [promoValue, setPromoValue] = useState('15');
  const [promoMinOrder, setPromoMinOrder] = useState('60000');
  const [promoError, setPromoError] = useState<string | null>(null);

  // Perfil Tienda (21)
  const [storeName, setStoreName] = useState('');
  const [storeDesc, setStoreDesc] = useState('');
  const [storeCat, setStoreCat] = useState<CategoryId>('tech-core');
  const [storeCity, setStoreCity] = useState('Medellín');
  const [storeNeighborhood, setStoreNeighborhood] = useState('Laureles');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeWhatsapp, setStoreWhatsapp] = useState('+57 314 785 2201');
  const [storeDispatchHours, setStoreDispatchHours] = useState(
    'Lun–Sáb 8:30 a.m. – 6:30 p.m. · Mismo día Valle de Aburrá'
  );
  const [savingStore, setSavingStore] = useState(false);

  useEffect(() => {
    void ensureCatalogSeeded();
    void ensureMarketplaceSeeded();
  }, []);

  useDialogA11y(Boolean(editingProduct), () => setEditingProduct(null));

  const dbProducts = useLiveQuery(() => wecomDb.products.toArray(), [], []);
  const dbOrders = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );
  const dbPromotions = useLiveQuery(() => wecomDb.promotions.toArray(), [], []);
  const dbStores = useLiveQuery(() => wecomDb.stores.toArray(), [], []);

  const activeStoreId = authSession?.storeId ?? 'studio-medellin';
  const activeStore = useMemo(
    () =>
      dbStores.find((s) => s.id === activeStoreId) ??
      dbStores[0] ??
      null,
    [dbStores, activeStoreId]
  );

  useEffect(() => {
    if (!activeStore) return;
    setStoreName(activeStore.name);
    setStoreDesc(activeStore.description);
    setStoreCat(activeStore.categoryId);
    setStoreCity(activeStore.city);
    setStoreNeighborhood(activeStore.neighborhood);
    setStoreAddress(activeStore.address);
    setStoreWhatsapp(activeStore.whatsapp);
    setStoreDispatchHours(activeStore.dispatchHours);
  }, [activeStore]);

  const products = useMemo(
    () => dbProducts.map(dbRecordToProduct),
    [dbProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.categoryId.toLowerCase().includes(q)
    );
  }, [products, productQuery]);

  const filteredOrders = useMemo(
    () => dbOrders.filter((o) => matchesOrderTab(o, orderTab)),
    [dbOrders, orderTab]
  );

  const selectedOrder = useMemo(
    () =>
      filteredOrders.find((o) => o.id === selectedOrderId) ??
      filteredOrders[0] ??
      null,
    [filteredOrders, selectedOrderId]
  );

  const salesReport = useMemo(
    () => computeSalesReport(dbOrders, reportRange),
    [dbOrders, reportRange]
  );

  const activeProductsCount = useMemo(
    () => products.filter((p) => !p.paused).length,
    [products]
  );
  const heldOrdersCount = useMemo(
    () =>
      dbOrders.filter(
        (o) => (o.escrowStatus ?? 'HELD_IN_ESCROW') !== 'RELEASED'
      ).length,
    [dbOrders]
  );
  const activePromosCount = useMemo(
    () => dbPromotions.filter((p) => p.active).length,
    [dbPromotions]
  );

  const openEditModal = (product: Product) => {
    haptics.tap();
    setEditingProduct(product);
    setEditName(product.name);
    setEditCategory(product.categoryId);
    setEditPrice(String(product.price));
    setEditOriginalPrice(String(product.originalPrice));
    setEditIsFlash(product.isFlashDeal);
    setEditPaused(Boolean(product.paused));
    setEditVariants(product.variants.map((v) => ({ ...v })));
  };

  const handleSaveEditedProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingProduct(true);
    try {
      const updated = await updateMerchantProduct({
        id: editingProduct.id,
        name: editName,
        categoryId: editCategory,
        price: Number(editPrice) || editingProduct.price,
        originalPrice: Number(editOriginalPrice) || editingProduct.originalPrice,
        isFlashDeal: editIsFlash,
        paused: editPaused,
        variants: editVariants,
      });
      if (updated) {
        haptics.success();
        pushEditorialToast({
          title: 'Pieza actualizada',
          description: `${updated.shortLabel} · ${formatCOP(updated.price)}`,
          tone: 'success',
        });
        setEditingProduct(null);
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleTogglePaused = async (product: Product) => {
    const next = await toggleProductPaused(product.id);
    if (next) {
      haptics.tick();
      pushEditorialToast({
        title: next.paused ? 'Pieza pausada' : 'Pieza activada',
        description: next.shortLabel,
        tone: 'info',
      });
    }
  };

  const handleSimulateOrder = async () => {
    setBusyOrderAction(true);
    try {
      const created = await simulateIncomingOrder(
        activeStore?.city ?? 'Medellín',
        products[0]
      );
      setOrderTab('all');
      setSelectedOrderId(created.id);
      setPinFeedback(null);
      haptics.success();
      pushEditorialToast({
        title: `Pedido entrante ${created.id}`,
        description: `${formatCOP(created.totalCop)} · PIN Escrow ${created.deliveryPin}`,
        tone: 'success',
      });
    } finally {
      setBusyOrderAction(false);
    }
  };

  const handleAdvanceOrder = async (order: DbOrderRecord) => {
    setBusyOrderAction(true);
    try {
      const updated = await advanceMerchantOrderStage(order.id);
      if (updated) {
        haptics.tick();
        setPinFeedback({
          ok: true,
          message: `Estado actualizado a: ${formatEscrowStatusLabel(updated.escrowStatus ?? 'IN_TRANSIT')}.`,
        });
      }
    } finally {
      setBusyOrderAction(false);
    }
  };

  const handleValidatePin = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setBusyOrderAction(true);
    try {
      const res = await releaseMerchantOrderWithPin(selectedOrder.id, pinInput);
      setPinFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        haptics.success();
        setPinInput('');
        pushEditorialToast({
          title: `Escrow liberado · ${selectedOrder.id}`,
          description: formatCOP(selectedOrder.totalCop),
          tone: 'success',
        });
      } else {
        haptics.tick();
      }
    } finally {
      setBusyOrderAction(false);
    }
  };

  const handleExportCsv = () => {
    haptics.tap();
    downloadOrdersReportCsv(salesReport.orders, reportRange);
    pushEditorialToast({
      title: 'Reporte CSV descargado',
      description: `${salesReport.ordersCount} pedidos · ${formatCOP(salesReport.netSalesCop)}`,
      tone: 'success',
    });
  };

  const handleCreatePromo = async (e: FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    const res = await createStorePromotion({
      storeId: activeStore?.id ?? activeStoreId,
      code: promoCode,
      title: promoTitle,
      discountType: promoType,
      value: Number(promoValue),
      minOrderCop: Number(promoMinOrder) || 0,
    });
    if (!res.ok) {
      setPromoError(res.error ?? 'No se pudo crear el cupón.');
      haptics.tick();
      return;
    }
    haptics.success();
    setPromoCode('');
    setPromoTitle('');
    pushEditorialToast({
      title: `Cupón ${res.promotion?.code} activo`,
      description: 'Ya puede aplicarse desde Tu Selección.',
      tone: 'success',
    });
  };

  const handleSaveStoreProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    try {
      const res = await updateMerchantStoreProfile({
        id: activeStore?.id ?? activeStoreId,
        name: storeName,
        description: storeDesc,
        categoryId: storeCat,
        city: storeCity,
        neighborhood: storeNeighborhood,
        address: storeAddress,
        whatsapp: storeWhatsapp,
        dispatchHours: storeDispatchHours,
      });
      if (res.ok) {
        haptics.success();
        pushEditorialToast({
          title: 'Perfil de tienda guardado',
          description: `${res.store?.name} · ${res.store?.neighborhood}, ${res.store?.city}`,
          tone: 'success',
        });
      }
    } finally {
      setSavingStore(false);
    }
  };

  return (
    <section
      aria-label="Espacio Operativo del Comerciante"
      className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-[#1A1816]"
    >
      {/* Cabecera Editorial del Comercio */}
      <header className="pb-5 border-b border-[#1C1917]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1 font-medium text-[#1A1816] hover:text-[#C84B28] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tienda</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>Espacio del Comerciante</span>
            <span aria-hidden="true">·</span>
            <span>
              {activeStore
                ? `${activeStore.neighborhood}, ${activeStore.city}`
                : 'Valle de Aburrá'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1816] truncate">
            {activeStore?.name ?? authSession?.storeName ?? 'Studio Medellín'}
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] max-w-2xl">
            Gestiona catálogo, custodia Escrow con PIN, reportes CSV, cupones propios y perfil de tu comercio en vivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => onOpenMessages({ storeId: activeStore?.id })}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mensajes</span>
            {unreadMessagesCount > 0 && (
              <span className="font-mono text-[11px] font-bold text-[#C84B28] tabular-nums">
                ({unreadMessagesCount})
              </span>
            )}
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="sm"
            onClick={onOpenDashboardAnalytics}
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Analítica</span>
          </ActionButton>

          <ActionButton variant="primary" size="sm" onClick={onOpenPublish}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>+ Nueva pieza</span>
          </ActionButton>
        </div>
      </header>

      {/* Sub-navegación Editorial (6 vistas operativas) */}
      <nav
        aria-label="Secciones del espacio comercial"
        role="tablist"
        className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-[#1C1917]/12"
      >
        {SUBNAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                haptics.tick();
                setActiveTab(item.id);
              }}
              className={`min-h-[42px] px-4 rounded-t-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#C84B28] text-[#1A1816] bg-[#FFFFFF]'
                  : 'border-transparent text-[#57534E] hover:text-[#1A1816] hover:bg-[#F8F9FA]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* VISTA 15: RESUMEN */}
      {activeTab === 'resumen' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">Ventas 30 días</p>
              <p className="text-xl sm:text-2xl font-bold tabular-nums text-[#1A1816]">
                {formatCOP(salesReport.netSalesCop)}
              </p>
              <p className="text-[11px] text-[#045743] tabular-nums">
                {salesReport.ordersCount} pedidos registrados
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">En custodia Escrow</p>
              <p className="text-xl sm:text-2xl font-bold tabular-nums text-[#C84B28]">
                {heldOrdersCount}
              </p>
              <p className="text-[11px] text-[#57534E]">
                Pendientes de PIN de entrega
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">Catálogo activo</p>
              <p className="text-xl sm:text-2xl font-bold tabular-nums text-[#1A1816]">
                {activeProductsCount} / {products.length}
              </p>
              <p className="text-[11px] text-[#57534E]">
                Piezas visibles en vitrina
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">Cupones activos</p>
              <p className="text-xl sm:text-2xl font-bold tabular-nums text-[#045743]">
                {activePromosCount}
              </p>
              <p className="text-[11px] text-[#57534E]">
                Aplicables en Tu Selección
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#1A1816]">
                  Pedidos recientes
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('pedidos')}
                  className="text-xs font-semibold text-[#C84B28] hover:underline cursor-pointer"
                >
                  Gestionar todos →
                </button>
              </div>

              {dbOrders.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-[#57534E]">
                    Aún no hay pedidos en la cola local.
                  </p>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleSimulateOrder()}
                  >
                    Simular pedido entrante
                  </ActionButton>
                </div>
              ) : (
                <div className="divide-y divide-[#1C1917]/10">
                  {dbOrders.slice(0, 5).map((ord) => (
                    <div
                      key={ord.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-[#1A1816]">
                          {ord.id}{' '}
                          <span className="font-sans font-normal text-[#57534E]">
                            · {ord.customerCity} · {ord.displayDate}
                          </span>
                        </p>
                        <p className="text-[#57534E] truncate mt-0.5">
                          {ord.items
                            .map((i) => `${i.quantity}× ${i.productName}`)
                            .join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span className="text-[11px] font-medium text-[#045743]">
                          {formatEscrowStatusLabel(
                            ord.escrowStatus ?? 'HELD_IN_ESCROW'
                          )}
                        </span>
                        <span className="font-bold text-[#1A1816]">
                          {formatCOP(ord.totalCop)}
                        </span>
                        <ActionButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedOrderId(ord.id);
                            setActiveTab('pedidos');
                          }}
                        >
                          Ver
                        </ActionButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-4">
              <h2 className="text-base font-bold text-[#1A1816]">
                Acciones rápidas del taller
              </h2>
              <div className="space-y-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('productos')}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#E6E6E2]/50 border border-[#E6E6E2] flex items-center justify-between text-left cursor-pointer transition-colors"
                >
                  <span className="font-semibold flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
                    Editar precios y stock
                  </span>
                  <span className="font-mono text-[#57534E] tabular-nums">
                    {products.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('promociones')}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#E6E6E2]/50 border border-[#E6E6E2] flex items-center justify-between text-left cursor-pointer transition-colors"
                >
                  <span className="font-semibold flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                    Crear cupón de tienda
                  </span>
                  <span className="font-mono text-[#57534E] tabular-nums">
                    {dbPromotions.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reportes')}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#E6E6E2]/50 border border-[#E6E6E2] flex items-center justify-between text-left cursor-pointer transition-colors"
                >
                  <span className="font-semibold flex items-center gap-2">
                    <Download className="w-4 h-4 text-[#1A1816]" aria-hidden="true" />
                    Descargar reporte CSV
                  </span>
                  <span className="font-mono text-[#57534E]">COP</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('perfil')}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#E6E6E2]/50 border border-[#E6E6E2] flex items-center justify-between text-left cursor-pointer transition-colors"
                >
                  <span className="font-semibold flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#C49A45]" aria-hidden="true" />
                    Horarios y despacho Antioquia
                  </span>
                  <span className="text-[#57534E]">Editar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VISTA 16 & 17: PRODUCTOS + EDITAR PIEZA */}
      {activeTab === 'productos' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md min-w-0">
              <Search
                className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Buscar pieza por nombre, SKU o categoría..."
                aria-label="Buscar productos del comercio"
                className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl bg-white border border-[#E6E6E2] text-xs sm:text-sm focus:outline-none focus:border-[#1A1816]"
              />
              {productQuery && (
                <button
                  type="button"
                  onClick={() => setProductQuery('')}
                  aria-label="Limpiar búsqueda de productos"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-[#F8F9FA] text-[#57534E] hover:text-[#1A1816] inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-[#57534E] tabular-nums">
              <span>{filteredProducts.length} piezas</span>
              <ActionButton variant="primary" size="sm" onClick={onOpenPublish}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nueva pieza</span>
              </ActionButton>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#1C1917]/12 overflow-hidden">
            <div className="divide-y divide-[#1C1917]/10">
              {filteredProducts.map((product) => {
                const totalStock = product.variants.reduce(
                  (sum, v) => sum + v.stock,
                  0
                );
                const isPaused = Boolean(product.paused);
                return (
                  <article
                    key={product.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8F9FA] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F8F9FA] border border-[#E6E6E2] shrink-0">
                        <ResilientImage
                          src={product.image}
                          alt={product.imageAlt}
                          fallbackTitle={product.shortLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-[#1A1816] truncate">
                          {product.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#57534E] tabular-nums">
                          <span className="font-mono">{product.code}</span>
                          <span aria-hidden="true">·</span>
                          <span>{product.categoryId}</span>
                          <span aria-hidden="true">·</span>
                          <span>Stock: {totalStock} uds</span>
                          {product.isFlashDeal && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#C84B28] font-semibold inline-flex items-center gap-0.5">
                                <Zap className="w-3 h-3" aria-hidden="true" />
                                Oferta Relámpago
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <div className="text-left sm:text-right tabular-nums pr-1">
                        <p className="text-sm font-bold text-[#1A1816]">
                          {formatCOP(product.price)}
                        </p>
                        {product.originalPrice > product.price && (
                          <p className="text-[11px] text-[#57534E] line-through">
                            {formatCOP(product.originalPrice)}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={!isPaused}
                        onClick={() => void handleTogglePaused(product)}
                        className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          isPaused
                            ? 'bg-[#F8F9FA] border-[#E6E6E2] text-[#57534E]'
                            : 'bg-[#E8F3ED] border-[#045743]/30 text-[#045743]'
                        }`}
                      >
                        {isPaused ? 'Pausado' : 'Activo'}
                      </button>

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(product)}
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Editar pieza</span>
                      </ActionButton>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VISTA 18 & 19: PEDIDOS + DETALLE + VALIDACIÓN PIN */}
      {activeTab === 'pedidos' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filtrar pedidos por estado"
              className="flex flex-wrap items-center gap-1.5"
            >
              {ORDER_TABS.map((t) => {
                const active = orderTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      haptics.tick();
                      setOrderTab(t.id);
                      setPinFeedback(null);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1A1816] text-white border-[#1A1816]'
                        : 'bg-white text-[#57534E] border-[#E6E6E2] hover:text-[#1A1816]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <ActionButton
              variant="secondary"
              size="sm"
              disabled={busyOrderAction}
              onClick={() => void handleSimulateOrder()}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simular pedido entrante</span>
            </ActionButton>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Lista de pedidos */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-[#1C1917]/12 divide-y divide-[#1C1917]/10 overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#57534E] space-y-2">
                  <p>No hay pedidos en esta etapa.</p>
                </div>
              ) : (
                filteredOrders.map((ord) => {
                  const isSelected = selectedOrder?.id === ord.id;
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        haptics.tick();
                        setSelectedOrderId(ord.id);
                        setPinFeedback(null);
                      }}
                      className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1 ${
                        isSelected ? 'bg-[#F8F9FA]' : 'hover:bg-[#F8F9FA]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="font-mono font-bold text-[#1A1816]">
                          {ord.id}
                        </span>
                        <span className="font-bold text-[#1A1816]">
                          {formatCOP(ord.totalCop)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#57534E]">
                        {ord.customerCity} · {ord.displayDate} ·{' '}
                        {formatPaymentMethodLabel(ord.paymentMethod)}
                      </p>
                      <p className="text-[11px] font-semibold text-[#045743]">
                        {formatEscrowStatusLabel(
                          ord.escrowStatus ?? 'HELD_IN_ESCROW'
                        )}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Detalle del pedido seleccionado (19_Detalle_pedido) */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#1C1917]/12 p-5 space-y-5">
              {!selectedOrder ? (
                <p className="text-xs text-[#57534E]">
                  Selecciona un pedido para inspeccionar el detalle y validar su PIN Escrow.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#1C1917]/10">
                    <div>
                      <p className="text-xs text-[#57534E]">
                        Orden Escrow · {selectedOrder.displayDate} ·{' '}
                        {selectedOrder.customerCity}
                      </p>
                      <h2 className="text-xl font-bold font-mono text-[#1A1816] mt-0.5">
                        {selectedOrder.id}
                      </h2>
                      <p className="text-xs text-[#57534E] mt-0.5">
                        {selectedOrder.deliveryMode === 'recogida'
                          ? 'Recogida en local ($0 COP)'
                          : 'Domicilio urbano'}
                        {' · '}
                        {selectedOrder.customerAddress ??
                          `${selectedOrder.customerCity}, Valle de Aburrá`}
                      </p>
                      <p className="text-xs font-semibold text-[#045743] mt-1">
                        {formatEscrowStatusLabel(
                          selectedOrder.escrowStatus ?? 'HELD_IN_ESCROW'
                        )}
                      </p>
                    </div>

                    <div className="text-right tabular-nums">
                      <p className="text-xs text-[#57534E]">Total retenido</p>
                      <p className="text-xl font-bold text-[#1A1816]">
                        {formatCOP(selectedOrder.totalCop)}
                      </p>
                      <p className="text-[11px] font-mono text-[#57534E]">
                        PIN de prueba:{' '}
                        <strong>
                          {selectedOrder.deliveryPin ||
                            generateDeterministicPin(selectedOrder.id)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Ítems del pedido */}
                  <div className="space-y-2 text-xs tabular-nums">
                    <p className="font-semibold text-[#1A1816]">
                      Piezas del pedido
                    </p>
                    {selectedOrder.items.map((item, idx) => (
                      <div
                        key={`${item.productName}-${idx}`}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-[#1C1917]/[0.08]"
                      >
                        <span className="text-[#44403C]">
                          {item.quantity}× {item.productName} ({item.variantLabel})
                        </span>
                        <span className="font-semibold text-[#1A1816] shrink-0">
                          {formatCOP(item.unitPriceCop * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Acciones logísticas + Validación de PIN de 6 dígitos */}
                  {selectedOrder.escrowStatus === 'RELEASED' ? (
                    <div className="p-4 rounded-xl bg-[#E8F3ED] border border-[#045743]/25 flex items-center gap-2.5 text-xs font-semibold text-[#045743]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Entrega verificada con PIN. Fondos liberados al comercio.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {getNextOrderStage(
                          selectedOrder.escrowStatus ?? 'HELD_IN_ESCROW'
                        ) && (
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            disabled={busyOrderAction}
                            onClick={() => void handleAdvanceOrder(selectedOrder)}
                          >
                            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Avanzar estado logístico</span>
                          </ActionButton>
                        )}

                        <ActionButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            onOpenMessages({
                              storeId: activeStore?.id,
                              orderNumber: selectedOrder.id,
                            })
                          }
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Escribir al comprador</span>
                        </ActionButton>
                      </div>

                      <form
                        onSubmit={(e) => void handleValidatePin(e)}
                        className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-3"
                      >
                        <label
                          htmlFor="merchant-order-pin-input"
                          className="block text-xs font-bold text-[#1A1816]"
                        >
                          Validar PIN de entrega (6 dígitos) y liberar Escrow
                        </label>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <input
                            id="merchant-order-pin-input"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={pinInput}
                            onChange={(e) => setPinInput(e.target.value)}
                            placeholder="Ej. 482910"
                            className="w-40 min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#1C1917]/20 font-mono text-sm tracking-widest focus:outline-none focus:border-[#1A1816]"
                          />
                          <ActionButton
                            type="submit"
                            variant="primary"
                            size="sm"
                            disabled={busyOrderAction}
                          >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Confirmar entrega</span>
                          </ActionButton>
                        </div>
                        {pinFeedback && (
                          <p
                            role="status"
                            aria-live="polite"
                            className={`text-xs font-semibold ${
                              pinFeedback.ok
                                ? 'text-[#045743]'
                                : 'text-[#9E1B32]'
                            }`}
                          >
                            {pinFeedback.message}
                          </p>
                        )}
                      </form>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VISTA 20: REPORTES Y EXPORTACIÓN CSV */}
      {activeTab === 'reportes' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Rango de fechas del reporte"
              className="inline-flex items-center p-1 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] gap-1"
            >
              {(
                [
                  { id: 'today', label: 'Hoy' },
                  { id: '7d', label: '7 días' },
                  { id: '30d', label: '30 días' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={reportRange === r.id}
                  onClick={() => {
                    haptics.tick();
                    setReportRange(r.id);
                  }}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    reportRange === r.id
                      ? 'bg-[#1A1816] text-white'
                      : 'text-[#57534E] hover:text-[#1A1816]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <ActionButton
              variant="primary"
              size="sm"
              onClick={handleExportCsv}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar reporte CSV</span>
            </ActionButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
            <div className="p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">Ventas brutas</p>
              <p className="text-2xl font-bold text-[#1A1816]">
                {formatCOP(salesReport.grossSalesCop)}
              </p>
              <p className="text-[11px] text-[#57534E]">
                {salesReport.ordersCount} órdenes · {salesReport.releasedCount}{' '}
                liberadas
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">Descuentos aplicados</p>
              <p className="text-2xl font-bold text-[#C84B28]">
                {formatCOP(salesReport.discountsCop)}
              </p>
              <p className="text-[11px] text-[#57534E]">
                Cupones y promociones activas
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-1">
              <p className="text-xs text-[#57534E]">Ticket promedio (COP)</p>
              <p className="text-2xl font-bold text-[#045743]">
                {formatCOP(salesReport.avgTicketCop)}
              </p>
              <p className="text-[11px] text-[#57534E]">
                Neto cobrado: {formatCOP(salesReport.netSalesCop)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#1C1917]/12 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#F8F9FA] border-b border-[#E6E6E2] text-[#57534E]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Orden</th>
                  <th className="py-3 px-4 font-semibold">Fecha</th>
                  <th className="py-3 px-4 font-semibold">Ciudad</th>
                  <th className="py-3 px-4 font-semibold">Estado</th>
                  <th className="py-3 px-4 font-semibold text-right">
                    Descuento
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1917]/10">
                {salesReport.orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-[#57534E]"
                    >
                      Sin órdenes en el rango seleccionado.
                    </td>
                  </tr>
                ) : (
                  salesReport.orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-3 px-4 font-mono font-bold">
                        {ord.id}
                      </td>
                      <td className="py-3 px-4 text-[#57534E]">
                        {ord.displayDate}
                      </td>
                      <td className="py-3 px-4">{ord.customerCity}</td>
                      <td className="py-3 px-4 text-[#045743]">
                        {formatEscrowStatusLabel(
                          ord.escrowStatus ?? 'HELD_IN_ESCROW'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right text-[#C84B28]">
                        {ord.discountCop > 0
                          ? `-${formatCOP(ord.discountCop)}`
                          : '$0'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold">
                        {formatCOP(ord.totalCop)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VISTA 22: PROMOCIONES PROPIAS */}
      {activeTab === 'promociones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={(e) => void handleCreatePromo(e)}
            className="lg:col-span-5 p-5 rounded-2xl bg-white border border-[#1C1917]/12 space-y-3.5"
          >
            <div>
              <h2 className="text-base font-bold text-[#1A1816]">
                Crear cupón de tienda
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Los compradores podrán aplicarlo de inmediato en Tu Selección.
              </p>
            </div>

            {promoError && (
              <p
                role="alert"
                className="p-2.5 rounded-xl bg-[#9E1B32]/10 text-[#9E1B32] text-xs font-semibold"
              >
                {promoError}
              </p>
            )}

            <div className="space-y-1">
              <label
                htmlFor="promo-code-input"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Código del cupón
              </label>
              <input
                id="promo-code-input"
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="Ej. LAURELES15"
                className={`${INPUT_CLASS} font-mono uppercase`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="promo-title-input"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Descripción breve
              </label>
              <input
                id="promo-title-input"
                type="text"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="Ej. 15% OFF recogida en taller"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="promo-type-select"
                  className="block text-xs font-semibold text-[#57534E]"
                >
                  Tipo de descuento
                </label>
                <select
                  id="promo-type-select"
                  value={promoType}
                  onChange={(e) =>
                    setPromoType(e.target.value as 'percent' | 'fixed')
                  }
                  className={INPUT_CLASS}
                >
                  <option value="percent">Porcentaje (%)</option>
                  <option value="fixed">Monto fijo (COP)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="promo-value-input"
                  className="block text-xs font-semibold text-[#57534E]"
                >
                  {promoType === 'percent' ? 'Porcentaje (%)' : 'Valor (COP)'}
                </label>
                <input
                  id="promo-value-input"
                  type="number"
                  required
                  min={promoType === 'percent' ? 5 : 5000}
                  max={promoType === 'percent' ? 80 : 500000}
                  value={promoValue}
                  onChange={(e) => setPromoValue(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="promo-min-input"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Pedido mínimo (COP)
              </label>
              <input
                id="promo-min-input"
                type="number"
                min={0}
                step={5000}
                value={promoMinOrder}
                onChange={(e) => setPromoMinOrder(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <ActionButton type="submit" variant="primary" size="md" fullWidth>
              <Tag className="w-4 h-4" aria-hidden="true" />
              <span>Publicar cupón en tienda</span>
            </ActionButton>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E6E6E2] divide-y divide-[#E6E6E2] overflow-hidden">
            <div className="p-4 bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1A1816]">
                Cupones configurados ({dbPromotions.length})
              </h3>
              <span className="text-xs text-[#57534E]">
                Sincronizados en vivo con el carrito
              </span>
            </div>

            {dbPromotions.length === 0 ? (
              <p className="p-6 text-xs text-[#57534E]">
                Aún no has creado cupones propios para tu tienda.
              </p>
            ) : (
              dbPromotions.map((promo) => (
                <div
                  key={promo.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#1A1816]">
                        {promo.code}
                      </span>
                      <span className="text-xs font-semibold text-[#C84B28] tabular-nums">
                        {promo.discountType === 'percent'
                          ? `-${promo.value}%`
                          : `-${formatCOP(promo.value)}`}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E]">{promo.title}</p>
                    <p className="text-[11px] text-[#57534E] tabular-nums">
                      Mínimo {formatCOP(promo.minOrderCop)} · Usos:{' '}
                      {promo.usageCount}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={promo.active}
                    onClick={() => void toggleStorePromotionActive(promo.id)}
                    className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      promo.active
                        ? 'bg-[#E8F3ED] border-[#045743]/30 text-[#045743]'
                        : 'bg-[#F8F9FA] border-[#E6E6E2] text-[#57534E]'
                    }`}
                  >
                    {promo.active ? 'Activo' : 'Pausado'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* VISTA 21: PERFIL DE TIENDA */}
      {activeTab === 'perfil' && (
        <form
          onSubmit={(e) => void handleSaveStoreProfile(e)}
          className="max-w-3xl p-5 sm:p-6 rounded-2xl bg-white border border-[#1C1917]/12 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1C1917]/10">
            <div>
              <h2 className="text-base font-bold text-[#1A1816]">
                Perfil público de tu comercio
              </h2>
              <p className="text-xs text-[#57534E]">
                Información visible en el directorio del Valle de Aburrá y punto de recogida local.
              </p>
            </div>
            <ShieldCheck
              className="w-5 h-5 text-[#045743] shrink-0"
              aria-hidden="true"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label
                htmlFor="store-profile-name"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Nombre comercial
              </label>
              <input
                id="store-profile-name"
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-profile-category"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Categoría principal
              </label>
              <select
                id="store-profile-category"
                value={storeCat}
                onChange={(e) => setStoreCat(e.target.value as CategoryId)}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.number} · {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="store-profile-desc"
              className="block text-xs font-semibold text-[#57534E]"
            >
              Descripción del taller o estudio
            </label>
            <textarea
              id="store-profile-desc"
              rows={3}
              value={storeDesc}
              onChange={(e) => setStoreDesc(e.target.value)}
              className={`${INPUT_CLASS} min-h-[84px]`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1">
              <label
                htmlFor="store-profile-city"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Municipio (Antioquia)
              </label>
              <select
                id="store-profile-city"
                value={storeCity}
                onChange={(e) => setStoreCity(e.target.value)}
                className={INPUT_CLASS}
              >
                {VALLE_ABURRA_MUNICIPALITIES.map((mun) => (
                  <option key={mun} value={mun}>
                    {mun}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-profile-neighborhood"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Barrio / Sector
              </label>
              <input
                id="store-profile-neighborhood"
                type="text"
                value={storeNeighborhood}
                onChange={(e) => setStoreNeighborhood(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-profile-whatsapp"
                className="block text-xs font-semibold text-[#57534E]"
              >
                WhatsApp comercial (+57)
              </label>
              <input
                id="store-profile-whatsapp"
                type="tel"
                value={storeWhatsapp}
                onChange={(e) => setStoreWhatsapp(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label
                htmlFor="store-profile-address"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Dirección física / Punto de recogida
              </label>
              <input
                id="store-profile-address"
                type="text"
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-profile-hours"
                className="block text-xs font-semibold text-[#57534E]"
              >
                Horario y promesa de despacho
              </label>
              <input
                id="store-profile-hours"
                type="text"
                value={storeDispatchHours}
                onChange={(e) => setStoreDispatchHours(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <ActionButton
              type="submit"
              variant="primary"
              size="md"
              loading={savingStore}
              disabled={savingStore}
            >
              Guardar perfil de tienda
            </ActionButton>
          </div>
        </form>
      )}

      {/* MODAL 17: EDITAR PIEZA */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-product-modal-title"
          onClick={() => setEditingProduct(null)}
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] bg-[#FFFFFF] border border-[#E6E6E2] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="shrink-0 px-5 py-4 bg-white border-b border-[#E6E6E2] flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] text-[#57534E]">
                  {editingProduct.code} · Editar pieza
                </p>
                <h2
                  id="edit-product-modal-title"
                  className="text-base font-bold text-[#1A1816]"
                >
                  Actualizar catálogo en vivo
                </h2>
              </div>
              <ActionButton
                variant="ghost"
                size="icon"
                onClick={() => setEditingProduct(null)}
                aria-label="Cerrar editor de pieza"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            </div>

            <form
              onSubmit={(e) => void handleSaveEditedProduct(e)}
              className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4"
            >
              <div className="space-y-1">
                <label
                  htmlFor="edit-prod-name"
                  className="block text-xs font-semibold text-[#57534E]"
                >
                  Nombre de la pieza
                </label>
                <input
                  id="edit-prod-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="edit-prod-category"
                    className="block text-xs font-semibold text-[#57534E]"
                  >
                    Categoría
                  </label>
                  <select
                    id="edit-prod-category"
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as CategoryId)
                    }
                    className={INPUT_CLASS}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="edit-prod-price"
                    className="block text-xs font-semibold text-[#57534E]"
                  >
                    Precio actual (COP)
                  </label>
                  <input
                    id="edit-prod-price"
                    type="number"
                    min={1000}
                    step={100}
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="edit-prod-original"
                    className="block text-xs font-semibold text-[#57534E]"
                  >
                    Precio anterior (COP)
                  </label>
                  <input
                    id="edit-prod-original"
                    type="number"
                    min={1000}
                    step={100}
                    required
                    value={editOriginalPrice}
                    onChange={(e) => setEditOriginalPrice(e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#57534E]">
                  Stock por variante
                </p>
                <div className="space-y-2">
                  {editVariants.map((variant, idx) => (
                    <div
                      key={variant.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#1C1917]/12"
                    >
                      <span className="text-xs font-semibold text-[#1A1816] truncate">
                        {variant.label}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        aria-label={`Stock de ${variant.label}`}
                        value={variant.stock}
                        onChange={(e) => {
                          const nextVal = Math.max(
                            0,
                            Number.parseInt(e.target.value || '0', 10) || 0
                          );
                          setEditVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, stock: nextVal } : v
                            )
                          );
                        }}
                        className="w-24 min-h-[36px] px-2.5 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] font-mono text-xs text-right tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#1A1816]">
                  <input
                    type="checkbox"
                    checked={editIsFlash}
                    onChange={(e) => setEditIsFlash(e.target.checked)}
                    className="w-4 h-4 accent-[#C84B28]"
                  />
                  <span>Incluir en Oferta Relámpago</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#57534E]">
                  <input
                    type="checkbox"
                    checked={editPaused}
                    onChange={(e) => setEditPaused(e.target.checked)}
                    className="w-4 h-4 accent-[#1A1816]"
                  />
                  <span>Pausar visibilidad en vitrina</span>
                </label>
              </div>

              <div className="pt-3 border-t border-[#1C1917]/12 flex items-center justify-end gap-2">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingProduct(null)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={savingProduct}
                  disabled={savingProduct}
                >
                  Guardar cambios
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
