import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PRODUCTS } from '../data/catalog';
import { upsertPublishedProduct, wecomDb } from '../db/wecomDb';
import { calculateBundleSummary, validateBundleSelection } from '../utils/bundle';
import { isHarmlessMediaPipeInfoMessage } from '../utils/mediapipeConsoleGuard';
import { createPriceLockToken } from '../utils/negotiation';
import {
  buildWecomSnapshot,
  restoreWecomSnapshot,
  validateSnapshotSchema,
} from '../utils/snapshot';
import { isSfxEnabled, setSfxEnabled, soundFx } from '../utils/soundFx';
import { getFavoritePriceDropInfo, toggleFavoriteInDb } from '../utils/watchlist';

describe('Fase 7 & 8: Bundle Builder, SFX, Watchlist, Snap-to-List y Snapshot JSON', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await Promise.all([
      wecomDb.products.clear(),
      wecomDb.events.clear(),
      wecomDb.orders.clear(),
      wecomDb.searchLogs.clear(),
      wecomDb.favorites.clear(),
    ]);
  });

  it('valida selección de 2–3 ítems de categorías distintas y calcula el descuento del 12% en COP', () => {
    const techItem = PRODUCTS.find((p) => p.categoryId === 'tech-core')!;
    const modaItem = PRODUCTS.find((p) => p.categoryId === 'moda-atelier')!;
    const electroItem = PRODUCTS.find((p) => p.categoryId === 'electro-lab')!;
    const anotherTech = PRODUCTS.filter((p) => p.categoryId === 'tech-core')[1]!;

    // Menos de 2 ítems no es válido
    expect(validateBundleSelection([techItem]).isValid).toBe(false);

    // Dos ítems de la misma categoría no son válidos
    expect(validateBundleSelection([techItem, anotherTech]).isValid).toBe(false);

    // 3 ítems de categorías distintas sí son válidos y aplican -12%
    const summary = calculateBundleSummary([techItem, modaItem, electroItem]);
    const expectedSubtotal = techItem.price + modaItem.price + electroItem.price;
    const expectedDiscount = Math.round(expectedSubtotal * 0.12);

    expect(summary.isValid).toBe(true);
    expect(summary.distinctCategoriesCount).toBe(3);
    expect(summary.subtotalCop).toBe(expectedSubtotal);
    expect(summary.bundleDiscountCop).toBe(expectedDiscount);
    expect(summary.finalTotalCop).toBe(expectedSubtotal - expectedDiscount);
  });

  it('guarda favoritos en Dexie Watchlist y detecta alertas BAJÓ DE PRECIO', async () => {
    const product = PRODUCTS[0];
    const savedRes = await toggleFavoriteInDb(product);
    expect(savedRes.saved).toBe(true);

    const fav = await wecomDb.favorites.get(product.id);
    expect(fav).toBeDefined();

    // Simular un precio guardado más alto que el actual
    const higherSavedFav = { ...fav!, priceAtSaveCop: product.price + 20000 };
    const dropByPrice = getFavoritePriceDropInfo(higherSavedFav, product);
    expect(dropByPrice.hasPriceDrop).toBe(true);
    expect(dropByPrice.savingsCop).toBe(20000);

    // Simular PriceLockToken activo
    const token = createPriceLockToken({
      productId: product.id,
      variantId: product.variants[0].id,
      originalUnitPriceCop: product.price,
      lockedUnitPriceCop: Math.round(product.price * 0.88),
      sellerName: 'Taller Curado',
    });
    const dropByLock = getFavoritePriceDropInfo(fav!, product, {
      activeLock: token,
    });
    expect(dropByLock.hasPriceDrop).toBe(true);
    expect(dropByLock.effectivePriceCop).toBe(token.lockedUnitPriceCop);
  });

  it('valida estructura de Snapshot JSON, inserta producto Snap-to-List y restaura Dexie + localStorage', async () => {
    const customProduct = {
      ...PRODUCTS[0],
      id: 'snap-test-001',
      code: 'SNP-9999',
      name: 'Reloj Editorial Titanio Snap',
      shortLabel: 'Reloj Snap',
    };

    await upsertPublishedProduct(customProduct);
    await toggleFavoriteInDb(customProduct);
    window.localStorage.setItem('ec_gamify_v1', JSON.stringify({ points: 340 }));

    const snapshot = await buildWecomSnapshot();
    expect(validateSnapshotSchema(snapshot).ok).toBe(true);
    expect(validateSnapshotSchema({ app: 'otro' }).ok).toBe(false);

    // Limpiar todo y restaurar desde snapshot
    await wecomDb.products.clear();
    await wecomDb.favorites.clear();
    window.localStorage.clear();

    const restored = await restoreWecomSnapshot(snapshot);
    expect(restored.ok).toBe(true);

    const restoredProd = await wecomDb.products.get('snap-test-001');
    const restoredFav = await wecomDb.favorites.get('snap-test-001');
    expect(restoredProd?.name).toBe('Reloj Editorial Titanio Snap');
    expect(restoredFav?.productId).toBe('snap-test-001');
    expect(window.localStorage.getItem('ec_gamify_v1')).toContain('340');
  });

  it('mantiene soundFx seguro sin AudioContext, persiste [ SFX ] y filtra INFO de TFLite XNNPACK', () => {
    setSfxEnabled(false);
    expect(isSfxEnabled()).toBe(false);
    expect(() => soundFx.playTick()).not.toThrow();
    expect(() => soundFx.playDrop()).not.toThrow();
    expect(() => soundFx.playReward()).not.toThrow();

    setSfxEnabled(true);
    expect(isSfxEnabled()).toBe(true);

    expect(
      isHarmlessMediaPipeInfoMessage([
        'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.',
      ])
    ).toBe(true);
    expect(
      isHarmlessMediaPipeInfoMessage(['Error real de red al cargar modelo'])
    ).toBe(false);
  });
});
