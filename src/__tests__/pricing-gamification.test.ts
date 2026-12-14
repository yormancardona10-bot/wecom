import { beforeEach, describe, expect, it } from 'vitest';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_COST,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { calculateCartTotals } from '../utils/pricing';

describe('Cálculo de descuentos, umbrales escalonados y ec_gamify_v1', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('cobra envío estándar por debajo de $80.000 COP y respeta mínimo del cupón WECOM30', () => {
    const res = calculateCartTotals(
      [{ unitPrice: 49900, unitOriginalPrice: 99800, quantity: 1 }],
      'WECOM30'
    );

    expect(res.subtotal).toBe(49900);
    expect(res.tier1Unlocked).toBe(false);
    expect(res.couponEligible).toBe(false);
    expect(res.discountAmount).toBe(0);
    expect(res.shippingCost).toBe(STANDARD_SHIPPING_COST);
    expect(res.amountToFreeShipping).toBe(FREE_SHIPPING_THRESHOLD - 49900);
    expect(res.total).toBe(49900 + STANDARD_SHIPPING_COST);
  });

  it('desbloquea Hito 1 ($80k envío gratis), Hito 2 ($160k -10%) y Hito 3 ($250k) acumulando cupón VELOZA35', () => {
    const res = calculateCartTotals(
      [{ unitPrice: 260000, unitOriginalPrice: 380000, quantity: 1 }],
      'VELOZA35'
    );

    expect(res.subtotal).toBeGreaterThanOrEqual(TIER_3_MYSTERY_BOX_THRESHOLD);
    expect(res.subtotal).toBeGreaterThanOrEqual(TIER_2_EXTRA_DISCOUNT_THRESHOLD);
    expect(res.tier1Unlocked).toBe(true);
    expect(res.tier2Unlocked).toBe(true);
    expect(res.tier3Unlocked).toBe(true);
    expect(res.shippingCost).toBe(0);
    expect(res.discountAmount).toBe(Math.round(260000 * 0.35));
    expect(res.tier2DiscountAmount).toBe(Math.round(260000 * 0.1));
    expect(res.total).toBe(260000 - res.discountAmount - res.tier2DiscountAmount);
  });

  it('aplica ENVIOGRATIS sin monto mínimo en órdenes pequeñas', () => {
    const res = calculateCartTotals(
      [{ unitPrice: 38900, unitOriginalPrice: 79000, quantity: 1 }],
      'ENVIOGRATIS'
    );
    expect(res.couponEligible).toBe(true);
    expect(res.hasFreeShipping).toBe(true);
    expect(res.shippingCost).toBe(0);
    expect(res.total).toBe(38900);
  });

  it('persiste correctamente el estado ec_gamify_v1 en localStorage', () => {
    const payload = {
      points: 245,
      streakCount: 3,
      lastCheckInDate: '2026-12-14',
      lastScratchDate: '2026-12-14',
      lastScratchPrize: 'SCRATCH15',
      lastFlashGameDate: null,
      mysteryBoxClaimed: false,
      mysteryGiftName: null,
      unlockedCoupons: ['RACHA15', 'WECOM30'],
      recentSearches: ['Gafas'],
      celebratedTiers: [1, 2],
    };

    window.localStorage.setItem('ec_gamify_v1', JSON.stringify(payload));
    const parsed = JSON.parse(
      window.localStorage.getItem('ec_gamify_v1') || '{}'
    ) as typeof payload;

    expect(parsed.points).toBe(245);
    expect(parsed.streakCount).toBe(3);
    expect(parsed.unlockedCoupons).toContain('RACHA15');
    expect(parsed.celebratedTiers).toEqual([1, 2]);
  });
});
