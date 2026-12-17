import { wecomDb } from '../db/wecomDb';
import { tabSyncBus } from './tabSyncBus';

let bridgeAttached = false;
let suppressDepth = 0;

/**
 * Ejecuta una operación sobre IndexedDB silenciando la emisión granular
 * (útil durante restauraciones atómicas de bóveda para emitir un único VAULT_RESTORED).
 */
export async function runWithSyncSuppressed<T>(fn: () => Promise<T>): Promise<T> {
  suppressDepth += 1;
  try {
    return await fn();
  } finally {
    suppressDepth = Math.max(0, suppressDepth - 1);
  }
}

/**
 * Engancha hooks ligeros de Dexie (`creating`, `updating`, `deleting`) sobre las tablas
 * de WecomVelozaDB sin modificar `src/db/wecomDb.ts`.
 */
export function attachDbSyncBridge(): () => void {
  if (bridgeAttached) {
    return () => undefined;
  }
  bridgeAttached = true;

  const cleanups: Array<() => void> = [];

  for (const table of wecomDb.tables) {
    const emitMutation = (action: 'creating' | 'updating' | 'deleting') => {
      if (suppressDepth > 0) return;
      if (table.name === 'orders' && action === 'creating') {
        tabSyncBus.emit('ORDER_CREATED', { table: table.name, action });
      } else if (table.name === 'products') {
        tabSyncBus.emit('INVENTORY_CHANGED', { table: table.name, action });
      } else {
        tabSyncBus.emit('DB_MUTATION', { table: table.name, action });
      }
    };

    const onCreate = () => emitMutation('creating');
    const onUpdate = () => emitMutation('updating');
    const onDelete = () => emitMutation('deleting');

    table.hook('creating', onCreate);
    table.hook('updating', onUpdate);
    table.hook('deleting', onDelete);

    cleanups.push(() => {
      table.hook('creating').unsubscribe(onCreate);
      table.hook('updating').unsubscribe(onUpdate);
      table.hook('deleting').unsubscribe(onDelete);
    });
  }

  return () => {
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch {
        // Silencioso
      }
    }
    bridgeAttached = false;
  };
}
