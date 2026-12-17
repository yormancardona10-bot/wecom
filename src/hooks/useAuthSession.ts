import { useCallback, useState } from 'react';
import type {
  AburraMunicipality,
  AuthSession,
  CategoryId,
  DbStoreRecord,
  DbUserRecord,
  UserRole,
} from '../types/store';

export const AUTH_SESSION_STORAGE_KEY = 'wecom_auth_session_v1';

export interface AuthActionResult {
  ok: boolean;
  session?: AuthSession;
  user?: DbUserRecord;
  store?: DbStoreRecord;
  error?: string;
}

export interface RegisterCustomerInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  neighborhood: string;
}

export interface RegisterMerchantInput {
  fullName: string;
  email: string;
  password: string;
  storeName: string;
  categoryId: CategoryId;
  city: AburraMunicipality | string;
  neighborhood: string;
  address: string;
  whatsapp: string;
  dispatchHours: string;
  description?: string;
}

export function loadStoredAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.userId !== 'string' ||
      (parsed.role !== 'cliente' && parsed.role !== 'comerciante') ||
      typeof parsed.fullName !== 'string' ||
      typeof parsed.email !== 'string'
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      role: parsed.role,
      fullName: parsed.fullName,
      email: parsed.email,
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      city: typeof parsed.city === 'string' ? parsed.city : 'Medellín',
      neighborhood:
        typeof parsed.neighborhood === 'string' ? parsed.neighborhood : '',
      storeId: typeof parsed.storeId === 'string' ? parsed.storeId : undefined,
      storeName:
        typeof parsed.storeName === 'string' ? parsed.storeName : undefined,
      loggedInAt:
        typeof parsed.loggedInAt === 'number' ? parsed.loggedInAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function persistAuthSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        AUTH_SESSION_STORAGE_KEY,
        JSON.stringify(session)
      );
    }
  } catch {
    // Ignorar límites de cuota de localStorage
  }
}

export function useAuthSession() {
  const [session, setSession] = useState<AuthSession | null>(
    loadStoredAuthSession
  );
  const [loading, setLoading] = useState(false);

  const loginWithEmail = useCallback(
    async (
      email: string,
      password: string,
      expectedRole?: UserRole
    ): Promise<AuthActionResult> => {
      setLoading(true);
      try {
        const { loginUserWithEmail } = await import('../utils/authService');
        const res = await loginUserWithEmail(email, password, expectedRole);
        if (res.ok && res.session) {
          setSession(res.session);
        }
        return res;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const registerCustomer = useCallback(
    async (input: RegisterCustomerInput): Promise<AuthActionResult> => {
      setLoading(true);
      try {
        const { registerCustomerAccount } = await import(
          '../utils/authService'
        );
        const res = await registerCustomerAccount(input);
        if (res.ok && res.session) {
          setSession(res.session);
        }
        return res;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const registerMerchant = useCallback(
    async (input: RegisterMerchantInput): Promise<AuthActionResult> => {
      setLoading(true);
      try {
        const { registerMerchantAccount } = await import(
          '../utils/authService'
        );
        const res = await registerMerchantAccount(input);
        if (res.ok && res.session) {
          setSession(res.session);
        }
        return res;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loginAsDemo = useCallback(
    async (role: UserRole): Promise<AuthActionResult> => {
      setLoading(true);
      try {
        const { loginAsDemoAccount } = await import('../utils/authService');
        const res = await loginAsDemoAccount(role);
        if (res.ok && res.session) {
          setSession(res.session);
        }
        return res;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const logout = useCallback(() => {
    persistAuthSession(null);
    setSession(null);
  }, []);

  return {
    session,
    loading,
    isAuthenticated: session !== null,
    isMerchant: session?.role === 'comerciante',
    loginWithEmail,
    registerCustomer,
    registerMerchant,
    loginAsDemo,
    logout,
  };
}
