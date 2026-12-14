import { describe, expect, it } from 'vitest';
import { PRODUCTS } from '../../data/catalog';
import type { DbOrderRecord } from '../../db/wecomDb';
import {
  calculateCheckoutShipping,
  validateCheckoutField,
  validateCheckoutStep1,
} from '../checkout';
import { searchHelpFaq } from '../helpFaq';
import { buildProductReviewSummary } from '../reviews';
import {
  applySubfilterAndSort,
  buildDynamicSubfilters,
} from '../subcategoryFilters';

describe('Fase 11 — Checkout Baymard (envío transparente + validación inline)', () => {
  it('cobra flete estándar por ciudad cuando el subtotal es menor a $80.000 COP sin cupón', () => {
    const bogota = calculateCheckoutShipping(49900, null, 'Bogotá');
    expect(bogota.isFreeShipping).toBe(false);
    expect(bogota.shippingCost).toBe(11900);
    expect(bogota.promiseWindow).toBe('24–36h');
    expect(bogota.amountToFreeShipping).toBe(30100);

    const medellin = calculateCheckoutShipping(49900, null, 'Medellín');
    expect(medellin.isFreeShipping).toBe(false);
    expect(medellin.shippingCost).toBe(9900);
    expect(medellin.promiseWindow).toBe('24h');
  });

  it('desbloquea $0 COP — Envío Gratis automáticamente al alcanzar $80.000 COP', () => {
    const res = calculateCheckoutShipping(80000, null, 'Cali');
    expect(res.isFreeShipping).toBe(true);
    expect(res.shippingCost).toBe(0);
    expect(res.unlockReason).toBe('threshold_80k');
    expect(res.shippingStatusLabel).toContain('$0 COP — Envío Gratis desbloqueado');
  });

  it('desbloquea $0 COP — Envío Gratis con cupón ENVIOGRATIS incluso bajo $80.000 COP', () => {
    const res = calculateCheckoutShipping(38900, 'ENVIOGRATIS', 'Barranquilla');
    expect(res.isFreeShipping).toBe(true);
    expect(res.shippingCost).toBe(0);
    expect(res.unlockReason).toBe('coupon_enviogratis');
  });

  it('valida inline nombre, celular colombiano de 10 dígitos, ciudad y dirección', () => {
    expect(validateCheckoutField('fullName', 'An')).not.toBeNull();
    expect(validateCheckoutField('fullName', 'Camila Restrepo')).toBeNull();

    expect(validateCheckoutField('phone', '300123')).not.toBeNull();
    expect(validateCheckoutField('phone', '1234567890')).not.toBeNull();
    expect(validateCheckoutField('phone', '300 456 7890')).toBeNull();

    expect(validateCheckoutField('address', 'Cll 1')).not.toBeNull();
    expect(validateCheckoutField('address', 'Calle 10 # 43A-20')).toBeNull();

    const stepInvalid = validateCheckoutStep1({
      fullName: 'Camila Restrepo',
      phone: '30012',
      city: 'Medellín',
      address: 'Calle 10 # 43A-20',
    });
    expect(stepInvalid.valid).toBe(false);
    expect(stepInvalid.errors.phone).toBeDefined();

    const stepValid = validateCheckoutStep1({
      fullName: 'Camila Restrepo',
      phone: '300 456 7890',
      city: 'Medellín',
      address: 'Calle 10 # 43A-20',
    });
    expect(stepValid.valid).toBe(true);
    expect(stepValid.errors).toEqual({});
  });
});

describe('Fase 11 — SubcategoryBar dinámico y ordenamiento', () => {
  it('nunca genera facetas con conteo 0 y mantiene Todos (N)', () => {
    const techSubset = PRODUCTS.filter(
      (p) => p.categoryId === 'tech-core' || p.categoryId === 'electro-lab'
    );
    const facets = buildDynamicSubfilters(techSubset);

    expect(facets[0]).toEqual({
      id: 'all',
      label: 'Todos',
      count: techSubset.length,
    });
    expect(facets.every((f) => f.count > 0)).toBe(true);
    expect(facets.some((f) => f.id === 'fashion')).toBe(false);
    expect(facets.some((f) => f.id === 'living')).toBe(false);
  });

  it('ordena correctamente por menor precio COP, mayor precio COP y mejor valorados', () => {
    const sortedAsc = applySubfilterAndSort(PRODUCTS, 'all', 'price_asc');
    expect(sortedAsc[0].price).toBeLessThanOrEqual(sortedAsc[1].price);

    const sortedDesc = applySubfilterAndSort(PRODUCTS, 'all', 'price_desc');
    expect(sortedDesc[0].price).toBeGreaterThanOrEqual(sortedDesc[1].price);

    const sortedRating = applySubfilterAndSort(PRODUCTS, 'all', 'rating');
    expect(sortedRating[0].rating).toBeGreaterThanOrEqual(sortedRating[1].rating);
  });
});

describe('Fase 11 — ProductReviewsSection sin contadores 0 (0)', () => {
  it('muestra estado positivo Drop Recién Curado sin 0 (0) cuando no hay reseñas ni órdenes', () => {
    const freshProduct = {
      ...PRODUCTS[0],
      reviewCount: 0,
      rating: 0,
    };
    const summary = buildProductReviewSummary(freshProduct, []);

    expect(summary.mode).toBe('fresh_drop');
    if (summary.mode === 'fresh_drop') {
      expect(summary.headline).toBe('Drop Recién Curado · Garantía Escrow 100%');
      expect(summary.headline).not.toContain('0 (0)');
      expect(summary.subtitle).not.toContain('0 (0)');
      expect(summary.ctaLabel).toBe('Hacer una pregunta al vendedor');
    }
  });

  it('cuenta compras Escrow verificadas desde Dexie cuando existe una orden para el SKU', () => {
    const prod = { ...PRODUCTS[0], reviewCount: 0 };
    const orders: DbOrderRecord[] = [
      {
        id: 'WCM-9001',
        items: [
          {
            productName: prod.name,
            variantLabel: prod.variants[0]?.label ?? 'Único',
            quantity: 1,
            unitPriceCop: prod.price,
          },
        ],
        subtotalCop: prod.price,
        discountCop: 0,
        totalCop: prod.price,
        couponCode: null,
        paymentMethod: 'pse',
        customerCity: 'Bogotá',
        createdAt: Date.now(),
        displayDate: '14/12/2026',
        escrowStatus: 'RELEASED',
      },
    ];
    const summary = buildProductReviewSummary(prod, orders);
    expect(summary.mode).toBe('verified_reviews');
    if (summary.mode === 'verified_reviews') {
      expect(summary.verifiedEscrowCount).toBe(1);
      expect(summary.totalReviews).toBe(1);
      expect(summary.quickTags).toContain('Entrega 24h');
    }
  });
});

describe('Fase 12 — HelpConciergeDrawer búsqueda instantánea in-app', () => {
  it('encuentra respuestas sobre envío 24–48h, Escrow, PIN/QR y cupones sin enlaces externos', () => {
    const escrowHits = searchHelpFaq('escrow');
    expect(escrowHits.length).toBeGreaterThanOrEqual(1);
    expect(escrowHits.some((h) => h.id === 'faq-escrow-custody')).toBe(true);

    const shippingHits = searchHelpFaq('24h');
    expect(shippingHits.some((h) => h.id === 'faq-shipping-24-48h')).toBe(true);

    const couponHits = searchHelpFaq('VELOZA35');
    expect(couponHits.some((h) => h.couponCode === 'VELOZA35')).toBe(true);

    const enviogratisHits = searchHelpFaq('ENVIOGRATIS');
    expect(enviogratisHits.some((h) => h.couponCode === 'ENVIOGRATIS')).toBe(true);

    const pinHits = searchHelpFaq('PIN QR');
    expect(pinHits.some((h) => h.id === 'faq-pin-qr')).toBe(true);
  });
});
