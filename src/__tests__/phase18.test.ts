import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

import { CouponCatchGame } from '../components/CouponCatchGame';
import { GamificationHubModal } from '../components/GamificationHubModal';
import { MysteryBoxModal } from '../components/MysteryBoxModal';
import { ScratchCardModal } from '../components/ScratchCardModal';
import { SpinWheel3D } from '../components/SpinWheel3D';
import { WHEEL_SLICES } from '../data/wheelSlices';
import {
  probeWebGLCapabilities,
  resetWebGLProbeCacheForTests,
} from '../utils/webglSupport';
import {
  STUDIO_MATERIAL_PRESETS,
  createAcrylicSliceMaterial,
  createStudioPhysicalMaterial,
  disposeMaterialResources,
} from '../components/three/studioMaterials';
import SellerPublish3DStage from '../components/three/SellerPublish3DStage';
import { resolveModelAssetUrl } from '../components/three/AssetLoader3D';
import { SellerPublishModal } from '../components/SellerPublishModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 18: Gamificación 3D Avanzada (Gira & Gana, Rapier 3D, Raspa 3D y Caja Misteriosa)', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;
  let originalMatchMedia: typeof window.matchMedia;

  beforeEach(() => {
    originalMatchMedia = window.matchMedia;
  });

  afterEach(async () => {
    window.matchMedia = originalMatchMedia;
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
    resetWebGLProbeCacheForTests();
    vi.restoreAllMocks();
  });

  it('expone 8 gajos editoriales reales en Gira & Gana y detecta capacidades WebGL con fallback seguro', () => {
    expect(WHEEL_SLICES).toHaveLength(8);
    const codes = WHEEL_SLICES.map((s) => s.couponCode).filter(Boolean);
    expect(codes).toContain('VELOZA25');
    expect(codes).toContain('WECOM30');
    expect(codes).toContain('VELOZA40');

    const probe = probeWebGLCapabilities();
    expect(probe.supported).toBe(false);
  });

  it('SpinWheel3D ofrece fallback 2D accesible en entornos sin WebGL y aplica premio ganador', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const onCompleteSpin = vi.fn();
    const onApplyCoupon = vi.fn();

    act(() => {
      root?.render(
        React.createElement(SpinWheel3D, {
          hasSpunToday: false,
          lastWheelPrize: null,
          onCompleteSpin,
          onApplyCoupon,
          onOpenMyPrizes: vi.fn(),
          onNavigateAlternativeGame: vi.fn(),
        })
      );
    });

    const spinBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Girar Ruleta Gratis')
    );
    expect(spinBtn).toBeDefined();

    // Con WebGL deshabilitado + prefers-reduced-motion simulado completa instantáneamente
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    act(() => {
      root?.render(
        React.createElement(SpinWheel3D, {
          hasSpunToday: false,
          lastWheelPrize: null,
          onCompleteSpin,
          onApplyCoupon,
          onOpenMyPrizes: vi.fn(),
          onNavigateAlternativeGame: vi.fn(),
        })
      );
    });

    const spinBtnReduced = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Girar Ruleta Gratis')
    );
    act(() => {
      spinBtnReduced?.click();
    });

    expect(onCompleteSpin).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('Premio revelado');
  });

  it('GamificationHubModal y MysteryBoxModal conservan estructura modal flex, data-lenis-prevent y copia 100% en español', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root?.render(
        React.createElement(GamificationHubModal, {
          isOpen: true,
          points: 320,
          streakCount: 4,
          hasCheckedInToday: false,
          hasScratchedToday: false,
          lastScratchPrize: null,
          hasPlayedFlashToday: false,
          unlockedCoupons: ['WECOM30', 'VELOZA25'],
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
    });

    expect(host.textContent).toContain('Gira & Gana');
    expect(host.textContent).toContain('Atrapa Cupones 3D');
    expect(host.textContent).toContain('Raspa y Gana 3D');
    expect(host.textContent).not.toContain('Ruleta Veloza');
    expect(host.querySelector('[data-lenis-prevent]')).not.toBeNull();
    expect(host.innerHTML).toContain('max-h-[92vh] flex flex-col overflow-hidden');

    act(() => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(MysteryBoxModal, {
            isOpen: true,
            alreadyClaimed: false,
            claimedGiftName: null,
            onClose: vi.fn(),
            onClaimBox: vi.fn(),
            onApplyCoupon: vi.fn(),
          })
        )
      );
    });

    expect(host.innerHTML).toContain('max-h-[92vh] flex flex-col overflow-hidden');
    expect(host.querySelector('[data-lenis-prevent]')).not.toBeNull();
  });

  it('studioMaterials y AssetLoader3D proveen presets PBR calibrados, limpieza segura y URLs compatibles con BASE_URL', () => {
    expect(STUDIO_MATERIAL_PRESETS.brushedBrass.metalness).toBe(0.88);
    expect(STUDIO_MATERIAL_PRESETS.brushedBrass.clearcoat).toBe(0.72);
    expect(STUDIO_MATERIAL_PRESETS.satinCharcoal.roughness).toBe(0.58);
    expect(STUDIO_MATERIAL_PRESETS.enamelCream.clearcoat).toBe(0.85);

    const brassMat = createStudioPhysicalMaterial('brushedBrass');
    const sliceMat = createAcrylicSliceMaterial('#C84B28', true);
    expect(brassMat.metalness).toBeCloseTo(0.88);
    expect(sliceMat.emissiveIntensity).toBeGreaterThan(0);

    expect(() => disposeMaterialResources([brassMat, sliceMat])).not.toThrow();
    expect(resolveModelAssetUrl('wheel-pedestal')).toMatch(/models\/wheel-pedestal\.glb$/);
  });

  it('CouponCatchGame y ScratchCardModal mantienen leyenda de 3 iconos, respaldo 2D y CTA Aplicar cupón en mi bolsa', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root?.render(
        React.createElement(CouponCatchGame, {
          hasPlayedToday: false,
          bestScore: 85,
          onFinishGame: vi.fn(),
          onApplyCoupon: vi.fn(),
        })
      );
    });

    expect(host.textContent).toContain('Ticket Dorado');
    expect(host.textContent).toContain('Destello Relámpago');
    expect(host.textContent).toContain('Caja Dañada');
    expect(host.textContent).toContain('Récord: 85 pts');

    const onCompleteScratch = vi.fn();
    const onApplyCoupon = vi.fn();

    act(() => {
      root?.render(
        React.createElement(ScratchCardModal, {
          hasScratchedToday: false,
          lastScratchPrize: 'SCRATCH15',
          onCompleteScratch,
          onApplyCoupon,
        })
      );
    });

    const revealBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Revelar sin raspar')
    );
    expect(revealBtn).toBeDefined();

    act(() => {
      revealBtn?.click();
    });

    expect(onCompleteScratch).toHaveBeenCalledWith('SCRATCH15', 40);
    const applyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Aplicar cupón en mi bolsa')
    );
    expect(applyBtn).toBeDefined();

    act(() => {
      applyBtn?.click();
    });
    expect(onApplyCoupon).toHaveBeenCalledWith('SCRATCH15');
  });

  it('SellerPublish3DStage ofrece respaldo accesible en entornos sin WebGL y SellerPublishModal integra Estudio 3D con resumen en vivo', async () => {
    expect(resolveModelAssetUrl('seller-pedestal')).toMatch(/models\/seller-pedestal\.glb$/);

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root?.render(
        React.createElement(SellerPublish3DStage, {
          frontImageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
          rearImageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
          activeViewId: 'rear',
          depthMap: null,
          finishKind: 'Mate',
          dominantColor: '#C84B28',
          categoryColor: '#1A1816',
          productName: 'Pieza de Prueba 3D',
          catalogRestMode: false,
          fallback2d: React.createElement('div', null, 'Respaldo 2D Estudio'),
        })
      );
    });

    expect(host.textContent).toContain('Respaldo 2D Estudio');

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(SellerPublishModal, {
            isOpen: true,
            onPublished: vi.fn(),
            onClose: vi.fn(),
          })
        )
      );
    });

    expect(host.textContent).toContain('Estudio 3D · Previsualización');
    expect(host.textContent).toContain('Publicar nueva pieza');

    const nextBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continuar a Nombre y Precio')
    );
    await act(async () => {
      nextBtn?.click();
    });

    expect(host.textContent).toContain('Estudio 3D + 5 vistas');
  });
});
