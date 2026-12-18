import { useState, type FormEvent } from 'react';
import { ShieldCheck, Store, User, X } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import type { UseAuthSessionReturn } from '../hooks/useAuthSession';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { AntioquiaMunicipality, AuthRole } from '../types/store';
import { haptics } from '../utils/haptics';
import { sanitizePlainText } from '../utils/securitySanitizer';
import { ActionButton } from './ui/ActionButton';
import { pushEditorialToast } from './ui/EditorialToast';
import { GeometricBrandMark } from './ui/GeometricBrandMark';

interface AuthPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess?: (role: AuthRole, storeId?: string) => void;
  auth: UseAuthSessionReturn;
}

const ANTIOQUIA_MUNICIPALITIES: AntioquiaMunicipality[] = [
  'Medellín',
  'Itagüí',
  'Envigado',
  'Sabaneta',
  'Bello',
];

const DISPATCH_OPTIONS = [
  'Despacho mismo día (2–4 h)',
  'Entrega en 24 h Valle de Aburrá',
  'Recogida en local + envío 24–48 h',
];

export function AuthPortalModal({
  isOpen,
  onClose,
  onAuthSuccess,
  auth,
}: AuthPortalModalProps) {
  const [role, setRole] = useState<AuthRole>('customer');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Campos compartidos / comprador
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Medellín');

  // Campos comerciante (14)
  const [storeName, setStoreName] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]?.id ?? 'tech-core');
  const [municipality, setMunicipality] =
    useState<AntioquiaMunicipality>('Medellín');
  const [neighborhood, setNeighborhood] = useState('');
  const [whatsapp, setWhatsapp] = useState('+57 300 ');
  const [dispatchPromise, setDispatchPromise] = useState(DISPATCH_OPTIONS[0]);

  useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const handleDemoLogin = async (demoType: 'cliente' | 'comerciante') => {
    setBusy(true);
    setErrorMsg('');
    try {
      haptics.tap();
      await auth.loginAsDemo(demoType);
      pushEditorialToast({
        title:
          demoType === 'comerciante'
            ? 'Sesión de Tienda Demo activa'
            : 'Bienvenido a WECOM',
        description:
          demoType === 'comerciante' ? 'Studio Medellín' : 'Comprador Demo',
        tone: 'success',
      });
      onAuthSuccess?.(
        demoType === 'comerciante' ? 'merchant' : 'customer',
        demoType === 'comerciante' ? 'studio-medellin' : undefined
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No fue posible iniciar sesión demo.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);

    try {
      const safeName = sanitizePlainText(name, 80);
      const safeEmail = sanitizePlainText(email, 120);
      const safeCity = sanitizePlainText(city, 60) || 'Medellín';
      const safeStoreName = sanitizePlainText(storeName, 80);
      const safeNeighborhood = sanitizePlainText(neighborhood, 80);
      const safeWhatsapp =
        sanitizePlainText(whatsapp, 32) || '+57 300 000 0000';

      if (mode === 'login') {
        if (!safeEmail) {
          setErrorMsg('Ingresa tu correo electrónico.');
          setBusy(false);
          return;
        }
        await auth.loginWithEmail(safeEmail, password);
        pushEditorialToast({
          title: 'Sesión iniciada',
          description: safeEmail,
          tone: 'success',
        });
        onAuthSuccess?.(role);
        onClose();
        return;
      }

      if (!safeName || !safeEmail) {
        setErrorMsg('Completa tu nombre y correo electrónico.');
        setBusy(false);
        return;
      }

      if (role === 'customer') {
        await auth.registerCustomer({
          name: safeName,
          email: safeEmail,
          city: safeCity,
        });
        pushEditorialToast({
          title: 'Cuenta de comprador creada',
          description: `${safeName} · ${safeCity}`,
          tone: 'success',
        });
        onAuthSuccess?.('customer');
        onClose();
        return;
      }

      if (!safeStoreName || !safeNeighborhood) {
        setErrorMsg(
          'Ingresa el nombre del comercio y el barrio en el Valle de Aburrá.'
        );
        setBusy(false);
        return;
      }

      await auth.registerMerchant({
        name: safeName,
        email: safeEmail,
        storeName: safeStoreName,
        category,
        municipality,
        neighborhood: safeNeighborhood,
        whatsapp: safeWhatsapp,
        dispatchPromise,
      });

      pushEditorialToast({
        title: 'Tienda registrada en WECOM',
        description: `${safeStoreName} · ${municipality}`,
        tone: 'success',
      });
      onAuthSuccess?.('merchant');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al procesar tu solicitud.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-portal-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#E5E7EB] rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6 text-[#111827]"
      >
        {/* Cabecera con isotipo facetado M */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1C1917]/12 pb-4">
          <div className="flex items-center gap-3.5">
            <GeometricBrandMark variant="M" size={44} />
            <div className="space-y-0.5">
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#045743] font-bold">
                Acceso Dual · Valle de Aburrá
              </p>
              <h2
                id="auth-portal-title"
                className="font-serif text-2xl tracking-tight text-[#1A1816]"
              >
                {auth.isAuthenticated ? 'Tu Cuenta WECOM' : 'Portal WECOM'}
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
        </div>

        {/* Estado si ya hay sesión activa */}
        {auth.isAuthenticated && auth.session && (
          <div className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#1A1816]">
                {auth.session.name}
              </p>
              <p className="text-xs text-[#57534E]">
                {auth.session.email} ·{' '}
                {auth.isMerchant ? 'Comerciante Verificado' : 'Comprador'}
              </p>
            </div>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                auth.logout();
                pushEditorialToast({
                  title: 'Sesión cerrada',
                  description: 'Puedes ingresar con otra cuenta cuando quieras.',
                  tone: 'info',
                });
              }}
            >
              Cerrar sesión
            </ActionButton>
          </div>
        )}

        {/* Selector de rol */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB]">
          <button
            type="button"
            onClick={() => {
              setRole('customer');
              setErrorMsg('');
            }}
            className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              role === 'customer'
                ? 'bg-[#111827] text-[#FFFFFF]'
                : 'text-[#111827] hover:bg-white'
            }`}
          >
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Soy Comprador</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('merchant');
              setErrorMsg('');
            }}
            className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              role === 'merchant'
                ? 'bg-[#045743] text-[#FFFFFF]'
                : 'text-[#111827] hover:bg-white'
            }`}
          >
            <Store className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Soy Comerciante</span>
          </button>
        </div>

        {/* Pestañas Ingresar / Crear cuenta */}
        <div className="flex items-center gap-4 border-b border-[#1C1917]/12">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              mode === 'login'
                ? 'border-[#C84B28] text-[#1A1816]'
                : 'border-transparent text-[#57534E] hover:text-[#1A1816]'
            }`}
          >
            Ingresar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              mode === 'register'
                ? 'border-[#C84B28] text-[#1A1816]'
                : 'border-transparent text-[#57534E] hover:text-[#1A1816]'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#57534E]">
                  Nombre completo
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Laura Gómez"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] text-sm text-[#111827] focus:outline-none focus:border-[#045743]"
                />
              </label>

              {role === 'customer' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#525252]">
                    Ciudad
                  </span>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Medellín"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] text-sm text-[#111827] focus:outline-none focus:border-[#045743]"
                  />
                </label>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#525252]">
                Correo electrónico
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.co"
                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] text-sm text-[#111827] focus:outline-none focus:border-[#045743]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#525252]">
                Contraseña
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] text-sm text-[#111827] focus:outline-none focus:border-[#045743]"
              />
            </label>
          </div>

          {/* Campos extra Registro Comerciante (14) */}
          {mode === 'register' && role === 'merchant' && (
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-[#F7F7F7] space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#045743] font-bold">
                Datos del Comercio · Valle de Aburrá
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#57534E]">
                    Nombre del comercio
                  </span>
                  <input
                    type="text"
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="Ej. Taller Provenza"
                    className="w-full px-3 py-2 rounded-lg border border-[#1C1917]/15 bg-white text-sm text-[#1A1816] focus:outline-none focus:border-[#045743]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#57534E]">
                    Categoría principal
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1C1917]/15 bg-white text-sm text-[#1A1816] focus:outline-none focus:border-[#045743]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#57534E]">
                    Municipio (Antioquia)
                  </span>
                  <select
                    value={municipality}
                    onChange={(e) =>
                      setMunicipality(e.target.value as AntioquiaMunicipality)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#1C1917]/15 bg-white text-sm text-[#1A1816] focus:outline-none focus:border-[#045743]"
                  >
                    {ANTIOQUIA_MUNICIPALITIES.map((mun) => (
                      <option key={mun} value={mun}>
                        {mun}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#57534E]">
                    Barrio / Dirección
                  </span>
                  <input
                    type="text"
                    required
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Ej. El Poblado · Cra 35 #8A"
                    className="w-full px-3 py-2 rounded-lg border border-[#1C1917]/15 bg-white text-sm text-[#1A1816] focus:outline-none focus:border-[#045743]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#57534E]">
                    WhatsApp (+57)
                  </span>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+57 300 412 8890"
                    className="w-full px-3 py-2 rounded-lg border border-[#1C1917]/15 bg-white text-sm text-[#1A1816] focus:outline-none focus:border-[#045743]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#57534E]">
                    Tiempo de despacho
                  </span>
                  <select
                    value={dispatchPromise}
                    onChange={(e) => setDispatchPromise(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1C1917]/15 bg-white text-sm text-[#1A1816] focus:outline-none focus:border-[#045743]"
                  >
                    {DISPATCH_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-medium text-[#C84B28] bg-[#C84B28]/10 border border-[#C84B28]/25 rounded-lg px-3 py-2"
            >
              {errorMsg}
            </p>
          )}

          <ActionButton
            type="submit"
            variant="primary"
            size="md"
            loading={busy}
            className="w-full justify-center"
          >
            {mode === 'login'
              ? 'Ingresar a WECOM'
              : role === 'merchant'
                ? 'Crear tienda y acceder'
                : 'Crear cuenta de comprador'}
          </ActionButton>
        </form>

        {/* Accesos demo 1 clic */}
        <div className="pt-4 border-t border-[#1C1917]/12 space-y-2.5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#57534E] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
            <span>Acceso rápido de demostración</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ActionButton
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void handleDemoLogin('cliente')}
              className="justify-center"
            >
              [ Entrar como Comprador Demo ]
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void handleDemoLogin('comerciante')}
              className="justify-center"
            >
              [ Entrar como Tienda Demo ]
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
