import {
  COUPONS,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_COST,
} from '../data/catalog';
import type {
  CheckoutDeliveryMode,
  CheckoutFormData,
  CheckoutPaymentMethod,
} from '../types/store';

export interface ColombiaCityShipping {
  id: string;
  label: string;
  baseShippingCop: number;
  promiseWindow: string;
}

export const COLOMBIA_CITIES: ColombiaCityShipping[] = [
  { id: 'Bogotá', label: 'Bogotá', baseShippingCop: 11900, promiseWindow: '24–36h' },
  { id: 'Medellín', label: 'Medellín', baseShippingCop: 9900, promiseWindow: '24h' },
  { id: 'Envigado', label: 'Envigado', baseShippingCop: 8900, promiseWindow: 'Mismo día' },
  { id: 'Itagüí', label: 'Itagüí', baseShippingCop: 8900, promiseWindow: 'Mismo día' },
  { id: 'Sabaneta', label: 'Sabaneta', baseShippingCop: 8900, promiseWindow: 'Mismo día' },
  { id: 'Bello', label: 'Bello', baseShippingCop: 9500, promiseWindow: '24h' },
  { id: 'Cali', label: 'Cali', baseShippingCop: 11900, promiseWindow: '24–48h' },
  {
    id: 'Barranquilla',
    label: 'Barranquilla',
    baseShippingCop: 12900,
    promiseWindow: '24–48h',
  },
  {
    id: 'Otra ciudad',
    label: 'Otra ciudad',
    baseShippingCop: 14900,
    promiseWindow: '24–48h',
  },
];

export const ABURRA_PICKUP_POINTS = [
  {
    id: 'studio-medellin',
    label: 'Studio Medellín · Laureles (Circular 73B # 39-18)',
    city: 'Medellín',
    hours: 'Lun–Sáb 8:30 a.m. – 6:30 p.m.',
  },
  {
    id: 'atelier-bogota',
    label: 'Atelier Sede El Poblado · Provenza (Cra. 35 # 7-42)',
    city: 'Medellín',
    hours: 'Lun–Sáb 9:00 a.m. – 7:00 p.m.',
  },
  {
    id: 'optics-lab-co',
    label: 'Optics Lab CO · Envigado Jardines (Cll 37 Sur # 43A-24)',
    city: 'Envigado',
    hours: 'Lun–Sáb 9:30 a.m. – 6:30 p.m.',
  },
  {
    id: 'botanic-house',
    label: 'Botanic House · Itagüí Parque Principal (Cra. 50 # 51-36)',
    city: 'Itagüí',
    hours: 'Lun–Vie 8:00 a.m. – 6:00 p.m.',
  },
] as const;

export const PAYMENT_METHOD_OPTIONS: Array<{
  id: CheckoutPaymentMethod;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'pse',
    title: 'PSE',
    subtitle: 'Débito directo desde tu banco en Colombia',
    badge: 'Escrow inmediato',
  },
  {
    id: 'nequi_daviplata',
    title: 'Nequi / Daviplata',
    subtitle: 'Confirmación móvil instantánea sin recargos',
    badge: '0% comisión',
  },
  {
    id: 'tarjeta',
    title: 'Tarjeta',
    subtitle: 'Crédito o débito Visa, Mastercard o Amex',
    badge: 'Cuotas COP',
  },
  {
    id: 'contraentrega',
    title: 'Contraentrega',
    subtitle: 'Pagas al recibir y validar el código PIN/QR',
    badge: 'Pago en puerta',
  },
];

export function formatPaymentMethodLabel(method: CheckoutPaymentMethod): string {
  switch (method) {
    case 'pse':
      return 'PSE';
    case 'nequi_daviplata':
      return 'Nequi / Daviplata';
    case 'tarjeta':
      return 'Tarjeta';
    case 'contraentrega':
      return 'Contraentrega';
  }
}

export function getCityShippingOption(city: string): ColombiaCityShipping {
  const normalized = city.trim().toLowerCase();
  if (!normalized) {
    return {
      id: 'Otra ciudad',
      label: 'Otra ciudad',
      baseShippingCop: STANDARD_SHIPPING_COST,
      promiseWindow: '24–48h',
    };
  }

  const matched = COLOMBIA_CITIES.find(
    (item) =>
      item.id.toLowerCase() === normalized ||
      item.label.toLowerCase() === normalized
  );
  if (matched) return matched;

  return {
    id: 'Otra ciudad',
    label: city.trim(),
    baseShippingCop: 14900,
    promiseWindow: '24–48h',
  };
}

export interface CheckoutShippingEstimate {
  shippingCost: number;
  isFreeShipping: boolean;
  unlockReason: 'threshold_80k' | 'coupon_enviogratis' | 'local_pickup' | 'none';
  promiseWindow: string;
  amountToFreeShipping: number;
  shippingStatusLabel: string;
}

export function calculateCheckoutShipping(
  subtotal: number,
  couponCode: string | null,
  city: string,
  deliveryMode: CheckoutDeliveryMode = 'domicilio'
): CheckoutShippingEstimate {
  if (deliveryMode === 'recogida') {
    return {
      shippingCost: 0,
      isFreeShipping: true,
      unlockReason: 'local_pickup',
      promiseWindow: 'Listo en 2h · Recogida en local',
      amountToFreeShipping: 0,
      shippingStatusLabel: '$0 COP — Recogida en local sin costo',
    };
  }

  const cityOpt = getCityShippingOption(city);
  const normalizedCoupon = couponCode ? couponCode.trim().toUpperCase() : null;
  const couponDef = normalizedCoupon ? COUPONS[normalizedCoupon] ?? null : null;
  const couponEligible = Boolean(couponDef && subtotal >= couponDef.minOrder);

  const unlockedByThreshold = subtotal >= FREE_SHIPPING_THRESHOLD;
  const unlockedByCoupon = Boolean(couponDef?.freeShipping && couponEligible);
  const isFreeShipping = subtotal === 0 || unlockedByThreshold || unlockedByCoupon;

  const unlockReason: CheckoutShippingEstimate['unlockReason'] =
    unlockedByThreshold
      ? 'threshold_80k'
      : unlockedByCoupon
        ? 'coupon_enviogratis'
        : 'none';

  const shippingCost = isFreeShipping ? 0 : cityOpt.baseShippingCop;
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const shippingStatusLabel = isFreeShipping
    ? '$0 COP — Envío Gratis desbloqueado'
    : `$${shippingCost.toLocaleString('es-CO')} COP · Promesa ${cityOpt.promiseWindow}`;

  return {
    shippingCost,
    isFreeShipping,
    unlockReason,
    promiseWindow: cityOpt.promiseWindow,
    amountToFreeShipping,
    shippingStatusLabel,
  };
}

export type CheckoutFieldName = 'fullName' | 'phone' | 'email' | 'city' | 'address';
export type CheckoutFieldErrors = Partial<Record<CheckoutFieldName, string>>;

export function normalizeColombianPhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function formatColombianPhoneInput(raw: string): string {
  const digits = normalizeColombianPhone(raw).slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateCheckoutField(
  field: CheckoutFieldName,
  value: string,
  deliveryMode: CheckoutDeliveryMode = 'domicilio'
): string | null {
  const trimmed = value.trim();

  switch (field) {
    case 'fullName': {
      if (trimmed.length < 3) {
        return 'Escribe tu nombre completo (mínimo 3 caracteres).';
      }
      if (!/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(trimmed)) {
        return 'Ingresa un nombre válido con letras.';
      }
      return null;
    }
    case 'phone': {
      const digits = normalizeColombianPhone(trimmed);
      if (digits.length !== 10 || !digits.startsWith('3')) {
        return 'Ingresa un celular colombiano de 10 dígitos (ej. 300 456 7890).';
      }
      return null;
    }
    case 'email': {
      if (!trimmed) {
        return null;
      }
      if (!SIMPLE_EMAIL_RE.test(trimmed)) {
        return 'Escribe un correo válido para enviarte tu comprobante (ej. camila@correo.com).';
      }
      return null;
    }
    case 'city': {
      if (trimmed.length < 2) {
        return 'Selecciona o escribe tu ciudad de destino en Colombia.';
      }
      return null;
    }
    case 'address': {
      if (deliveryMode === 'recogida') {
        return trimmed.length >= 3
          ? null
          : 'Selecciona el punto de recogida en el Valle de Aburrá.';
      }
      if (trimmed.length < 6) {
        return 'Incluye calle o carrera, número y complemento para entrega 24–48h.';
      }
      return null;
    }
  }
}

export function validateCheckoutStep1(
  form: Pick<CheckoutFormData, 'fullName' | 'phone' | 'city' | 'address' | 'deliveryMode'> & {
    email?: string;
  }
): { valid: boolean; errors: CheckoutFieldErrors } {
  const mode = form.deliveryMode ?? 'domicilio';
  const fields: CheckoutFieldName[] = ['fullName', 'phone', 'email', 'city', 'address'];
  const errors: CheckoutFieldErrors = {};

  for (const field of fields) {
    const raw = field === 'email' ? (form.email ?? '') : form[field];
    const err = validateCheckoutField(field, raw, mode);
    if (err) {
      errors[field] = err;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
