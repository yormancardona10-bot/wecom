import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

import { CustomerOrdersView } from '../components/CustomerOrdersView';
import { GamificationHubModal } from '../components/GamificationHubModal';
import { MerchantWorkspaceView } from '../components/MerchantWorkspaceView';
import { OfficialStoresModal } from '../components/OfficialStoresModal';
import { StorefrontView } from '../components/StorefrontView';
import {
  BOWL_INNER_FLOOR_Y,
  PET_EYE_ANCHORS,
  computeFrontEyePosition,
  getSpeciesDietLayout,
  type PetSpeciesId,
} from '../components/games3d/petGeometry';
import { PRODUCTS } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { generateDeterministicPin } from '../utils/qrSvg';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

describe('Fase 35 · Auditoría Autónoma Integral (Tiendas, Comerciante, Pedidos, Premios & Mascota 3D)', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    window.localStorage.clear();
    await Promise.all([
      wecomDb.users.clear(),
      wecomDb.stores.clear(),
      wecomDb.products.clear(),
      wecomDb.promotions.clear(),
      wecomDb.orders.clear(),
      wecomDb.favorites.clear(),
    ]);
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
    vi.restoreAllMocks();
  });

  it('01 · OfficialStoresModal y StorefrontView mantienen la línea editorial 1px de WECOM sin píldoras ni corchetes', async () => {
    const onVisitStorefront = vi.fn();
    const onSelectStore = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(OfficialStoresModal, {
            isOpen: true,
            catalogProducts: PRODUCTS,
            selectedStoreId: 'studio-medellin',
            onSelectStore,
            onVisitStorefront,
            onClose: vi.fn(),
          })
        )
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(host.textContent).toContain('Tiendas Oficiales Verificadas');
    expect(host.textContent).toContain('01');
    expect(host.textContent).toContain('04');
    expect(host.textContent).toContain('Escrow protegido · En app');
    expect(host.innerHTML).toContain('gap-px');

    const storefrontBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ver escaparate')
    );
    expect(storefrontBtn).toBeDefined();
    await act(async () => {
      storefrontBtn?.click();
    });
    expect(onVisitStorefront).toHaveBeenCalledWith('atelier-bogota');

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(StorefrontView, {
            storeId: 'studio-medellin',
            onBackToStore: vi.fn(),
            onInspectProduct: vi.fn(),
            onAddToCart: vi.fn(),
            onOpenMessages: vi.fn(),
          })
        )
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(host.textContent).toContain('Escribir a la tienda');
    expect(host.textContent).not.toContain('[ Escribir a la tienda ]');
  });

  it('02 · Mascota 3D mantiene 2 ojos al frente (z > 0) y comida visible en el plato en las 4 especies', () => {
    const speciesList: PetSpeciesId[] = ['caballo', 'gato', 'perro', 'conejo'];
    for (const species of speciesList) {
      const eyeAnchor = PET_EYE_ANCHORS[species];
      const placement = computeFrontEyePosition(eyeAnchor);
      expect(placement.left.z).toBeGreaterThan(0);
      expect(placement.right.z).toBeGreaterThan(0);

      const diet = getSpeciesDietLayout(species);
      expect(diet.length).toBeGreaterThanOrEqual(3);
      for (const piece of diet) {
        expect(piece.position[1]).toBeGreaterThan(BOWL_INNER_FLOOR_Y);
      }
    }
  });

  it('03 · Vista Comerciante aísla barras de vitrina en App.tsx y renderiza Centro del Comerciante · Logística sin búsqueda pública', async () => {
    const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSource).toMatch(/view\.kind\s*!==\s*'merchant'[\s\S]*?<SlimRail/);
    expect(appSource).toMatch(/view\.kind\s*!==\s*'merchant'[\s\S]*?<CompactHeader/);
    expect(appSource).toMatch(/view\.kind\s*!==\s*'merchant'[\s\S]*?<CompareTray/);
    expect(appSource).toMatch(/view\.kind\s*!==\s*'merchant'[\s\S]*?<LiveSocialProofToast/);

    const onBackToStore = vi.fn();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(MerchantWorkspaceView, {
            onBackToStore,
            onOpenNewProduct: vi.fn(),
            onOpenMessages: vi.fn(),
          })
        )
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });

    expect(host.textContent).toContain('Centro del Comerciante · Logística');
    expect(host.textContent).toContain('Volver a la tienda');
    expect(
      host.querySelector('button[aria-label="Buscar piezas, marcas o Ctrl+K"]')
    ).toBeNull();
    expect(
      host.querySelector('button[aria-label="Filtros de búsqueda y preferencias"]')
    ).toBeNull();

    const backBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Volver a la tienda')
    );
    await act(async () => {
      backBtn?.click();
    });
    expect(onBackToStore).toHaveBeenCalledTimes(1);
  });

  it('04 · CustomerOrdersView renderiza resumen Escrow, PIN copiable, miniaturas y botón Volver a pedir sin corchetes', async () => {
    const orderId = 'WCM-3501';
    const pin = generateDeterministicPin(orderId);
    await wecomDb.orders.put({
      id: orderId,
      items: [
        {
          productName: PRODUCTS[0].name,
          variantLabel: PRODUCTS[0].variants[0]?.label ?? 'Estándar',
          quantity: 1,
          unitPriceCop: PRODUCTS[0].price,
        },
      ],
      subtotalCop: PRODUCTS[0].price,
      discountCop: 0,
      totalCop: PRODUCTS[0].price,
      couponCode: 'WECOM30',
      paymentMethod: 'pse',
      customerCity: 'Medellín',
      createdAt: Date.now(),
      displayDate: '17/12/2026',
      escrowStatus: 'DELIVERY_PIN_READY',
      deliveryPin: pin,
      escrowUpdatedAt: Date.now(),
    });

    const onReorder = vi.fn();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CustomerOrdersView, {
            onBackToStore: vi.fn(),
            onReorder,
            onOpenMessages: vi.fn(),
          })
        )
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });

    expect(host.textContent).toContain('Órdenes totales');
    expect(host.textContent).toContain(pin);
    expect(host.textContent).toContain('Volver a pedir');
    expect(host.textContent).not.toContain('[ Volver a pedir ]');

    const reorderBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Volver a pedir')
    );
    await act(async () => {
      reorderBtn?.click();
    });
    expect(onReorder).toHaveBeenCalledTimes(1);
  });

  it('05 · Mis Premios en GamificationHubModal muestra resumen Bento, subpestañas y accesorios por racha', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(GamificationHubModal, {
            isOpen: true,
            points: 320,
            streakCount: 4,
            hasCheckedInToday: true,
            hasScratchedToday: false,
            lastScratchPrize: null,
            hasPlayedFlashToday: false,
            hasSpunWheelToday: false,
            cartSubtotal: 120000,
            unlockedCoupons: ['WECOM30', 'VELOZA20'],
            activeCouponCode: 'WECOM30',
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
        )
      );
    });

    const prizesTab = Array.from(host.querySelectorAll('[role="tab"]')).find((el) =>
      el.textContent?.includes('Mis Premios')
    ) as HTMLButtonElement | undefined;
    expect(prizesTab).toBeDefined();

    await act(async () => {
      prizesTab?.click();
    });

    expect(host.textContent).toContain('Cupones activos');
    expect(host.textContent).toContain('Saldo Club');
    expect(host.textContent).toContain('Mejor beneficio');
    expect(host.textContent).toContain('Disponibles (2)');
    expect(host.textContent).toContain('Por desbloquear');
    expect(host.textContent).toContain('✓ Listón Terracota');
    expect(host.textContent).toContain('✓ Medalla Latón');
  });
});
