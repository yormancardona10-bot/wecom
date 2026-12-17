import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

import { BundleBuilderModal } from '../components/BundleBuilderModal';
import { CartDrawer } from '../components/CartDrawer';
import { CatalogFiltersPanel } from '../components/CatalogFiltersPanel';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { CheckoutFlowModal } from '../components/CheckoutFlowModal';
import { CompactHeader } from '../components/CompactHeader';
import { CompareModal } from '../components/CompareModal';
import { EditorialProductShowroom } from '../components/EditorialProductShowroom';
import { GamificationHubModal } from '../components/GamificationHubModal';
import { HelpConciergeDrawer } from '../components/HelpConciergeDrawer';
import { PromoStudioModal } from '../components/PromoStudioModal';
import TryOnModal from '../components/TryOnModal';
import { CatalogFlashGrid } from '../components/CatalogFlashGrid';
import { PRODUCTS } from '../data/catalog';
import type { ConfirmedOrder } from '../types/store';
import { DEFAULT_MARKETPLACE_FILTERS } from '../utils/catalogFiltering';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const SAMPLE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

const DISALLOWED_MICRO_LABELS = ['text-[8px]', 'text-[9px]'];
const DISALLOWED_LIGHT_SURFACE_HEXES = [
  '#F5F1E8',
  '#FAF7F0',
  '#EAE4D7',
  '#EAE3D5',
  '#ECE6DA',
  '#EFECE4',
  '#EFE9DC',
  '#E8E1D3',
  '#E2DBD0',
];

function makeConfirmedOrderStub(): ConfirmedOrder {
  return {
    orderNumber: 'ORD-QA-01',
    createdAt: new Date().toISOString(),
    escrowStatus: 'HELD_IN_ESCROW',
    deliveryPin: '4821',
    customer: {
      fullName: 'Camila Gómez',
      phone: '3001234567',
      city: 'Medellín',
      address: 'Calle 10 # 40-20',
      paymentMethod: 'contraentrega',
    },
    items: [],
    subtotal: 120000,
    discountAmount: 0,
    shippingCost: 0,
    total: 120000,
    couponCode: null,
  };
}

describe('Phase 33 · Auditoría Visual QA: cero recortes, paleta blanca nítida y controles responsivos', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  const mount = (node: React.ReactElement) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
      );
    });
    return host;
  };

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.restoreAllMocks();
  });

  const assertCleanSurfaceAndTypography = (html: string, componentName: string) => {
    for (const token of DISALLOWED_MICRO_LABELS) {
      expect(html, `${componentName} no debe usar ${token}`).not.toContain(token);
    }
    for (const hex of DISALLOWED_LIGHT_SURFACE_HEXES) {
      expect(html, `${componentName} no debe conservar superficie arena ${hex}`).not.toContain(hex);
    }
    expect(html, `${componentName} debe usar dvh en lugar de 92vh`).not.toContain('92vh');
    expect(html, `${componentName} debe usar dvh en lugar de 90vh`).not.toContain('90vh');
  };

  it('CompactHeader, CatalogFiltersPanel y CatalogFlashGrid conservan contraste blanco/neutro y envoltorios responsivos', () => {
    const headerEl = mount(
      React.createElement(CompactHeader, {
        query: 'perfume',
        quickFilter: 'all',
        points: 180,
        cartCount: 2,
        subtotal: 240000,
        catalogProducts: PRODUCTS,
        onGoHome: vi.fn(),
        onQueryChange: vi.fn(),
        onOpenToolsMenu: vi.fn(),
        onOpenOfficialStores: vi.fn(),
        onOpenSearchPalette: vi.fn(),
        onOpenRewardsHub: vi.fn(),
        onOpenProfile: vi.fn(),
        onOpenCart: vi.fn(),
        onFilterChange: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(headerEl.innerHTML, 'CompactHeader');
    expect(headerEl.innerHTML).toContain('overflow-x-auto');

    const searchInput = headerEl.querySelector('input[type="search"]');
    expect(searchInput?.className).toContain('flex-1');
    expect(searchInput?.className).toContain('min-w-0');
    expect(searchInput?.className).toContain('w-0');

    const ctrlKBtn = headerEl.querySelector(
      'button[aria-label="Abrir paleta de comandos rápida"]'
    );
    expect(ctrlKBtn?.className).toContain('hidden lg:inline-flex');
    expect(ctrlKBtn?.className).toContain('whitespace-nowrap');
    expect(ctrlKBtn?.className).toContain('shrink-0');

    const clearBtn = headerEl.querySelector(
      'button[aria-label="Limpiar búsqueda"]'
    );
    expect(clearBtn).not.toBeNull();

    const rewardsBtn = headerEl.querySelector(
      'button[title*="Abrir Hub de Recompensas"]'
    );
    expect(rewardsBtn?.className).toContain('h-10 sm:h-9');
    expect(rewardsBtn?.className).toContain('rounded-xl');
    expect(rewardsBtn?.className).not.toContain('min-h-[44px]');
    expect(rewardsBtn?.className).not.toContain('rounded-full');

    const filtersEl = mount(
      React.createElement(CatalogFiltersPanel, {
        filters: DEFAULT_MARKETPLACE_FILTERS,
        catalogProducts: PRODUCTS,
        filteredProducts: PRODUCTS,
        onChangeFilters: vi.fn(),
        onResetFilters: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(filtersEl.innerHTML, 'CatalogFiltersPanel');

    const gridEl = mount(
      React.createElement(CatalogFlashGrid, {
        products: PRODUCTS.slice(0, 6),
        catalogProducts: PRODUCTS,
        activeLabel: 'Catálogo WECOM',
        onSelectProduct: vi.fn(),
        onQuickAdd: vi.fn(),
        onResetToEditorial: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(gridEl.innerHTML, 'CatalogFlashGrid');
    expect(gridEl.innerHTML).toContain('min-w-0');
  });

  it('CategoryImmersionView y EditorialProductShowroom cumplen tipografía >=10px, dvh y tarjetas con min-w-0', () => {
    if (typeof Element.prototype.scrollTo !== 'function') {
      Element.prototype.scrollTo = () => {};
    }

    const product = PRODUCTS[0];
    const pdpEl = mount(
      React.createElement(CategoryImmersionView, {
        categoryId: product.categoryId,
        catalogProducts: PRODUCTS,
        initialProductId: product.id,
        wishlist: [],
        onToggleWishlist: vi.fn(),
        onBack: vi.fn(),
        onAddToCart: vi.fn(),
        onOpenCart: vi.fn(),
        getRemainingStock: () => 8,
      })
    );
    assertCleanSurfaceAndTypography(pdpEl.innerHTML, 'CategoryImmersionView');
    expect(pdpEl.innerHTML).toContain('min-w-0');

    const showroomEl = mount(
      React.createElement(EditorialProductShowroom, {
        views: [
          { id: 'front', label: '01 · Estudio', image: SAMPLE_DATA_URL },
          { id: 'macro', label: '05 · Macro', image: SAMPLE_DATA_URL },
        ],
        activeViewId: 'macro',
        onSelectView: vi.fn(),
        productName: product.name,
        activeImageUrl: SAMPLE_DATA_URL,
      })
    );
    assertCleanSurfaceAndTypography(showroomEl.innerHTML, 'EditorialProductShowroom');
  });

  it('Drawers y modales transaccionales usan 100dvh / 90dvh con encabezados fijados y superficie blanca nítida', () => {
    const prod = PRODUCTS[0];
    const variant = prod.variants[0];
    const cartItems = [
      {
        productId: prod.id,
        variantId: variant.id,
        quantity: 1,
        product: prod,
        variant,
        unitPrice: prod.price,
        lineTotal: prod.price,
      },
    ];

    const cartEl = mount(
      React.createElement(CartDrawer, {
        isOpen: true,
        cart: cartItems,
        subtotal: prod.price,
        discountAmount: 0,
        tier2DiscountAmount: 0,
        shippingCost: 0,
        total: prod.price,
        totalSavings: 0,
        activeCoupon: null,
        couponEligible: false,
        streakCount: 2,
        mysteryBoxClaimed: false,
        mysteryGiftName: null,
        getRemainingStock: () => 5,
        onClose: vi.fn(),
        onUpdateQuantity: vi.fn(),
        onRemoveItem: vi.fn(),
        onQuickAddAddon: vi.fn(),
        onApplyCoupon: () => ({ ok: true, message: 'OK' }),
        onRemoveCoupon: vi.fn(),
        onSubmitOrder: makeConfirmedOrderStub,
        onTierCrossed: vi.fn(),
        onOpenMysteryBox: vi.fn(),
        onOpenCheckout: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(cartEl.innerHTML, 'CartDrawer');
    expect(cartEl.innerHTML).toContain('h-[100dvh]');

    const checkoutEl = mount(
      React.createElement(CheckoutFlowModal, {
        isOpen: true,
        cart: cartItems,
        subtotal: prod.price,
        discountAmount: 0,
        tier2DiscountAmount: 0,
        activeCoupon: null,
        couponEligible: false,
        mysteryBoxClaimed: false,
        mysteryGiftName: null,
        onClose: vi.fn(),
        onBackToCart: vi.fn(),
        onSubmitOrder: makeConfirmedOrderStub,
      })
    );
    assertCleanSurfaceAndTypography(checkoutEl.innerHTML, 'CheckoutFlowModal');
    expect(checkoutEl.innerHTML).toContain('max-h-[90dvh]');

    const compareEl = mount(
      React.createElement(CompareModal, {
        isOpen: true,
        products: PRODUCTS.slice(0, 2),
        onClose: vi.fn(),
        onRemoveProduct: vi.fn(),
        onDropInBasket: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(compareEl.innerHTML, 'CompareModal');
    expect(compareEl.innerHTML).toContain('max-h-[90dvh]');

    const bundleEl = mount(
      React.createElement(BundleBuilderModal, {
        isOpen: true,
        catalogProducts: PRODUCTS,
        initialProductId: prod.id,
        getRemainingStock: () => 5,
        onAddBundleToCart: vi.fn(),
        onClose: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(bundleEl.innerHTML, 'BundleBuilderModal');
    expect(bundleEl.innerHTML).toContain('max-h-[90dvh]');

    const helpEl = mount(
      React.createElement(HelpConciergeDrawer, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(helpEl.innerHTML, 'HelpConciergeDrawer');
    expect(helpEl.innerHTML).toContain('h-[100dvh]');
  });

  it('PromoStudioModal, TryOnModal y GamificationHubModal evitan recortes, hits rotos y desbordamiento de hitos', () => {
    const prod = PRODUCTS[0];

    const promoEl = mount(
      React.createElement(PromoStudioModal, {
        isOpen: true,
        product: prod,
        onClose: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(promoEl.innerHTML, 'PromoStudioModal');
    expect(promoEl.innerHTML).toContain('max-h-[90dvh]');

    const tryOnEl = mount(
      React.createElement(TryOnModal, {
        isOpen: true,
        product: prod,
        activeVariant: prod.variants[0],
        remainingStock: 5,
        onSelectVariant: vi.fn(),
        onDropInBasket: vi.fn(),
        onClose: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(tryOnEl.innerHTML, 'TryOnModal');
    expect(tryOnEl.innerHTML).toContain('max-h-[90dvh]');

    const gamificationEl = mount(
      React.createElement(GamificationHubModal, {
        isOpen: true,
        points: 250,
        streakCount: 3,
        hasCheckedInToday: false,
        hasScratchedToday: false,
        lastScratchPrize: null,
        hasPlayedFlashToday: false,
        unlockedCoupons: ['WECOM30'],
        activeCouponCode: null,
        onClose: vi.fn(),
        onClaimCheckIn: () => ({
          ok: true,
          earnedPoints: 20,
          unlockedCoupon: null,
          newStreak: 4,
        }),
        onCompleteScratch: vi.fn(),
        onFinishFlashGame: vi.fn(),
        onApplyCoupon: vi.fn(),
      })
    );
    assertCleanSurfaceAndTypography(gamificationEl.innerHTML, 'GamificationHubModal');
    expect(gamificationEl.innerHTML).toContain('max-h-[90dvh]');
  });
});
