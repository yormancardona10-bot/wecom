import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  MapPin,
  Printer,
  ShieldCheck,
  Store,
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
  DeliveryMode,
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

const ABURRA_MUNICIPALITIES: AntioquiaMunicipality[] = [
  'Medellín',
  'Itagüí',
  'Envigado',
  'Sabaneta',
  'Bello',
];

const PICKUP_STUDIOS = [
  {
    id: 'laureles',
    label: 'Studio Medellín · Laureles (Circular 73B # 39-18)',
    city: 'Medellín',
    address: 'Studio Medellín · Laureles, Circular 73B # 39-18',
  },
  {
    id: 'envigado',
    label: 'Punto Envigado · Jardines (Cra. 43A # 30 Sur)',
    city: 'Envigado',
    address: 'Punto Envigado · Jardines, Cra. 43A # 30 Sur',
  },
  {
    id: 'poblado',
    label: 'Showroom El Poblado · Manila (Cl. 12 # 43D-15)',
    city: 'Medellín',
    address: 'Showroom El Poblado · Manila, Cl. 12 # 43D-15',
  },
] as const;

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
  defaultUserCity = 'Medellín',
  onClose,
  onBackToCart,
  onSubmitOrder,
  onOpenEscrowOrders,
}: CheckoutFlowModalProps) {
  const [step, setStep] = useState<'shipping' | 'payment' | 'confirmed'>(
    'shipping'
  );
  const [deliveryMode, setDeliveryMode] =
    useState<DeliveryMode>('urban_aburra');
  const [aburraMunicipality, setAburraMunicipality] = useState<string>(() => {
    const found = ABURRA_MUNICIPALITIES.find(
      (m) => m.toLowerCase() === defaultUserCity.trim().toLowerCase()
    );
    return found ?? 'Medellín';
  });
  const [selectedPickupId, setSelectedPickupId] = useState<string>(
    PICKUP_STUDIOS[0].id
  );
  const [selectedCityPreset, setSelectedCityPreset] = useState<string>(() => {
    const match = COLOMBIA_CITIES.find(
      (c) =>
        c.id !== 'Otra ciudad' &&
        c.id.toLowerCase() === defaultUserCity.trim().toLowerCase()
    );
    return match ? match.id : 'Bogotá';
  });
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [form, setForm] = useState<CheckoutFormData>(() => ({
    fullName: defaultUserName,
    phone: '',
    city: defaultUserCity || 'Medellín',
    address: '',
    paymentMethod: 'pse',
    deliveryMode: 'urban_aburra',
    aburraMunicipality: 'Medellín',
  }));
  const [touched, setTouched] = useState<
    Partial<Record<CheckoutFieldName, boolean>>
  >({});
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(
    null
  );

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
        promiseWindow: 'Retiro hoy en punto oficial',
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
    const qrDataUrl = renderQrSvgDataUrl(
      `${order.orderNumber}:${pin}:WECOM-ESCROW`
    );
    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Comprobante de Orden ${order.orderNumber}</title>
</head>
<body style="font-family: system-ui, sans-serif; padding: 24px; color: #1A1816; background: #F5F1E8;">
<h1>Comprobante Oficial WECOM Escrow</h1>
<p><strong>Orden:</strong> ${order.orderNumber}</p>
<img src="${qrDataUrl}" alt="Código QR de entrega" width="150" height="150"/>
<p><strong>PIN de entrega (6 dígitos):</strong> ${pin}</p>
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

  const handleSelectDeliveryMode = (mode: DeliveryMode) => {
    haptics.tick();
    setDeliveryMode(mode);
    if (mode === 'urban_aburra') {
      const targetCity = aburraMunicipality || 'Medellín';
      setAburraMunicipality(targetCity);
      setSelectedCityPreset('Medellín');
      setForm((prev) => ({
        ...prev,
        deliveryMode: 'urban_aburra',
        aburraMunicipality: targetCity,
        city: targetCity,
      }));
    } else {
      const studio =
        PICKUP_STUDIOS.find((s) => s.id === selectedPickupId) ??
        PICKUP_STUDIOS[0];
      setForm((prev) => ({
        ...prev,
        deliveryMode: 'store_pickup',
        aburraMunicipality: studio.city,
        city: studio.city,
        address: prev.address.trim() ? prev.address : studio.address,
      }));
    }
  };

  const handleSelectAburraMunicipality = (municipio: string) => {
    haptics.tick();
    setAburraMunicipality(municipio);
    setForm((prev) => ({
      ...prev,
      aburraMunicipality: municipio,
      city: municipio,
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
    const order = onSubmitOrder({
      ...form,
      deliveryMode,
      address: deliveryNotes.trim()
        ? `${form.address} · Notas: ${deliveryNotes.trim()}`
        : form.address,
    });
    haptics.success();
    setConfirmedOrder(order);
    setStep('confirmed');
  };

  const confirmedPin = confirmedOrder
    ? confirmedOrder.deliveryPin ??
      generateDeterministicPin(confirmedOrder.orderNumber)
    : '';
  const confirmedQrUrl = confirmedOrder
    ? renderQrSvgDataUrl(
        `${confirmedOrder.orderNumber}:${confirmedPin}:WECOM-ESCROW`
      )
    : '';

  const stepsMeta = [
    { id: 'shipping', label: '1 · Entrega' },
    { id: 'payment', label: '2 · Pago Escrow' },
    { id: 'confirmed', label: '3 · Comprobante' },
  ] as const;

  const activeStepIdx = stepsMeta.findIndex((s) => s.id === step);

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
        className="w-full max-w-2xl h-full sm:h-auto sm:max-h-[92vh] bg-[#FFFFFF] text-[#1A1816] sm:rounded-2xl border border-[#1C1917]/15 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Cabecera visual de 3 pasos */}
        <div className="px-5 sm:px-6 py-4 bg-[#FFFFFF] border-b border-[#1C1917]/12 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>WECOM · Checkout Protegido Escrow</span>
              </p>
              <h2
                id="checkout-flow-title"
                className="text-base font-bold tracking-tight text-[#1A1816]"
              >
                {step === 'shipping' && 'Configura tu entrega'}
                {step === 'payment' && 'Autoriza tu pago en custodia'}
                {step === 'confirmed' && 'Comprobante Oficial Escrow'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar checkout"
              className="w-10 h-10 rounded-full border border-[#1C1917]/14 bg-[#F7F7F7] hover:bg-[#EFEFEF] flex items-center justify-center text-[#1A1816] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <ol
            aria-label="Progreso del checkout"
            className="grid grid-cols-3 gap-2"
          >
            {stepsMeta.map((item, idx) => {
              const isCurrent = idx === activeStepIdx;
              const isDone = idx < activeStepIdx;
              return (
                <li
                  key={item.id}
                  className={`px-2.5 py-1.5 rounded-lg border text-center font-mono text-[11px] font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                      : isDone
                        ? 'bg-[#E8F3ED] text-[#045743] border-[#045743]/25'
                        : 'bg-[#F7F7F7] text-[#57534E] border-[#1C1917]/12'
                  }`}
                >
                  {item.label}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Cuerpo scrollable */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-4">
              {/* Tarjeta comprobante troquelada (border-dashed) */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border-2 border-dashed border-[#1C1917]/25 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-dashed border-[#1C1917]/18">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[#045743] font-mono text-[11px] font-bold uppercase tracking-wider">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Fondos protegidos en Escrow</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#1A1816]">
                      Orden {confirmedOrder.orderNumber}
                    </h3>
                    <p className="text-xs text-[#57534E]">
                      {confirmedOrder.customer.fullName} · {confirmedOrder.customer.city} (
                      {confirmedOrder.customer.address})
                    </p>
                  </div>

                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#F7F7F7] border border-[#1C1917]/14 text-[#1A1816] font-semibold">
                    {formatPaymentMethodLabel(confirmedOrder.customer.paymentMethod)}
                  </span>
                </div>

                {/* Bloque QR + PIN de 6 dígitos destacado */}
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-[#F7F7F7] border border-[#1C1917]/12">
                  <div className="p-2 bg-white rounded-xl border border-[#1C1917]/15 shrink-0">
                    <img
                      src={confirmedQrUrl}
                      alt={`QR Escrow para orden ${confirmedOrder.orderNumber}`}
                      width={108}
                      height={108}
                      className="w-[108px] h-[108px] block"
                    />
                  </div>
                  <div className="flex-1 text-center sm:text-left space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                      PIN único de liberación (6 dígitos)
                    </p>
                    <p className="inline-block px-4 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#045743]/30 font-mono text-2xl font-extrabold tracking-widest text-[#045743] tabular-nums">
                      {confirmedPin}
                    </p>
                    <p className="text-[11px] text-[#57534E] leading-relaxed">
                      Presenta este QR o entrega el PIN únicamente cuando recibas y verifiques tu paquete.
                    </p>
                  </div>
                </div>

                {/* Desglose COP del comprobante */}
                <div className="space-y-2 text-xs tabular-nums pt-2 border-t border-dashed border-[#1C1917]/18">
                  {confirmedOrder.items.map((item, idx) => (
                    <div
                      key={`${item.productName}-${idx}`}
                      className="flex justify-between gap-2 text-[#44403C]"
                    >
                      <span className="truncate">
                        {item.quantity}× {item.productName} ({item.variantLabel})
                      </span>
                      <span className="font-semibold text-[#1A1816] shrink-0">
                        {formatCOP(item.unitPrice * item.quantity)} COP
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between text-[#57534E] pt-1">
                    <span>Subtotal</span>
                    <span>{formatCOP(confirmedOrder.subtotal)} COP</span>
                  </div>
                  {confirmedOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-[#045743] font-semibold">
                      <span>Descuento aplicado</span>
                      <span>-{formatCOP(confirmedOrder.discountAmount)} COP</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#57534E]">
                    <span>Envío</span>
                    <span>
                      {confirmedOrder.shippingCost === 0
                        ? '$0 COP (Gratis)'
                        : `${formatCOP(confirmedOrder.shippingCost)} COP`}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#1C1917]/12 flex justify-between font-bold text-sm text-[#1A1816]">
                    <span>Total en custodia Escrow</span>
                    <span>{formatCOP(confirmedOrder.total)} COP</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <ActionButton
                  variant="secondary"
                  size="md"
                  onClick={handleSaveComprobante}
                  className="flex-1"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Imprimir / Guardar comprobante</span>
                </ActionButton>
                {onOpenEscrowOrders && (
                  <ActionButton
                    variant="primary"
                    size="md"
                    onClick={() => {
                      onClose();
                      onOpenEscrowOrders();
                    }}
                    className="flex-1 bg-[#045743] border-[#045743] hover:bg-[#034434]"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Ver PIN / QR en Mis Órdenes</span>
                  </ActionButton>
                )}
                <ActionButton
                  variant="ghost"
                  size="md"
                  onClick={onClose}
                  className="sm:w-auto"
                >
                  <span>Listo</span>
                </ActionButton>
              </div>
            </div>
          ) : step === 'shipping' ? (
            <form
              id="checkout-step-1-form"
              onSubmit={handleContinueToPayment}
              noValidate
              className="space-y-4"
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

              {/* Modalidad de entrega: tarjetas seleccionables 1px */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/14 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-[#1A1816]">
                  <Truck className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                  <span>Modalidad de entrega</span>
                </p>

                <div
                  role="radiogroup"
                  aria-label="Modalidad de entrega"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={deliveryMode === 'urban_aburra'}
                    onClick={() => handleSelectDeliveryMode('urban_aburra')}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      deliveryMode === 'urban_aburra'
                        ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                        : 'bg-[#F7F7F7] text-[#1A1816] border-[#1C1917]/14 hover:border-[#1A1816]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Domicilio urbano (Valle de Aburrá)</span>
                      </span>
                    </div>
                    <p
                      className={`text-[11px] ${
                        deliveryMode === 'urban_aburra'
                          ? 'text-[#FFFFFF]/80'
                          : 'text-[#57534E]'
                      }`}
                    >
                      Despacho 24–48h o nacional asegurado
                    </p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={deliveryMode === 'store_pickup'}
                    onClick={() => handleSelectDeliveryMode('store_pickup')}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      deliveryMode === 'store_pickup'
                        ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                        : 'bg-[#F7F7F7] text-[#1A1816] border-[#1C1917]/14 hover:border-[#1A1816]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold inline-flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Recogida en local · $0 COP</span>
                      </span>
                    </div>
                    <p
                      className={`text-[11px] ${
                        deliveryMode === 'store_pickup'
                          ? 'text-[#FFFFFF]/80'
                          : 'text-[#57534E]'
                      }`}
                    >
                      Retira hoy sin flete en puntos autorizados
                    </p>
                  </button>
                </div>

                {deliveryMode === 'urban_aburra' ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold text-[#57534E]">
                      Municipios del Valle de Aburrá (envío prioritario):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ABURRA_MUNICIPALITIES.map((mun) => {
                        const isActive =
                          aburraMunicipality === mun &&
                          form.city.toLowerCase() === mun.toLowerCase();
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
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#1C1917]/14 space-y-2.5">
                    <p className="text-xs font-bold text-[#1A1816]">
                      Punto de recogida en el Valle de Aburrá
                    </p>
                    <div className="space-y-1.5">
                      {PICKUP_STUDIOS.map((studio) => {
                        const selected = selectedPickupId === studio.id;
                        return (
                          <button
                            key={studio.id}
                            type="button"
                            onClick={() => {
                              haptics.tick();
                              setSelectedPickupId(studio.id);
                              setForm((prev) => ({
                                ...prev,
                                city: studio.city,
                                address: studio.address,
                                aburraMunicipality: studio.city,
                              }));
                            }}
                            className={`w-full px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                              selected
                                ? 'bg-white border-[#045743] text-[#1A1816] font-semibold'
                                : 'bg-white/60 border-[#1C1917]/12 text-[#57534E] hover:bg-white'
                            }`}
                          >
                            {studio.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Otras ciudades de Colombia cuando está en modo domicilio */}
              {deliveryMode === 'urban_aburra' && (
                <div className="p-4 rounded-xl bg-white border border-[#1C1917]/14 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Ciudad de entrega en Colombia</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#045743] font-bold">
                      Promesa {shippingEstimate.promiseWindow}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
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
                      <label
                        htmlFor="checkout-city-custom"
                        className="block text-xs font-semibold"
                      >
                        Nombre de tu ciudad o municipio
                      </label>
                      <input
                        id="checkout-city-custom"
                        type="text"
                        value={form.city}
                        onChange={(e) =>
                          handleFieldChange('city', e.target.value)
                        }
                        onBlur={() => handleFieldBlur('city')}
                        placeholder="Ej. Pereira, Manizales, Chía"
                        aria-invalid={Boolean(errors.city)}
                        className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F7F7F7] border rounded-xl focus:outline-none ${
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

                  <div
                    aria-live="polite"
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                      shippingEstimate.isFreeShipping
                        ? 'bg-[#E8F3ED] border-[#045743]/25 text-[#045743]'
                        : 'bg-[#F7F7F7] border-[#1C1917]/12 text-[#1A1816]'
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
              )}

              {/* Datos de quien recibe */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/14 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="checkout-full-name"
                      className="block text-xs font-semibold"
                    >
                      Nombre completo
                    </label>
                    <input
                      id="checkout-full-name"
                      type="text"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(e) =>
                        handleFieldChange('fullName', e.target.value)
                      }
                      onBlur={() => handleFieldBlur('fullName')}
                      placeholder="Ej. Camila Restrepo"
                      aria-invalid={Boolean(errors.fullName)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F7F7F7] border rounded-xl focus:outline-none ${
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
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-semibold"
                    >
                      Celular colombiano (10 dígitos)
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) =>
                        handleFieldChange('phone', e.target.value)
                      }
                      onBlur={() => handleFieldBlur('phone')}
                      placeholder="300 456 7890"
                      aria-invalid={Boolean(errors.phone)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs font-mono bg-[#F7F7F7] border rounded-xl focus:outline-none ${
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
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold"
                  >
                    {deliveryMode === 'store_pickup'
                      ? 'Punto de entrega / Dirección confirmada'
                      : 'Dirección exacta de entrega'}
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(e) =>
                      handleFieldChange('address', e.target.value)
                    }
                    onBlur={() => handleFieldBlur('address')}
                    placeholder="Calle 10 # 43A-20, Apto 301 · Barrio"
                    aria-invalid={Boolean(errors.address)}
                    className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F7F7F7] border rounded-xl focus:outline-none ${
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

                <div className="space-y-1">
                  <label
                    htmlFor="checkout-notes"
                    className="block text-xs font-semibold text-[#57534E]"
                  >
                    Indicaciones de portería o entrega (opcional)
                  </label>
                  <input
                    id="checkout-notes"
                    type="text"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Ej. Dejar en portería torre B o llamar al llegar"
                    className="w-full min-h-[40px] px-3.5 py-2 text-xs bg-[#F7F7F7] border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Resumen compacto del destino */}
              <div className="p-3.5 rounded-xl bg-white border border-[#1C1917]/14 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1A1816] truncate">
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
                <p className="text-xs font-bold uppercase tracking-wider text-[#1A1816]">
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
                            ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                            : 'bg-white text-[#1A1816] border-[#1C1917]/14 hover:border-[#1A1816]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold">
                            {opt.title}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                              selected
                                ? 'bg-white/15 border-white/25 text-[#FFFFFF]'
                                : 'bg-[#E8F3ED] border-[#045743]/20 text-[#045743]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] leading-snug ${
                            selected ? 'text-[#FFFFFF]/80' : 'text-[#57534E]'
                          }`}
                        >
                          {opt.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desglose transparente en COP + Custodia Escrow */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/14 space-y-2.5 text-xs tabular-nums">
                <div className="flex justify-between text-[#57534E]">
                  <span>
                    Subtotal (
                    {totalUnits === 1 ? '1 unidad' : `${totalUnits} unidades`})
                  </span>
                  <span>{formatCOP(subtotal)} COP</span>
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
                  <div className="flex justify-between text-[#045743] font-semibold">
                    <span>Cupón {activeCoupon.code}</span>
                    <span>-{formatCOP(discountAmount)} COP</span>
                  </div>
                )}

                {tier2DiscountAmount > 0 && (
                  <div className="flex justify-between text-[#045743] font-semibold">
                    <span>10% Extra Hito 2 (&gt; $160.000 COP)</span>
                    <span>-{formatCOP(tier2DiscountAmount)} COP</span>
                  </div>
                )}

                {mysteryBoxClaimed && mysteryGiftName && (
                  <div className="flex justify-between text-[#C84B28] font-semibold">
                    <span>Regalo desbloqueado: {mysteryGiftName}</span>
                    <span>$0 COP</span>
                  </div>
                )}

                <div className="flex justify-between text-[#57534E]">
                  <span>
                    {deliveryMode === 'store_pickup'
                      ? 'Recogida en local'
                      : `Envío asegurado (${form.city})`}
                  </span>
                  <span
                    className={
                      shippingEstimate.isFreeShipping
                        ? 'text-[#045743] font-bold'
                        : ''
                    }
                  >
                    {shippingEstimate.isFreeShipping
                      ? '$0 COP — Gratis'
                      : `${formatCOP(shippingEstimate.shippingCost)} COP`}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#1C1917]/12 flex justify-between text-base font-bold text-[#1A1816]">
                  <span>Total final COP</span>
                  <AnimatedCOP value={finalTotal} />
                </div>

                <div className="pt-2 flex items-center gap-2 text-[11px] font-semibold text-[#045743] bg-[#E8F3ED] border border-[#045743]/20 rounded-xl px-3 py-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Custodia Escrow: el vendedor solo cobra cuando confirmas recepción con tu PIN/QR
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pie fijo con 1 único CTA primario por paso */}
        {step !== 'confirmed' && cart.length > 0 && (
          <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#1C1917]/12 flex items-center justify-between gap-3">
            {step === 'shipping' ? (
              <>
                <div className="tabular-nums">
                  <p className="text-[10px] font-mono uppercase text-[#57534E]">
                    Total estimado COP
                  </p>
                  <p className="text-base font-bold text-[#1A1816]">
                    <AnimatedCOP value={finalTotal} />
                  </p>
                </div>
                <ActionButton
                  type="submit"
                  form="checkout-step-1-form"
                  variant="primary"
                  size="md"
                  className="bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D]"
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
