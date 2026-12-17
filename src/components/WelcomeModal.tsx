import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { LayoutDashboard, MapPin, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
import { formatCOP } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { OrderEscrowTracker } from './OrderEscrowTracker';
import { PWAInstallButton } from './PWAInstallButton';
import { ActionButton } from './ui/ActionButton';

interface WelcomeModalProps {
  isOpen: boolean;
  userName: string;
  userCity: string;
  onClose: () => void;
  onUpdateProfile: (name: string, city: string) => void;
  onOpenDashboard: () => void;
}

export function WelcomeModal({
  isOpen,
  userName,
  userCity,
  onClose,
  onUpdateProfile,
  onOpenDashboard,
}: WelcomeModalProps) {
  const [nameInput, setNameInput] = useState(userName);
  const [cityInput, setCityInput] = useState(userCity);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showEscrow, setShowEscrow] = useState(false);

  useDialogA11y(isOpen, onClose);
  const latestDbOrder = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().first(),
    [],
    undefined
  );

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !cityInput.trim()) return;
    onUpdateProfile(nameInput.trim(), cityInput.trim());
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-wecom-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl text-[#1A1816] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-[#E6E6E2] shrink-0">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C84B28]">
              WECOM ID
            </p>
            <h2
              id="welcome-wecom-title"
              className="text-2xl font-semibold tracking-tight mt-0.5"
            >
              Bienvenido a WECOM
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        <div data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
              <span>Tu nombre</span>
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border border-[#E6E6E2] rounded-xl focus:outline-none focus:border-[#1A1816] focus:bg-[#FFFFFF]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
              <span>Ciudad de despacho</span>
            </label>
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border border-[#E6E6E2] rounded-xl focus:outline-none focus:border-[#1A1816] focus:bg-[#FFFFFF]"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <ActionButton type="submit" variant="secondary" size="sm">
              {savedNotice ? 'Perfil guardado' : 'Guardar perfil'}
            </ActionButton>
          </div>
        </form>

        {latestDbOrder && (
          <div className="p-3.5 bg-[#F8F9FA] rounded-xl border border-[#E6E6E2] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[#1E3528]" aria-hidden="true" />
                <span>Última orden confirmada</span>
              </p>
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => setShowEscrow((prev) => !prev)}
                className="text-[#1E3528] hover:text-[#1E3528] bg-[#E8F3ED]/70 hover:bg-[#E8F3ED] hover:no-underline"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showEscrow ? 'Ocultar Escrow' : 'Ver Escrow / PIN'}</span>
              </ActionButton>
            </div>
            <div className="flex justify-between text-xs text-[#57534E] tabular-nums">
              <span>{latestDbOrder.id}</span>
              <span className="font-semibold text-[#1C1917]">
                {formatCOP(latestDbOrder.totalCop)}
              </span>
            </div>
            {showEscrow && <OrderEscrowTracker order={latestDbOrder} />}
          </div>
        )}

        <div className="pt-4 border-t border-[#1C1917]/10 space-y-2.5">
          <ActionButton
            variant="primary"
            size="md"
            fullWidth
            onClick={() => {
              onClose();
              onOpenDashboard();
            }}
          >
            <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
            <span>Ir al Dashboard WECOM STORE</span>
          </ActionButton>

          <PWAInstallButton variant="menu-button" />
        </div>
        </div>
      </div>
    </div>
  );
}
