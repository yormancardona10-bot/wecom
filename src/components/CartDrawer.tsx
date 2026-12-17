import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { m, type PanInfo } from 'motion/react';
import { FREE_SHIPPING_THRESHOLD, formatCOP } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  CheckoutFormData,
  ConfirmedOrder,
  CouponDefinition,
  PriceLockToken,
  Product,
  ProductVariant,
} from '../types/store';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import { ResilientImage } from './ResilientImage';
import { TieredRewardBar } from './TieredRewardBar';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCOP } from './ui/AnimatedNumber';

interface EnrichedCartItem {
  productId: string;
  variantId: string;
  quantity: number;
  product: Product;
  variant: ProductVariant;
  unitPrice: number;
  lineTotal: number;
  priceLock?: PriceLockToken | null;
}

interface CartDrawerProps {
  isOpen: boolean;
  cart: EnrichedCartItem[];
  subtotal: number;
  discountAmount: number;
  tier2DiscountAmount: number;
  shippingCost: number;
  total: number;
  totalSavings: number;
  activeCoupon: CouponDefinition | null;
  couponEligible: boolean;
  streakCount: number;
  mysteryBoxClaimed: boolean;
  mysteryGiftName: string | null;
  getRemainingStock: (productId: string, variantId: string) => number;
  onClose: () => void;
  onUpdateQuantity: (productId: string, variantId: string, delta: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onQuickAddAddon: (productId: string, variantId: string) => void;
  onApplyCoupon: (code: string) => { ok: boolean; message: string };
  onRemoveCoupon: () => void;
  onSubmitOrder: (customer: CheckoutFormData) => ConfirmedOrder;
  onTierCrossed: (tier: number) => void;
  onOpenMysteryBox: () => void;
  onOpenCheckout?: () => void;
}

const INITIAL_FORM: CheckoutFormData = {
  fullName: '',
  phone: '',
  city: 'Medellín',
  address: '',
  paymentMethod: 'contraentrega',
};

export function CartDrawer({
  isOpen,
  cart,
  subtotal,
  discountAmount,
  tier2DiscountAmount,
  shippingCost,
  total,
  totalSavings,
  activeCoupon,
  couponEligible,
  streakCount,
  mysteryBoxClaimed,
  mysteryGiftName,
  getRemainingStock,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onQuickAddAddon,
  onApplyCoupon,
  onRemoveCoupon,
  onSubmitOrder,
  onTierCrossed,
  onOpenMysteryBox,
  onOpenCheckout,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState('');
  const [couponExpanded, setCouponExpanded] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [form, setForm] = useState<CheckoutFormData>(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(
    null
  );

  const activeDbPromos = useLiveQuery(
    () => wecomDb.promotions.filter((p) => p.active === true).toArray(),
    [],
    []
  );

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen && step !== 'cart') {
      setStep('cart');
      return;
    }
    if (isOpen && cart.length > 0 && step === 'receipt') {
      setStep('cart');
    }
  }, [isOpen, cart.length, step]);

  if (!isOpen) return null;

  const remainingToPriorityShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - subtotal
  );
  const shippingProgressPct = Math.min(
    100,
    Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );
  const priorityUnlocked = remainingToPriorityShipping === 0;
  const computedSavings = Math.max(
    totalSavings,
    discountAmount + tier2DiscountAmount
  );

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = couponInput.trim().toUpperCase();
    if (!raw) {
      setCouponMsg({
        ok: false,
        message: 'Ingresa un código de cupón.',
      });
      haptics.tick();
      return;
    }

    const res = onApplyCoupon(couponInput);
    if (res.ok) {
      const promoDb = (activeDbPromos ?? []).find(
        (p) => p.code.trim().toUpperCase() === raw
      );
      if (promoDb) {
        if (subtotal < promoDb.minOrderCop) {
          setCouponMsg({
            ok: false,
            message: `Cupón ${promoDb.code}: requiere pedido mínimo de ${formatCOP(promoDb.minOrderCop)}.`,
          });
          haptics.tick();
          return;
        }
        const discountLabel =
          promoDb.discountType === 'percent'
            ? `descuento porcentual del ${promoDb.value}%`
            : `descuento fijo de ${formatCOP(promoDb.value)} COP`;
        setCouponMsg({
          ok: true,
          message: `Cupón ${promoDb.code} aplicado: ${discountLabel}${promoDb.minOrderCop > 0 ? ` (mín. ${formatCOP(promoDb.minOrderCop)})` : ''}.`,
        });
      } else {
        setCouponMsg({
          ok: true,
          message: res.message || 'Cupón aplicado correctamente.',
        });
      }
      haptics.success();
      setCouponInput('');
      setCouponExpanded(false);
      return;
    }

    const promo = (activeDbPromos ?? []).find(
      (p) => p.code.trim().toUpperCase() === raw
    );
    if (!promo) {
      setCouponMsg(res);
      haptics.tick();
      return;
    }

    if (subtotal < promo.minOrderCop) {
      setCouponMsg({
        ok: false,
        message: `Cupón ${promo.code}: requiere pedido mínimo de ${formatCOP(promo.minOrderCop)}. No aplica (subtotal actual ${formatCOP(subtotal)}).`,
      });
      haptics.tick();
      return;
    }

    const discountLabel =
      promo.discountType === 'percent'
        ? `descuento porcentual del ${promo.value}%`
        : `descuento fijo de ${formatCOP(promo.value)} COP`;
    setCouponMsg({
      ok: false,
      message: `Cupón ${promo.code} (tienda, activo): ${discountLabel}, pedido mínimo ${formatCOP(promo.minOrderCop)}.`,
    });
    haptics.tick();
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.fullName.trim() ||
      form.phone.trim().length < 7 ||
      !form.city.trim() ||
      !form.address.trim()
    ) {
      setFormError('Completa nombre, celular, ciudad y dirección de entrega.');
      return;
    }
    setFormError('');
    const order = onSubmitOrder(form);
    haptics.reward();
    setConfirmedOrder(order);
    setForm(INITIAL_FORM);
    setStep('receipt');
  };

  const handleDrawerDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x > 110 || info.velocity.x > 500) {
      haptics.tap();
      onClose();
    }
  };

  const baseCouponCodes = ['WECOM30', 'VELOZA35', 'ENVIOGRATIS'] as const;
  const extraStoreCouponCodes = (activeDbPromos ?? [])
    .map((p) => p.code.trim().toUpperCase())
    .filter(
      (code) =>
        code.length > 0 &&
        !(baseCouponCodes as readonly string[]).includes(code)
    )
    .slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={onClose}
    >
      <m.aside
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 320 }}
        dragElastic={{ left: 0, right: 0.18 }}
        onDragEnd={handleDrawerDragEnd}
        initial={{ x: 40, opacity: 0.92 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.8 }}
        onClick={(e) => e.stopPropagation()}
<<<<<<< HEAD
        className="w-full max-w-md h-full bg-[#FFFFFF] border-l border-[#E5E5E5] flex flex-col justify-between text-[#1C1917] touch-pan-y"
=======
        className="w-full max-w-md h-full bg-[#F5F1E8] border-l border-[#1C1917]/14 flex flex-col justify-between text-[#1A1816] touch-pan-y"
>>>>>>> origin/main
      >
        {/* Header editorial + barra de progreso superior COP de 4px */}
        <div className="bg-[#FFFFFF] border-b border-[#1C1917]/12">
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShoppingBag
                className="w-4 h-4 text-[#C84B28] shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h2
                  id="cart-drawer-title"
                  className="text-base font-bold tracking-tight truncate"
                >
                  {step === 'cart' && 'Tu Selección'}
                  {step === 'checkout' && 'Finalizar Compra'}
                  {step === 'receipt' && 'Orden Confirmada'}
                </h2>
                <p className="text-[11px] text-[#57534E] font-mono tabular-nums">
                  {cart.reduce((s, l) => s + l.quantity, 0)} pieza(s) · Custodia Escrow
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Tu Selección"
              className="w-10 h-10 rounded-full border border-[#1C1917]/14 bg-[#F5F1E8] hover:bg-[#EFE9DC] flex items-center justify-center text-[#1A1816] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#1A1816]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {cart.length > 0 && step === 'cart' && (
            <div className="px-5 pb-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1A1816]">
                  <Truck
                    className={`w-3.5 h-3.5 shrink-0 ${
                      priorityUnlocked ? 'text-[#045743]' : 'text-[#C84B28]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {priorityUnlocked
                      ? 'Envío prioritario desbloqueado ($0 COP)'
                      : `Faltan ${formatCOP(remainingToPriorityShipping)} COP para envío prioritario`}
                  </span>
                </span>
                <span className="font-mono text-[10px] font-bold text-[#045743]">
                  {shippingProgressPct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={shippingProgressPct}
                aria-label="Progreso hacia envío prioritario"
                className="h-1 w-full bg-[#EFE9DC] rounded-full overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    priorityUnlocked ? 'bg-[#045743]' : 'bg-[#C84B28]'
                  }`}
                  style={{ width: `${shippingProgressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {step === 'receipt' && confirmedOrder ? (
            <div className="space-y-4">
              <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/12 space-y-3">
                <div className="flex items-center gap-2 text-[#045743]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold">
                    Orden {confirmedOrder.orderNumber} confirmada
                  </span>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Despacho programado para{' '}
                  <strong>{confirmedOrder.customer.fullName}</strong> en{' '}
                  {confirmedOrder.customer.city} ({confirmedOrder.customer.address}).
                </p>
                <p className="text-xs text-[#57534E]">
                  Pago:{' '}
                  {confirmedOrder.customer.paymentMethod === 'contraentrega'
                    ? 'Contraentrega al recibir'
                    : 'PSE / Tarjeta en línea'}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#1C1917]/12 p-4 space-y-2.5">
                <p className="text-xs font-bold">Detalle del pedido</p>
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productName}-${idx}`}
                    className="flex justify-between text-xs text-[#44403C] gap-2"
                  >
                    <span>
                      {item.quantity}× {item.productName} ({item.variantLabel})
                    </span>
                    <span className="font-semibold text-[#1A1816] tabular-nums shrink-0">
                      {formatCOP(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="pt-2.5 border-t border-[#1C1917]/10 flex justify-between text-sm font-bold tabular-nums">
                  <span>Total</span>
                  <span>{formatCOP(confirmedOrder.total)}</span>
                </div>
              </div>

              <ActionButton
                variant="primary"
                fullWidth
                onClick={() => {
                  setStep('cart');
                  onClose();
                }}
              >
                Seguir explorando WECOM
              </ActionButton>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag
                className="w-10 h-10 mx-auto text-[#78716C] stroke-[1.5]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-base font-semibold">Tu selección está vacía</p>
                <p className="text-xs text-[#57534E] max-w-[26ch] mx-auto">
                  Explora nuestras 8 colecciones editoriales y aprovecha el cupón{' '}
                  <strong className="font-mono">WECOM30</strong>.
                </p>
              </div>
              <ActionButton variant="primary" onClick={onClose}>
                Explorar tienda
              </ActionButton>
            </div>
          ) : step === 'checkout' ? (
            <form
              id="wecom-checkout-form"
              onSubmit={handleCheckoutSubmit}
              className="space-y-4"
            >
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => setStep('cart')}
                className="px-2"
              >
                ← Volver a Tu Selección
              </ActionButton>

              {formError && (
                <p className="p-3 rounded-xl bg-[#9E1B32]/10 text-[#9E1B32] text-xs font-semibold">
                  {formError}
                </p>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                  placeholder="Ej. Andrés Restrepo"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Celular</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="300 456 7890"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Ciudad</label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Medellín / Bogotá"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  Dirección de entrega
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Calle 10 # 43A-20, Apto 301"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold">Método de pago</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <ActionButton
                    variant="pill-filter"
                    active={form.paymentMethod === 'contraentrega'}
                    onClick={() =>
                      setForm({ ...form, paymentMethod: 'contraentrega' })
                    }
                    className="w-full"
                  >
                    Contraentrega
                  </ActionButton>
                  <ActionButton
                    variant="pill-filter"
                    active={form.paymentMethod === 'pse'}
                    onClick={() => setForm({ ...form, paymentMethod: 'pse' })}
                    className="w-full"
                  >
                    PSE / Tarjeta
                  </ActionButton>
                </div>
              </div>
            </form>
          ) : (
            <>
              {/* Barra Escalonada de Regalos (Hito 1 $80k · Hito 2 $160k · Hito 3 $250k) */}
              <TieredRewardBar
                subtotal={subtotal}
                cartProductIds={cart.map((c) => c.productId)}
                streakCount={streakCount}
                mysteryBoxClaimed={mysteryBoxClaimed}
                onTierCrossed={onTierCrossed}
                onQuickAddAddon={onQuickAddAddon}
                onOpenMysteryBox={onOpenMysteryBox}
              />

              {/* Lista de ítems 56x56 sobre superficie cálida #EFE9DC */}
              <ul className="space-y-2.5">
                {cart.map((item) => {
                  const moreLeft = getRemainingStock(
                    item.productId,
                    item.variantId
                  );
                  const { cleanTitle } = formatEditorialTitle(item.product.name);
                  return (
                    <li
                      key={`${item.productId}-${item.variantId}`}
                      className="p-3 bg-[#FFFFFF] rounded-2xl border border-[#1C1917]/14 flex items-start gap-3"
                    >
<<<<<<< HEAD
                      <div className="w-18 h-18 rounded-xl overflow-hidden bg-[#F7F7F7] shrink-0">
=======
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#EFE9DC] border border-[#1C1917]/10 shrink-0">
>>>>>>> origin/main
                        <ResilientImage
                          src={item.product.image}
                          alt={item.product.imageAlt}
                          fallbackTitle={item.product.shortLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-bold text-[#1A1816] truncate">
                              {cleanTitle}
                            </p>
                            <p className="text-[11px] text-[#57534E]">
                              {item.variant.label}
                            </p>
                            {item.priceLock && (
                              <span className="inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-[#E8F3ED] text-[#045743]">
                                Precio protegido -{item.priceLock.discountPct}%
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onRemoveItem(item.productId, item.variantId)
                            }
                            aria-label={`Eliminar ${cleanTitle}`}
                            className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#57534E] hover:bg-[#D9381E]/10 hover:text-[#D9381E] transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#1C1917]/18 bg-[#F5F1E8] rounded-full">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(
                                  item.productId,
                                  item.variantId,
                                  -1
                                )
                              }
                              aria-label="Restar"
                              className="min-w-[36px] min-h-[36px] rounded-l-full flex items-center justify-center text-[#1A1816] hover:bg-[#EFE9DC] transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={moreLeft <= 0}
                              onClick={() =>
                                onUpdateQuantity(
                                  item.productId,
                                  item.variantId,
                                  1
                                )
                              }
                              aria-label="Sumar"
                              className="min-w-[36px] min-h-[36px] rounded-r-full flex items-center justify-center text-[#1A1816] hover:bg-[#EFE9DC] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <span className="text-xs font-bold tabular-nums text-[#1A1816]">
                            {formatCOP(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Cupones colapsables (Patrón Baymard + promos activas de Dexie) */}
              <div className="pt-2 border-t border-[#1C1917]/12 space-y-2.5">
                {activeCoupon && !couponExpanded ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#1C1917]/14 text-xs">
                    <span className="truncate">
                      Cupón <strong className="font-mono">{activeCoupon.code}</strong>{' '}
                      {couponEligible ? 'activo' : 'pendiente'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setCouponExpanded(true)}
                        className="px-2 text-[#57534E]"
                      >
                        Cambiar
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          onRemoveCoupon();
                          setCouponMsg(null);
                        }}
                        className="px-2 text-[#D9381E] hover:bg-[#D9381E]/10"
                      >
                        Quitar
                      </ActionButton>
                    </div>
                  </div>
                ) : !couponExpanded ? (
                  <div className="flex items-center justify-between">
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      aria-expanded={false}
                      onClick={() => {
                        haptics.tick();
                        setCouponExpanded(true);
                      }}
                      className="px-1 text-[#57534E] hover:text-[#1A1816]"
                    >
                      <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>¿Tienes un cupón de descuento?</span>
                    </ActionButton>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/14 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#57534E] inline-flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cupón de descuento</span>
                      </span>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setCouponExpanded(false)}
                        className="px-2 text-[11px] text-[#57534E]"
                      >
                        Ocultar
                      </ActionButton>
                    </div>

                    <form
                      onSubmit={handleCouponSubmit}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Cupón (ej. WECOM30)"
                        className="flex-1 min-h-[40px] px-3.5 text-xs font-mono uppercase bg-[#F5F1E8] border border-[#1C1917]/16 rounded-full focus:outline-none focus:border-[#1A1816]"
                      />
                      <ActionButton type="submit" variant="secondary" size="sm">
                        Aplicar
                      </ActionButton>
                    </form>

                    <div className="flex flex-wrap items-center gap-2">
                      {baseCouponCodes.map((code) => {
                        const isSelected = activeCoupon?.code === code;
                        return (
                          <ActionButton
                            key={code}
                            variant="pill-filter"
                            active={isSelected}
                            onClick={() => {
                              if (isSelected) {
                                haptics.tick();
                                onRemoveCoupon();
                                setCouponMsg(null);
                                return;
                              }
                              const res = onApplyCoupon(code);
                              setCouponMsg(res);
                              if (res.ok) haptics.success();
                              else haptics.tick();
                            }}
                            className="font-mono"
                          >
                            {code}
                          </ActionButton>
                        );
                      })}
                      {extraStoreCouponCodes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setCouponInput(code);
                            const res = onApplyCoupon(code);
                            setCouponMsg(res);
                          }}
                          className="min-h-[32px] px-2.5 rounded-full border border-[#045743]/30 bg-[#E8F3ED] text-[#045743] font-mono text-[11px] font-semibold cursor-pointer hover:border-[#045743]"
                        >
                          {code}
                        </button>
                      ))}
                    </div>

                    {couponMsg && (
                      <p
                        className={`text-[11px] px-1 ${
                          couponMsg.ok ? 'text-[#045743]' : 'text-[#9E1B32]'
                        }`}
                      >
                        {couponMsg.message}
                      </p>
                    )}

                    {activeCoupon && (
<<<<<<< HEAD
                      <div className="flex items-center justify-between gap-2 px-3 py-1 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] text-xs">
=======
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#1C1917]/12 text-xs">
>>>>>>> origin/main
                        <span>
                          <strong className="font-mono">{activeCoupon.code}</strong>{' '}
                          {couponEligible ? 'activo' : 'pendiente'}
                        </span>
                        <ActionButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            onRemoveCoupon();
                            setCouponMsg(null);
                          }}
                          className="text-[#D9381E] hover:bg-[#D9381E]/10"
                        >
                          Quitar
                        </ActionButton>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Totals: 1 único CTA primario terracota */}
        {cart.length > 0 && step !== 'receipt' && (
          <div className="px-5 py-4 bg-[#FFFFFF] border-t border-[#1C1917]/14 space-y-3">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <AnimatedCOP value={subtotal} />
              </div>

              {computedSavings > 0 && (
                <div className="flex justify-between text-[#045743] font-semibold">
                  <span>Ahorro aplicado</span>
                  <AnimatedCOP value={computedSavings} prefix="-" />
                </div>
              )}

              {mysteryBoxClaimed && mysteryGiftName && (
                <div className="flex justify-between text-[#C84B28] font-semibold">
                  <span className="truncate pr-2">Regalo: {mysteryGiftName}</span>
                  <span>$0 COP</span>
                </div>
              )}

              <div className="flex justify-between text-[#57534E]">
                <span>Envío nacional</span>
                <span className={shippingCost === 0 ? 'text-[#045743] font-semibold' : ''}>
                  {shippingCost === 0 ? 'Gratis' : formatCOP(shippingCost)}
                </span>
              </div>

              <div className="flex justify-between items-baseline text-base font-bold pt-2 border-t border-[#1C1917]/12 text-[#1A1816]">
                <span>Total estimado COP</span>
                <AnimatedCOP value={total} />
              </div>
            </div>

            {step === 'cart' ? (
              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  haptics.tap();
                  if (onOpenCheckout) {
                    onClose();
                    onOpenCheckout();
                  } else {
                    setStep('checkout');
                  }
                }}
                className="min-h-[48px] bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D] text-white"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Continuar al pago seguro ·</span>
                <AnimatedCOP value={total} />
              </ActionButton>
            ) : (
              <ActionButton
                type="submit"
                form="wecom-checkout-form"
                variant="primary"
                size="md"
                fullWidth
                className="min-h-[48px] bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D] text-white"
              >
                <span>Confirmar pedido ·</span>
                <AnimatedCOP value={total} />
              </ActionButton>
            )}
          </div>
        )}
      </m.aside>
    </div>
  );
}
