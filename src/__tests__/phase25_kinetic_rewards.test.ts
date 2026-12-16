import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));
import { GamificationHubModal } from '../components/GamificationHubModal';
import { KineticRewardButton } from '../components/ui/KineticRewardButton';
import { haptics } from '../utils/haptics';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 25: Botones Cinéticos y Pestañas de Centro de Recompensas', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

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

  it('KineticRewardButton renderiza bisel físico 3px, min-h-[44px] y dispara haptics.tap() al pulsar', async () => {
    const tapSpy = vi.spyOn(haptics, 'tap').mockImplementation(() => {});
    const onClick = vi.fn();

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
            React.createElement(
              KineticRewardButton,
              { variant: 'terracotta', readyPulse: true, onClick },
              'Girar Ruleta'
            )
          )
        )
      );
    });

    const btn = host.querySelector('button');
    expect(btn).not.toBeNull();
    expect(btn?.className).toContain('border-b-[3px]');
    expect(btn?.className).toContain('min-h-[44px]');
    expect(btn?.textContent).toContain('Girar Ruleta');

    await act(async () => {
      btn?.click();
    });

    expect(tapSpy).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('GamificationHubModal muestra estados Listo / ✓ Hoy en pestañas y permite canjear cupones', async () => {
    const onApplyCoupon = vi.fn();
    const onClose = vi.fn();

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
              points: 180,
              streakCount: 3,
              hasCheckedInToday: true,
              hasScratchedToday: false,
              lastScratchPrize: null,
              hasPlayedFlashToday: false,
              hasSpunWheelToday: false,
              lastWheelPrize: null,
              cartSubtotal: 200000,
              unlockedCoupons: ['WECOM30'],
              activeCouponCode: null,
              onClose,
              onClaimCheckIn: () => ({
                ok: true,
                earnedPoints: 10,
                unlockedCoupon: null,
                newStreak: 3,
              }),
              onCompleteScratch: vi.fn(),
              onFinishFlashGame: vi.fn(),
              onApplyCoupon,
            })
          )
        )
      );
    });

    expect(host.textContent).toContain('Listo');
    expect(host.textContent).toContain('✓ Hoy');

    const prizesTab = Array.from(host.querySelectorAll('[role="tab"]')).find((el) =>
      el.textContent?.includes('Mis Premios')
    ) as HTMLButtonElement | undefined;
    expect(prizesTab).toBeDefined();

    await act(async () => {
      prizesTab?.click();
    });

    const applyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Aplicar en mi bolsa ahora')
    );
    expect(applyBtn).toBeDefined();

    await act(async () => {
      applyBtn?.click();
    });

    expect(onApplyCoupon).toHaveBeenCalledWith('WECOM30');
    expect(host.textContent).toContain('Cupón Aplicado ✓');
  });
});
