import { useCallback, useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { haptics } from '../utils/haptics';
import { ActionButton } from './ui/ActionButton';

interface PWAInstallButtonProps {
  variant?: 'rail-icon' | 'menu-button';
}

export function PWAInstallButton({
  variant = 'menu-button',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const closeIOSGuide = useCallback(() => setShowIOSGuide(false), []);

  useDialogA11y(showIOSGuide, closeIOSGuide);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    haptics.tap();
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'rail-icon' ? (
        <ActionButton
          variant="ghost"
          size="icon"
          onClick={handleClick}
          aria-label="Instalar App WECOM"
          title="Instalar App WECOM"
        >
          <Download className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
        </ActionButton>
      ) : (
        <ActionButton
          variant="secondary"
          size="sm"
          fullWidth
          onClick={handleClick}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Instalar App</span>
        </ActionButton>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Instalar WECOM en iOS"
          onClick={closeIOSGuide}
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E5E7EB] p-6 space-y-4 text-[#111827] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C84B28]">
                PWA · iPhone / iPad
              </span>
              <ActionButton
                variant="ghost"
                size="icon"
                onClick={closeIOSGuide}
                aria-label="Cerrar instrucciones iOS"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            </div>
            <h3 className="text-lg font-bold text-[#111827]">
              Instalar WECOM · Veloza
            </h3>
            <ol className="text-xs text-[#525252] space-y-2.5 list-decimal pl-4 marker:font-semibold marker:text-[#045743]">
              <li>
                Toca el botón{' '}
                <strong className="inline-flex items-center gap-1 text-[#111827]">
                  <Share className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                  Compartir
                </strong>{' '}
                en la barra de Safari.
              </li>
              <li>
                Elige{' '}
                <strong className="text-[#111827]">
                  Agregar a pantalla de inicio
                </strong>
                .
              </li>
              <li>
                Toca{' '}
                <strong className="text-[#111827]">Agregar</strong> para usar
                WECOM a pantalla completa con soporte offline.
              </li>
            </ol>
            <ActionButton
              variant="primary"
              fullWidth
              onClick={closeIOSGuide}
            >
              Entendido
            </ActionButton>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineStatusBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 md:left-[72px] z-40 px-3.5 py-2 rounded-full bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] shadow-lg flex items-center gap-2 text-[11px] font-mono"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
      <span>
        Sin conexión · El catálogo local sigue disponible offline
      </span>
    </div>
  );
}
