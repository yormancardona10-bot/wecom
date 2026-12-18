import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PRODUCTS } from '../../data/catalog';
import {
  OFFICIAL_STORES,
  countProductsByOfficialStore,
  filterProductsByOfficialStore,
} from '../../data/officialStores';
import {
  clearAnalyticsData,
  dbRecordToProduct,
  ensureCatalogSeeded,
  restoreBaseCatalog24,
  wecomDb,
} from '../../db/wecomDb';
import { filterCatalogProducts } from '../../hooks/useStore';
import { getSmartCartAddons } from '../recommender';
import { formatEditorialTitle, getCardStatusBadge } from '../catalogFormatters';

describe('Fase 10: Normalizador editorial, Regla Cero 0 (0), < $50k y Tiendas Oficiales', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await clearAnalyticsData();
    await restoreBaseCatalog24();
  });

  it('limpia códigos crudos de bodega del título y conserva internalRef separado', () => {
    const dirty = formatEditorialTitle('Audífonos Pro ref f303-2886 sx24');
    expect(dirty.cleanTitle).toBe('Audífonos Pro');
    expect(dirty.internalRef).toBeDefined();
    expect(dirty.internalRef?.toLowerCase()).toContain('f303-2886');
    expect(dirty.internalRef?.toLowerCase()).toContain('sx24');

    // No debe dañar especificaciones reales de catálogo
    const clean = formatEditorialTitle('WECOM Titan Phone X1 5G');
    expect(clean.cleanTitle).toBe('WECOM Titan Phone X1 5G');
    expect(clean.internalRef).toBeUndefined();
  });

  it('nunca devuelve "0 (0)" en getCardStatusBadge cuando reviewsCount === 0 y prioriza badges editoriales', () => {
    const lowTicketNew = getCardStatusBadge({
      priceCop: 34900,
      rating: 0,
      reviewsCount: 0,
    });
    expect(lowTicketNew.label).toBe('< $50K');
    expect(lowTicketNew.label).not.toContain('0 (0)');

    const fastStoreNew = getCardStatusBadge(
      {
        priceCop: 129900,
        rating: 0,
        reviewsCount: 0,
      },
      { isOfficialFastDispatch: true }
    );
    expect(fastStoreNew.label).toBe('ENVÍO 24H');
    expect(fastStoreNew.label).not.toContain('0 (0)');

    const dropOverride = getCardStatusBadge(
      { priceCop: 34900, rating: 4.8, reviewsCount: 12 },
      { hasActivePriceDrop: true }
    );
    expect(dropOverride.label).toBe('BAJÓ DE PRECIO');

    const freshDrop = getCardStatusBadge({
      priceCop: 189900,
      rating: 0,
      reviewsCount: 0,
    });
    expect(freshDrop.label).toBe('NUEVO DROP');
    expect(freshDrop.label).not.toContain('0 (0)');

    const withReviews = getCardStatusBadge({
      priceCop: 149900,
      rating: 4.8,
      reviewsCount: 12,
    });
    expect(withReviews.kind).toBe('rating');
    expect(withReviews.label).toBe('★ 4.8 (12)');
  });

  it('filtra productos < $50.000 COP, prioriza add-ons < $50k y cuenta por Tienda Oficial en wecomDb', async () => {
    await ensureCatalogSeeded();
    const dbRecords = await wecomDb.products.toArray();
    const dbProducts = dbRecords.map(dbRecordToProduct);

    const under50k = filterCatalogProducts('', 'under49', dbProducts);
    expect(under50k.length).toBeGreaterThanOrEqual(4);
    expect(under50k.every((p) => p.price < 50000)).toBe(true);

    const addons = getSmartCartAddons(dbProducts, [], 45000, 4);
    expect(addons.length).toBeGreaterThan(0);
    expect(addons.every((p) => p.price < 50000)).toBe(true);

    const counts = countProductsByOfficialStore(dbProducts);
    const totalCounted = OFFICIAL_STORES.reduce(
      (sum, store) => sum + counts[store.id],
      0
    );
    expect(OFFICIAL_STORES).toHaveLength(4);
    expect(totalCounted).toBe(PRODUCTS.length);

    const studioItems = filterProductsByOfficialStore(
      dbProducts,
      'studio-medellin'
    );
    expect(studioItems.length).toBe(counts['studio-medellin']);
    expect(studioItems.length).toBeGreaterThan(0);
  });
});
