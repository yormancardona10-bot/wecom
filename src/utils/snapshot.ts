import {
  wecomDb,
  type DbAnalyticsEvent,
  type DbFavoriteRecord,
  type DbOrderRecord,
  type DbProductRecord,
  type DbSearchLog,
} from '../db/wecomDb';

export const SNAPSHOT_SCHEMA_VERSION = 1;
export const SNAPSHOT_APP_ID = 'wecom-veloza';

export interface WecomSnapshotPayload {
  app: typeof SNAPSHOT_APP_ID;
  version: typeof SNAPSHOT_SCHEMA_VERSION;
  exportedAt: string;
  dexie: {
    products: DbProductRecord[];
    orders: DbOrderRecord[];
    events: DbAnalyticsEvent[];
    searchLogs: DbSearchLog[];
    favorites: DbFavoriteRecord[];
  };
  localStorage: {
    gamifyRaw: string | null;
    storeRaw: string | null;
    sfxRaw: string | null;
  };
}

function readLsItem(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLsItem(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

export async function buildWecomSnapshot(): Promise<WecomSnapshotPayload> {
  const [products, orders, events, searchLogs, favorites] = await Promise.all([
    wecomDb.products.toArray(),
    wecomDb.orders.toArray(),
    wecomDb.events.toArray(),
    wecomDb.searchLogs.toArray(),
    wecomDb.favorites.toArray(),
  ]);

  return {
    app: SNAPSHOT_APP_ID,
    version: SNAPSHOT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    dexie: {
      products,
      orders,
      events,
      searchLogs,
      favorites,
    },
    localStorage: {
      gamifyRaw: readLsItem('ec_gamify_v1'),
      storeRaw: readLsItem('wecom_veloza_store_v1'),
      sfxRaw: readLsItem('wecom_sfx_enabled'),
    },
  };
}

export function validateSnapshotSchema(
  candidate: unknown
): { ok: true; data: WecomSnapshotPayload } | { ok: false; error: string } {
  if (!candidate || typeof candidate !== 'object') {
    return { ok: false, error: 'El archivo no contiene un objeto JSON válido.' };
  }

  const obj = candidate as Partial<WecomSnapshotPayload>;
  if (obj.app !== SNAPSHOT_APP_ID) {
    return {
      ok: false,
      error: 'El archivo no pertenece a un Snapshot de WECOM · Veloza.',
    };
  }
  if (obj.version !== SNAPSHOT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'Versión de esquema no compatible para importación.',
    };
  }
  if (!obj.dexie || typeof obj.dexie !== 'object') {
    return { ok: false, error: 'Falta la sección de base de datos local (dexie).' };
  }

  const { products, orders, events, searchLogs, favorites } = obj.dexie;
  if (
    !Array.isArray(products) ||
    !Array.isArray(orders) ||
    !Array.isArray(events) ||
    !Array.isArray(searchLogs) ||
    !Array.isArray(favorites)
  ) {
    return {
      ok: false,
      error: 'Estructura de colecciones incompleta en el archivo Snapshot.',
    };
  }

  const invalidProduct = products.some(
    (p) => !p || typeof p.id !== 'string' || typeof p.priceCop !== 'number'
  );
  if (invalidProduct) {
    return {
      ok: false,
      error: 'Uno o más productos en el Snapshot tienen formato inválido.',
    };
  }

  return { ok: true, data: obj as WecomSnapshotPayload };
}

export async function restoreWecomSnapshot(
  rawCandidate: unknown
): Promise<{
  ok: boolean;
  message: string;
  counts?: { products: number; orders: number; favorites: number };
}> {
  const validated = validateSnapshotSchema(rawCandidate);
  if (!validated.ok) {
    return { ok: false, message: validated.error };
  }

  const { dexie, localStorage } = validated.data;

  await wecomDb.transaction(
    'rw',
    [
      wecomDb.products,
      wecomDb.orders,
      wecomDb.events,
      wecomDb.searchLogs,
      wecomDb.favorites,
    ],
    async () => {
      await Promise.all([
        wecomDb.products.clear(),
        wecomDb.orders.clear(),
        wecomDb.events.clear(),
        wecomDb.searchLogs.clear(),
        wecomDb.favorites.clear(),
      ]);

      if (dexie.products.length > 0) await wecomDb.products.bulkPut(dexie.products);
      if (dexie.orders.length > 0) await wecomDb.orders.bulkPut(dexie.orders);
      if (dexie.events.length > 0) await wecomDb.events.bulkPut(dexie.events);
      if (dexie.searchLogs.length > 0)
        await wecomDb.searchLogs.bulkPut(dexie.searchLogs);
      if (dexie.favorites.length > 0)
        await wecomDb.favorites.bulkPut(dexie.favorites);
    }
  );

  if (localStorage) {
    writeLsItem('ec_gamify_v1', localStorage.gamifyRaw ?? null);
    writeLsItem('wecom_veloza_store_v1', localStorage.storeRaw ?? null);
    writeLsItem('wecom_sfx_enabled', localStorage.sfxRaw ?? null);
  }

  return {
    ok: true,
    message: `Snapshot restaurado (${dexie.products.length} SKUs, ${dexie.orders.length} órdenes, ${dexie.favorites.length} favoritos).`,
    counts: {
      products: dexie.products.length,
      orders: dexie.orders.length,
      favorites: dexie.favorites.length,
    },
  };
}
