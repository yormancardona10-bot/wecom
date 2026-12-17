import { useEffect, useState, type FormEvent } from 'react';
import {
  Clock,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { VALLE_ABURRA_MUNICIPALITIES } from '../db/wecomDb';
import type {
  AuthActionResult,
  RegisterCustomerInput,
  RegisterMerchantInput,
} from '../hooks/useAuthSession';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  AburraMunicipality,
  AuthSession,
  CategoryId,
  UserRole,
} from '../types/store';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { ActionButton } from './ui/ActionButton';
import { GeometricBrandMark } from './ui/GeometricBrandMark';

export interface AuthPortalModalProps {
  isOpen: boolean;
  session: AuthSession | null;
  loading: boolean;
  initialRole?: UserRole;
  onClose: () => void;
  onLoginWithEmail: (
    email: string,
    password: string,
    expectedRole?: UserRole
  ) => Promise<AuthActionResult>;
  onRegisterCustomer: (
    input: RegisterCustomerInput
  ) => Promise<AuthActionResult>;
  onRegisterMerchant: (
    input: RegisterMerchantInput
  ) => Promise<AuthActionResult>;
  onLoginAsDemo: (role: UserRole) => Promise<AuthActionResult>;
  onLogout: () => void;
  onAuthSuccess?: (session: AuthSession) => void;
}

const INPUT_CLASS =
  'w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] text-sm text-[#1A1816] placeholder:text-[#57534E] focus:outline-none focus:border-[#1A1816] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#C84B28]/20 transition-colors';

const LABEL_CLASS =
  'block text-[11px] font-mono uppercase tracking-[0.12em] text-[#57534E] mb-1';

export function AuthPortalModal({
  isOpen,
  session,
  loading,
  initialRole = 'cliente',
  onClose,
  onLoginWithEmail,
  onRegisterCustomer,
  onRegisterMerchant,
  onLoginAsDemo,
  onLogout,
  onAuthSuccess,
}: AuthPortalModalProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Campos compartidos
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+57 ');
  const [city, setCity] = useState<AburraMunicipality>('Medellín');
  const [neighborhood, setNeighborhood] = useState('');

  // Campos exclusivos de Comerciante
  const [storeName, setStoreName] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId>('tech-core');
  const [address, setAddress] = useState('');
  const [dispatchHours, setDispatchHours] = useState(
    'Lun–Sáb 9:00 a.m. – 6:30 p.m. · Despacho 24h'
  );

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setRole(initialRole);
  }, [isOpen, initialRole]);

  if (!isOpen) return null;

  const completeAndClose = (nextSession: AuthSession) => {
    soundFx.playReward();
    haptics.success();
    onAuthSuccess?.(nextSession);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === 'login') {
      const res = await onLoginWithEmail(email, password, role);
      if (!res.ok || !res.session) {
        setErrorMsg(res.error ?? 'No se pudo iniciar sesión.');
        haptics.tick();
        return;
      }
      completeAndClose(res.session);
      return;
    }

    if (role === 'cliente') {
      const res = await onRegisterCustomer({
        fullName,
        email,
        password,
        phone,
        city,
        neighborhood,
      });
      if (!res.ok || !res.session) {
        setErrorMsg(res.error ?? 'No se pudo crear tu cuenta de comprador.');
        haptics.tick();
        return;
      }
      completeAndClose(res.session);
      return;
    }

    const res = await onRegisterMerchant({
      fullName,
      email,
      password,
      storeName,
      categoryId,
      city,
      neighborhood,
      address,
      whatsapp: phone,
      dispatchHours,
    });
    if (!res.ok || !res.session) {
      setErrorMsg(res.error ?? 'No se pudo registrar tu comercio.');
      haptics.tick();
      return;
    }
    completeAndClose(res.session);
  };

  const handleDemoAccess = async (targetRole: UserRole) => {
    setErrorMsg(null);
    haptics.tap();
    const res = await onLoginAsDemo(targetRole);
    if (!res.ok || !res.session) {
      setErrorMsg(res.error ?? 'No se pudo iniciar la sesión demo.');
      return;
    }
    completeAndClose(res.session);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-portal-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90dvh] bg-[#FFFFFF] text-[#1A1816] border border-[#E6E6E2] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Cabecera Editorial con Isotipo Poligonal M */}
        <header className="px-5 sm:px-7 py-4 border-b border-[#E6E6E2] bg-[#FFFFFF] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <GeometricBrandMark variant="M" size={40} />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#045743]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VALLE DE ABURRÁ · CUSTODIA ESCROW</span>
              </div>
              <h2
                id="auth-portal-title"
                className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1816] leading-tight mt-0.5"
              >
                Portal de Acceso WECOM
              </h2>
            </div>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar portal de acceso"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
          {/* Estado de sesión activa si el usuario ya ingresó */}
          {session && (
            <div className="p-3.5 rounded-2xl bg-white border border-[#045743]/30 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#045743]">
                  {session.role === 'comerciante' ? (
                    <Store className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <User className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  Sesión activa ·{' '}
                  {session.role === 'comerciante' ? 'Comerciante' : 'Comprador'}
                </span>
                <p className="text-sm font-bold text-[#1A1816] truncate mt-0.5">
                  {session.fullName}
                  {session.storeName ? ` · ${session.storeName}` : ''}
                </p>
                <p className="text-xs text-[#57534E] truncate">
                  {session.email} · {session.city}
                </p>
              </div>

              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  haptics.tick();
                  onLogout();
                }}
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </ActionButton>
            </div>
          )}

          {/* Conmutador superior: Soy Comprador / Soy Comerciante */}
          <div
            role="tablist"
            aria-label="Tipo de perfil"
            className="grid grid-cols-2 p-1 rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'cliente'}
              onClick={() => {
                haptics.tick();
                setRole('cliente');
                setErrorMsg(null);
              }}
              className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                role === 'cliente'
                  ? 'bg-[#1A1816] text-white shadow-xs'
                  : 'text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Soy Comprador</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={role === 'comerciante'}
              onClick={() => {
                haptics.tick();
                setRole('comerciante');
                setErrorMsg(null);
              }}
              className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                role === 'comerciante'
                  ? 'bg-[#1A1816] text-white shadow-xs'
                  : 'text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Soy Comerciante</span>
            </button>
          </div>

          {/* Sub-pestañas: Ingresar / Crear cuenta */}
          <div className="flex items-center border-b border-[#1C1917]/12 gap-4">
            <button
              type="button"
              onClick={() => {
                haptics.tick();
                setMode('login');
                setErrorMsg(null);
              }}
              className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'login'
                  ? 'border-[#C84B28] text-[#1A1816]'
                  : 'border-transparent text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ingresar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.tick();
                setMode('register');
                setErrorMsg(null);
              }}
              className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'register'
                  ? 'border-[#C84B28] text-[#1A1816]'
                  : 'border-transparent text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Crear cuenta</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#9E1B32]/10 border border-[#9E1B32]/25 text-xs font-semibold text-[#9E1B32]"
            >
              {errorMsg}
            </div>
          )}

          {/* Formulario dinámico */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-fullname" className={LABEL_CLASS}>
                  {role === 'comerciante'
                    ? 'Nombre del responsable'
                    : 'Nombre completo'}
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={
                    role === 'comerciante'
                      ? 'Ej. Juliana Gómez'
                      : 'Ej. Santiago Morales'
                  }
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-email" className={LABEL_CLASS}>
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    role === 'comerciante'
                      ? 'tienda@tumarca.co'
                      : 'nombre@correo.com'
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="auth-password" className={LABEL_CLASS}>
                  Contraseña
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {mode === 'register' && role === 'comerciante' && (
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-3">
                <p className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#045743]">
                  Datos de tu comercio en el Valle de Aburrá
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-store-name" className={LABEL_CLASS}>
                      Nombre comercial
                    </label>
                    <input
                      id="auth-store-name"
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="Ej. Taller Laureles Studio"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-category" className={LABEL_CLASS}>
                      Categoría principal
                    </label>
                    <select
                      id="auth-category"
                      value={categoryId}
                      onChange={(e) =>
                        setCategoryId(e.target.value as CategoryId)
                      }
                      className={INPUT_CLASS}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.number} · {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-city" className={LABEL_CLASS}>
                      Municipio (Valle de Aburrá)
                    </label>
                    <select
                      id="auth-city"
                      value={city}
                      onChange={(e) =>
                        setCity(e.target.value as AburraMunicipality)
                      }
                      className={INPUT_CLASS}
                    >
                      {VALLE_ABURRA_MUNICIPALITIES.map((mun) => (
                        <option key={mun} value={mun}>
                          {mun}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="auth-neighborhood" className={LABEL_CLASS}>
                      Barrio / Sector
                    </label>
                    <input
                      id="auth-neighborhood"
                      type="text"
                      required
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Ej. El Poblado, Laureles, Jardines"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-address" className={LABEL_CLASS}>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      Dirección del local o taller
                    </span>
                  </label>
                  <input
                    id="auth-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ej. Cra. 43A # 14-28, Local 202"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-whatsapp" className={LABEL_CLASS}>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" aria-hidden="true" />
                        WhatsApp comercial (+57)
                      </span>
                    </label>
                    <input
                      id="auth-whatsapp"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+57 310 555 0199"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-dispatch" className={LABEL_CLASS}>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Horario y despacho
                      </span>
                    </label>
                    <input
                      id="auth-dispatch"
                      type="text"
                      required
                      value={dispatchHours}
                      onChange={(e) => setDispatchHours(e.target.value)}
                      placeholder="Lun–Sáb 9am–6pm · 24h"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            )}

            {mode === 'register' && role === 'cliente' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="auth-buyer-phone" className={LABEL_CLASS}>
                    WhatsApp (+57)
                  </label>
                  <input
                    id="auth-buyer-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+57 300 000 0000"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="auth-buyer-city" className={LABEL_CLASS}>
                    Municipio
                  </label>
                  <select
                    id="auth-buyer-city"
                    value={city}
                    onChange={(e) =>
                      setCity(e.target.value as AburraMunicipality)
                    }
                    className={INPUT_CLASS}
                  >
                    {VALLE_ABURRA_MUNICIPALITIES.map((mun) => (
                      <option key={mun} value={mun}>
                        {mun}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="auth-buyer-neighborhood"
                    className={LABEL_CLASS}
                  >
                    Barrio
                  </label>
                  <input
                    id="auth-buyer-neighborhood"
                    type="text"
                    required
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Ej. Laureles"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            )}

            {/* Único CTA primario del modal */}
            <ActionButton
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={loading}
              disabled={loading}
            >
              {mode === 'login'
                ? `Ingresar como ${role === 'comerciante' ? 'Comerciante' : 'Comprador'}`
                : role === 'comerciante'
                  ? 'Crear cuenta y abrir tienda'
                  : 'Crear cuenta de Comprador'}
            </ActionButton>
          </form>

          {/* Acceso instantáneo en 1 clic */}
          <div className="pt-4 border-t border-[#1C1917]/12 space-y-2.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#57534E] text-center">
              Acceso instantáneo en 1 clic (Demo local)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                fullWidth
                disabled={loading}
                onClick={() => void handleDemoAccess('cliente')}
              >
                <User className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                <span>Entrar como Comprador Demo</span>
              </ActionButton>

              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                fullWidth
                disabled={loading}
                onClick={() => void handleDemoAccess('comerciante')}
              >
                <Store
                  className="w-3.5 h-3.5 text-[#045743]"
                  aria-hidden="true"
                />
                <span>Entrar como Comercio Demo</span>
              </ActionButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
