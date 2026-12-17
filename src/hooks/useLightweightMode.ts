import { useCallback, useEffect, useState } from 'react';

export const LIGHTWEIGHT_MODE_STORAGE_KEY = 'wecom_lightweight_2d_v1';
const LIGHTWEIGHT_MODE_EVENT = 'wecom:lightweight-mode-change';

export function readLightweightMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(LIGHTWEIGHT_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeLightweightMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIGHTWEIGHT_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  window.dispatchEvent(
    new CustomEvent<boolean>(LIGHTWEIGHT_MODE_EVENT, { detail: enabled }),
  );
}

export function useLightweightMode() {
  const [isLightweight2D, setIsLightweight2D] = useState<boolean>(() => readLightweightMode());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustomEvent = (event: Event) => {
      const custom = event as CustomEvent<boolean>;
      if (typeof custom.detail === 'boolean') {
        setIsLightweight2D(custom.detail);
      } else {
        setIsLightweight2D(readLightweightMode());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === LIGHTWEIGHT_MODE_STORAGE_KEY) {
        setIsLightweight2D(event.newValue === '1');
      }
    };

    window.addEventListener(LIGHTWEIGHT_MODE_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(LIGHTWEIGHT_MODE_EVENT, handleCustomEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setLightweight2D = useCallback((next: boolean) => {
    setIsLightweight2D(next);
    writeLightweightMode(next);
  }, []);

  const toggleLightweight2D = useCallback(() => {
    const next = !readLightweightMode();
    setIsLightweight2D(next);
    writeLightweightMode(next);
    return next;
  }, []);

  return {
    isLightweight2D,
    setLightweight2D,
    toggleLightweight2D,
  };
}
