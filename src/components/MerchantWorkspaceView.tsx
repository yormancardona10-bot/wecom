import { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  MessageSquare,
  Package,
  ShoppingBag,
  Store,
  Tag,
} from 'lucide-react';
import { OFFICIAL_STORES, getOfficialStoreById } from '../data/officialStores';
import type { OfficialStoreId } from '../types/store';
import { MerchantOrdersBoard } from './merchant/MerchantOrdersBoard';
import { MerchantProductsManager } from './merchant/MerchantProductsManager';
import { MerchantPromotionsManager } from './merchant/MerchantPromotionsManager';
import { MerchantReportsView } from './merchant/MerchantReportsView';
import { MerchantStoreProfileForm } from './merchant/MerchantStoreProfileForm';
import { ActionButton } from './ui/ActionButton';

export type MerchantTabId =
  | 'products'
  | 'orders'
  | 'reports'
  | 'promotions'
  | 'profile';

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

  return (
    <section
      aria-label="Centro de Comerciante WECOM"
      className="flex-1 bg-[#F5F1E8] text-[#1A1816] border-t border-[#1C1917]/12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Cabecera editorial del comerciante */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#1C1917]/12">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#57534E] hover:text-[#1A1816] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Volver a vitrina</span>
              </button>
              <span className="text-[#1C1917]/20">·</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#045743]/25 bg-[#045743]/10 text-[#045743] font-mono text-[11px]">
                {activeStore.badgeLabel}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl tracking-tight text-[#1A1816]">
              Centro Operativo · {activeStore.name}
            </h1>
            <p className="text-sm text-[#57534E]">
              {activeStore.city} · Despacho {activeStore.dispatchSla} · Respuesta{' '}
              <span className="tabular-nums">{activeStore.responseMedian}</span>
            </p>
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
                className="px-3 py-2 rounded border border-[#1C1917]/15 bg-[#FAF7F0] text-sm font-sans text-[#1A1816] focus:outline-none focus:border-[#045743]"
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
                    ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                    : 'bg-[#FAF7F0] text-[#1A1816] border-[#1C1917]/12 hover:border-[#1C1917]/30'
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
        </div>
      </div>
    </section>
  );
}
