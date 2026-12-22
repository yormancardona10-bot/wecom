import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

vi.mock('../components/games3d/Scene3DContainer', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../components/games3d/Scene3DContainer')>();
  return {
    ...actual,
    usePrefersReducedMotion: () => false,
    Scene3DContainer: ({
      overlay,
      onSceneReady,
      children,
    }: {
      overlay?: React.ReactNode;
      onSceneReady?: () => void;
      children?: React.ReactNode;
    }) => {
      React.useEffect(() => {
        onSceneReady?.();
      }, [onSceneReady]);
      return React.createElement(
        'div',
        { 'data-testid': 'mock-scene3d-container' },
        overlay,
        React.createElement(
          'div',
          { 'data-testid': 'mock-scene3d-canvas' },
          typeof children === 'string' ? children : null
        )
      );
    },
  };
});

import {
  disposeThreeSceneResources,
  resolveAdaptiveDpr,
} from '../components/games3d/Scene3DContainer';
import { SpinWheel3D } from '../components/games3d/SpinWheel3D';
import {
  CouponCatch3D,
  GOLD_TICKET_PULL_MULTIPLIER,
  MAGNET_CONFIG,
  MAGNET_RADIUS,
  computeMagnetPullVelocity,
} from '../components/games3d/CouponCatch3D';
import { ScratchCard3D } from '../components/games3d/ScratchCard3D';
import { DailyStreakWidget } from '../components/DailyStreakWidget';
import { GamificationHubModal } from '../components/GamificationHubModal';
import { MysteryBoxModal } from '../components/MysteryBoxModal';
import { CompareTray } from '../components/CompareTray';
import { QuickCompareBar } from '../components/QuickCompareBar';
import { PRODUCTS } from '../data/catalog';
import { useStore } from '../hooks/useStore';
import { tabSyncBus } from '../utils/tabSyncBus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 38 · Pulido Móvil 390px, White Gallery, Limpieza de Timers y Recursos 3D', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(async () => {
    vi.useRealTimers();
    try {
      window.localStorage.removeItem('wecom_pet_care_v1');
    } catch {
      // ignore
    }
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

  function renderWithMotion(node: React.ReactElement) {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    return act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
        )
      );
    });
  }

  it('Scene3DContainer limita DPR adaptativo en 390px y disposeThreeSceneResources libera geometrías, materiales y texturas', () => {
    expect(resolveAdaptiveDpr(390, 3)).toBe(1.75);
    expect(resolveAdaptiveDpr(1280, 3)).toBe(2);
    expect(resolveAdaptiveDpr(390, 1)).toBe(1);

    const scene = new THREE.Scene();
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const tex = new THREE.CanvasTexture(document.createElement('canvas'));
    const mat = new THREE.MeshStandardMaterial({ map: tex });
    const mesh = new THREE.Mesh(geom, mat);
    scene.add(mesh);

    const geomSpy = vi.spyOn(geom, 'dispose');
    const matSpy = vi.spyOn(mat, 'dispose');
    const texSpy = vi.spyOn(tex, 'dispose');
    const clearSpy = vi.spyOn(scene, 'clear');

    disposeThreeSceneResources(scene);

    expect(geomSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  it('GamificationHubModal garantiza targets >= 44px, White Gallery, subpestañas de Mis Premios y emisión tabSyncBus', async () => {
    const onApplyCoupon = vi.fn();
    const onClose = vi.fn();
    const emitSpy = vi.spyOn(tabSyncBus, 'emit');

    await renderWithMotion(
      React.createElement(GamificationHubModal, {
        isOpen: true,
        points: 320,
        streakCount: 4,
        hasCheckedInToday: false,
        hasScratchedToday: false,
        lastScratchPrize: null,
        hasPlayedFlashToday: false,
        hasSpunWheelToday: false,
        lastWheelPrize: null,
        cartSubtotal: 95000,
        unlockedCoupons: ['VELOZA20'],
        activeCouponCode: null,
        onClose,
        onClaimCheckIn: () => ({
          ok: true,
          earnedPoints: 20,
          unlockedCoupon: null,
          newStreak: 5,
        }),
        onCompleteScratch: vi.fn(),
        onFinishFlashGame: vi.fn(),
        onApplyCoupon,
      })
    );

    expect(host?.innerHTML).not.toContain('animate-pulse');

    const closeBtn = host?.querySelector(
      'button[aria-label="Cerrar Centro de Recompensas"]'
    ) as HTMLButtonElement | null;
    const sfxBtn = host?.querySelector(
      'button[aria-label*="efectos de sonido"]'
    ) as HTMLButtonElement | null;
    expect(closeBtn?.className).toContain('w-11 h-11');
    expect(sfxBtn?.className).toContain('min-h-[44px]');

    const tabs = Array.from(host?.querySelectorAll('[role="tab"]') ?? []);
    expect(tabs.length).toBe(5);
    for (const tabEl of tabs) {
      expect(tabEl.className).toContain('min-h-[44px]');
    }

    const prizesTab = tabs.find((t) =>
      t.textContent?.includes('Mis Premios')
    ) as HTMLButtonElement | undefined;
    await act(async () => {
      prizesTab?.click();
    });

    const lockedSubtab = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Por desbloquear')
    );
    const appliedSubtab = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Aplicados')
    );
    expect(lockedSubtab?.className).toContain('min-h-[44px]');
    expect(appliedSubtab?.className).toContain('min-h-[44px]');

    await act(async () => {
      lockedSubtab?.click();
    });
    const goToGameBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Ir a ')
    );
    expect(goToGameBtn?.className).toContain('min-h-[44px]');

    await act(async () => {
      appliedSubtab?.click();
    });
    expect(host?.textContent).toContain('Todavía no has aplicado un cupón');

    const availableSubtab = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Disponibles')
    );
    await act(async () => {
      availableSubtab?.click();
    });

    const copyBtn = host?.querySelector(
      'button[aria-label="Copiar código VELOZA20"]'
    ) as HTMLButtonElement | null;
    expect(copyBtn?.className).toContain('min-h-[44px]');

    const applyBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Aplicar en mi bolsa ahora')
    );
    await act(async () => {
      applyBtn?.click();
    });

    expect(emitSpy).toHaveBeenCalledWith('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'apply', coupon: 'VELOZA20' },
    });
    expect(onApplyCoupon).toHaveBeenCalledWith('VELOZA20');
    expect(onClose).toHaveBeenCalled();
  });

  it('DailyStreakWidget ejecuta las 5 acciones de mascota 3D con targets >= 44px y tokens White Gallery', async () => {
    await renderWithMotion(
      React.createElement(DailyStreakWidget, {
        streakCount: 4,
        points: 240,
        hasCheckedInToday: false,
        onClaimCheckIn: () => ({
          ok: true,
          earnedPoints: 20,
          unlockedCoupon: 'RACHA15',
          newStreak: 5,
        }),
        onApplyCoupon: vi.fn(),
      })
    );

    const html = host?.innerHTML ?? '';
    expect(html).toContain('bg-[#FFFFFF]');
    expect(html).toContain('border-[#E5E7EB]');
    expect(html).toContain('bg-[#F3F4F6]');
    expect(html).toContain('bg-[#045743]');
    expect(html).not.toContain('#57534E');
    expect(html).not.toContain('#2F5E4E');

    const findBtn = (label: string) =>
      Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
        b.textContent?.includes(label)
      );

    for (const label of ['Acariciar', 'Alimentar', 'Jugar', 'Truco', 'Descansar']) {
      const btn = findBtn(label);
      expect(btn).toBeDefined();
      expect(btn?.className).toContain('min-h-[44px]');
    }

    await act(async () => {
      findBtn('Acariciar')?.click();
    });
    expect(host?.textContent).toContain('disfruta tus caricias');

    await act(async () => {
      findBtn('Alimentar')?.click();
    });
    expect(host?.textContent).toContain('Servido ✓');
    expect(host?.textContent).toContain('100%');

    await act(async () => {
      findBtn('Jugar')?.click();
    });
    expect(host?.textContent).toContain('persigue la pelota 3D');

    await act(async () => {
      findBtn('Truco')?.click();
    });
    expect(host?.textContent).toContain('ejecutó un salto ágil');

    await act(async () => {
      findBtn('Descansar')?.click();
    });
    expect(host?.textContent).toContain('Despertar');
    expect(host?.textContent).toContain('tomó una siesta cálida');

    await act(async () => {
      findBtn('Despertar')?.click();
    });
    expect(host?.textContent).toContain('despertó con energía');
  });

  it('SpinWheel3D limpia su intervalo diario al desmontarse y mantiene min-h-[44px] en Ver en Mis Premios y móvil', async () => {
    vi.useFakeTimers();
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    await renderWithMotion(
      React.createElement(SpinWheel3D, {
        hasSpunToday: true,
        lastWheelPrize: '25% OFF · WECOM25',
        onCompleteSpin: vi.fn(),
        onApplyCoupon: vi.fn(),
        onOpenMyPrizes: vi.fn(),
      })
    );

    const prizesBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Ver en Mis Premios')
    );
    expect(prizesBtn?.className).toContain('min-h-[44px]');

    const mobileAccordionBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Premios posibles (8)')
    );
    expect(mobileAccordionBtn?.className).toContain('min-h-[44px]');

    await act(async () => {
      root?.unmount();
      root = null;
    });

    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('CouponCatch3D transiciona a partida activa con controles móviles >= 44px y GOLD_TICKET_PULL_MULTIPLIER modera cupones dorados', async () => {
    vi.useFakeTimers();

    const normalPull = computeMagnetPullVelocity({
      itemX: MAGNET_RADIUS * 0.3,
      itemY: -1.35,
      bagX: 0,
      curVx: -6,
      curVy: -1,
      dt: 0.05,
      pullMultiplier: 1,
    });
    const goldPull = computeMagnetPullVelocity({
      itemX: MAGNET_RADIUS * 0.3,
      itemY: -1.35,
      bagX: 0,
      curVx: -6,
      curVy: -1,
      dt: 0.05,
      pullMultiplier: GOLD_TICKET_PULL_MULTIPLIER,
    });
    expect(GOLD_TICKET_PULL_MULTIPLIER).toBe(0.65);
    expect(Math.abs(goldPull.vx)).toBeLessThan(Math.abs(normalPull.vx));
    expect(Math.abs(goldPull.vx)).toBeLessThanOrEqual(
      MAGNET_CONFIG.maxPullSpeed * GOLD_TICKET_PULL_MULTIPLIER + 1e-6
    );

    await renderWithMotion(
      React.createElement(CouponCatch3D, {
        hasPlayedToday: false,
        bestScore: 45,
        onFinish: vi.fn(),
        onApplyCoupon: vi.fn(),
        onOpenPrizes: vi.fn(),
      })
    );

    const startBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Comenzar partida (25s)')
    );
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn?.click();
    });

    // Avanzar los 4 ticks de 600ms (3 -> 2 -> 1 -> 0 -> playing)
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        vi.advanceTimersByTime(600);
      });
    }

    const leftBtn = host?.querySelector(
      'button[aria-label="Mover a la izquierda"]'
    ) as HTMLButtonElement | null;
    const rightBtn = host?.querySelector(
      'button[aria-label="Mover a la derecha"]'
    ) as HTMLButtonElement | null;
    expect(leftBtn).not.toBeNull();
    expect(rightBtn).not.toBeNull();
    expect(leftBtn?.className).toContain('min-h-[44px]');
    expect(rightBtn?.className).toContain('min-h-[44px]');
  });

  it('ScratchCard3D revela WECOM25 (+40 pts), expone botones >= 44px, limpia su timer de copiado y reinicia con Raspar de nuevo', async () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const onCompleteScratch = vi.fn();
    const onOpenMyPrizes = vi.fn();

    await renderWithMotion(
      React.createElement(ScratchCard3D, {
        hasScratchedToday: false,
        lastScratchPrize: null,
        onCompleteScratch,
        onApplyCoupon: vi.fn(),
        onOpenMyPrizes,
      })
    );

    const revealBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Revelar sin raspar')
    );
    await act(async () => {
      revealBtn?.click();
    });

    expect(onCompleteScratch).toHaveBeenCalledWith('WECOM25', 40);
    expect(host?.textContent).toContain('¡Premio revelado: WECOM25!');

    const copyBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Copiar código')
    );
    const prizesBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Ver en Mis Premios')
    );
    const replayBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Raspar de nuevo')
    );

    expect(copyBtn?.className).toContain('min-h-[44px]');
    expect(prizesBtn?.className).toContain('min-h-[44px]');
    expect(replayBtn?.className).toContain('min-h-[44px]');

    await act(async () => {
      copyBtn?.click();
    });
    expect(host?.textContent).toContain('Copiado');

    await act(async () => {
      prizesBtn?.click();
    });
    expect(onOpenMyPrizes).toHaveBeenCalledTimes(1);

    await act(async () => {
      replayBtn?.click();
    });
    expect(host?.textContent).toContain('Revelar sin raspar');

    await act(async () => {
      root?.unmount();
      root = null;
    });
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('MysteryBoxModal usa Blanco Galería, emite tabSyncBus al aplicar MYSTERY35 y CompareTray armoniza con QuickCompareBar', async () => {
    const onClaimBox = vi.fn();
    const onApplyCoupon = vi.fn();
    const onClose = vi.fn();
    const emitSpy = vi.spyOn(tabSyncBus, 'emit');

    await renderWithMotion(
      React.createElement(MysteryBoxModal, {
        isOpen: true,
        alreadyClaimed: false,
        claimedGiftName: null,
        onClose,
        onClaimBox,
        onApplyCoupon,
      })
    );

    const html = host?.innerHTML ?? '';
    expect(html).toContain('bg-[#FFFFFF]');
    expect(html).toContain('border-[#E5E7EB]');
    expect(html).not.toContain('bg-[#F5F1E8]');

    const openDirectBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Abrir Caja Misteriosa')
    );
    expect(openDirectBtn?.className).toContain('min-h-[44px]');

    await act(async () => {
      openDirectBtn?.click();
    });
    expect(onClaimBox).toHaveBeenCalledTimes(1);

    const applyBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Aplicar en mi bolsa ahora')
    );
    await act(async () => {
      applyBtn?.click();
    });

    expect(emitSpy).toHaveBeenCalledWith('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'apply', coupon: 'MYSTERY35' },
    });
    expect(onApplyCoupon).toHaveBeenCalledWith('MYSTERY35');
    expect(onClose).toHaveBeenCalledTimes(1);

    // CompareTray (1/3) armonizado a Blanco Galería igual que QuickCompareBar (2/3)
    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(
              React.Fragment,
              null,
              React.createElement(CompareTray, {
                products: [PRODUCTS[0]],
                onOpenCompare: vi.fn(),
                onRemoveProduct: vi.fn(),
                onClear: vi.fn(),
              }),
              React.createElement(QuickCompareBar, {
                products: PRODUCTS.slice(0, 2),
                onOpenCompare: vi.fn(),
                onRemoveProduct: vi.fn(),
                onClear: vi.fn(),
              })
            )
          )
        )
      );
    });

    const tray = host?.querySelector(
      '[aria-label="Bandeja de comparación editorial"]'
    );
    expect(tray?.className).toContain('bg-[#FFFFFF]/96');
    expect(tray?.className).toContain('border-[#E5E7EB]');
    const clearQuickBtn = host?.querySelector(
      '[data-testid="quick-compare-bar"] button[aria-label="Limpiar comparador"]'
    );
    expect(clearQuickBtn?.className).toContain('min-h-[44px]');
  });

  it('useStore sincroniza cupones entrantes desde tabSyncBus CACHE_UPDATED (domain coupon y gamification apply)', async () => {
    function StoreHarness() {
      const store = useStore(PRODUCTS);
      return React.createElement(
        'div',
        { 'data-testid': 'store-coupon' },
        store.activeCoupon?.code ?? 'NONE'
      );
    }

    await renderWithMotion(React.createElement(StoreHarness));
    expect(host?.textContent).toBe('NONE');

    const busInternal = tabSyncBus as unknown as {
      handleIncoming: (raw: unknown) => void;
    };

    await act(async () => {
      busInternal.handleIncoming({
        type: 'CACHE_UPDATED',
        senderId: 'remote-tab-1',
        timestamp: Date.now(),
        meta: { domain: 'coupon', couponCode: 'WECOM30' },
      });
    });
    expect(host?.textContent).toBe('WECOM30');

    await act(async () => {
      busInternal.handleIncoming({
        type: 'CACHE_UPDATED',
        senderId: 'remote-tab-2',
        timestamp: Date.now(),
        meta: { domain: 'gamification', action: 'apply', coupon: 'MYSTERY35' },
      });
    });
    expect(host?.textContent).toBe('MYSTERY35');
  });
});
