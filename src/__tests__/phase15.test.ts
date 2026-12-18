import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

import { CouponCatchGame } from '../components/CouponCatchGame';
import { DailyStreakWidget } from '../components/DailyStreakWidget';
import { EditorialWheel } from '../components/EditorialWheel';
import { GamificationHubModal } from '../components/GamificationHubModal';
import { MysteryBoxModal } from '../components/MysteryBoxModal';
import { ScratchCardModal } from '../components/ScratchCardModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 15: Ecosistema de Juegos Editorial, Didáctico y Táctil', () => {
  let host: HTMLDivElement | null = null;
  let originalMatchMedia: typeof window.matchMedia | undefined;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    originalMatchMedia = window.matchMedia;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (host) {
      host.remove();
      host = null;
    }
    if (originalMatchMedia) {
      window.matchMedia = originalMatchMedia;
    }
    vi.restoreAllMocks();
  });

  it('GamificationHubModal muestra rango, SFX, 5 pestañas 1px, reglas didácticas, Mis Premios con mínimo COP y cierra con Escape', () => {
    const root = createRoot(host!);
    const onClose = vi.fn();
    const onApplyCoupon = vi.fn();

    act(() => {
      root.render(
        React.createElement(GamificationHubModal, {
          isOpen: true,
          points: 240,
          streakCount: 2,
          hasCheckedInToday: false,
          hasScratchedToday: false,
          lastScratchPrize: null,
          hasPlayedFlashToday: false,
          hasSpunWheelToday: false,
          cartSubtotal: 45000,
          unlockedCoupons: ['WECOM30', 'VELOZA20'],
          activeCouponCode: null,
          onClose,
          onClaimCheckIn: () => ({
            ok: true,
            earnedPoints: 15,
            unlockedCoupon: null,
            newStreak: 2,
          }),
          onCompleteScratch: vi.fn(),
          onFinishFlashGame: vi.fn(),
          onApplyCoupon,
        })
      );
    });

    const dialog = host!.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(host!.querySelector('[data-lenis-prevent]')).not.toBeNull();
    expect(host!.textContent).toContain('Curador Editorial');
    expect(host!.textContent).toContain('240 pts');
    expect(host!.textContent).toContain('SFX');

    const tabs = Array.from(host!.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(5);
    expect(tabs[0]?.textContent).toContain('Gira & Gana');
    expect(tabs[1]?.textContent).toContain('Atrapa Cupones 3D');
    expect(tabs[2]?.textContent).toContain('Raspa y Gana 3D');
    expect(tabs[3]?.textContent).toContain('Racha 7 Días');
    expect(tabs[4]?.textContent).toContain('Mis Premios');

    // Reglas desplegables
    const rulesBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cómo funciona')
    );
    expect(rulesBtn).toBeDefined();
    act(() => {
      rulesBtn?.click();
    });
    expect(host!.textContent).toContain('Tienes 1 giro gratuito cada día');

    // Cambiar a Mis Premios y comprobar mínimo COP contra cartSubtotal = $45.000
    act(() => {
      (tabs[4] as HTMLButtonElement).click();
    });
    expect(host!.textContent).toContain('WECOM30');
    expect(host!.textContent).toContain('Te faltan $15.000 en tu bolsa');
    expect(host!.textContent).toContain('Sin monto mínimo · listo para usar');

    const applyBtns = Array.from(host!.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Aplicar en mi bolsa ahora')
    );
    expect(applyBtns.length).toBeGreaterThanOrEqual(2);
    act(() => {
      applyBtns[1].click();
    });
    expect(onApplyCoupon).toHaveBeenCalledWith('VELOZA20');
    expect(onClose).toHaveBeenCalled();

    // Cierre por tecla Escape
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    act(() => {
      root.unmount();
    });
  });

  it('EditorialWheel respeta prefers-reduced-motion, entrega premio y muestra cuenta regresiva cuando ya giró hoy', () => {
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

    const root = createRoot(host!);
    const onCompleteSpin = vi.fn();

    act(() => {
      root.render(
        React.createElement(EditorialWheel, {
          hasSpunToday: false,
          lastWheelPrize: null,
          onCompleteSpin,
          onApplyCoupon: vi.fn(),
          onOpenMyPrizes: vi.fn(),
          onNavigateAlternativeGame: vi.fn(),
        })
      );
    });

    const spinBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Girar Ruleta Gratis')
    );
    expect(spinBtn).toBeDefined();

    act(() => {
      spinBtn?.click();
    });
    expect(onCompleteSpin).toHaveBeenCalledTimes(1);
    expect(host!.textContent).toContain('Premio revelado');

    // Estado bloqueado diario con cuenta regresiva
    act(() => {
      root.render(
        React.createElement(EditorialWheel, {
          hasSpunToday: true,
          lastWheelPrize: 'WECOM30',
          onCompleteSpin,
          onApplyCoupon: vi.fn(),
          onOpenMyPrizes: vi.fn(),
          onNavigateAlternativeGame: vi.fn(),
        })
      );
    });
    expect(host!.textContent).toContain('Próximo giro gratis en');
    expect(host!.textContent).toContain('Jugar Atrapa Cupones');

    act(() => {
      root.unmount();
    });
  });

  it('CouponCatchGame muestra leyenda de 3 ítems, cuenta regresiva y tablero con HUD + controles táctiles', () => {
    const root = createRoot(host!);

    act(() => {
      root.render(
        React.createElement(CouponCatchGame, {
          hasPlayedToday: false,
          bestScore: 90,
          onFinishGame: vi.fn(),
          onApplyCoupon: vi.fn(),
        })
      );
    });

    expect(host!.textContent).toContain('Ticket Dorado');
    expect(host!.textContent).toContain('Destello Relámpago');
    expect(host!.textContent).toContain('Caja Dañada');
    expect(host!.textContent).toContain('Récord: 90 pts');

    const startBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Empezar partida (25s)')
    );
    expect(startBtn).toBeDefined();

    act(() => {
      startBtn?.click();
    });
    expect(host!.textContent).toContain('Prepárate para atrapar');

    // Avanzar cuenta regresiva 3 · 2 · 1 · ¡YA!
    act(() => {
      vi.advanceTimersByTime(2600);
    });

    expect(host!.textContent).toContain('Tiempo restante');
    expect(host!.textContent).toContain('Puntos actuales');
    expect(host!.textContent).toContain('Multiplicador');
    expect(
      host!.querySelector('button[aria-label="Mover canasta a la izquierda"]')
    ).not.toBeNull();
    expect(
      host!.querySelector('button[aria-label="Mover canasta a la derecha"]')
    ).not.toBeNull();

    act(() => {
      root.unmount();
    });
  });

  it('ScratchCardModal incluye canvas real y botón accesible "Revelar sin raspar"', () => {
    const root = createRoot(host!);
    const onCompleteScratch = vi.fn();
    const onApplyCoupon = vi.fn();

    act(() => {
      root.render(
        React.createElement(ScratchCardModal, {
          hasScratchedToday: false,
          lastScratchPrize: 'SCRATCH15',
          onCompleteScratch,
          onApplyCoupon,
        })
      );
    });

    expect(host!.querySelector('canvas')).not.toBeNull();
    const revealBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Revelar sin raspar')
    );
    expect(revealBtn).toBeDefined();

    act(() => {
      revealBtn?.click();
    });

    expect(onCompleteScratch).toHaveBeenCalledWith('SCRATCH15', 40);
    expect(host!.textContent).toContain('Premio Revelado (+40 pts)');
    expect(host!.textContent).toContain('Aplicar cupón en mi bolsa');

    act(() => {
      root.unmount();
    });
  });

  it('DailyStreakWidget renderiza ruta de 7 días y MysteryBoxModal abre en 3 toques con rareza Edición Dorada', () => {
    const root = createRoot(host!);
    const onClaimCheckIn = vi.fn(() => ({
      ok: true,
      earnedPoints: 10,
      unlockedCoupon: null,
      newStreak: 1,
    }));

    act(() => {
      root.render(
        React.createElement(DailyStreakWidget, {
          streakCount: 1,
          points: 120,
          hasCheckedInToday: false,
          onClaimCheckIn,
          onApplyCoupon: vi.fn(),
        })
      );
    });

    expect(host!.textContent).toContain('Día 1');
    expect(host!.textContent).toContain('Envío Gratis');
    expect(host!.textContent).toContain('Día 7');

    const claimBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reclamar recompensa de hoy')
    );
    act(() => {
      claimBtn?.click();
    });
    expect(onClaimCheckIn).toHaveBeenCalledTimes(1);

    // MysteryBoxModal: 3 toques rompen el sello
    const onClaimBox = vi.fn();
    const onApplyCoupon = vi.fn();
    const onClose = vi.fn();

    act(() => {
      root.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(MysteryBoxModal, {
            isOpen: true,
            alreadyClaimed: false,
            claimedGiftName: null,
            onClose,
            onClaimBox,
            onApplyCoupon,
          })
        )
      );
    });

    const boxBtn = host!.querySelector(
      'button[aria-label="Tocar para romper el sello de la Caja Misteriosa"]'
    ) as HTMLButtonElement | null;
    expect(boxBtn).not.toBeNull();
    expect(host!.textContent).toContain('Sello: 0/3 toques');

    act(() => {
      boxBtn?.click();
      boxBtn?.click();
      boxBtn?.click();
    });

    act(() => {
      vi.advanceTimersByTime(900);
    });

    expect(onClaimBox).toHaveBeenCalledTimes(1);
    expect(host!.textContent).toContain('Rareza: Edición Dorada');

    const applyVipBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Aplicar en mi bolsa')
    );
    act(() => {
      applyVipBtn?.click();
    });
    expect(onApplyCoupon).toHaveBeenCalledWith('MYSTERY35');

    act(() => {
      root.unmount();
    });
  });
});
