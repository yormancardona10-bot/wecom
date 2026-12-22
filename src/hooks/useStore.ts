import { useEffect, useMemo, useReducer } from 'react';
import { COUPONS, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import type {
  CartItem,
  CheckoutFormData,
  ConfirmedOrder,
  OfficialStoreId,
  PriceLockToken,
  Product,
  QuickFilterType,
} from '../types/store';
import {
  syncLegacyOrdersToDexie,
  trackEvent,
  trackOrderCompleted,
} from '../utils/analytics';
import {
  getActivePriceLock as getActiveLockFromMap,
  getPriceLockKey,
  isPriceLockValid,
} from '../utils/negotiation';
import { calculateCheckoutShipping } from '../utils/checkout';
import { calculateCartTotals } from '../utils/pricing';
import { generateDeterministicPin } from '../utils/qrSvg';
import { tabSyncBus } from '../utils/tabSyncBus';

interface PersistedState {
  cart: CartItem[];
  wishlist: string[];
  couponCode: string | null;
  userName: string;
  userCity: string;
  priceLocks: Record<string, PriceLockToken>;
  compareIds: string[];
}

const STORAGE_KEY = 'wecom_veloza_store_v1';

const DEFAULT_PERSISTED: PersistedState = {
  cart: [],
  wishlist: [],
  couponCode: null,
  userName: 'Camila Restrepo',
  userCity: 'Medellín',
  priceLocks: {},
  compareIds: [],
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const rawLocks =
      parsed.priceLocks && typeof parsed.priceLocks === 'object'
        ? parsed.priceLocks
        : {};
    const validLocks: Record<string, PriceLockToken> = {};
    const now = Date.now();
    for (const [k, token] of Object.entries(rawLocks)) {
      if (isPriceLockValid(token, now)) {
        validLocks[k] = token;
      }
    }

    return {
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
      couponCode: typeof parsed.couponCode === 'string' ? parsed.couponCode : null,
      userName:
        typeof parsed.userName === 'string' && parsed.userName.trim()
          ? parsed.userName
          : DEFAULT_PERSISTED.userName,
      userCity:
        typeof parsed.userCity === 'string' && parsed.userCity.trim()
          ? parsed.userCity
          : DEFAULT_PERSISTED.userCity,
      priceLocks: validLocks,
      compareIds: Array.isArray(parsed.compareIds)
        ? parsed.compareIds.slice(0, 3)
        : [],
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function readLegacyOrdersOnce(): ConfirmedOrder[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { orders?: unknown };
    return Array.isArray(parsed.orders)
      ? (parsed.orders as ConfirmedOrder[])
      : [];
  } catch {
    return [];
  }
}

type StoreAction =
  | {
      type: 'ADD_TO_CART';
      productId: string;
      variantId: string;
      quantity: number;
      maxStock: number;
    }
  | {
      type: 'UPDATE_QUANTITY';
      productId: string;
      variantId: string;
      delta: number;
      maxStock: number;
    }
  | { type: 'REMOVE_FROM_CART'; productId: string; variantId: string }
  | { type: 'TOGGLE_WISHLIST'; productId: string }
  | { type: 'APPLY_COUPON'; code: string | null }
  | { type: 'CONFIRM_ORDER'; order: ConfirmedOrder }
  | { type: 'UPDATE_PROFILE'; userName: string; userCity: string }
  | { type: 'LOCK_PRICE'; token: PriceLockToken }
  | { type: 'TOGGLE_COMPARE'; productId: string }
  | { type: 'CLEAR_COMPARE' }
  | { type: 'HYDRATE_STATE'; next: PersistedState };

function storeReducer(state: PersistedState, action: StoreAction): PersistedState {
  switch (action.type) {
    case 'ADD_TO_CART': {
      if (action.maxStock <= 0) return state;

      const existingIdx = state.cart.findIndex(
        (item) =>
          item.productId === action.productId && item.variantId === action.variantId
      );

      if (existingIdx >= 0) {
        return {
          ...state,
          cart: state.cart.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  quantity: Math.min(action.maxStock, item.quantity + action.quantity),
                }
              : item
          ),
        };
      }

      return {
        ...state,
        cart: [
          ...state.cart,
          {
            productId: action.productId,
            variantId: action.variantId,
            quantity: Math.min(action.maxStock, Math.max(1, action.quantity)),
          },
        ],
      };
    }

    case 'UPDATE_QUANTITY': {
      return {
        ...state,
        cart: state.cart
          .map((item) => {
            if (
              item.productId !== action.productId ||
              item.variantId !== action.variantId
            ) {
              return item;
            }
            return {
              ...item,
              quantity: Math.min(action.maxStock, item.quantity + action.delta),
            };
          })
          .filter((item) => item.quantity > 0),
      };
    }

    case 'REMOVE_FROM_CART':
      return {
        ...state,
        cart: state.cart.filter(
          (item) =>
            !(
              item.productId === action.productId &&
              item.variantId === action.variantId
            )
        ),
      };

    case 'TOGGLE_WISHLIST': {
      const exists = state.wishlist.includes(action.productId);
      return {
        ...state,
        wishlist: exists
          ? state.wishlist.filter((id) => id !== action.productId)
          : [...state.wishlist, action.productId],
      };
    }

    case 'APPLY_COUPON':
      return { ...state, couponCode: action.code };

    case 'CONFIRM_ORDER':
      return {
        ...state,
        cart: [],
        couponCode: null,
      };

    case 'UPDATE_PROFILE':
      return {
        ...state,
        userName: action.userName,
        userCity: action.userCity,
      };

    case 'LOCK_PRICE': {
      const key = getPriceLockKey(action.token.productId, action.token.variantId);
      return {
        ...state,
        priceLocks: {
          ...state.priceLocks,
          [key]: action.token,
        },
      };
    }

    case 'TOGGLE_COMPARE': {
      const exists = state.compareIds.includes(action.productId);
      if (exists) {
        return {
          ...state,
          compareIds: state.compareIds.filter((id) => id !== action.productId),
        };
      }
      const next = [...state.compareIds, action.productId].slice(-3);
      return { ...state, compareIds: next };
    }

    case 'CLEAR_COMPARE':
      return { ...state, compareIds: [] };

    case 'HYDRATE_STATE':
      return action.next;

    default:
      return state;
  }
}

export function useStore(catalogProducts: Product[] = PRODUCTS) {
  const [state, dispatch] = useReducer(storeReducer, undefined, loadInitialState);

  useEffect(() => {
    const legacyOrders = readLegacyOrdersOnce();
    if (legacyOrders.length > 0) {
      void syncLegacyOrdersToDexie(legacyOrders).catch(() => {
        // Ignorar errores en modo privado
      });
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors cleanly
    }
  }, [state]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        dispatch({ type: 'HYDRATE_STATE', next: loadInitialState() });
      }
    };
    const unsubscribe = tabSyncBus.subscribe((event) => {
      if (event.type !== 'CACHE_UPDATED') return;
      const domain = event.meta?.domain;
      if (domain === 'cart') {
        dispatch({ type: 'HYDRATE_STATE', next: loadInitialState() });
        return;
      }
      if (
        domain === 'coupon' ||
        (domain === 'gamification' && event.meta?.action === 'apply')
      ) {
        const rawCoupon =
          (typeof event.meta?.couponCode === 'string' && event.meta.couponCode) ||
          (typeof event.meta?.coupon === 'string' && event.meta.coupon) ||
          '';
        const code = rawCoupon.trim().toUpperCase();
        if (code && COUPONS[code]) {
          dispatch({ type: 'APPLY_COUPON', code: COUPONS[code].code });
        }
      }
    });
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of PRODUCTS) map.set(p.id, p);
    for (const p of catalogProducts) map.set(p.id, p);
    return map;
  }, [catalogProducts]);

  const getVariant = (productId: string, variantId: string) => {
    const product = productMap.get(productId);
    const variant = product?.variants.find((v) => v.id === variantId);
    return { product, variant };
  };

  const getActivePriceLock = (productId: string, variantId: string) =>
    getActiveLockFromMap(state.priceLocks, productId, variantId);

  const enrichedCart = useMemo(() => {
    const now = Date.now();
    return state.cart
      .map((item) => {
        const { product, variant } = getVariant(item.productId, item.variantId);
        if (!product || !variant) return null;
        const listPrice = product.price + (variant.priceDelta ?? 0);
        const lock = getActiveLockFromMap(
          state.priceLocks,
          item.productId,
          item.variantId,
          now
        );
        const unitPrice = lock ? lock.lockedUnitPriceCop : listPrice;
        const unitOriginal = product.originalPrice + (variant.priceDelta ?? 0);
        return {
          ...item,
          product,
          variant,
          unitPrice,
          unitOriginal,
          priceLock: lock,
          lineTotal: unitPrice * item.quantity,
          lineOriginalTotal: unitOriginal * item.quantity,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [state.cart, state.priceLocks, productMap]);

  const totalItems = useMemo(
    () => enrichedCart.reduce((acc, item) => acc + item.quantity, 0),
    [enrichedCart]
  );

  const totals = useMemo(
    () =>
      calculateCartTotals(
        enrichedCart.map((item) => ({
          unitPrice: item.unitPrice,
          unitOriginalPrice: item.unitOriginal,
          quantity: item.quantity,
        })),
        state.couponCode
      ),
    [enrichedCart, state.couponCode]
  );

  const getRemainingStock = (productId: string, variantId: string): number => {
    const { variant } = getVariant(productId, variantId);
    const base = variant?.stock ?? 0;
    const inCart =
      state.cart.find(
        (c) => c.productId === productId && c.variantId === variantId
      )?.quantity ?? 0;
    return Math.max(0, base - inCart);
  };

  const validateAndApplyCoupon = (
    rawCode: string
  ): { ok: boolean; message: string } => {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, message: 'Ingresa un cupón válido (ej. WECOM30).' };
    }
    const def = COUPONS[normalized];
    if (!def) {
      return {
        ok: false,
        message: 'Código no válido. Usa WECOM30, VELOZA20 o ENVIOGRATIS.',
      };
    }
    dispatch({ type: 'APPLY_COUPON', code: def.code });
    trackEvent({ type: 'coupon_applied', meta: def.code });
    if (totals.subtotal < def.minOrder) {
      return {
        ok: true,
        message: `Cupón ${def.code} guardado. Se activa al superar $${def.minOrder.toLocaleString('es-CO')}.`,
      };
    }
    return {
      ok: true,
      message: `Cupón ${def.code} aplicado (-${def.discountPercent}% extra).`,
    };
  };

  const submitOrder = (customer: CheckoutFormData): ConfirmedOrder => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `WCM-${randomNum}`;
    const shippingEstimate = calculateCheckoutShipping(
      totals.subtotal,
      state.couponCode,
      customer.city
    );
    const finalTotal = Math.max(
      0,
      totals.subtotal -
        totals.discountAmount -
        totals.tier2DiscountAmount +
        shippingEstimate.shippingCost
    );
    const order: ConfirmedOrder = {
      orderNumber,
      createdAt: new Date().toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      items: enrichedCart.map((entry) => ({
        productName: entry.product.name,
        variantLabel: entry.variant.label,
        quantity: entry.quantity,
        unitPrice: entry.unitPrice,
      })),
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount + totals.tier2DiscountAmount,
      shippingCost: shippingEstimate.shippingCost,
      total: finalTotal,
      couponCode:
        totals.couponEligible && totals.activeCoupon
          ? totals.activeCoupon.code
          : null,
      customer,
      deliveryPin: generateDeterministicPin(orderNumber),
      escrowStatus: 'HELD_IN_ESCROW',
    };
    dispatch({ type: 'CONFIRM_ORDER', order });
    trackOrderCompleted(order);
    return order;
  };

  return {
    cart: enrichedCart,
    wishlist: state.wishlist,
    compareIds: state.compareIds,
    userName: state.userName,
    userCity: state.userCity,
    totalItems,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    tier2DiscountAmount: totals.tier2DiscountAmount,
    shippingCost: totals.shippingCost,
    amountToFreeShipping: totals.amountToFreeShipping,
    totalSavings: totals.totalSavings,
    total: totals.total,
    activeCoupon: totals.activeCoupon,
    couponEligible: totals.couponEligible,
    getRemainingStock,
    getActivePriceLock,
    lockPrice: (token: PriceLockToken) =>
      dispatch({ type: 'LOCK_PRICE', token }),
    toggleCompare: (productId: string) =>
      dispatch({ type: 'TOGGLE_COMPARE', productId }),
    clearCompare: () => dispatch({ type: 'CLEAR_COMPARE' }),
    addToCart: (productId: string, variantId: string, quantity = 1) => {
      const { variant } = getVariant(productId, variantId);
      dispatch({
        type: 'ADD_TO_CART',
        productId,
        variantId,
        quantity,
        maxStock: variant?.stock ?? 0,
      });
    },
    updateQuantity: (productId: string, variantId: string, delta: number) => {
      const { variant } = getVariant(productId, variantId);
      dispatch({
        type: 'UPDATE_QUANTITY',
        productId,
        variantId,
        delta,
        maxStock: variant?.stock ?? 0,
      });
    },
    removeFromCart: (productId: string, variantId: string) =>
      dispatch({ type: 'REMOVE_FROM_CART', productId, variantId }),
    toggleWishlist: (productId: string) =>
      dispatch({ type: 'TOGGLE_WISHLIST', productId }),
    removeCoupon: () => dispatch({ type: 'APPLY_COUPON', code: null }),
    validateAndApplyCoupon,
    submitOrder,
    updateProfile: (userName: string, userCity: string) =>
      dispatch({ type: 'UPDATE_PROFILE', userName, userCity }),
  };
}

export function filterCatalogProducts(
  query: string,
  quickFilter: QuickFilterType,
  sourceProducts: Product[] = PRODUCTS,
  officialStoreId?: OfficialStoreId | null
): Product[] {
  const normalized = query.trim().toLowerCase();

  const matches = sourceProducts.filter((p) => {
    if (officialStoreId && getOfficialStoreForProduct(p).id !== officialStoreId) {
      return false;
    }

    if (normalized) {
      const storeName = getOfficialStoreForProduct(p).name;
      const hay = `${p.name} ${p.shortLabel} ${p.description} ${p.code} ${storeName}`.toLowerCase();
      if (!hay.includes(normalized)) return false;
    }

    switch (quickFilter) {
      case 'flash':
        return p.isFlashDeal;
      case 'top':
        return p.isTopSeller || p.soldCount >= 50;
      case 'premium':
        return p.price >= 150000;
      case 'rated':
        return p.rating >= 4.7;
      case 'tech':
        return p.categoryId === 'tech-core' || p.categoryId === 'electro-lab';
      case 'living':
        return p.categoryId === 'living-objects' || p.categoryId === 'botanic-lab';
      case 'under49':
        return p.price < 50000;
      default:
        return true;
    }
  });

  if (quickFilter === 'premium') {
    return [...matches].sort((a, b) => b.price - a.price);
  }
  if (quickFilter === 'top') {
    return [...matches].sort((a, b) => b.soldCount - a.soldCount);
  }
  if (quickFilter === 'rated') {
    return [...matches].sort((a, b) => {
      if (b.rating !== a.rating) return b.rating - a.rating;
      return b.reviewCount - a.reviewCount;
    });
  }
  if (quickFilter === 'flash') {
    return [...matches].sort((a, b) => b.discountPercent - a.discountPercent);
  }
  if (quickFilter === 'under49') {
    return [...matches].sort((a, b) => a.price - b.price);
  }

  return matches;
}
