import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModuleErrorBoundary } from '../components/ModuleErrorBoundary';
import { exportOrdersCsv } from '../components/merchant/MerchantReportsView';
import { sanitizeDlpMessage } from '../components/MessagesCenterModal';
import { wecomDb } from '../db/wecomDb';
import {
  commitVaultImport,
  dryRunImportVault,
  exportWecomVault,
} from '../utils/dbBackup';
import {
  escapeCsvCell,
  sanitizeExternalUrl,
  sanitizePlainText,
} from '../utils/securitySanitizer';
import { TabSyncBus } from '../utils/tabSyncBus';
import { openVaultEnvelope, sealVaultPayload } from '../utils/vaultCrypto';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 37 · Resiliencia PWA, Bus Multi-Pestaña, Bóveda Cifrada y Seguridad', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    window.localStorage.clear();
    await wecomDb.favorites.clear();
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

  it('vaultCrypto realiza cifrado/descifrado AES-256-GCM y rechaza contraseña errónea o payload alterado', async () => {
    const sample = { tienda: 'WECOM Medellín', total: 149900, items: ['a', 'b'] };
    const envelope = await sealVaultPayload(sample, 'ClaveSegura2026!');

    expect(envelope.schema).toBe('wecom.vault.v1');
    expect(envelope.encrypted).toBe(true);
    expect(envelope.algorithm).toBe('AES-256-GCM');
    expect(envelope.kdf).toBe('PBKDF2-SHA256');
    expect(envelope.iterations).toBeGreaterThanOrEqual(100_000);

    const decoded = await openVaultEnvelope<typeof sample>(
      envelope,
      'ClaveSegura2026!'
    );
    expect(decoded).toEqual(sample);

    await expect(
      openVaultEnvelope(envelope, 'ClaveIncorrecta')
    ).rejects.toThrow();

    // Alteración de checksum en sobre plano
    const plainEnvelope = await sealVaultPayload(sample);
    const tampered = { ...plainEnvelope, checksum: '0'.repeat(64) };
    await expect(openVaultEnvelope(tampered)).rejects.toThrow(/SHA-256/);
  });

  it('securitySanitizer bloquea URLs peligrosas y neutraliza CSV Formula Injection', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('//evil.example/phish')).toBeNull();

    expect(sanitizeExternalUrl('https://wecom.co/producto/1')).toBe(
      'https://wecom.co/producto/1'
    );
    expect(sanitizeExternalUrl('./?view=diagnostics')).toBe('./?view=diagnostics');

    expect(escapeCsvCell('=SUM(A1:A10)')).toBe('"\'=SUM(A1:A10)"');
    expect(escapeCsvCell('@cmd')).toBe('"\'@cmd"');
    expect(escapeCsvCell('+12345')).toBe('"\'+12345"');
    expect(escapeCsvCell('-99')).toBe('"\'-99"');
    expect(escapeCsvCell('Camisa "Lino"')).toBe('"Camisa ""Lino"""');

    expect(sanitizePlainText('  Hola\u0000Mundo  ', 50)).toBe('HolaMundo');
  });

  it('tabSyncBus previene ecos propios, soporta suscripción/limpieza y fallback sin BroadcastChannel', () => {
    const originalBC = globalThis.BroadcastChannel;
    // Simular entorno sin BroadcastChannel
    (globalThis as { BroadcastChannel?: typeof BroadcastChannel }).BroadcastChannel =
      undefined;

    const bus = new TabSyncBus('wecom_test_fallback');
    expect(bus.isSupported).toBe(false);
    expect(bus.getConnectedTabsCount()).toBe(1);

    const listener = vi.fn();
    const unsub = bus.subscribe(listener);
    const emitted = bus.emit('PING');
    expect(emitted.type).toBe('PING');
    expect(listener).not.toHaveBeenCalled();

    // Simular llegada de evento propio (eco) vs evento externo
    (
      bus as unknown as { handleIncoming: (raw: unknown) => void }
    ).handleIncoming({
      type: 'DB_MUTATION',
      senderId: bus.tabId,
      timestamp: Date.now(),
    });
    expect(listener).not.toHaveBeenCalled();

    (
      bus as unknown as { handleIncoming: (raw: unknown) => void }
    ).handleIncoming({
      type: 'ORDER_CREATED',
      senderId: 'other-tab-id',
      timestamp: Date.now(),
      table: 'orders',
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(bus.getConnectedTabsCount()).toBe(2);

    unsub();
    bus.close();
    globalThis.BroadcastChannel = originalBC;
  });

  it('dbBackup exporta WecomVelozaDB, valida dry-run y protege registros ante archivo corrupto', async () => {
    await wecomDb.favorites.put({
      productId: 'prod-fav-37',
      savedAt: Date.now(),
      priceAtSaveCop: 89900,
    });

    const envelope = await exportWecomVault('VaultPass37!');
    const report = await dryRunImportVault(envelope, 'VaultPass37!');

    expect(report.valid).toBe(true);
    expect(report.encrypted).toBe(true);
    expect(report.tableCounts.favorites).toBe(1);

    // Archivo corrupto no debe dañar los datos actuales en IndexedDB
    await expect(
      dryRunImportVault('{ "schema": "wecom.vault.v1", "checksum": "bad", "payload": "{}" }')
    ).rejects.toThrow();

    const favsAfterBadImport = await wecomDb.favorites.toArray();
    expect(favsAfterBadImport.length).toBe(1);
    expect(favsAfterBadImport[0]?.productId).toBe('prod-fav-37');

    // Restauración atómica
    await wecomDb.favorites.clear();
    const commitRes = await commitVaultImport(report, 'replace');
    expect(commitRes.restoredRecords).toBeGreaterThanOrEqual(1);
    expect(await wecomDb.favorites.count()).toBe(1);
  });

  it('ModuleErrorBoundary captura errores de renderizado y muestra UI de recuperación', async () => {
    const spyError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    function BrokenComponent(): React.ReactNode {
      throw new Error('Fallo simulado de módulo');
    }

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        React.createElement(
          ModuleErrorBoundary,
          {
            moduleName: 'TestModule',
            children: React.createElement(BrokenComponent),
          }
        )
      );
    });

    const alert = host.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(host.textContent).toContain('Reintentar');
    expect(host.textContent).toContain('Recargar aplicación');
    spyError.mockRestore();
  });

  it('Fase 37.5: exportOrdersCsv neutraliza CSV Formula Injection y sanitizeDlpMessage sanea enlaces peligrosos', () => {
    const csv = exportOrdersCsv([
      {
        id: '=CMD|calc',
        items: [{ productName: '@evil_item', variantLabel: 'Única', quantity: 1, unitPriceCop: 50000 }],
        subtotalCop: 50000,
        discountCop: 0,
        totalCop: 50000,
        couponCode: null,
        paymentMethod: 'contraentrega',
        customerCity: '+Medellín',
        createdAt: 1700000000000,
        displayDate: '2026-12-17',
      },
    ]);

    expect(csv).toContain('"\'=CMD|calc"');
    expect(csv).toContain('"\'+Medellín"');

    const dlpDanger = sanitizeDlpMessage('Mira javascript:alert(1) y https://wa.me/573001112233\u0000');
    expect(dlpDanger.censored).toBe(true);
    expect(dlpDanger.sanitized).not.toContain('javascript:');
    expect(dlpDanger.sanitized).not.toContain('wa.me');
    expect(dlpDanger.sanitized).not.toContain('\u0000');
  });
});
