import { wecomDb } from '../db/wecomDb';
import { runWithSyncSuppressed } from './dbSyncBridge';
import { tabSyncBus } from './tabSyncBus';
import {
  openVaultEnvelope,
  sealVaultPayload,
  type WecomVaultEnvelope,
} from './vaultCrypto';

export interface WecomBackupSnapshot {
  version: 1;
  exportedAt: number;
  tables: Record<string, unknown[]>;
  localStorageKeys: Record<string, string>;
}

export interface VaultDryRunReport {
  valid: boolean;
  encrypted: boolean;
  createdAt: number;
  tableCounts: Record<string, number>;
  totalRecords: number;
  localStorageCount: number;
  snapshot: WecomBackupSnapshot;
}

const SAFE_LS_PREFIXES = ['wecom_', 'ec_'];

function collectSafeLocalStorage(): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof window === 'undefined' || !window.localStorage) return result;
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    if (SAFE_LS_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      const val = window.localStorage.getItem(key);
      if (val !== null) {
        result[key] = val;
      }
    }
  }
  return result;
}

export async function getDbTableCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of wecomDb.tables) {
    counts[table.name] = await table.count();
  }
  return counts;
}

/**
 * Exporta todas las tablas reales de WecomVelozaDB mediante introspección dinámica
 * y llaves seguras de localStorage, en formato `wecom.vault.v1`.
 */
export async function exportWecomVault(
  passphrase?: string
): Promise<WecomVaultEnvelope> {
  const tables: Record<string, unknown[]> = {};
  for (const table of wecomDb.tables) {
    tables[table.name] = await table.toArray();
  }

  const snapshot: WecomBackupSnapshot = {
    version: 1,
    exportedAt: Date.now(),
    tables,
    localStorageKeys: collectSafeLocalStorage(),
  };

  return sealVaultPayload(snapshot, passphrase);
}

/**
 * Paso 1 de importación segura: valida esquema, descifrado, SHA-256 y tipos sin tocar IndexedDB.
 */
export async function dryRunImportVault(
  rawJsonOrEnvelope: string | WecomVaultEnvelope,
  passphrase?: string
): Promise<VaultDryRunReport> {
  let envelope: WecomVaultEnvelope;
  if (typeof rawJsonOrEnvelope === 'string') {
    try {
      envelope = JSON.parse(rawJsonOrEnvelope) as WecomVaultEnvelope;
    } catch {
      throw new Error('El archivo seleccionado no contiene JSON válido.');
    }
  } else {
    envelope = rawJsonOrEnvelope;
  }

  const snapshot = await openVaultEnvelope<WecomBackupSnapshot>(
    envelope,
    passphrase
  );

  if (
    !snapshot ||
    snapshot.version !== 1 ||
    typeof snapshot.tables !== 'object' ||
    snapshot.tables === null
  ) {
    throw new Error('Estructura interna del respaldo inválida.');
  }

  const knownTableNames = new Set(wecomDb.tables.map((t) => t.name));
  const tableCounts: Record<string, number> = {};
  let totalRecords = 0;

  for (const [tableName, rows] of Object.entries(snapshot.tables)) {
    if (!Array.isArray(rows)) {
      throw new Error(`La tabla "${tableName}" no tiene un arreglo válido de registros.`);
    }
    if (knownTableNames.has(tableName)) {
      tableCounts[tableName] = rows.length;
      totalRecords += rows.length;
    }
  }

  const lsKeys = snapshot.localStorageKeys ?? {};
  const localStorageCount =
    typeof lsKeys === 'object' && lsKeys !== null ? Object.keys(lsKeys).length : 0;

  return {
    valid: true,
    encrypted: envelope.encrypted,
    createdAt: envelope.createdAt,
    tableCounts,
    totalRecords,
    localStorageCount,
    snapshot,
  };
}

/**
 * Paso 2 de importación segura: restauración atómica en transacción `rw` de Dexie.
 */
export async function commitVaultImport(
  report: VaultDryRunReport,
  mode: 'replace' | 'merge' = 'replace'
): Promise<{ restoredRecords: number }> {
  if (!report.valid || !report.snapshot) {
    throw new Error('No se puede restaurar un respaldo que no pasó la validación previa.');
  }

  let restoredRecords = 0;
  await runWithSyncSuppressed(async () => {
    await wecomDb.transaction('rw', wecomDb.tables, async () => {
      for (const table of wecomDb.tables) {
        const rows = report.snapshot.tables[table.name];
        if (!Array.isArray(rows)) continue;

        if (mode === 'replace') {
          await table.clear();
        }
        if (rows.length > 0) {
          await table.bulkPut(rows);
          restoredRecords += rows.length;
        }
      }
    });
  });

  if (
    typeof window !== 'undefined' &&
    window.localStorage &&
    report.snapshot.localStorageKeys
  ) {
    for (const [key, val] of Object.entries(report.snapshot.localStorageKeys)) {
      if (
        SAFE_LS_PREFIXES.some((prefix) => key.startsWith(prefix)) &&
        typeof val === 'string'
      ) {
        window.localStorage.setItem(key, val);
      }
    }
  }

  tabSyncBus.emit('VAULT_RESTORED', {
    meta: { restoredRecords, mode },
  });

  return { restoredRecords };
}
