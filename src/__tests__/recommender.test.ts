import { beforeEach, describe, expect, it } from 'vitest';
import { PRODUCTS } from '../data/catalog';
import {
  getRecommendedProducts,
  getSmartCartAddons,
  hasBehaviorHistory,
  recordProductInteraction,
} from '../utils/recommender';

describe('Recomendador local wecom_behavior_v1', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('registra interacciones de categoría y prioriza afinidad en recomendaciones', () => {
    expect(hasBehaviorHistory()).toBe(false);

    const opticsProd = PRODUCTS.find((p) => p.categoryId === 'optics-film')!;
    recordProductInteraction(opticsProd, 9000);
    recordProductInteraction(opticsProd, 7500);

    expect(hasBehaviorHistory()).toBe(true);

    const recs = getRecommendedProducts(PRODUCTS, [opticsProd.id], 4);
    expect(recs.length).toBe(4);
    expect(recs.some((r) => r.product.categoryId === 'optics-film')).toBe(true);
    expect(recs.some((r) => r.reason.includes('Afinidad'))).toBe(true);
  });

  it('reordena add-ons del carrito excluyendo ítems actuales y ajustando al hito faltante', () => {
    const techProd = PRODUCTS.find((p) => p.categoryId === 'tech-core')!;
    recordProductInteraction(techProd, 12000);

    const addons = getSmartCartAddons(PRODUCTS, [techProd.id], 50000, 4);
    expect(addons.length).toBeGreaterThan(0);
    expect(addons.length).toBeLessThanOrEqual(4);
    expect(addons.every((a) => a.id !== techProd.id)).toBe(true);
    expect(addons.every((a) => a.price <= 95000)).toBe(true);
  });
});
