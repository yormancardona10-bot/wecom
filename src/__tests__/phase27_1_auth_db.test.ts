import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPortalModal } from '../components/AuthPortalModal';
import {
  GeometricBrandMark,
  type GeometricBrandVariant,
} from '../components/ui/GeometricBrandMark';
import {
  DEMO_BUYER_EMAIL,
  DEMO_MERCHANT_EMAIL,
  VALLE_ABURRA_MUNICIPALITIES,
  ensureMarketplaceSeeded,
  wecomDb,
} from '../db/wecomDb';
import {
  AUTH_SESSION_STORAGE_KEY,
  loadStoredAuthSession,
  persistAuthSession,
} from '../hooks/useAuthSession';
import {
  loginAsDemoAccount,
  loginUserWithEmail,
  registerCustomerAccount,
  registerMerchantAccount,
} from '../utils/authService';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 27.1: Identidad Poligonal, Dexie Marketplace Dual y Portal de Acceso', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    window.localStorage.clear();
    await Promise.all([
      wecomDb.users.clear(),
      wecomDb.stores.clear(),
      wecomDb.promotions.clear(),
      wecomDb.conversations.clear(),
      wecomDb.messages.clear(),
    ]);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.restoreAllMocks();
  });

  it('GeometricBrandMark renderiza las 3 variantes poligonales (W, M, V) con facetas multicolor y sombra elíptica', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const variants: GeometricBrandVariant[] = ['W', 'M', 'V'];

    for (const variant of variants) {
      await act(async () => {
        root?.render(
          React.createElement(GeometricBrandMark, {
            variant,
            size: 40,
            showWordmark: true,
          })
        );
      });

      const wrapper = host.querySelector(
        `[data-testid="geometric-brand-mark-${variant}"]`
      );
      expect(wrapper).not.toBeNull();
      expect(wrapper?.getAttribute('data-variant')).toBe(variant);

      const svg = wrapper?.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.querySelector('ellipse')).not.toBeNull();

      const polygons = Array.from(svg?.querySelectorAll('polygon') ?? []);
      expect(polygons.length).toBeGreaterThanOrEqual(6);

      const fills = new Set(polygons.map((p) => p.getAttribute('fill')));
      expect(fills.has('#E11D48')).toBe(true);
      expect(fills.has('#84CC16')).toBe(true);
      expect(fills.has('#0284C7')).toBe(true);
      expect(fills.has('#F59E0B')).toBe(true);
      expect(fills.has('#1A1816')).toBe(true);
    }
  });

  it('Dexie mantiene las 5 tablas previas, habilita las 5 nuevas y siembra 4 tiendas del Valle de Aburrá + 2 cuentas demo', async () => {
    expect(wecomDb.verno).toBeGreaterThanOrEqual(4);

    const tableNames = wecomDb.tables.map((t) => t.name);
    for (const legacyTable of [
      'products',
      'orders',
      'events',
      'favorites',
      'searchLogs',
    ]) {
      expect(tableNames).toContain(legacyTable);
    }
    for (const marketplaceTable of [
      'users',
      'stores',
      'promotions',
      'conversations',
      'messages',
    ]) {
      expect(tableNames).toContain(marketplaceTable);
    }

    await ensureMarketplaceSeeded();

    const stores = await wecomDb.stores.toArray();
    expect(stores.length).toBeGreaterThanOrEqual(4);

    const locationBlob = stores
      .map((s) => `${s.city} ${s.neighborhood} ${s.address}`)
      .join(' | ');
    expect(locationBlob).toContain('El Poblado');
    expect(locationBlob).toContain('Laureles');
    expect(locationBlob).toContain('Envigado');
    expect(locationBlob).toContain('Itagüí');

    const demoBuyer = await wecomDb.users
      .where('email')
      .equals(DEMO_BUYER_EMAIL)
      .first();
    const demoMerchant = await wecomDb.users
      .where('email')
      .equals(DEMO_MERCHANT_EMAIL)
      .first();

    expect(demoBuyer?.role).toBe('cliente');
    expect(demoMerchant?.role).toBe('comerciante');
    expect(demoMerchant?.storeId).toBe('studio-medellin');
    expect(demoBuyer?.passwordHash).not.toBe('wecom-demo-comprador');
    expect(demoMerchant?.passwordHash).not.toBe('wecom-demo-comercio');
  });

  it('registerMerchantAccount crea atómicamente usuario comerciante y tienda vinculada en wecomDb sin exponer passwordHash en localStorage', async () => {
    const rawPass = 'Medellin2026!';
    const result = await registerMerchantAccount({
      fullName: 'Juliana Gómez',
      email: 'juliana@tallerenvigado.co',
      password: rawPass,
      storeName: 'Taller Jardines Craft',
      categoryId: 'botanic-lab',
      city: 'Envigado',
      neighborhood: 'Jardines',
      address: 'Calle 38 Sur # 43-12, Local 102',
      whatsapp: '3105559988',
      dispatchHours: 'Lun–Sáb 9:00 a.m. – 6:30 p.m. · Despacho 24h',
    });

    expect(result.ok).toBe(true);
    expect(result.user).toBeDefined();
    expect(result.store).toBeDefined();
    expect(result.session?.role).toBe('comerciante');
    expect(result.session?.storeId).toBe(result.store?.id);

    const storedUser = await wecomDb.users.get(result.user!.id);
    const storedStore = await wecomDb.stores.get(result.store!.id);

    expect(storedUser).toBeDefined();
    expect(storedStore).toBeDefined();
    expect(storedUser?.storeId).toBe(storedStore?.id);
    expect(storedStore?.ownerUserId).toBe(storedUser?.id);
    expect(storedStore?.city).toBe('Envigado');
    expect(storedStore?.whatsapp).toContain('+57');
    expect(storedUser?.passwordHash).not.toBe(rawPass);

    const rawLocalSession = window.localStorage.getItem(
      AUTH_SESSION_STORAGE_KEY
    );
    expect(rawLocalSession).not.toBeNull();
    expect(rawLocalSession).not.toContain(rawPass);
    expect(rawLocalSession).not.toContain('passwordHash');

    const hydratedSession = loadStoredAuthSession();
    expect(hydratedSession?.email).toBe('juliana@tallerenvigado.co');
    expect(hydratedSession?.storeName).toBe('Taller Jardines Craft');

    // Verificar re-login con el correo y contraseña recién creados
    persistAuthSession(null);
    const relogin = await loginUserWithEmail(
      'JULIANA@tallerenvigado.co',
      rawPass,
      'comerciante'
    );
    expect(relogin.ok).toBe(true);
    expect(relogin.session?.userId).toBe(storedUser?.id);
  });

  it('soporta acceso demo en 1 clic, registro de comprador y renderiza AuthPortalModal con selector dual y Valle de Aburrá', async () => {
    const demoBuyerRes = await loginAsDemoAccount('cliente');
    expect(demoBuyerRes.ok).toBe(true);
    expect(demoBuyerRes.session?.role).toBe('cliente');

    const demoMerchantRes = await loginAsDemoAccount('comerciante');
    expect(demoMerchantRes.ok).toBe(true);
    expect(demoMerchantRes.session?.role).toBe('comerciante');
    expect(demoMerchantRes.session?.storeId).toBe('studio-medellin');

    const buyerReg = await registerCustomerAccount({
      fullName: 'Santiago Morales',
      email: 'santiago@aburra.co',
      password: 'claveSegura2026',
      phone: '3001112233',
      city: 'Sabaneta',
      neighborhood: 'Aves María',
    });
    expect(buyerReg.ok).toBe(true);
    expect(buyerReg.session?.role).toBe('cliente');

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(AuthPortalModal, {
          isOpen: true,
          session: null,
          loading: false,
          onClose: vi.fn(),
          onLoginWithEmail: loginUserWithEmail,
          onRegisterCustomer: registerCustomerAccount,
          onRegisterMerchant: registerMerchantAccount,
          onLoginAsDemo: loginAsDemoAccount,
          onLogout: vi.fn(),
        })
      );
    });

    expect(
      host.querySelector('[data-testid="geometric-brand-mark-M"]')
    ).not.toBeNull();
    expect(host.textContent).toContain('Soy Comprador');
    expect(host.textContent).toContain('Soy Comerciante');
    expect(host.textContent).toContain('Entrar como Comprador Demo');
    expect(host.textContent).toContain('Entrar como Comercio Demo');

    // Cambiar a Soy Comerciante + Crear cuenta y verificar selector de municipios del Valle de Aburrá
    const merchantTab = Array.from(host.querySelectorAll('[role="tab"]')).find(
      (el) => el.textContent?.includes('Soy Comerciante')
    ) as HTMLButtonElement | undefined;
    const registerSubTab = Array.from(host.querySelectorAll('button')).find(
      (el) => el.textContent?.includes('Crear cuenta')
    ) as HTMLButtonElement | undefined;

    expect(merchantTab).toBeDefined();
    expect(registerSubTab).toBeDefined();

    await act(async () => {
      merchantTab?.click();
      registerSubTab?.click();
    });

    const citySelect = host.querySelector('#auth-city') as HTMLSelectElement | null;
    expect(citySelect).not.toBeNull();
    const options = Array.from(citySelect?.querySelectorAll('option') ?? []).map(
      (opt) => opt.value
    );
    expect(options).toEqual([...VALLE_ABURRA_MUNICIPALITIES]);
  });
});
