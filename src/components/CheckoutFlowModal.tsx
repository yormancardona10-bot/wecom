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
  CheckoutDeliveryMode,
  CheckoutFormData,
  ConfirmedOrder,
  CouponDefinition,
  PriceLockToken,
  Product,
  ProductVariant,
} from '../types/store';
import {
  ABURRA_PICKUP_POINTS,
  COLOMBIA_CITIES,
  PAYMENT_METHOD_OPTIONS,
  calculateCheckoutShipping,
  formatColombianPhoneInput,
  formatPaymentMethodLabel,
  normalizeColombianPhone,
  validateCheckoutField,
  validateCheckoutStep1,
  type CheckoutFieldErrors,
  type CheckoutFieldName,
} from '../utils/checkout';
import { haptics } from '../utils/haptics';
import { buildDeterministicQrMatrix } from '../utils/qrSvg';
import { downloadOrderReceipt } from '../utils/receiptExport';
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
  const [form, setForm] = useState<CheckoutFormData>(() => ({
    fullName: defaultUserName,
    phone: '',
    email: '',
    city: defaultUserCity || 'Medellín',
    address: '',
    paymentMethod: 'pse',
    deliveryMode: 'domicilio',
    pickupStoreLabel: ABURRA_PICKUP_POINTS[0].label,
  }));
  const [touched, setTouched] = useState<Partial<Record<CheckoutFieldName, boolean>>>({});
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);
  const [receiptSaved, setReceiptSaved] = useState(false);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (isOpen && cart.length > 0 && step === 'confirmed') {
      setStep('shipping');
      setConfirmedOrder(null);
      setReceiptSaved(false);
    }
  }, [isOpen, cart.length, step]);

  const effectiveCouponCode =
    couponEligible && activeCoupon ? activeCoupon.code : null;

  const deliveryMode: CheckoutDeliveryMode = form.deliveryMode ?? 'domicilio';

  const shippingEstimate = useMemo(
    () =>
      calculateCheckoutShipping(
        subtotal,
        effectiveCouponCode,
        form.city,
        deliveryMode
      ),
    [subtotal, effectiveCouponCode, form.city, deliveryMode]
  );

  const hasPriceLockItems = useMemo(
    () => cart.some((line) => Boolean(line.priceLock)),
    [cart]
  );

  const totalUnits = cart.reduce((sum, line) => sum + line.quantity, 0);

  const finalTotal = Math.max(
    0,
    subtotal - discountAmount - tier2DiscountAmount + shippingEstimate.shippingCost
  );

  const receiptQrMatrix = useMemo(
    () =>
      confirmedOrder
        ? buildDeterministicQrMatrix(
            `${confirmedOrder.orderNumber}:${confirmedOrder.deliveryPin}:WECOM-ESCROW`
          )
        : null,
    [confirmedOrder]
  );

  if (!isOpen) return null;

  const handleFieldChange = (field: CheckoutFieldName, rawValue: string) => {
    const value =
      field === 'phone' ? formatColombianPhoneInput(rawValue) : rawValue;
    setForm((prev) => ({ ...prev, [field]: value }));

    const nextErr = validateCheckoutField(field, value, deliveryMode);
    if (touched[field] || !nextErr) {
      setErrors((prev) => ({
        ...prev,
        [field]: nextErr ?? undefined,
      }));
    }
  };

  const handleFieldBlur = (field: CheckoutFieldName) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const raw = field === 'email' ? (form.email ?? '') : form[field];
    const err = validateCheckoutField(field, raw, deliveryMode);
    setErrors((prev) => ({
      ...prev,
      [field]: err ?? undefined,
    }));
  };

  const handleSelectDeliveryMode = (mode: CheckoutDeliveryMode) => {
    haptics.tick();
    if (mode === 'recogida') {
      const firstPoint = ABURRA_PICKUP_POINTS[0];
      setSelectedCityPreset(firstPoint.city);
      setForm((prev) => ({
        ...prev,
        deliveryMode: 'recogida',
        city: firstPoint.city,
        address: prev.pickupStoreLabel || firstPoint.label,
        pickupStoreLabel: prev.pickupStoreLabel || firstPoint.label,
      }));
      setErrors((prev) => ({ ...prev, address: undefined, city: undefined }));
    } else {
      setForm((prev) => ({
        ...prev,
        deliveryMode: 'domicilio',
        address:
          prev.address === prev.pickupStoreLabel ? '' : prev.address,
      }));
    }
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
      email: Boolean(form.email?.trim()),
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
    setReceiptSaved(false);
    setStep('confirmed');
  };

  const handlePrintOrSaveReceipt = () => {
    if (!confirmedOrder) return;
    haptics.tap();
    downloadOrderReceipt(confirmedOrder);
    setReceiptSaved(true);
    try {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
    } catch {
      // Ignorar si print no está disponible en entorno headless
    }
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
        className="w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[90dvh] bg-[#F8F9FA] text-[#1A1816] sm:rounded-2xl border border-[#E6E6E2] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Encabezado libre de distracciones: solo pasos 01 -> 02 + cierre */}
        <div className="px-5 sm:px-6 py-4 bg-[#FFFFFF] border-b border-[#E6E6E2] flex items-center justify-between gap-3 shrink-0">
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
                    ? 'text-[#1A1816] underline decoration-[#C84B28] decoration-2 underline-offset-4'
                    : 'text-[#045743]'
                }
              >
                01. ENVÍO Y CIUDAD
              </span>
              <span aria-hidden="true" className="text-[#57534E]">
                →
              </span>
              <span
                className={
                  step === 'payment'
                    ? 'text-[#1A1816] underline decoration-[#C84B28] decoration-2 underline-offset-4'
                    : step === 'confirmed'
                      ? 'text-[#045743]'
                      : 'text-[#57534E]'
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
          className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-4">
              <div id="wecom-print-receipt" className="space-y-4">
                <div className="p-5 rounded-xl bg-white border border-[#1E3528]/25 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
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
                      {confirmedOrder.customer.email?.trim() && (
                        <p className="text-[11px] text-[#57534E]">
                          Copia de comprobante: <strong>{confirmedOrder.customer.email.trim()}</strong>
                        </p>
                      )}
                    </div>

                    {receiptQrMatrix && (
                      <div
                        className="p-1.5 rounded-lg bg-white border border-[#1C1917]/15 shrink-0"
                        aria-label={`QR Escrow de orden ${confirmedOrder.orderNumber}`}
                      >
                        <svg
                          width={68}
                          height={68}
                          viewBox={`0 0 ${receiptQrMatrix.length} ${receiptQrMatrix.length}`}
                          shapeRendering="crispEdges"
                          role="img"
                          aria-label={`QR PIN ${confirmedOrder.deliveryPin}`}
                        >
                          <rect
                            width={receiptQrMatrix.length}
                            height={receiptQrMatrix.length}
                            fill="#FFFFFF"
                          />
                          {receiptQrMatrix.map((row, r) =>
                            row.map((cell, c) =>
                              cell ? (
                                <rect
                                  key={`${r}-${c}`}
                                  x={c}
                                  y={r}
                                  width={1}
                                  height={1}
                                  fill="#1A1816"
                                />
                              ) : null
                            )
                          )}
                        </svg>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#E8F3ED] text-[#1E3528] border border-[#1E3528]/20 font-bold">
                      PIN Entrega Escrow: {confirmedOrder.deliveryPin}
                    </span>
                    <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#F8F9FA] border border-[#E6E6E2]">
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
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 pt-1">
                <ActionButton
                  variant="secondary"
                  size="md"
                  onClick={handlePrintOrSaveReceipt}
                  className="flex-1"
                >
                  <Printer className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
                  <span>
                    {receiptSaved
                      ? 'Comprobante guardado ✓'
                      : 'Guardar / Imprimir comprobante'}
                  </span>
                </ActionButton>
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
                  onClick={onClose}
                  className="flex-1"
                >
                  Seguir explorando WECOM
                </ActionButton>
              </div>
            </div>
          ) : step === 'shipping' ? (
            <form
              id="checkout-step-1-form"
              onSubmit={handleContinueToPayment}
              noValidate
              className="space-y-5 bg-[#F8F9FA]"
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

              {/* Selector de Modalidad: Domicilio urbano (Valle de Aburrá) vs Recogida en local ($0 COP) */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                  Modalidad de entrega
                </p>
                <div
                  role="radiogroup"
                  aria-label="Modalidad de entrega"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={deliveryMode === 'domicilio'}
                    onClick={() => handleSelectDeliveryMode('domicilio')}
                    className={`min-h-[58px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      deliveryMode === 'domicilio'
                        ? 'bg-[#1A1816] text-white border-[#1A1816]'
                        : 'bg-[#F8F9FA] hover:bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:border-[#1A1816]/40'
                    }`}
                  >
                    <Truck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold">
                        Domicilio urbano (Valle de Aburrá)
                      </span>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          deliveryMode === 'domicilio'
                            ? 'text-white/80'
                            : 'text-[#57534E]'
                        }`}
                      >
                        Entrega asegurada 24–48h en puerta
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={deliveryMode === 'recogida'}
                    onClick={() => handleSelectDeliveryMode('recogida')}
                    className={`min-h-[58px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      deliveryMode === 'recogida'
                        ? 'bg-[#045743] text-white border-[#045743]'
                        : 'bg-[#F8F9FA] hover:bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:border-[#045743]/40'
                    }`}
                  >
                    <Store className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold">
                        Recogida en local · $0 COP
                      </span>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          deliveryMode === 'recogida'
                            ? 'text-white/85'
                            : 'text-[#57534E]'
                        }`}
                      >
                        Listo en 2h · Laureles, Poblado, Envigado o Itagüí
                      </span>
                    </span>
                  </button>
                </div>

                {deliveryMode === 'recogida' ? (
                  <div className="space-y-2 pt-1">
                    <label
                      htmlFor="checkout-pickup-point"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Punto de recogida en el Valle de Aburrá
                    </label>
                    <select
                      id="checkout-pickup-point"
                      value={form.pickupStoreLabel ?? ABURRA_PICKUP_POINTS[0].label}
                      onChange={(e) => {
                        const picked =
                          ABURRA_PICKUP_POINTS.find(
                            (p) => p.label === e.target.value
                          ) ?? ABURRA_PICKUP_POINTS[0];
                        setSelectedCityPreset(picked.city);
                        setForm((prev) => ({
                          ...prev,
                          city: picked.city,
                          address: picked.label,
                          pickupStoreLabel: picked.label,
                        }));
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border border-[#E6E6E2] rounded-xl focus:outline-none focus:border-[#1A1816]"
                    >
                      {ABURRA_PICKUP_POINTS.map((pt) => (
                        <option key={pt.id} value={pt.label}>
                          {pt.label} · {pt.hours}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                        <span>Ciudad de entrega en Colombia</span>
                      </label>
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
                          className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border rounded-xl focus:outline-none ${
                            errors.city
                              ? 'border-[#9E1B32]'
                              : 'border-[#E6E6E2] focus:border-[#1A1816]'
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
                  </>
                )}

                {/* Tarjeta transparente de envío calculado ANTES del pago */}
                <div
                  aria-live="polite"
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                    shippingEstimate.isFreeShipping
                      ? 'bg-[#E8F3ED] border-[#1E3528]/25 text-[#1E3528]'
                      : 'bg-[#F8F9FA] border-[#E6E6E2] text-[#1A1816]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {deliveryMode === 'recogida' ? (
                      <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{shippingEstimate.shippingStatusLabel}</span>
                  </div>
                  <span className="font-mono text-[10px]">
                    {shippingEstimate.unlockReason === 'local_pickup'
                      ? 'Sin costo de domicilio'
                      : shippingEstimate.isFreeShipping
                        ? shippingEstimate.unlockReason === 'coupon_enviogratis'
                          ? 'Cupón ENVIOGRATIS activo'
                          : `Superaste ${formatCOP(FREE_SHIPPING_THRESHOLD)}`
                        : `Faltan ${formatCOP(shippingEstimate.amountToFreeShipping)} para envío gratis`}
                  </span>
                </div>
              </div>

              {/* Campos de contacto y dirección con validación amigable en tiempo real */}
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
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border rounded-xl focus:outline-none ${
                        errors.fullName
                          ? 'border-[#9E1B32]'
                          : !validateCheckoutField('fullName', form.fullName, deliveryMode)
                            ? 'border-[#045743]/50 focus:border-[#045743]'
                            : 'border-[#E6E6E2] focus:border-[#1A1816]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className={`text-[11px] font-medium min-h-[16px] ${
                        errors.fullName
                          ? 'text-[#9E1B32]'
                          : !validateCheckoutField('fullName', form.fullName, deliveryMode)
                            ? 'text-[#045743]'
                            : 'text-[#57534E]'
                      }`}
                    >
                      {errors.fullName
                        ? errors.fullName
                        : !validateCheckoutField('fullName', form.fullName, deliveryMode)
                          ? '✓ Titular verificado'
                          : form.fullName.trim().length > 0
                            ? 'Faltan caracteres para completar tu nombre.'
                            : ''}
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
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs font-mono bg-[#F8F9FA] border rounded-xl focus:outline-none ${
                        errors.phone
                          ? 'border-[#9E1B32]'
                          : !validateCheckoutField('phone', form.phone, deliveryMode)
                            ? 'border-[#045743]/50 focus:border-[#045743]'
                            : 'border-[#E6E6E2] focus:border-[#1A1816]'
                      }`}
                    />
                    {(() => {
                      const digits = normalizeColombianPhone(form.phone);
                      const phoneValid = !validateCheckoutField('phone', form.phone, deliveryMode);
                      let message = '';
                      let tone = 'text-[#57534E]';
                      if (errors.phone) {
                        message = errors.phone;
                        tone = 'text-[#9E1B32]';
                      } else if (phoneValid) {
                        message = '✓ Celular listo para alertas de entrega';
                        tone = 'text-[#045743]';
                      } else if (digits.length > 0) {
                        if (!digits.startsWith('3')) {
                          message = 'En Colombia los celulares comienzan con 3 (ej. 300 456 7890).';
                        } else {
                          const missing = 10 - digits.length;
                          message = `Falta${missing === 1 ? '' : 'n'} ${missing} dígito${missing === 1 ? '' : 's'} para completar los 10.`;
                        }
                      }
                      return (
                        <p
                          aria-live="polite"
                          className={`text-[11px] font-medium min-h-[16px] ${tone}`}
                        >
                          {message}
                        </p>
                      );
                    })()}
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="checkout-email" className="block text-xs font-semibold">
                    Correo para copia del comprobante{' '}
                    <span className="font-normal text-[#57534E]">(opcional)</span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    autoComplete="email"
                    value={form.email ?? ''}
                    onChange={(e) => handleFieldChange('email', e.target.value)}
                    onBlur={() => handleFieldBlur('email')}
                    placeholder="camila@correo.com"
                    aria-invalid={Boolean(errors.email)}
                    className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border rounded-xl focus:outline-none ${
                      errors.email
                        ? 'border-[#9E1B32]'
                        : (form.email ?? '').trim().length > 0 &&
                            !validateCheckoutField('email', form.email ?? '', deliveryMode)
                          ? 'border-[#045743]/50 focus:border-[#045743]'
                          : 'border-[#E6E6E2] focus:border-[#1A1816]'
                    }`}
                  />
                  {(() => {
                    const emailRaw = (form.email ?? '').trim();
                    const emailErr = validateCheckoutField('email', emailRaw, deliveryMode);
                    let msg = 'Para enviarte copia del comprobante y guía Escrow.';
                    let tone = 'text-[#57534E]';
                    if (errors.email) {
                      msg = errors.email;
                      tone = 'text-[#9E1B32]';
                    } else if (emailRaw.length > 0 && !emailErr) {
                      msg = '✓ Enviaremos copia de tu comprobante a este correo';
                      tone = 'text-[#045743]';
                    } else if (emailRaw.length > 0 && emailErr) {
                      msg = 'Completa el correo con @ y dominio (ej. nombre@correo.com).';
                    }
                    return (
                      <p
                        aria-live="polite"
                        className={`text-[11px] font-medium min-h-[16px] ${tone}`}
                      >
                        {msg}
                      </p>
                    );
                  })()}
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
                    className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F8F9FA] border rounded-xl focus:outline-none ${
                      errors.address
                        ? 'border-[#9E1B32]'
                        : !validateCheckoutField('address', form.address, deliveryMode)
                          ? 'border-[#045743]/50 focus:border-[#045743]'
                          : 'border-[#E6E6E2] focus:border-[#1A1816]'
                    }`}
                  />
                  {(() => {
                    const trimmedAddr = form.address.trim();
                    const addrValid = !validateCheckoutField('address', form.address, deliveryMode);
                    let msg = '';
                    let tone = 'text-[#57534E]';
                    if (errors.address) {
                      msg = errors.address;
                      tone = 'text-[#9E1B32]';
                    } else if (addrValid) {
                      msg =
                        deliveryMode === 'recogida'
                          ? '✓ Punto de recogida confirmado'
                          : '✓ Dirección lista para despacho 24–48h';
                      tone = 'text-[#045743]';
                    } else if (trimmedAddr.length > 0) {
                      msg = 'Agrega nomenclatura y barrio o apartamento para evitar demoras.';
                    }
                    return (
                      <p
                        aria-live="polite"
                        className={`text-[11px] font-medium min-h-[16px] ${tone}`}
                      >
                        {msg}
                      </p>
                    );
                  })()}
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-5 bg-[#F8F9FA]">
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
                            ? 'bg-[#1A1816] text-white border-[#1A1816]'
                            : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:border-[#1A1816]/40 hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold">{opt.title}</span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${
                              selected
                                ? 'bg-white/15 border-white/25 text-white'
                                : 'bg-[#F8F9FA] border-[#E6E6E2] text-[#045743]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] leading-snug ${
                            selected ? 'text-white/80' : 'text-[#57534E]'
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
          <div className="px-5 sm:px-6 py-4 bg-[#FFFFFF] border-t border-[#E6E6E2] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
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
