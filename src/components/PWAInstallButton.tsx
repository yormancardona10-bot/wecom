import { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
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
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Instalar WECOM en iOS"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FFFFFF] border border-[#E6E6E2] p-6 space-y-4 text-[#1A1816] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C84B28]">
                PWA · iPhone / iPad
              </span>
              <ActionButton
                variant="ghost"
                size="icon"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Cerrar instrucciones iOS"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            </div>
            <h3 className="text-lg font-bold">Instalar WECOM · OFICIAL</h3>
            <ol className="text-xs text-[#57534E] space-y-2 list-decimal pl-4">
              <li>
                Toca el botón{' '}
                <strong className="inline-flex items-center gap-1 text-[#1A1816]">
                  <Share className="w-3.5 h-3.5" aria-hidden="true" />
                  Compartir
                </strong>{' '}
                en la barra de Safari.
              </li>
              <li>
                Desliza hacia abajo y selecciona{' '}
                <strong className="text-[#1A1816]">Agregar a inicio</strong>.
              </li>
            </ol>
            <ActionButton
              variant="primary"
              fullWidth
              onClick={() => setShowIOSGuide(false)}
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
      className="fixed bottom-4 left-4 md:left-[72px] z-40 px-3.5 py-2 rounded-full bg-[#1A1816] text-white border border-white/15 shadow-lg flex items-center gap-2 text-[11px] font-mono"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FDBA74]" aria-hidden="true" />
      <span>Modo Offline · Catálogo en caché</span>
    </div>
  );
}
