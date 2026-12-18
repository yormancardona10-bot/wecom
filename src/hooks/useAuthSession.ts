import { useCallback, useEffect, useState } from 'react';
import { wecomDb } from '../db/wecomDb';
import type { AuthUserRecord, StoreProfileRecord } from '../types/store';

const STORAGE_KEY = 'wecom_auth_session_v1';

export interface AuthSessionState {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'merchant';
  city: string;
  storeId?: string;
}

export interface UseAuthSessionReturn {
  session: AuthSessionState | null;
  isAuthenticated: boolean;
  isMerchant: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerCustomer: (data: {
    name: string;
    email: string;
    city: string;
  }) => Promise<void>;
  registerMerchant: (data: {
    name: string;
    email: string;
    storeName: string;
    category: string;
    municipality: string;
    neighborhood: string;
    whatsapp: string;
    dispatchPromise: string;
  }) => Promise<void>;
  loginAsDemo: (role: 'cliente' | 'comerciante') => Promise<void>;
  logout: () => void;
}

function toSessionState(user: AuthUserRecord): AuthSessionState {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    city: user.city,
    storeId: user.storeId,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'studio-medellin';
}

function loadSession(): AuthSessionState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as AuthSessionState;
  } catch {
    return null;
  }
}

export function useAuthSession(): UseAuthSessionReturn {
  const [session, setSession] = useState<AuthSessionState | null>(() =>
    loadSession()
  );

  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignorar errores de cuota de almacenamiento
    }
  }, [session]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      if (!e.newValue) {
        setSession(null);
        return;
      }
      try {
        setSession(JSON.parse(e.newValue) as AuthSessionState);
      } catch {
        setSession(null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const isAuthenticated = Boolean(session);
  const isMerchant = session?.role === 'merchant';

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const user = await wecomDb.users
        .where('email')
        .equals(email.toLowerCase())
        .first();
      if (!user) throw new Error('Usuario no encontrado');
      if (!password || password.trim().length === 0) {
        throw new Error('Contraseña requerida');
      }
      setSession(toSessionState(user));
    },
    []
  );

  const registerCustomer = useCallback(
    async ({ name, email, city }: { name: string; email: string; city: string }) => {
      const existing = await wecomDb.users
        .where('email')
        .equals(email.toLowerCase())
        .first();
      if (existing) throw new Error('El correo ya está registrado');
      const now = Date.now();
      const user: AuthUserRecord = {
        id: `customer-${slugify(name)}-${now}`,
        email: email.toLowerCase(),
        name,
        role: 'customer',
        city,
        createdAt: now,
      };
      await wecomDb.users.add(user);
      setSession(toSessionState(user));
    },
    []
  );

  const registerMerchant = useCallback(
    async ({
      name,
      email,
      storeName,
      category,
      municipality,
      neighborhood,
      whatsapp,
      dispatchPromise,
    }: {
      name: string;
      email: string;
      storeName: string;
      category: string;
      municipality: string;
      neighborhood: string;
      whatsapp: string;
      dispatchPromise: string;
    }) => {
      const existing = await wecomDb.users
        .where('email')
        .equals(email.toLowerCase())
        .first();
      if (existing) throw new Error('El correo ya está registrado');
      const now = Date.now();
      const storeId = slugify(storeName);
      const user: AuthUserRecord = {
        id: `merchant-${slugify(name)}-${now}`,
        email: email.toLowerCase(),
        name,
        role: 'merchant',
        city: municipality,
        storeId,
        createdAt: now,
      };
      const store: StoreProfileRecord = {
        id: storeId as StoreProfileRecord['id'],
        name: storeName,
        description: category,
        municipality,
        neighborhood,
        whatsapp,
        schedule: 'Lun–Sáb 9:00 a.m. – 7:00 p.m.',
        dispatchPromise,
        updatedAt: now,
      };
      await wecomDb.users.add(user);
      await wecomDb.stores.add(store);
      setSession(toSessionState(user));
    },
    []
  );

  const loginAsDemo = useCallback(
    async (role: 'cliente' | 'comerciante') => {
      if (role === 'cliente') {
        let user = await wecomDb.users
          .where('email')
          .equals('cliente@wecom.demo')
          .first();
        if (!user) {
          const now = Date.now();
          user = {
            id: 'demo-cliente',
            email: 'cliente@wecom.demo',
            name: 'Cliente Demo',
            role: 'customer',
            city: 'Medellín',
            createdAt: now,
          };
          await wecomDb.users.add(user);
        }
        setSession(toSessionState(user));
        return;
      }

      let user = await wecomDb.users
        .where('email')
        .equals('comerciante@wecom.demo')
        .first();
      if (!user) {
        const now = Date.now();
        user = {
          id: 'demo-comerciante',
          email: 'comerciante@wecom.demo',
          name: 'Comerciante Demo',
          role: 'merchant',
          city: 'Medellín',
          storeId: 'studio-medellin',
          createdAt: now,
        };
        await wecomDb.users.add(user);
        const existingStore = await wecomDb.stores.get('studio-medellin');
        if (!existingStore) {
          await wecomDb.stores.add({
            id: 'studio-medellin',
            name: 'Studio Medellín',
            description: 'Taller curado demo',
            municipality: 'Medellín',
            neighborhood: 'El Poblado · Provenza',
            whatsapp: '+57 300 412 8890',
            schedule: 'Lun–Sáb 9:30 a.m. – 7:00 p.m.',
            dispatchPromise: 'Despacho mismo día en Valle de Aburrá (2–4 h)',
            updatedAt: now,
          });
        }
      }
      setSession(toSessionState(user));
    },
    []
  );

  const logout = useCallback(() => {
    setSession(null);
  }, []);

  return {
    session,
    isAuthenticated,
    isMerchant,
    loginWithEmail,
    registerCustomer,
    registerMerchant,
    loginAsDemo,
    logout,
  };
}
