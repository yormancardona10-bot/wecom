import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PRODUCTS } from '../data/catalog';
import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutFlowModal, type CheckoutCartLine } from '../components/CheckoutFlowModal';
import { CompactHeader } from '../components/CompactHeader';
import { EditorialColumnsGrid } from '../components/EditorialColumnsGrid';
import {
  DashboardSkeleton,
  ImmersionProductSkeleton,
  MerchantSkeleton,
  StoreGridSkeleton,
} from '../components/EditorialSkeletons';
import ProductStage3D from '../components/ProductStage3D';
import { CatalogFlashGrid } from '../components/CatalogFlashGrid';
import {
  LIGHTWEIGHT_MODE_STORAGE_KEY,
  readLightweightMode,
  writeLightweightMode,
} from '../hooks/useLightweightMode';
import {
  MAX_RECENTLY_VIEWED,
  RECENTLY_VIEWED_STORAGE_KEY,
  clearRecentlyViewedIds,
  readRecentlyViewedIds,
  recordRecentlyViewedId,
} from '../hooks/useRecentlyViewed';
import { filterCatalogProducts } from '../hooks/useStore';
import {
  formatColombianPhoneInput,
  validateCheckoutField,
} from '../utils/checkout';
import type { ConfirmedOrder } from '../types/store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makeCheckoutLine(): CheckoutCartLine {
  const product = PRODUCTS[0];
  const variant = product.variants[0];
  const unitPrice = product.price + (variant.priceDelta ?? 0);
  return {
    productId: product.id,
    variantId: variant.id,
    quantity: 1,
    product,
    variant,
    unitPrice,
    lineTotal: unitPrice,
    priceLock: null,
  };
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Fase 30 · 5 Mejoras UI/UX Frontend WECOM', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    clearRecentlyViewedIds();
    writeLightweightMode(false);
  });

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
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  async function renderNode(node: React.ReactNode) {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(<LazyMotion features={domAnimation}>{node}</LazyMotion>);
    });
    return host;
  }

  it('1. History API y gestos swipe horizontales en columnas editoriales', async () => {
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    expect(appSrc).toContain('window.history.pushState');
    expect(appSrc).toContain("window.addEventListener('popstate'");

    const onPageChange = vi.fn();
    const container = await renderNode(
      <EditorialColumnsGrid
        page={1}
        catalogProducts={PRODUCTS}
        onPageChange={onPageChange}
        onExploreCategory={vi.fn()}
      />
    );

    const rootEl = container.firstElementChild as HTMLElement;
    expect(rootEl.className).toContain('touch-pan-y');

    await act(async () => {
      rootEl.dispatchEvent(
        new TouchEvent('touchstart', {
          bubbles: true,
          touches: [{ clientX: 280, clientY: 200 } as Touch],
        })
      );
      rootEl.dispatchEvent(
        new TouchEvent('touchend', {
          bubbles: true,
          changedTouches: [{ clientX: 120, clientY: 206 } as Touch],
        })
      );
    });

    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('2. Skeletons editoriales con proporciones reales y sin texto plano de carga', async () => {
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    expect(appSrc).not.toContain('Cargando vista editorial...');

    const container = await renderNode(
      <>
        <StoreGridSkeleton />
        <ImmersionProductSkeleton />
        <DashboardSkeleton />
        <MerchantSkeleton />
      </>
    );

    const sections = container.querySelectorAll('section[aria-busy="true"]');
    expect(sections.length).toBe(4);
    expect(container.innerHTML).toContain('bg-[#EAE4D7]');
  });

  it('3. Vistos Recientemente deduplicado en localStorage y estados vacíos inteligentes', async () => {
    recordRecentlyViewedId(PRODUCTS[0].id);
    recordRecentlyViewedId(PRODUCTS[1].id);
    recordRecentlyViewedId(PRODUCTS[0].id); // debe moverse al inicio sin duplicar

    const ids = readRecentlyViewedIds();
    expect(ids).toEqual([PRODUCTS[0].id, PRODUCTS[1].id]);
    expect(JSON.parse(window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY) || '[]')).toHaveLength(2);

    // Respetar máximo de elementos
    for (const p of PRODUCTS.slice(2, 14)) {
      recordRecentlyViewedId(p.id);
    }
    expect(readRecentlyViewedIds().length).toBeLessThanOrEqual(MAX_RECENTLY_VIEWED);

    const recent = [PRODUCTS[0], PRODUCTS[1]];
    const onClearAll = vi.fn();
    const container = await renderNode(
      <>
        <CartDrawer
          isOpen
          cart={[]}
          subtotal={0}
          discountAmount={0}
          tier2DiscountAmount={0}
          shippingCost={0}
          total={0}
          totalSavings={0}
          activeCoupon={null}
          couponEligible={false}
          streakCount={1}
          mysteryBoxClaimed={false}
          mysteryGiftName={null}
          getRemainingStock={() => 5}
          onClose={vi.fn()}
          onUpdateQuantity={vi.fn()}
          onRemoveItem={vi.fn()}
          onQuickAddAddon={vi.fn()}
          onApplyCoupon={() => ({ ok: true, message: 'OK' })}
          onRemoveCoupon={vi.fn()}
          onSubmitOrder={vi.fn() as unknown as () => ConfirmedOrder}
          onTierCrossed={vi.fn()}
          onOpenMysteryBox={vi.fn()}
          recentlyViewedProducts={recent}
        />
        <CatalogFlashGrid
          products={[]}
          catalogProducts={PRODUCTS}
          activeLabel="Búsqueda vacía"
          quickFilter="flash"
          searchQuery="Inexistente"
          priceRange="under50"
          onSelectProduct={vi.fn()}
          onQuickAdd={vi.fn()}
          onResetToEditorial={vi.fn()}
          onClearAllFilters={onClearAll}
          recentlyViewedProducts={recent}
        />
      </>
    );

    expect(container.textContent).toContain('Vistos recientemente');
    expect(container.textContent).toContain(PRODUCTS[0].shortLabel);

    const clearBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Limpiar filtros'
    );
    expect(clearBtn).toBeTruthy();

    await act(async () => {
      clearBtn?.click();
    });
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('4. OrbitControls en StreakPet3D y Modo Ligero (2D) persistente en header y visor 3D', async () => {
    const petSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/games3d/StreakPet3D.tsx'),
      'utf8'
    );
    expect(petSrc).toContain('OrbitControls');
    expect(petSrc).toContain('dampingFactor={0.06}');
    expect(petSrc).toContain('enablePan={false}');

    expect(readLightweightMode()).toBe(false);

    const container = await renderNode(
      <>
        <CompactHeader
          query=""
          quickFilter="all"
          points={100}
          cartCount={0}
          subtotal={0}
          onGoHome={vi.fn()}
          onOpenToolsMenu={vi.fn()}
          onOpenOfficialStores={vi.fn()}
          onOpenSearchPalette={vi.fn()}
          onOpenRewardsHub={vi.fn()}
          onOpenProfile={vi.fn()}
          onOpenCart={vi.fn()}
          onFilterChange={vi.fn()}
        />
        <ProductStage3D
          product={PRODUCTS[0]}
          activeVariant={PRODUCTS[0].variants[0]}
          lightingMode="day"
          sizeScaleClass=""
        />
      </>
    );

    const toggleBtn = container.querySelector(
      'button[aria-label*="Modo Ligero (2D)"]'
    ) as HTMLButtonElement | null;
    expect(toggleBtn).toBeTruthy();

    await act(async () => {
      toggleBtn?.click();
    });

    expect(readLightweightMode()).toBe(true);
    expect(window.localStorage.getItem(LIGHTWEIGHT_MODE_STORAGE_KEY)).toBe('1');
    expect(container.textContent).toContain('Modo Ligero · 2D');
  });

  it('5a. Chips de filtros activos con cierre × y rango de precios en catálogo', async () => {
    const under50 = filterCatalogProducts('', 'all', PRODUCTS, null, 'under50');
    expect(under50.every((p) => p.price < 50000)).toBe(true);

    const onClearQuickFilter = vi.fn();
    const onClearAll = vi.fn();

    const container = await renderNode(
      <ActiveFilterChips
        quickFilter="tech"
        searchQuery="Audífonos"
        selectedStoreId={null}
        activeSubfilter="all"
        priceRange="50to150"
        sortBy="price_asc"
        onClearQuickFilter={onClearQuickFilter}
        onClearSearchQuery={vi.fn()}
        onClearStoreFilter={vi.fn()}
        onClearSubfilter={vi.fn()}
        onChangePriceRange={vi.fn()}
        onClearSort={vi.fn()}
        onClearAll={onClearAll}
      />
    );

    expect(container.textContent).toContain('Categoría: Tech & Electro');
    expect(container.textContent).toContain('Búsqueda: “Audífonos”');
    expect(container.textContent).toContain('Precio: $50.000 – $150.000');

    const removeTechBtn = container.querySelector(
      'button[aria-label="Quitar filtro Categoría: Tech & Electro"]'
    ) as HTMLButtonElement | null;
    await act(async () => {
      removeTechBtn?.click();
    });
    expect(onClearQuickFilter).toHaveBeenCalledTimes(1);

    const clearAllBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.includes('Limpiar todo')
    );
    await act(async () => {
      clearAllBtn?.click();
    });
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('5b. Validación amigable en tiempo real y botón Guardar / Imprimir comprobante en Checkout', async () => {
    expect(formatColombianPhoneInput('3004567890')).toBe('300 456 7890');
    expect(validateCheckoutField('email', 'correo-invalido')).toContain('correo válido');
    expect(validateCheckoutField('email', 'camila@wecom.co')).toBeNull();

    const printSpy = vi.fn();
    Object.defineProperty(window, 'print', {
      configurable: true,
      value: printSpy,
    });

    const line = makeCheckoutLine();
    const onSubmitOrder = vi.fn(
      (customer): ConfirmedOrder => ({
        orderNumber: 'WC-3030',
        createdAt: '2026-12-17 09:00',
        items: [
          {
            productName: line.product.shortLabel,
            variantLabel: line.variant.label,
            quantity: 1,
            unitPrice: line.unitPrice,
          },
        ],
        subtotal: line.unitPrice,
        discountAmount: 0,
        shippingCost: 0,
        total: line.unitPrice,
        couponCode: null,
        customer,
        deliveryPin: '884422',
        escrowStatus: 'HELD_IN_ESCROW',
      })
    );

    const container = await renderNode(
      <CheckoutFlowModal
        isOpen
        cart={[line]}
        subtotal={line.unitPrice}
        discountAmount={0}
        tier2DiscountAmount={0}
        activeCoupon={null}
        couponEligible={false}
        mysteryBoxClaimed={false}
        mysteryGiftName={null}
        onClose={vi.fn()}
        onBackToCart={vi.fn()}
        onSubmitOrder={onSubmitOrder}
      />
    );

    const phoneInput = container.querySelector(
      '#checkout-phone'
    ) as HTMLInputElement;
    const emailInput = container.querySelector(
      '#checkout-email'
    ) as HTMLInputElement;
    const nameInput = container.querySelector(
      '#checkout-full-name'
    ) as HTMLInputElement;
    const addressInput = container.querySelector(
      '#checkout-address'
    ) as HTMLInputElement;

    // Escribir teléfono parcial -> muestra dígitos faltantes en tiempo real
    await act(async () => {
      setNativeInputValue(phoneInput, '30045');
    });
    expect(container.textContent).toContain('Faltan 5 dígitos');

    // Completar teléfono válido -> formateo automático + check verde
    await act(async () => {
      setNativeInputValue(phoneInput, '3004567890');
    });
    expect(phoneInput.value).toBe('300 456 7890');
    expect(container.textContent).toContain('Celular listo para alertas de entrega');

    // Correo válido en tiempo real
    await act(async () => {
      setNativeInputValue(emailInput, 'camila@wecom.co');
      setNativeInputValue(nameInput, 'Camila Restrepo');
      setNativeInputValue(addressInput, 'Calle 10 # 43A-20, Apto 301');
    });
    expect(container.textContent).toContain('Enviaremos copia de tu comprobante');

    const continueBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Continuar a Pago Protegido')
    );
    await act(async () => {
      continueBtn?.click();
    });

    const confirmBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Confirmar y Proteger Pago')
    );
    await act(async () => {
      confirmBtn?.click();
    });

    expect(onSubmitOrder).toHaveBeenCalledTimes(1);
    const printBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Guardar / Imprimir comprobante')
    );
    expect(printBtn).toBeTruthy();

    await act(async () => {
      printBtn?.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
