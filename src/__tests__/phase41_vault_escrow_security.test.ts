import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerOrdersView } from '../components/CustomerOrdersView';
import { MerchantWorkspaceView } from '../components/MerchantWorkspaceView';
import { MerchantOrdersBoard } from '../components/merchant/MerchantOrdersBoard';
import { MerchantStoreProfileForm } from '../components/merchant/MerchantStoreProfileForm';
import { exportOrdersCsv } from '../components/merchant/MerchantReportsView';
import { VaultBackupPanel } from '../components/VaultBackupPanel';
import { clearEditorialToasts, getEditorialToastQueueSnapshot } from '../components/ui/EditorialToast';
import {
  updateOrderEscrowStatus,
  verifyAndReleaseEscrow,
  wecomDb,
  type DbOrderRecord,
} from '../db/wecomDb';
import { exportWecomVault, getDbTableCounts } from '../utils/dbBackup';
import { tabSyncBus } from '../utils/tabSyncBus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const EXPECTED_TABLES = [
  'products',
  'events',
  'orders',
  'searchLogs',
  'favorites',
  'stores',
  'promotions',
  'conversations',
  'messages',
  'users',
] as const;

function makeOrder(overrides: Partial<DbOrderRecord> = {}): DbOrderRecord {
  const now = Date.now();
  return {
    id: 'WCM-41-TEST',
    items: [
      {
        productName: 'Lámpara Halo',
        variantLabel: 'Única',
        quantity: 1,
        unitPriceCop: 89000,
      },
    ],
    subtotalCop: 89000,
    discountCop: 0,
    totalCop: 89000,
    couponCode: null,
    paymentMethod: 'contraentrega',
    customerCity: 'Medellín',
    createdAt: now,
    displayDate: '18/12/2026',
    escrowStatus: 'HELD_IN_ESCROW',
    deliveryPin: '123456',
    escrowUpdatedAt: now,
    escrowHistory: [
      {
        status: 'HELD_IN_ESCROW',
        label: 'Pago retenido en custodia Escrow WECOM',
        timestamp: now,
      },
    ],
    officialStoreId: 'studio-medellin',
    ...overrides,
  };
}

function setNativeValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string
): void {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

function findButtonByText(
  container: ParentNode,
  text: string
): HTMLButtonElement | null {
  return (
    Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text)
    ) ?? null
  );
}

describe('Fase 41 · Bóveda Cifrada, Sincronía Escrow Multi-Pestaña y Sanitización OWASP', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;
  let originalMatchMedia: typeof window.matchMedia;

  function renderWithMotion(element: React.ReactElement): void {
    root?.render(
      React.createElement(
        LazyMotion,
        { features: domAnimation },
        React.createElement(
          MotionConfig,
          { reducedMotion: 'user' },
          element
        )
      )
    );
  }

  async function waitFor(
    assertion: () => void,
    timeoutMs: number = 2000
  ): Promise<void> {
    const startedAt = Date.now();
    let lastError: unknown;
    while (Date.now() - startedAt < timeoutMs) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      try {
        assertion();
        return;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('waitFor agotó el tiempo de espera');
  }

  beforeEach(async () => {
    originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    window.localStorage.clear();
    clearEditorialToasts();
    await Promise.all(wecomDb.tables.map((table) => table.clear()));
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
    clearEditorialToasts();
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it('Prueba 1 · VaultBackupPanel lista las 10 tablas, exige contraseña mínima y restaura en 2 pasos (replace / merge) emitiendo VAULT_RESTORED', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      renderWithMotion(React.createElement(VaultBackupPanel));
    });

    await waitFor(() => {
      for (const table of EXPECTED_TABLES) {
        expect(host!.textContent).toContain(table);
      }
    });

    const counts = await getDbTableCounts();
    expect(Object.keys(counts).sort()).toEqual([...EXPECTED_TABLES].sort());

    // Contraseña menor a 4 caracteres -> alerta visible sin exportar
    const passInput = host.querySelector(
      'input[aria-label="Contraseña de cifrado de bóveda"]'
    ) as HTMLInputElement | null;
    expect(passInput).not.toBeNull();

    await act(async () => {
      setNativeValue(passInput!, 'abc');
    });

    const exportEncryptedBtn = findButtonByText(
      host,
      'Exportar bóveda cifrada (AES-256-GCM)'
    );
    expect(exportEncryptedBtn).not.toBeNull();

    await act(async () => {
      exportEncryptedBtn!.click();
    });

    await waitFor(() => {
      const alert = host!.querySelector('[role="alert"]');
      expect(alert).not.toBeNull();
      expect(alert?.textContent).toContain('al menos 4 caracteres');
    });

    // Preparar respaldo cifrado real con un registro de favoritos
    await wecomDb.favorites.put({
      productId: 'prod-backup-41',
      priceAtSaveCop: 75000,
      savedAt: Date.now(),
    });
    const envelope = await exportWecomVault('Clave41!');
    const envelopeJson = JSON.stringify(envelope);
    const emitSpy = vi.spyOn(tabSyncBus, 'emit');

    const fileInput = host.querySelector(
      'input[aria-label="Seleccionar archivo de bóveda"]'
    ) as HTMLInputElement | null;
    expect(fileInput).not.toBeNull();
    expect(host.querySelector('input[type="file"]')).not.toBeNull();

    await act(async () => {
      setNativeValue(passInput!, 'Clave41!');
    });

    const fakeFile = {
      name: 'wecom-vault-41.json',
      text: async () => envelopeJson,
    };
    Object.defineProperty(fileInput!, 'files', {
      configurable: true,
      value: [fakeFile],
    });

    await act(async () => {
      fileInput!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    await waitFor(() => {
      expect(host!.textContent).toContain('Vista previa de restauración');
      expect(host!.textContent).toContain('Cifrado AES-256-GCM');
      expect(
        findButtonByText(host!, 'Confirmar restauración atómica')
      ).not.toBeNull();
    });

    // El dry-run no debe haber mutado IndexedDB aún
    expect((await wecomDb.favorites.toArray()).length).toBe(1);

    // Alterar base local para comprobar reemplazo atómico
    await wecomDb.favorites.clear();
    emitSpy.mockClear();

    const confirmBtn = findButtonByText(
      host,
      'Confirmar restauración atómica'
    );
    await act(async () => {
      confirmBtn!.click();
    });

    await waitFor(() => {
      const status = host!.querySelector('[role="status"]');
      expect(status?.textContent).toContain('Restauración atómica completada');
    });

    expect(emitSpy).toHaveBeenCalledWith(
      'VAULT_RESTORED',
      expect.objectContaining({
        meta: expect.objectContaining({ mode: 'replace' }),
      })
    );
    const restoredFavs = await wecomDb.favorites.toArray();
    expect(restoredFavs).toHaveLength(1);
    expect(restoredFavs[0]?.productId).toBe('prod-backup-41');

    // Flujo merge: conservar registros locales además de los del respaldo
    await wecomDb.favorites.put({
      productId: 'prod-local-merge-41',
      priceAtSaveCop: 42000,
      savedAt: Date.now(),
    });

    // El bloque de importación se desmontó y volvió a montar tras restaurar:
    // se debe reconsultar el input de archivo vigente en el DOM.
    const mergeFileInput = host.querySelector(
      'input[aria-label="Seleccionar archivo de bóveda"]'
    ) as HTMLInputElement | null;
    expect(mergeFileInput).not.toBeNull();
    Object.defineProperty(mergeFileInput!, 'files', {
      configurable: true,
      value: [fakeFile],
    });
    await act(async () => {
      mergeFileInput!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    await waitFor(() => {
      expect(host!.textContent).toContain('Vista previa de restauración');
    });

    const mergeRadio = host.querySelector(
      'input[name="vault-restore-mode"][value="merge"]'
    ) as HTMLInputElement | null;
    expect(mergeRadio).not.toBeNull();
    await act(async () => {
      mergeRadio!.click();
    });

    emitSpy.mockClear();
    const confirmMergeBtn = findButtonByText(
      host,
      'Confirmar restauración atómica'
    );
    await act(async () => {
      confirmMergeBtn!.click();
    });

    await waitFor(() => {
      expect(
        host!.querySelector('[role="status"]')?.textContent
      ).toContain('Restauración atómica completada');
    });

    expect(emitSpy).toHaveBeenCalledWith(
      'VAULT_RESTORED',
      expect.objectContaining({
        meta: expect.objectContaining({ mode: 'merge' }),
      })
    );
    const mergedFavs = await wecomDb.favorites.toArray();
    expect(mergedFavs.map((f) => f.productId).sort()).toEqual(
      ['prod-backup-41', 'prod-local-merge-41'].sort()
    );
  });

  it('Prueba 2 · MerchantWorkspaceView expone pestaña "Bóveda Cifrada" y monta VaultBackupPanel en Blanco Galería', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      renderWithMotion(
        React.createElement(MerchantWorkspaceView, {
          onBackToStore: vi.fn(),
          onOpenNewProduct: vi.fn(),
          onOpenMessages: vi.fn(),
        })
      );
    });

    const vaultTab = findButtonByText(host, 'Bóveda Cifrada');
    expect(vaultTab).not.toBeNull();
    expect(host.textContent).not.toContain('Bóveda de Datos WECOM');

    await act(async () => {
      vaultTab!.click();
    });

    await waitFor(() => {
      expect(host!.textContent).toContain('Bóveda de Datos WECOM');
      expect(host!.textContent).toContain('Tablas de WecomVelozaDB');
    });

    const heading = Array.from(host.querySelectorAll('h2')).find((node) =>
      node.textContent?.includes('Bóveda de Datos WECOM')
    );
    expect(heading).toBeDefined();
    const vaultSection = heading?.closest('section');
    expect(vaultSection?.className).toContain('bg-[#FFFFFF]');
    expect(vaultSection?.className).toContain('text-[#111827]');

    const workspaceSection = host.querySelector(
      'section[aria-label="Centro de Comerciante WECOM"]'
    );
    expect(workspaceSection?.className).toContain('bg-[#FFFFFF]');
  });

  it('Prueba 3 · Escrow emite CACHE_UPDATED domain=escrow y los tableros reaccionan a eventos externos sin eco propio', async () => {
    const order = makeOrder({ id: 'WCM-ESCROW-41' });
    await wecomDb.orders.put(order);

    const emitSpy = vi.spyOn(tabSyncBus, 'emit');

    const advanced = await updateOrderEscrowStatus(order.id, 'IN_TRANSIT');
    expect(advanced?.escrowStatus).toBe('IN_TRANSIT');
    expect(emitSpy).toHaveBeenCalledWith(
      'CACHE_UPDATED',
      expect.objectContaining({
        table: 'orders',
        meta: expect.objectContaining({
          domain: 'escrow',
          orderId: order.id,
          status: 'IN_TRANSIT',
        }),
      })
    );

    emitSpy.mockClear();
    const release = await verifyAndReleaseEscrow(order.id, '123456');
    expect(release.ok).toBe(true);
    expect(emitSpy).toHaveBeenCalledWith(
      'CACHE_UPDATED',
      expect.objectContaining({
        meta: expect.objectContaining({
          domain: 'escrow',
          orderId: order.id,
          status: 'RELEASED',
        }),
      })
    );

    const busInternal = tabSyncBus as unknown as {
      handleIncoming: (raw: unknown) => void;
    };

    // MerchantOrdersBoard
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      renderWithMotion(
        React.createElement(MerchantOrdersBoard, { storeId: 'studio-medellin' })
      );
    });

    await waitFor(() => {
      expect(host!.textContent).toContain('WCM-ESCROW-41');
      expect(host!.textContent).toContain('Sincronizado entre pestañas');
    });

    const toArraySpy = vi.spyOn(wecomDb.orders, 'toArray');
    await act(async () => {
      busInternal.handleIncoming({
        type: 'CACHE_UPDATED',
        senderId: 'external-tab-41',
        timestamp: Date.now(),
        meta: { domain: 'escrow' },
      });
    });
    await waitFor(() => {
      expect(toArraySpy).toHaveBeenCalled();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    const callsAfterExternal = toArraySpy.mock.calls.length;
    // Eco propio debe ser ignorado por el bus
    await act(async () => {
      busInternal.handleIncoming({
        type: 'CACHE_UPDATED',
        senderId: tabSyncBus.tabId,
        timestamp: Date.now(),
        meta: { domain: 'escrow' },
      });
    });
    // Emisión local no debe notificarse a sí misma
    await act(async () => {
      tabSyncBus.emit('CACHE_UPDATED', {
        table: 'orders',
        meta: { domain: 'escrow' },
      });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(toArraySpy.mock.calls.length).toBe(callsAfterExternal);
    toArraySpy.mockRestore();

    await act(async () => {
      root?.unmount();
    });
    root = null;
    host.remove();
    host = null;

    // CustomerOrdersView
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      renderWithMotion(
        React.createElement(CustomerOrdersView, {
          onBackToStore: vi.fn(),
          onReorder: vi.fn(),
        })
      );
    });

    await waitFor(() => {
      expect(host!.textContent).toContain('WCM-ESCROW-41');
      expect(host!.textContent).toContain('Sincronizado entre pestañas');
    });

    const orderBySpy = vi.spyOn(wecomDb.orders, 'orderBy');
    await act(async () => {
      busInternal.handleIncoming({
        type: 'CACHE_UPDATED',
        senderId: 'external-tab-42',
        timestamp: Date.now(),
        meta: { domain: 'escrow' },
      });
    });
    await waitFor(() => {
      expect(orderBySpy).toHaveBeenCalledWith('createdAt');
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    const orderByCallsAfterExternal = orderBySpy.mock.calls.length;
    await act(async () => {
      busInternal.handleIncoming({
        type: 'CACHE_UPDATED',
        senderId: tabSyncBus.tabId,
        timestamp: Date.now(),
        meta: { domain: 'escrow' },
      });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(orderBySpy.mock.calls.length).toBe(orderByCallsAfterExternal);
    orderBySpy.mockRestore();
  });

  it('Prueba 4 · Sanitización OWASP en perfil de tienda y CSV, más sanitizePlainText en campos', async () => {
    await wecomDb.stores.clear();
    await wecomDb.stores.bulkPut([
      {
        id: 'studio-medellin',
        name: 'Studio Medellín',
        description: 'Audio Hi-Fi y wearables',
        municipality: 'Medellín',
        neighborhood: 'El Poblado · Provenza',
        whatsapp: '+57 300 412 8890',
        schedule: 'Lun–Sáb 9:30 a.m. – 7:00 p.m.',
        dispatchPromise: 'Despacho mismo día en Valle de Aburrá (2–4 h)',
        updatedAt: Date.now(),
      },
    ]);

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      renderWithMotion(
        React.createElement(MerchantStoreProfileForm, {
          storeId: 'studio-medellin',
        })
      );
    });

    await waitFor(() => {
      expect(host!.querySelector('form')).not.toBeNull();
      expect(host!.querySelector('input[name="websiteUrl"]')).not.toBeNull();
    });

    const form = host.querySelector('form') as HTMLFormElement;
    const websiteInput = host.querySelector(
      'input[name="websiteUrl"]'
    ) as HTMLInputElement;
    const nameInput = host.querySelector('input[name="name"]') as HTMLInputElement;
    const descriptionInput = host.querySelector(
      'textarea[name="description"]'
    ) as HTMLTextAreaElement;

    for (const dangerousUrl of [
      'javascript:alert(1)',
      'data:text/html,<script>1</script>',
    ]) {
      await act(async () => {
        setNativeValue(websiteInput, dangerousUrl);
      });
      await act(async () => {
        form.dispatchEvent(
          new Event('submit', { bubbles: true, cancelable: true })
        );
      });
      await waitFor(() => {
        const alert = host!.querySelector('[role="alert"]');
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain(
          'La URL externa no es segura. Usa https:// o http://'
        );
      });
    }

    const storeAfterRejected = await wecomDb.stores.get('studio-medellin');
    expect(storeAfterRejected?.websiteUrl).toBeUndefined();
    expect(storeAfterRejected?.name).toBe('Studio Medellín');

    // URL válida + caracteres de control en campos de texto plano
    await act(async () => {
      setNativeValue(websiteInput, 'https://tutienda.co');
      setNativeValue(nameInput, 'Tienda\u0000 Óptica ');
      setNativeValue(descriptionInput, 'Gafas\u0007 de autor ');
    });

    await act(async () => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    await waitFor(() => {
      const toasts = getEditorialToastQueueSnapshot();
      expect(toasts.some((toast) => toast.title === 'Perfil guardado')).toBe(true);
    });

    const savedStore = await wecomDb.stores.get('studio-medellin');
    expect(savedStore?.websiteUrl).toBe('https://tutienda.co/');
    expect(savedStore?.name).toBe('Tienda Óptica');
    expect(savedStore?.description).toBe('Gafas de autor');

    // CSV Formula Injection neutralizada por escapeCsvCell en exportOrdersCsv
    const csv = exportOrdersCsv([
      makeOrder({
        id: '=CMD()',
        customerCity: '+123',
        couponCode: '-45',
        deliveryPin: '@SUM',
      }),
    ]);
    expect(csv).toContain('"\'=CMD()"');
    expect(csv).toContain('"\'+123"');
    expect(csv).toContain('"\'-45"');
    expect(csv).toContain('"\'@SUM"');
  });
});
