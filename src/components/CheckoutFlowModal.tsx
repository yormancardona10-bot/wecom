import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  MapPin,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { FREE_SHIPPING_THRESHOLD, formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  AntioquiaMunicipality,
  CheckoutFormData,
  ConfirmedOrder,
  CouponDefinition,
  PriceLockToken,
  Product,
  ProductVariant,
} from '../types/store';
import {
  COLOMBIA_CITIES,
  PAYMENT_METHOD_OPTIONS,
  calculateCheckoutShipping,
  formatPaymentMethodLabel,
  validateCheckoutField,
  validateCheckoutStep1,
  type CheckoutFieldErrors,
  type CheckoutFieldName,
} from '../utils/checkout';
import { haptics } from '../utils/haptics';
import { generateDeterministicPin, renderQrSvgDataUrl } from '../utils/qrSvg';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCOP } from './ui/AnimatedNumber';

export interface CheckoutCartLine {
  productId: string;
  variantId: string;
  quantity: number;
  product: Product;
  variant: ProductVariant;
  unitPrice: number;
  lineTotal: number;
  priceLock?: PriceLockToken | null;
}

interface CheckoutFlowModalProps {
  isOpen: boolean;
  cart: CheckoutCartLine[];
  subtotal: number;
  discountAmount: number;
  tier2DiscountAmount: number;
  activeCoupon: CouponDefinition | null;
  couponEligible: boolean;
  mysteryBoxClaimed: boolean;
  mysteryGiftName: string | null;
  defaultUserName?: string;
  defaultUserCity?: string;
  onClose: () => void;
  onBackToCart: () => void;
  onSubmitOrder: (customer: CheckoutFormData) => ConfirmedOrder;
  onOpenEscrowOrders?: () => void;
}

export function CheckoutFlowModal({
  isOpen,
  cart,
  subtotal,
  discountAmount,
  tier2DiscountAmount,
  activeCoupon,
  couponEligible,
  mysteryBoxClaimed,
  mysteryGiftName,
  defaultUserName = '',
  defaultUserCity = 'Bogotá',
  onClose,
  onBackToCart,
  onSubmitOrder,
  onOpenEscrowOrders,
}: CheckoutFlowModalProps) {
  const [step, setStep] = useState<'shipping' | 'payment' | 'confirmed'>('shipping');
  const [selectedCityPreset, setSelectedCityPreset] = useState<string>(() => {
    const match = COLOMBIA_CITIES.find(
      (c) =>
        c.id !== 'Otra ciudad' &&
        c.id.toLowerCase() === defaultUserCity.trim().toLowerCase()
    );
    return match ? match.id : 'Bogotá';
  });
  const [deliveryMode, setDeliveryMode] = useState<'urban_aburra' | 'store_pickup' | undefined>(undefined);
  const [aburraMunicipality, setAburraMunicipality] = useState<string>('');
  const MUNICIPIOS: AntioquiaMunicipality[] = [
    'Medellín',
    'Itagüí',
    'Envigado',
    'Sabaneta',
    'Bello',
  ];
  const [form, setForm] = useState<CheckoutFormData>(() => ({
    fullName: defaultUserName,
    phone: '',
    city: defaultUserCity || 'Bogotá',
    address: '',
    paymentMethod: 'pse',
    deliveryMode,
    aburraMunicipality,
  }));
  const [touched, setTouched] = useState<Partial<Record<CheckoutFieldName, boolean>>>({});
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (isOpen && cart.length > 0 && step === 'confirmed') {
      setStep('shipping');
      setConfirmedOrder(null);
    }
  }, [isOpen, cart.length, step]);

  const effectiveCouponCode =
    couponEligible && activeCoupon ? activeCoupon.code : null;

  const shippingEstimate = useMemo(() => {
    if (deliveryMode === 'store_pickup') {
      return {
        shippingCost: 0,
        isFreeShipping: true,
        unlockReason: 'none' as const,
        promiseWindow: 'Al instante',
        amountToFreeShipping: 0,
        shippingStatusLabel: '$0 COP — Recogida en local',
      };
    }
    return calculateCheckoutShipping(subtotal, effectiveCouponCode, form.city);
  }, [subtotal, effectiveCouponCode, form.city, deliveryMode]);

  const hasPriceLockItems = useMemo(
    () => cart.some((line) => Boolean(line.priceLock)),
    [cart]
  );

  const totalUnits = cart.reduce((sum, line) => sum + line.quantity, 0);

  const finalTotal = Math.max(
    0,
    subtotal - discountAmount - tier2DiscountAmount + shippingEstimate.shippingCost
  );

  const buildComprobanteHTML = (order: ConfirmedOrder): string => {
    const pin = order.deliveryPin ?? generateDeterministicPin(order.orderNumber);
    const qrDataUrl = renderQrSvgDataUrl(`${order.orderNumber}:${pin}:WECOM-ESCROW`);
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Comprobante de Orden ${order.orderNumber}</title>
</head>
<body>
<h1>Comprobante de Orden</h1>
<p><strong>Número de orden:</strong> ${order.orderNumber}</p>
<img src="${qrDataUrl}" alt="Código QR de entrega" width="150" height="150"/>
<p><strong>PIN de entrega:</strong> ${pin}</p>
<p><strong>Total:</strong> ${formatCOP(order.total)} COP</p>
</body>
</html>`;
  };

  const handleSaveComprobante = () => {
    if (!confirmedOrder) return;
    const html = buildComprobanteHTML(confirmedOrder);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comprobante-${confirmedOrder.orderNumber}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const handleFieldChange = (field: CheckoutFieldName, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (touched[field]) {
      const nextErr = validateCheckoutField(field, value);
      setErrors((prev) => ({
        ...prev,
        [field]: nextErr ?? undefined,
      }));
    }
  };

  const handleFieldBlur = (field: CheckoutFieldName) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateCheckoutField(field, form[field]);
    setErrors((prev) => ({
      ...prev,
      [field]: err ?? undefined,
    }));
  };

  const handleSelectCityPreset = (presetId: string) => {
    haptics.tick();
    setSelectedCityPreset(presetId);
    if (presetId === 'Otra ciudad') {
      setForm((prev) => ({ ...prev, city: '' }));
      setTouched((prev) => ({ ...prev, city: false }));
      setErrors((prev) => ({ ...prev, city: undefined }));
    } else {
      setForm((prev) => ({ ...prev, city: presetId }));
      setTouched((prev) => ({ ...prev, city: true }));
      setErrors((prev) => ({ ...prev, city: undefined }));
    }
  };

  const handleSelectDeliveryMode = (mode: 'urban_aburra' | 'store_pickup') => {
    haptics.tick();
    setDeliveryMode(mode);
    setForm((prev) => ({ ...prev, deliveryMode: mode }));
    if (mode === 'urban_aburra') {
      if (!aburraMunicipality) {
        setAburraMunicipality('Medellín');
        setForm((prev) => ({ ...prev, aburraMunicipality: 'Medellín', city: 'Medellín' }));
      } else {
        setForm((prev) => ({ ...prev, city: aburraMunicipality }));
      }
    } else if (mode === 'store_pickup') {
      setAburraMunicipality('');
      setForm((prev) => ({ ...prev, aburraMunicipality: '', city: '' }));
    }
  };

  const handleSelectAburraMunicipality = (municipio: string) => {
    haptics.tick();
    setAburraMunicipality(municipio);
    setForm((prev) => ({ ...prev, aburraMunicipality: municipio, city: municipio }));
  };

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutStep1(form);
    setTouched({
      fullName: true,
      phone: true,
      city: true,
      address: true,
    });
    setErrors(validation.errors);
    if (!validation.valid) {
      haptics.tick();
      return;
    }
    haptics.tap();
    setStep('payment');
  };

  const handleConfirmOrder = () => {
    const order = onSubmitOrder(form);
    haptics.success();
    setConfirmedOrder(order);
    setStep('confirmed');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-flow-title"
      onClick={onClose}
    >
      <m.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full sm:h-auto sm:max-h-[92vh] bg-[#F5F1E8] text-[#1C1917] sm:rounded-2xl border border-[#1C1917]/15 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Encabezado libre de distracciones: solo pasos 01 -> 02 + cierre */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#1C1917]/12 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28]">
              WECOM · Checkout Seguro
            </p>
            <h2
              id="checkout-flow-title"
              className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] sm:text-xs font-bold tracking-wider uppercase"
            >
              <span
                className={
                  step === 'shipping'
                    ? 'text-[#1C1917] underline decoration-[#C84B28] decoration-2 underline-offset-4'
                    : 'text-[#045743]'
                }
              >
                01. ENVÍO Y CIUDAD
              </span>
              <span aria-hidden="true" className="text-[#78716C]">
                →
              </span>
              <span
                className={
                  step === 'payment'
                    ? 'text-[#1C1917] underline decoration-[#C84B28] decoration-2 underline-offset-4'
                    : step === 'confirmed'
                      ? 'text-[#045743]'
                      : 'text-[#78716C]'
                }
              >
                02. PAGO PROTEGIDO ESCROW
              </span>
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar checkout"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Cuerpo scrollable */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-white border border-[#1E3528]/25 space-y-3">
                <div className="flex items-center gap-2 text-[#1E3528]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-base font-bold">
                    Orden {confirmedOrder.orderNumber} protegida en Escrow
                  </span>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Despacho programado para{' '}
                  <strong>{confirmedOrder.customer.fullName}</strong> en{' '}
                  <strong>{confirmedOrder.customer.city}</strong> (
                  {confirmedOrder.customer.address}). Promesa estimada:{' '}
                  <strong>{shippingEstimate.promiseWindow}</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#E8F3ED] text-[#1E3528] border border-[#1E3528]/20 font-bold">
                    PIN Entrega Escrow: {confirmedOrder.deliveryPin}
                  </span>
                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#F5F1E8] border border-[#1C1917]/15">
                    {formatPaymentMethodLabel(confirmedOrder.customer.paymentMethod)}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-2 text-xs tabular-nums">
                <p className="font-semibold text-[#1C1917]">Resumen de orden</p>
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productName}-${idx}`}
                    className="flex justify-between gap-2 text-[#57534E]"
                  >
                    <span className="truncate">
                      {item.quantity}× {item.productName} ({item.variantLabel})
                    </span>
                    <span className="font-semibold text-[#1C1917] shrink-0">
                      {formatCOP(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#1C1917]/10 flex justify-between font-bold text-sm text-[#1C1917]">
                  <span>Total pagado / retenido</span>
                  <span>{formatCOP(confirmedOrder.total)}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                {onOpenEscrowOrders && (
                  <ActionButton
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      onClose();
                      onOpenEscrowOrders();
                    }}
                    className="flex-1"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                    <span>Ver PIN / QR en Mis Órdenes</span>
                  </ActionButton>
                )}
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={handleSaveComprobante}
                  className="flex-1"
                >
                  Guardar comprobante
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={onClose}
                  className="flex-1 sm:flex-none min-w-0 whitespace-normal text-center leading-tight bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D]"
                >
                  <span className="whitespace-normal text-center leading-tight">
                    Confirmar y Proteger Pago ·
                  </span>
                  <AnimatedCOP value={finalTotal} />
                  <span>COP</span>
                </ActionButton>
              </div>
            </div>
          ) : step === 'shipping' ? (
            <form
              id="checkout-step-1-form"
              onSubmit={handleContinueToPayment}
              noValidate
              className="space-y-5 bg-[#F5F1E8]"
            >
              <div className="flex items-center justify-between gap-2">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onBackToCart();
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Volver a Tu Selección</span>
                </ActionButton>
                <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                  {totalUnits === 1 ? '1 producto' : `${totalUnits} productos`}
                </span>
                </div>

                {/* Selector de modo de entrega */}
                <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Modo de entrega</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <ActionButton
                      variant="pill-filter"
                      active={deliveryMode === 'urban_aburra'}
                      onClick={() => handleSelectDeliveryMode('urban_aburra')}
                      aria-pressed={deliveryMode === 'urban_aburra'}
                    >
                      Domicilio urbano (Valle de Aburrá)
                    </ActionButton>
                    <ActionButton
                      variant="pill-filter"
                      active={deliveryMode === 'store_pickup'}
                      onClick={() => handleSelectDeliveryMode('store_pickup')}
                      aria-pressed={deliveryMode === 'store_pickup'}
                    >
                      Recogida en local
                    </ActionButton>
                  </div>
                  {deliveryMode === 'urban_aburra' && (
                    <div className="space-y-1.5 pt-1">
                      <label htmlFor="checkout-aburra-municipality" className="block text-xs font-semibold">
                        Municipio de entrega
                      </label>
                      <div className="flex flex-wrap gap-2.5">
                        {MUNICIPIOS.map((mun) => {
                          const isActive = aburraMunicipality === mun;
                          return (
                            <ActionButton
                              key={mun}
                              variant="pill-filter"
                              active={isActive}
                              onClick={() => handleSelectAburraMunicipality(mun)}
                              aria-pressed={isActive}
                            >
                              {mun}
                            </ActionButton>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Selector rápido de ciudades principales de Colombia */}
                <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Ciudad de entrega en Colombia</span>
                  </label>
                  <span className="font-mono text-[10px] text-[#045743] font-bold">
                    Promesa {shippingEstimate.promiseWindow}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {COLOMBIA_CITIES.map((cityOpt) => {
                    const isActive = selectedCityPreset === cityOpt.id;
                    return (
                      <ActionButton
                        key={cityOpt.id}
                        variant="pill-filter"
                        active={isActive}
                        onClick={() => handleSelectCityPreset(cityOpt.id)}
                        aria-pressed={isActive}
                      >
                        {cityOpt.label}
                      </ActionButton>
                    );
                  })}
                </div>

                {selectedCityPreset === 'Otra ciudad' && (
                  <div className="space-y-1.5 pt-1">
                    <label htmlFor="checkout-city-custom" className="block text-xs font-semibold">
                      Nombre de tu ciudad o municipio
                    </label>
                    <input
                      id="checkout-city-custom"
                      type="text"
                      value={form.city}
                      onChange={(e) => handleFieldChange('city', e.target.value)}
                      onBlur={() => handleFieldBlur('city')}
                      placeholder="Ej. Pereira, Manizales, Chía"
                      aria-invalid={Boolean(errors.city)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                        errors.city
                          ? 'border-[#9E1B32]'
                          : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                    >
                      {errors.city ?? ''}
                    </p>
                  </div>
                )}

                {/* Tarjeta transparente de envío calculado ANTES del pago */}
                <div
                  aria-live="polite"
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                    shippingEstimate.isFreeShipping
                      ? 'bg-[#E8F3ED] border-[#1E3528]/25 text-[#1E3528]'
                      : 'bg-[#F5F1E8] border-[#1C1917]/12 text-[#1C1917]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{shippingEstimate.shippingStatusLabel}</span>
                  </div>
                  <span className="font-mono text-[10px]">
                    {shippingEstimate.isFreeShipping
                      ? shippingEstimate.unlockReason === 'coupon_enviogratis'
                        ? 'Cupón ENVIOGRATIS activo'
                        : `Superaste ${formatCOP(FREE_SHIPPING_THRESHOLD)}`
                      : `Faltan ${formatCOP(shippingEstimate.amountToFreeShipping)} para envío gratis`}
                  </span>
                </div>
              </div>

              {/* Campos de contacto y dirección con validación inline onBlur */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label htmlFor="checkout-full-name" className="block text-xs font-semibold">
                      Nombre completo
                    </label>
                    <input
                      id="checkout-full-name"
                      type="text"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(e) => handleFieldChange('fullName', e.target.value)}
                      onBlur={() => handleFieldBlur('fullName')}
                      placeholder="Ej. Camila Restrepo"
                      aria-invalid={Boolean(errors.fullName)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                        errors.fullName
                          ? 'border-[#9E1B32]'
                          : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                    >
                      {errors.fullName ?? ''}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="checkout-phone" className="block text-xs font-semibold">
                      Celular colombiano (10 dígitos)
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => handleFieldChange('phone', e.target.value)}
                      onBlur={() => handleFieldBlur('phone')}
                      placeholder="300 456 7890"
                      aria-invalid={Boolean(errors.phone)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs font-mono bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                        errors.phone
                          ? 'border-[#9E1B32]'
                          : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                    >
                      {errors.phone ?? ''}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="checkout-address" className="block text-xs font-semibold">
                    Dirección exacta de entrega
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(e) => handleFieldChange('address', e.target.value)}
                    onBlur={() => handleFieldBlur('address')}
                    placeholder="Calle 10 # 43A-20, Apto 301 · Barrio"
                    aria-invalid={Boolean(errors.address)}
                    className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                      errors.address
                        ? 'border-[#9E1B32]'
                        : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                    }`}
                  />
                  <p
                    aria-live="polite"
                    className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                  >
                    {errors.address ?? ''}
                  </p>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-5 bg-[#F5F1E8]">
              {/* Resumen compacto del destino */}
              <div className="p-3.5 rounded-xl bg-white border border-[#1C1917]/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1C1917] truncate">
                    {form.fullName} · {form.phone}
                  </p>
                  <p className="text-[#57534E] truncate">
                    {form.city} — {form.address} ({shippingEstimate.promiseWindow})
                  </p>
                </div>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep('shipping')}
                >
                  Editar envío
                </ActionButton>
              </div>

              {/* Tarjetas 1px de método de pago */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                  Selecciona método de pago
                </p>
                <div
                  role="radiogroup"
                  aria-label="Métodos de pago en Colombia"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {PAYMENT_METHOD_OPTIONS.map((opt) => {
                    const selected = form.paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          haptics.tick();
                          setForm((prev) => ({ ...prev, paymentMethod: opt.id }));
                        }}
                        className={`min-h-[68px] p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 focus-visible:outline-2 focus-visible:outline-[#1A1816] ${
                          selected
                            ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                            : 'bg-[#E8E1D3]/65 text-[#1A1816] border-[#1A1816]/15 hover:border-[#1A1816]/40 hover:bg-[#E8E1D3]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold">{opt.title}</span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                              selected
                                ? 'bg-white/15 border-white/25 text-[#F5F1E8]'
                                : 'bg-white/80 border-[#1A1816]/12 text-[#045743]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] leading-snug ${
                            selected ? 'text-[#F5F1E8]/80' : 'text-[#57534E]'
                          }`}
                        >
                          {opt.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desglose transparente en COP + Sello Escrow */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-2.5 text-xs tabular-nums">
                <div className="flex justify-between text-[#57534E]">
                  <span>
                    Subtotal (
                    {totalUnits === 1 ? '1 unidad' : `${totalUnits} unidades`})
                  </span>
                  <span>{formatCOP(subtotal)}</span>
                </div>

                {hasPriceLockItems && (
                  <div className="flex justify-between text-[#045743] font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      <span>Precio protegido activo</span>
                    </span>
                    <span>Activo</span>
                  </div>
                )}

                {discountAmount > 0 && activeCoupon && (
                  <div className="flex justify-between text-[#9E1B32] font-semibold">
                    <span>Cupón {activeCoupon.code}</span>
                    <span>-{formatCOP(discountAmount)}</span>
                  </div>
                )}

                {tier2DiscountAmount > 0 && (
                  <div className="flex justify-between text-[#045743] font-semibold">
                    <span>10% Extra Hito 2 (&gt; $160.000 COP)</span>
                    <span>-{formatCOP(tier2DiscountAmount)}</span>
                  </div>
                )}

                {mysteryBoxClaimed && mysteryGiftName && (
                  <div className="flex justify-between text-[#C84B28] font-semibold">
                    <span>Regalo desbloqueado: {mysteryGiftName}</span>
                    <span>$0</span>
                  </div>
                )}

                <div className="flex justify-between text-[#57534E]">
                  <span>Envío asegurado ({form.city})</span>
                  <span className={shippingEstimate.isFreeShipping ? 'text-[#045743] font-bold' : ''}>
                    {shippingEstimate.isFreeShipping
                      ? '$0 COP — Envío Gratis desbloqueado'
                      : formatCOP(shippingEstimate.shippingCost)}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#1C1917]/10 flex justify-between text-base font-bold text-[#1C1917]">
                  <span>Total final</span>
                  <AnimatedCOP value={finalTotal} />
                </div>

                <div className="pt-2 flex items-center gap-2 text-[11px] font-semibold text-[#1E3528] bg-[#E8F3ED] border border-[#1E3528]/20 rounded-xl px-3 py-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Custodia Escrow: el vendedor solo cobra cuando confirmas recepción
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pie fijo con 1 único CTA primario por pantalla */}
        {step !== 'confirmed' && cart.length > 0 && (
          <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#1C1917]/12 flex items-center justify-between gap-3">
            {step === 'shipping' ? (
              <>
                <div className="tabular-nums">
                  <p className="text-[10px] font-mono uppercase text-[#57534E]">
                    Total estimado
                  </p>
                  <p className="text-base font-bold text-[#1C1917]">
                    <AnimatedCOP value={finalTotal} />
                  </p>
                </div>
                <ActionButton
                  type="submit"
                  form="checkout-step-1-form"
                  variant="primary"
                  size="md"
                >
                  Continuar a Pago Protegido →
                </ActionButton>
              </>
            ) : (
              <>
                <ActionButton
                  variant="ghost"
                  size="md"
                  onClick={() => setStep('shipping')}
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Atrás</span>
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={handleConfirmOrder}
                  className="flex-1 sm:flex-none min-w-0 whitespace-normal text-center leading-tight bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D]"
                >
                  <span className="whitespace-normal text-center leading-tight">
                    Confirmar y Proteger Pago ·
                  </span>
                  <AnimatedCOP value={finalTotal} />
                  <span>COP</span>
                </ActionButton>
              </>
            )}
          </div>
        )}
      </m.div>
    </div>
  );
}
