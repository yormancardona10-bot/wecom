import { FREE_SHIPPING_THRESHOLD, formatCOP } from '../data/catalog';
import type { AntioquiaMunicipality, DeliveryMode } from '../types/store';

export const ABURRA_MUNICIPALITIES: readonly AntioquiaMunicipality[] = [
  'Medellín',
  'Itagüí',
  'Envigado',
  'Sabaneta',
  'Bello',
] as const;

export interface DeliveryEstimate {
  municipality: AntioquiaMunicipality;
  mode: DeliveryMode;
  shippingCostCop: number;
  isFree: boolean;
  windowLabel: string;
  estimatedDateText: string;
  pickupSummary: string;
}

const SAME_DAY_HUBS: ReadonlySet<AntioquiaMunicipality> = new Set([
  'Medellín',
  'Envigado',
  'Itagüí',
]);

function formatSpanishShortDate(date: Date): string {
  return date.toLocaleDateString('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function estimateAburraDelivery(params: {
  municipality: AntioquiaMunicipality;
  mode: DeliveryMode;
  subtotalCop: number;
  referenceDate?: Date;
}): DeliveryEstimate {
  const {
    municipality,
    mode,
    subtotalCop,
    referenceDate = new Date(),
  } = params;

  const base = new Date(referenceDate.getTime());
  const minDays = SAME_DAY_HUBS.has(municipality) ? 1 : 1;
  const maxDays = SAME_DAY_HUBS.has(municipality) ? 2 : 3;

  const minDate = new Date(base);
  minDate.setDate(base.getDate() + minDays);

  const maxDate = new Date(base);
  maxDate.setDate(base.getDate() + maxDays);

  if (mode === 'store_pickup') {
    return {
      municipality,
      mode,
      shippingCostCop: 0,
      isFree: true,
      windowLabel: 'Listo hoy en punto oficial',
      estimatedDateText: `Recoge hoy en ${municipality} · $0 COP`,
      pickupSummary: 'Recogida en local ($0 COP)',
    };
  }

  const qualifiesFree = subtotalCop >= FREE_SHIPPING_THRESHOLD;
  const baseFee = SAME_DAY_HUBS.has(municipality) ? 7900 : 9900;
  const shippingCostCop = qualifiesFree ? 0 : baseFee;

  const rangeText = `${formatSpanishShortDate(minDate)} – ${formatSpanishShortDate(maxDate)}`;

  return {
    municipality,
    mode,
    shippingCostCop,
    isFree: qualifiesFree,
    windowLabel: SAME_DAY_HUBS.has(municipality)
      ? 'Domicilio 24–48h'
      : 'Domicilio 24–72h',
    estimatedDateText: qualifiesFree
      ? `Llega entre ${rangeText} · Envío GRATIS ($0 COP)`
      : `Llega entre ${rangeText} · Tarifa ${formatCOP(shippingCostCop)} COP`,
    pickupSummary: 'Recogida en local ($0 COP)',
  };
}
