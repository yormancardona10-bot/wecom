import { soundFx } from './soundFx';

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function triggerVibration(pattern: number[]): void {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) {
    return;
  }
  if (isReducedMotionPreferred()) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignorar navegadores que bloqueen vibración sin gesto directo
  }
}

export const haptics = {
  tap: (): void => {
    triggerVibration([8]);
    soundFx.playTick();
  },
  success: (): void => {
    triggerVibration([12, 30, 18]);
    soundFx.playDrop();
  },
  reward: (): void => {
    triggerVibration([15, 25, 15, 25, 30]);
    soundFx.playReward();
  },
  tick: (): void => {
    triggerVibration([5]);
    soundFx.playTick();
  },
};
