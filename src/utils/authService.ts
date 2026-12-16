import { CATEGORIES } from '../data/catalog';
import {
  DEMO_BUYER_EMAIL,
  DEMO_MERCHANT_EMAIL,
  ensureMarketplaceSeeded,
  hashLocalPassword,
  slugifyStoreName,
  wecomDb,
} from '../db/wecomDb';
import type {
  AuthActionResult,
  RegisterCustomerInput,
  RegisterMerchantInput,
} from '../hooks/useAuthSession';
import { persistAuthSession } from '../hooks/useAuthSession';
import type {
  AuthSession,
  DbStoreRecord,
  DbUserRecord,
  UserRole,
} from '../types/store';

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function formatColombianPhone(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+57')) return cleaned;
  const digits = cleaned.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('57') && digits.length >= 12) {
    return `+${digits.slice(0, 2)} ${digits.slice(2)}`;
  }
  return `+57 ${digits}`;
}

function buildSessionFromUser(
  user: DbUserRecord,
  store?: DbStoreRecord | null
): AuthSession {
  return {
    userId: user.id,
    role: user.role,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    neighborhood: user.neighborhood,
    storeId: user.storeId ?? store?.id,
    storeName: store?.name,
    loggedInAt: Date.now(),
  };
}

export async function loginUserWithEmail(
  emailRaw: string,
  passwordRaw: string,
  expectedRole?: UserRole
): Promise<AuthActionResult> {
  const email = normalizeEmail(emailRaw);
  const password = passwordRaw.trim();

  if (!isValidEmail(email)) {
    return { ok: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: 'La contraseña debe tener al menos 6 caracteres.',
    };
  }

  await ensureMarketplaceSeeded();
  const user = await wecomDb.users.where('email').equals(email).first();
  if (!user) {
    return {
      ok: false,
      error:
        'No encontramos una cuenta con ese correo. Puedes crearla en "Crear cuenta" o usar el acceso demo.',
    };
  }

  const enteredHash = await hashLocalPassword(password);
  if (enteredHash !== user.passwordHash) {
    return {
      ok: false,
      error: 'La contraseña no coincide. Verifica tus datos e intenta de nuevo.',
    };
  }

  if (expectedRole && user.role !== expectedRole) {
    const roleLabel =
      user.role === 'comerciante' ? 'Comerciante' : 'Comprador';
    return {
      ok: false,
      error: `Esta cuenta está registrada como ${roleLabel}. Cambia el conmutador superior para ingresar.`,
    };
  }

  const store = user.storeId
    ? await wecomDb.stores.get(user.storeId)
    : undefined;
  const session = buildSessionFromUser(user, store);
  persistAuthSession(session);
  return { ok: true, session, user, store };
}

export async function registerCustomerAccount(
  input: RegisterCustomerInput
): Promise<AuthActionResult> {
  const fullName = input.fullName.trim();
  const email = normalizeEmail(input.email);
  const password = input.password.trim();
  const phone = formatColombianPhone(input.phone);
  const city = input.city.trim() || 'Medellín';
  const neighborhood = input.neighborhood.trim() || 'Centro';

  if (fullName.length < 3) {
    return {
      ok: false,
      error: 'Escribe tu nombre completo (mínimo 3 caracteres).',
    };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: 'La contraseña debe tener al menos 6 caracteres.',
    };
  }
  if (!phone) {
    return { ok: false, error: 'Ingresa un número de contacto WhatsApp (+57).' };
  }

  await ensureMarketplaceSeeded();
  const existing = await wecomDb.users.where('email').equals(email).first();
  if (existing) {
    return {
      ok: false,
      error: 'Ya existe una cuenta registrada con ese correo electrónico.',
    };
  }

  const now = Date.now();
  const passwordHash = await hashLocalPassword(password);
  const newUser: DbUserRecord = {
    id: `usr-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'cliente',
    fullName,
    email,
    phone,
    city,
    neighborhood,
    passwordHash,
    createdAt: now,
  };

  await wecomDb.users.put(newUser);
  const session = buildSessionFromUser(newUser);
  persistAuthSession(session);
  return { ok: true, session, user: newUser };
}

export async function registerMerchantAccount(
  input: RegisterMerchantInput
): Promise<AuthActionResult> {
  const fullName = input.fullName.trim();
  const email = normalizeEmail(input.email);
  const password = input.password.trim();
  const storeName = input.storeName.trim();
  const city = input.city.trim() || 'Medellín';
  const neighborhood = input.neighborhood.trim();
  const address = input.address.trim();
  const whatsapp = formatColombianPhone(input.whatsapp);
  const dispatchHours =
    input.dispatchHours.trim() || 'Lun–Sáb 9:00 a.m. – 6:30 p.m. · Despacho 24h';

  if (fullName.length < 3) {
    return {
      ok: false,
      error: 'Escribe el nombre completo del responsable del comercio.',
    };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: 'La contraseña debe tener al menos 6 caracteres.',
    };
  }
  if (storeName.length < 2) {
    return { ok: false, error: 'Ingresa el nombre comercial de tu tienda.' };
  }
  if (neighborhood.length < 2 || address.length < 4) {
    return {
      ok: false,
      error: 'Indica el barrio y la dirección de tu tienda o taller.',
    };
  }
  if (!whatsapp) {
    return {
      ok: false,
      error: 'Ingresa un número de WhatsApp comercial (+57).',
    };
  }

  await ensureMarketplaceSeeded();
  const existing = await wecomDb.users.where('email').equals(email).first();
  if (existing) {
    return {
      ok: false,
      error: 'Ya existe una cuenta registrada con ese correo electrónico.',
    };
  }

  const now = Date.now();
  const suffix = `${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const userId = `mrc-${suffix}`;
  const storeId = `store-${slugifyStoreName(storeName)}-${now.toString(36).slice(-4)}`;
  const passwordHash = await hashLocalPassword(password);
  const matchedCategory =
    CATEGORIES.find((c) => c.id === input.categoryId) ?? CATEGORIES[0];

  const newUser: DbUserRecord = {
    id: userId,
    role: 'comerciante',
    fullName,
    email,
    phone: whatsapp,
    city,
    neighborhood,
    passwordHash,
    storeId,
    createdAt: now,
  };

  const newStore: DbStoreRecord = {
    id: storeId,
    ownerUserId: userId,
    slug: slugifyStoreName(storeName),
    name: storeName,
    description:
      input.description?.trim() ||
      `${storeName} · Comercio curado de ${matchedCategory.name} en ${neighborhood}, ${city}.`,
    categoryId: matchedCategory.id,
    city,
    neighborhood,
    address,
    whatsapp,
    bannerAccent: matchedCategory.accentColor,
    rating: 5.0,
    verified: false,
    dispatchHours,
    createdAt: now,
  };

  await wecomDb.transaction('rw', wecomDb.users, wecomDb.stores, async () => {
    await wecomDb.users.put(newUser);
    await wecomDb.stores.put(newStore);
  });

  const session = buildSessionFromUser(newUser, newStore);
  persistAuthSession(session);
  return { ok: true, session, user: newUser, store: newStore };
}

export async function loginAsDemoAccount(
  role: UserRole
): Promise<AuthActionResult> {
  await ensureMarketplaceSeeded();
  const targetEmail =
    role === 'comerciante' ? DEMO_MERCHANT_EMAIL : DEMO_BUYER_EMAIL;
  const user = await wecomDb.users.where('email').equals(targetEmail).first();
  if (!user) {
    return {
      ok: false,
      error: 'No se pudo inicializar la cuenta demo en la base local.',
    };
  }
  const store = user.storeId
    ? await wecomDb.stores.get(user.storeId)
    : undefined;
  const session = buildSessionFromUser(user, store);
  persistAuthSession(session);
  return { ok: true, session, user, store };
}
