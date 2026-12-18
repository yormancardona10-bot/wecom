import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BarChart3,
  Database,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
} from 'lucide-react';
import { formatCOP } from '../data/catalog';
import { OFFICIAL_STORES, getOfficialStoreById } from '../data/officialStores';
import { wecomDb, type DbOrderRecord } from '../db/wecomDb';
import type { OfficialStoreId } from '../types/store';
import { MerchantOrdersBoard } from './merchant/MerchantOrdersBoard';
import { MerchantProductsManager } from './merchant/MerchantProductsManager';
import { MerchantPromotionsManager } from './merchant/MerchantPromotionsManager';
import { MerchantReportsView } from './merchant/MerchantReportsView';
import { MerchantStoreProfileForm } from './merchant/MerchantStoreProfileForm';
import { ActionButton } from './ui/ActionButton';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';
import { VaultBackupPanel } from './VaultBackupPanel';

export type MerchantTabId =
  | 'products'
  | 'orders'
  | 'reports'
  | 'promotions'
  | 'profile'
  | 'vault';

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
  icon: typeof Package;
}> = [
  { id: 'products', label: 'Catálogo', icon: Package },
  { id: 'orders', label: 'Pedidos Escrow', icon: ShoppingBag },
  { id: 'reports', label: 'Reportes CSV', icon: BarChart3 },
  { id: 'promotions', label: 'Cupones', icon: Tag },
  { id: 'profile', label: 'Perfil de Tienda', icon: Store },
  { id: 'vault', label: 'Bóveda Cifrada', icon: Database },
];

export function MerchantWorkspaceView({
  onBackToStore,
  onOpenNewProduct,
  onOpenMessages,
  initialStoreId = 'studio-medellin',
  initialTab = 'products',
}: MerchantWorkspaceViewProps) {
  const [activeStoreId, setActiveStoreId] =
    useState<OfficialStoreId>(initialStoreId);
  const [activeTab, setActiveTab] = useState<MerchantTabId>(initialTab);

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
    return {
      activeCount: inCustody.length,
      custodyTotalCop,
      releasedCount,
    };
  }, [storeOrders]);

  return (
    <section
      aria-label="Centro de Comerciante WECOM"
      className="flex-1 bg-[#FFFFFF] text-[#111827]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Cabecera editorial operativa del comerciante */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#1C1917]/12">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-[#57534E]">
              <button
                type="button"
                onClick={onBackToStore}
                className="min-h-[36px] inline-flex items-center gap-1.5 uppercase tracking-wider text-[#57534E] hover:text-[#1A1816] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Volver a la tienda</span>
              </button>
              <span className="text-[#1C1917]/20" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#045743] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Centro del Comerciante · Logística</span>
              </span>
              <span className="text-[#1C1917]/20" aria-hidden="true">·</span>
              <span className="font-semibold text-[#1A1816]">
                {activeStore.badgeLabel}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl tracking-tight text-[#1A1816]">
              Centro Operativo · {activeStore.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#57534E] tabular-nums">
              <span>{activeStore.city}</span>
              <span aria-hidden="true">·</span>
              <span>Despacho {activeStore.dispatchSla}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs text-[#045743] font-semibold">
                {escrowMetrics.activeCount} en custodia ({formatCOP(escrowMetrics.custodyTotalCop)})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs">
                {escrowMetrics.releasedCount} liberados
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-mono text-[#57534E]">
              <span>Tienda:</span>
              <select
                aria-label="Seleccionar tienda oficial"
                value={activeStoreId}
                onChange={(e) =>
                  setActiveStoreId(e.target.value as OfficialStoreId)
                }
                className="min-h-[40px] px-3 py-2 rounded border border-[#1C1917]/15 bg-[#F7F7F7] text-sm font-sans text-[#111827] focus:outline-none focus:border-[#045743]"
              >
                {OFFICIAL_STORES.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name} ({store.city})
                  </option>
                ))}
              </select>
            </label>

            <ActionButton
              variant="secondary"
              size="md"
              onClick={() => onOpenMessages(activeStoreId)}
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span>Mensajes</span>
            </ActionButton>
          </div>
        </header>

        {/* Navegación por pestañas 1px */}
        <nav
          aria-label="Módulos del comerciante"
          className="flex flex-wrap gap-2 pb-2 border-b border-[#1C1917]/12"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded border text-sm font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#045743] text-[#FFFFFF] border-[#045743]'
                    : 'bg-[#F7F7F7] text-[#111827] border-[#E5E7EB] hover:border-[#111827]/30 hover:bg-[#F3F4F6]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Contenido activo */}
        <div className="min-h-[420px]">
          {activeTab === 'products' && (
            <MerchantProductsManager
              storeId={activeStoreId}
              onOpenNewProduct={onOpenNewProduct}
            />
          )}
          {activeTab === 'orders' && (
            <MerchantOrdersBoard storeId={activeStoreId} />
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
          {activeTab === 'vault' && (
            <ModuleErrorBoundary moduleName="VaultBackupPanel">
              <VaultBackupPanel />
            </ModuleErrorBoundary>
          )}
        </div>
      </div>
    </section>
  );
}
