import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

let forceScene3DThrow = false;
vi.mock('../components/games3d/Scene3DContainer', () => ({
  usePrefersReducedMotion: () => false,
  disposeThreeSceneResources: vi.fn(),
  Scene3DContainer: ({
    overlay,
    children,
  }: {
    overlay?: React.ReactNode;
    children?: React.ReactNode;
  }) => {
    if (forceScene3DThrow) {
      throw new Error('WebGL context lost');
    }
    return React.createElement(
      'div',
      { 'data-testid': 'mock-scene3d-container' },
      overlay,
      React.createElement('div', { 'data-testid': 'mock-scene3d-canvas' }, typeof children === 'string' ? children : null)
    );
  },
}));

import { COUPONS } from '../data/catalog';
import {
  clampAnisotropy,
  createWheelSliceTexture,
  resolveWheelTextureResolution,
} from '../components/games3d/textTexture';
import {
  SpinWheel3D,
  WHEEL_SEGMENTS,
  resolveSegmentIndexFromWheelAngle,
} from '../components/games3d/SpinWheel3D';
import {
  BASKET_MOUTH_Y,
  MAGNET_CONFIG,
  MAGNET_RADIUS,
  PLAYABLE_WIDTH,
  computeMagnetPullVelocity,
  computeNextMagnetState,
} from '../components/games3d/CouponCatch3D';
import { ScratchCard3D } from '../components/games3d/ScratchCard3D';
import { DailyStreakWidget } from '../components/DailyStreakWidget';
import { GamificationHubModal } from '../components/GamificationHubModal';
import { normalizeCouponCode } from '../hooks/useGamificationStore';
import { sanitizePlainText } from '../utils/securitySanitizer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 38 · Pulido Integral: Ruleta 3D, Imán Balanceado, Mis Premios y Responsive Móvil', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(async () => {
    forceScene3DThrow = false;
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

  it('textTexture resuelve 2048px en desktop (>= 640px), 1024px en móvil (< 640px) y aniso <= 8', () => {
    expect(resolveWheelTextureResolution(1280)).toBe(2048);
    expect(resolveWheelTextureResolution(640)).toBe(2048);
    expect(resolveWheelTextureResolution(390)).toBe(1024);

    expect(clampAnisotropy(16)).toBe(8);
    expect(clampAnisotropy(4)).toBe(4);
    expect(clampAnisotropy(0)).toBe(1);

    const tex = createWheelSliceTexture(
      {
        topText: '25% OFF',
        subtitleText: 'MÍN. $60.000',
        icon: 'tag',
        textColor: '#FFFFFF',
      },
      { size: 2048, maxAnisotropy: 16 }
    );
    expect(tex.anisotropy).toBe(8);
    expect(tex.generateMipmaps).toBe(true);
    tex.dispose();
  });

  it('WHEEL_SEGMENTS suma 100%, coincide con COUPONS en catalog.ts y mantiene exactitud angular', () => {
    expect(WHEEL_SEGMENTS).toHaveLength(8);
    const totalProb = WHEEL_SEGMENTS.reduce((sum, s) => sum + s.probabilityPct, 0);
    expect(totalProb).toBeCloseTo(100, 5);

    for (const seg of WHEEL_SEGMENTS) {
      if (seg.couponCode) {
        const catalogDef = COUPONS[seg.couponCode];
        expect(catalogDef).toBeDefined();
        expect(seg.minOrderCop).toBe(catalogDef.minOrder);
      }
    }

    const step = (Math.PI * 2) / WHEEL_SEGMENTS.length;
    for (let idx = 0; idx < WHEEL_SEGMENTS.length; idx++) {
      // Ángulo objetivo exacto cuando el gajo idx queda bajo la aguja superior
      expect(resolveSegmentIndexFromWheelAngle(-idx * step)).toBe(idx);
      expect(resolveSegmentIndexFromWheelAngle(-idx * step - Math.PI * 8)).toBe(idx);
      expect(resolveSegmentIndexFromWheelAngle(-idx * step + Math.PI * 4)).toBe(idx);
    }
  });

  it('SpinWheel3D muestra indicador en vivo "Bajo la aguja", panel desplegable móvil y boleto ganador con Ver en Mis Premios', async () => {
    const onOpenMyPrizes = vi.fn();
    const onApplyCoupon = vi.fn();
    const onCompleteSpin = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(SpinWheel3D, {
              hasSpunToday: false,
              lastWheelPrize: null,
              onCompleteSpin,
              onApplyCoupon,
              onOpenMyPrizes,
            })
          )
        )
      );
    });

    expect(host.textContent).toContain('Bajo la aguja:');
    expect(host.textContent).toContain('Premios posibles (8)');

    const toggleBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Premios posibles (8)')
    );
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');

    await act(async () => {
      toggleBtn?.click();
    });

    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('true');

    // Estado posterior al giro diario con botón Ver en Mis Premios
    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(SpinWheel3D, {
              hasSpunToday: true,
              lastWheelPrize: '25% OFF · WECOM25',
              onCompleteSpin,
              onApplyCoupon,
              onOpenMyPrizes,
            })
          )
        )
      );
    });

    const prizesBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ver en Mis Premios')
    );
    expect(prizesBtn).toBeDefined();

    await act(async () => {
      prizesBtn?.click();
    });

    expect(onOpenMyPrizes).toHaveBeenCalledTimes(1);
  });

  it('ModuleErrorBoundary aísla fallos WebGL en escenarios 3D sin tumbar la UI', async () => {
    forceScene3DThrow = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(ScratchCard3D, {
              hasScratchedToday: false,
              lastScratchPrize: null,
              onCompleteScratch: vi.fn(),
              onApplyCoupon: vi.fn(),
            })
          )
        )
      );
    });

    expect(host.textContent).toContain('Recuperación Segura · WECOM');
    expect(host.textContent).toContain('Reintentar');
    expect(host.textContent).toContain('Revelar sin raspar');
  });

  it('MAGNET_CONFIG aplica nerf táctico: radio ~19%, aceleración graduada, tope de velocidad, no rescate debajo de la boca y extensión acotada', () => {
    expect(MAGNET_CONFIG).toEqual({
      durationSec: 4.2,
      cooldownSec: 12.0,
      maxPerRound: 2,
      radiusFractionOfWidth: 0.19,
      minPullAccel: 1.8,
      maxPullAccel: 5.2,
      maxPullSpeed: 4.4,
      stackExtendMaxSec: 1.5,
      verticalAllowanceBelow: 0.1,
    });
    expect(MAGNET_RADIUS).toBeCloseTo(PLAYABLE_WIDTH * 0.19, 4);

    // 1. Fuera de radio -> sin atracción
    const far = computeMagnetPullVelocity({
      itemX: MAGNET_RADIUS + 0.3,
      itemY: BASKET_MOUTH_Y + 0.4,
      bagX: 0,
      curVx: 0.2,
      curVy: -1.5,
      dt: 0.016,
    });
    expect(far.attracted).toBe(false);
    expect(far.vx).toBe(0.2);

    // 2. Debajo de la boca más allá de verticalAllowanceBelow (0.1) -> no rescata
    const belowMouth = computeMagnetPullVelocity({
      itemX: 0.15,
      itemY: BASKET_MOUTH_Y - 0.15,
      bagX: 0,
      curVx: 0,
      curVy: -2.0,
      dt: 0.016,
    });
    expect(belowMouth.attracted).toBe(false);

    // 3. Cerca atrae más fuerte que en el borde exterior
    const outerPull = computeMagnetPullVelocity({
      itemX: MAGNET_RADIUS * 0.85,
      itemY: BASKET_MOUTH_Y,
      bagX: 0,
      curVx: 0,
      curVy: -1.0,
      dt: 0.016,
    });
    const innerPull = computeMagnetPullVelocity({
      itemX: MAGNET_RADIUS * 0.2,
      itemY: BASKET_MOUTH_Y,
      bagX: 0,
      curVx: 0,
      curVy: -1.0,
      dt: 0.016,
    });
    expect(outerPull.attracted).toBe(true);
    expect(innerPull.attracted).toBe(true);
    expect(Math.abs(innerPull.vx)).toBeGreaterThan(Math.abs(outerPull.vx));

    // 4. Tope estricto maxPullSpeed (4.4)
    const capped = computeMagnetPullVelocity({
      itemX: 0.25,
      itemY: BASKET_MOUTH_Y,
      bagX: 0,
      curVx: -6.0,
      curVy: -1.0,
      dt: 0.05,
    });
    expect(Math.abs(capped.vx)).toBeLessThanOrEqual(MAGNET_CONFIG.maxPullSpeed + 1e-6);

    // 5. Extensión de pila acotada a 1.5s máx.
    const first = computeNextMagnetState({
      nowMs: 10000,
      currentUntilMs: 0,
      extendedSoFarMs: 0,
    });
    expect(first.addedMs).toBe(4200);
    expect(first.nextUntilMs).toBe(14200);

    const ext1 = computeNextMagnetState({
      nowMs: 11000,
      currentUntilMs: first.nextUntilMs,
      extendedSoFarMs: first.nextExtendedMs,
    });
    expect(ext1.addedMs).toBe(1500);
    expect(ext1.nextExtendedMs).toBe(1500);

    const ext2 = computeNextMagnetState({
      nowMs: 11500,
      currentUntilMs: ext1.nextUntilMs,
      extendedSoFarMs: ext1.nextExtendedMs,
    });
    expect(ext2.addedMs).toBe(0);
  });

  it('normalizeCouponCode y DailyStreakWidget sanitizan códigos y nombres de mascota, y GamificationHubModal elimina animate-pulse', async () => {
    expect(normalizeCouponCode('  wecom30\u0000\n ')).toBe('WECOM30');
    expect(sanitizePlainText('Max\u0007\u001F!', 16)).toBe('Max!');

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(GamificationHubModal, {
              isOpen: true,
              points: 240,
              streakCount: 4,
              hasCheckedInToday: false,
              hasScratchedToday: false,
              lastScratchPrize: null,
              hasPlayedFlashToday: false,
              hasSpunWheelToday: false,
              lastWheelPrize: null,
              cartSubtotal: 120000,
              unlockedCoupons: ['WECOM30'],
              activeCouponCode: null,
              onClose: vi.fn(),
              onClaimCheckIn: () => ({
                ok: true,
                earnedPoints: 20,
                unlockedCoupon: null,
                newStreak: 5,
              }),
              onCompleteScratch: vi.fn(),
              onFinishFlashGame: vi.fn(),
              onApplyCoupon: vi.fn(),
            })
          )
        )
      );
    });

    expect(host.innerHTML).not.toContain('animate-pulse');

    // Cambiar a pestaña Racha 7 Días y verificar input de mascota + botones táctiles
    const streakTab = Array.from(host.querySelectorAll('[role="tab"]')).find((el) =>
      el.textContent?.includes('Racha 7 Días')
    ) as HTMLButtonElement | undefined;
    expect(streakTab).toBeDefined();

    await act(async () => {
      streakTab?.click();
    });

    const petNameInput = host.querySelector(
      'input[aria-label="Nombre de tu mascota"]'
    ) as HTMLInputElement | null;
    expect(petNameInput).not.toBeNull();

    // DailyStreakWidget directo con ScratchCard3D fallback
    await act(async () => {
      root?.render(
        React.createElement(DailyStreakWidget, {
          streakCount: 4,
          points: 240,
          hasCheckedInToday: false,
          onClaimCheckIn: () => ({
            ok: true,
            earnedPoints: 20,
            unlockedCoupon: null,
            newStreak: 5,
          }),
          onApplyCoupon: vi.fn(),
        })
      );
    });

    expect(host.textContent).toContain('Collar + dije latón');
  });
});
