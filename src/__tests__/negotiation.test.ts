import { describe, expect, it } from 'vitest';
import {
  createPriceLockToken,
  detectDlpEvasion,
  evaluateOffer,
  getActivePriceLock,
  getPriceLockKey,
  isPriceLockValid,
  PRICE_LOCK_DURATION_MS,
} from '../utils/negotiation';
import { calculateCartTotals } from '../utils/pricing';

describe('Filtro DLP anti-evasión y ciclo de PriceLockToken', () => {
  it('bloquea teléfonos, wa.me, @usuarios, correos y pagos externos', () => {
    expect(detectDlpEvasion('Escríbeme al 300 456 7890 por favor').blocked).toBe(
      true
    );
    expect(detectDlpEvasion('Mi link es wa.me/573001112233').blocked).toBe(true);
    expect(detectDlpEvasion('Búscame en t.me/atelier_col').blocked).toBe(true);
    expect(detectDlpEvasion('Mi insta @camila_tienda').blocked).toBe(true);
    expect(detectDlpEvasion('Envía cotización a ventas@correo.co').blocked).toBe(
      true
    );
    expect(detectDlpEvasion('Te transfiero por Nequi directo').blocked).toBe(
      true
    );
  });

  it('permite preguntas legítimas sobre materiales, talla o envío', () => {
    const clean = detectDlpEvasion(
      '¿Este modelo incluye estuche rígido y despacho rápido a Medellín?'
    );
    expect(clean.blocked).toBe(false);
  });

  it('acepta ofertas >= 82%, contraoferta entre 70-81% y expira exactamente a los 15 minutos', () => {
    const accepted = evaluateOffer(100000, 85000);
    expect(accepted.status).toBe('accepted');
    expect(accepted.agreedPriceCop).toBe(85000);

    const counter = evaluateOffer(100000, 74000);
    expect(counter.status).toBe('counter');
    expect(counter.agreedPriceCop).toBe(85000);

    const t0 = 1_700_000_000_000;
    const token = createPriceLockToken({
      productId: 'tech-studio-anc',
      variantId: 'anc-midnight',
      originalUnitPriceCop: 129900,
      lockedUnitPriceCop: 110400,
      sellerName: 'Atelier Circuito Bogotá',
      now: t0,
    });

    expect(isPriceLockValid(token, t0 + 60_000)).toBe(true);
    expect(isPriceLockValid(token, t0 + PRICE_LOCK_DURATION_MS + 1)).toBe(false);

    const locks = {
      [getPriceLockKey('tech-studio-anc', 'anc-midnight')]: token,
    };

    // Solo aplica al SKU + variante negociados
    expect(
      getActivePriceLock(locks, 'tech-studio-anc', 'anc-midnight', t0 + 10_000)
    ).not.toBeNull();
    expect(
      getActivePriceLock(locks, 'tech-chrono-watch', 'watch-45', t0 + 10_000)
    ).toBeNull();

    // Convive sin conflicto con el cupón WECOM30
    const cartTotals = calculateCartTotals(
      [
        {
          unitPrice: token.lockedUnitPriceCop,
          unitOriginalPrice: 259800,
          quantity: 1,
        },
      ],
      'WECOM30'
    );
    expect(cartTotals.couponEligible).toBe(true);
    expect(cartTotals.discountAmount).toBe(Math.round(110400 * 0.3));
  });
});
