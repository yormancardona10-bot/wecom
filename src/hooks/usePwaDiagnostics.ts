import { useCallback, useEffect, useState } from 'react';
import { tabSyncBus } from '../utils/tabSyncBus';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface StorageEstimateInfo {
  usageBytes: number | null;
  quotaBytes: number | null;
}

export interface UsePwaInstallReturn {
  isOnline: boolean;
  isInstalled: boolean;
  isIosSafari: boolean;
  canInstall: boolean;
  swStatus: 'unsupported' | 'pending' | 'active' | 'error';
  swScope: string | null;
  isPersisted: boolean | null;
  storage: StorageEstimateInfo;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  requestPersistence: () => Promise<boolean>;
  clearSwCaches: () => Promise<number>;
  refreshDiagnostics: () => Promise<void>;
}

/**
 * Inspecciona el único Service Worker gestionado por `virtual:pwa-register` (Workbox),
 * evita registros duplicados y monitorea cuota + persistencia de IndexedDB.
 */
export function usePwaInstall(): UsePwaInstallReturn {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as { standalone?: boolean }).standalone)
    );
  });
  const [swStatus, setSwStatus] = useState<UsePwaInstallReturn['swStatus']>(
    'pending'
  );
  const [swScope, setSwScope] = useState<string | null>(null);
  const [isPersisted, setIsPersisted] = useState<boolean | null>(null);
  const [storage, setStorage] = useState<StorageEstimateInfo>({
    usageBytes: null,
    quotaBytes: null,
  });

  const isIosSafari = (() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    return isIos && isSafari;
  })();

  const refreshDiagnostics = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (typeof navigator.storage.estimate === 'function') {
        try {
          const est = await navigator.storage.estimate();
          setStorage({
            usageBytes: typeof est.usage === 'number' ? est.usage : null,
            quotaBytes: typeof est.quota === 'number' ? est.quota : null,
          });
        } catch {
          // Ignorar en entornos sin StorageManager
        }
      }
      if (typeof navigator.storage.persisted === 'function') {
        try {
          const persisted = await navigator.storage.persisted();
          setIsPersisted(persisted);
        } catch {
          // Ignorar
        }
      }
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          setSwScope(reg.scope);
          setSwStatus(
            reg.active
              ? 'active'
              : reg.installing || reg.waiting
                ? 'pending'
                : 'pending'
          );
        } else {
          setSwStatus('pending');
        }
      } catch {
        setSwStatus('error');
      }
    } else {
      setSwStatus('unsupported');
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    refreshDiagnostics();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [refreshDiagnostics]);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  const requestPersistence = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.persist !== 'function'
    ) {
      return false;
    }
    try {
      const granted = await navigator.storage.persist();
      setIsPersisted(granted);
      return granted;
    } catch {
      return false;
    }
  }, []);

  const clearSwCaches = useCallback(async () => {
    if (typeof caches === 'undefined') return 0;
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    tabSyncBus.emit('CACHE_UPDATED', { meta: { clearedCount: keys.length } });
    await refreshDiagnostics();
    return keys.length;
  }, [refreshDiagnostics]);

  return {
    isOnline,
    isInstalled,
    isIosSafari,
    canInstall: Boolean(deferredPrompt),
    swStatus,
    swScope,
    isPersisted,
    storage,
    promptInstall,
    requestPersistence,
    clearSwCaches,
    refreshDiagnostics,
  };
}
