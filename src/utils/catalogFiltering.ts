import { CATEGORIES, DEPARTMENTS } from '../data/catalog';
import {
  getOfficialStoreById,
  getOfficialStoreForProduct,
} from '../data/officialStores';
import type {
  CategoryId,
  DepartmentId,
  MarketplaceFilterState,
  OfficialStoreId,
  Product,
  ProductSegmentId,
  QuickFilterType,
} from '../types/store';
import { formatEditorialTitle } from './catalogFormatters';

const SEGMENT_LABELS: Record<ProductSegmentId, string> = {
  'ropa-hombre': 'Ropa Hombre',
  'ropa-mujer': 'Ropa Mujer',
  'accesorios-hombre': 'Accesorios Hombre',
  'accesorios-mujer': 'Accesorios Mujer',
  hogar: 'Hogar',
  tecnologia: 'Tecnología',
  'belleza-salud': 'Belleza y Salud',
  ferreteria: 'Ferretería',
  mascotas: 'Mascotas',
  juguetes: 'Juguetes',
};

export const DEFAULT_MARKETPLACE_FILTERS: MarketplaceFilterState = {
  department: 'all',
  bestBrandsOnly: false,
  officialStoresOnly: false,
  selectedBrand: null,
  deliveryLocation: 'Medellín',
  arrivesTomorrow: false,
  pickupToday: false,
  homeDelivery: false,
  inStoreStock: false,
  minPriceCop: null,
  maxPriceCop: null,
  activeCouponsOnly: false,
  minRating: 0,
  pricingMode: 'detal',
  dynamicAttrs: {},
};

export interface EffectivePriceSummary {
  unitPrice: number;
  originalUnitPrice: number;
  tierLabel: string | null;
  minWholesaleQty: number | null;
  savingsPct: number;
}

export function getEffectiveProductPrice(
  product: Product,
  pricingMode: 'detal' | 'mayorista',
  variantDelta = 0
): EffectivePriceSummary {
  const baseUnitPrice = Math.max(0, product.price + variantDelta);
  const baseOriginal = Math.max(baseUnitPrice, product.originalPrice + variantDelta);

  if (pricingMode === 'mayorista') {
    const firstTier = product.wholesaleTiers?.[0];
    const ratio =
      firstTier && product.price > 0
        ? firstTier.unitPriceCop / product.price
        : 0.85;
    const wholesaleUnit = Math.max(
      100,
      Math.round((baseUnitPrice * ratio) / 100) * 100
    );
    const savingsPct = Math.max(
      product.discountPercent,
      Math.round(((baseOriginal - wholesaleUnit) / baseOriginal) * 100)
    );
    return {
      unitPrice: wholesaleUnit,
      originalUnitPrice: baseOriginal,
      tierLabel: firstTier?.label ?? 'Media docena (6+ uds)',
      minWholesaleQty: firstTier?.minQty ?? 6,
      savingsPct,
    };
  }

  return {
    unitPrice: baseUnitPrice,
    originalUnitPrice: baseOriginal,
    tierLabel: null,
    minWholesaleQty: null,
    savingsPct: product.discountPercent,
  };
}

export interface BrandFacetOption {
  brand: string;
  count: number;
  isBestBrand: boolean;
}

export function extractAvailableBrands(products: Product[]): BrandFacetOption[] {
  const map = new Map<string, { count: number; isBestBrand: boolean }>();
  for (const p of products) {
    if (p.paused || !p.brand) continue;
    const existing = map.get(p.brand);
    if (existing) {
      existing.count += 1;
      existing.isBestBrand = existing.isBestBrand || Boolean(p.isBestBrand);
    } else {
      map.set(p.brand, { count: 1, isBestBrand: Boolean(p.isBestBrand) });
    }
  }
  return Array.from(map.entries())
    .map(([brand, meta]) => ({
      brand,
      count: meta.count,
      isBestBrand: meta.isBestBrand,
    }))
    .sort((a, b) => {
      if (a.isBestBrand !== b.isBestBrand) return a.isBestBrand ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return a.brand.localeCompare(b.brand, 'es');
    });
}

export interface DynamicAttributeGroup {
  key: string;
  label: string;
  options: Array<{ value: string; count: number }>;
}

function addFacetValue(
  buckets: Map<string, Map<string, number>>,
  groupKey: string,
  value: string | undefined
) {
  if (!value || !value.trim()) return;
  const clean = value.trim();
  let valMap = buckets.get(groupKey);
  if (!valMap) {
    valMap = new Map<string, number>();
    buckets.set(groupKey, valMap);
  }
  valMap.set(clean, (valMap.get(clean) ?? 0) + 1);
}

export function extractDynamicAttributeFacets(
  products: Product[],
  activeDepartment: DepartmentId
): DynamicAttributeGroup[] {
  const buckets = new Map<string, Map<string, number>>();
  const hasFragranceItems =
    activeDepartment === 'belleza-salud' ||
    products.some(
      (p) =>
        p.department === 'belleza-salud' ||
        Boolean(p.concentrationType) ||
        Boolean(p.olfactiveFamily)
    );

  for (const p of products) {
    if (p.paused) continue;

    if (
      p.segment &&
      (activeDepartment === 'all' ||
        activeDepartment === 'moda-hombre' ||
        activeDepartment === 'moda-mujer') &&
      (p.segment === 'ropa-hombre' ||
        p.segment === 'accesorios-hombre' ||
        p.segment === 'ropa-mujer' ||
        p.segment === 'accesorios-mujer')
    ) {
      addFacetValue(buckets, 'segment', SEGMENT_LABELS[p.segment]);
    }

    if (p.gender) {
      addFacetValue(buckets, 'gender', p.gender);
    }

    if (hasFragranceItems && p.department === 'belleza-salud') {
      for (const v of p.variants) {
        if (/ml/i.test(v.label)) {
          addFacetValue(buckets, 'volumeSize', v.label);
        }
      }
      if (p.volumeSize) addFacetValue(buckets, 'volumeSize', p.volumeSize);
      if (p.concentrationType) {
        addFacetValue(buckets, 'concentrationType', p.concentrationType);
      }
      if (p.olfactiveFamily) {
        addFacetValue(buckets, 'olfactiveFamily', p.olfactiveFamily);
      }
      for (const note of p.olfactiveNotes ?? []) {
        addFacetValue(buckets, 'olfactiveNotes', note);
      }
    }

    if (
      activeDepartment === 'moda-mujer' ||
      activeDepartment === 'moda-hombre' ||
      activeDepartment === 'all'
    ) {
      for (const v of p.variants) {
        if (/talla\s/i.test(v.label)) {
          addFacetValue(buckets, 'variantSize', v.label);
        }
      }
    }

    if (activeDepartment === 'tecnologia') {
      for (const v of p.variants) {
        if (/(gb|mm|edici)/i.test(v.label)) {
          addFacetValue(buckets, 'techSpec', v.label);
        }
      }
    }

    if (
      activeDepartment === 'hogar' ||
      activeDepartment === 'ferreteria' ||
      activeDepartment === 'mascotas' ||
      activeDepartment === 'juguetes'
    ) {
      if (p.materialLabel) {
        addFacetValue(buckets, 'material', p.materialLabel);
      }
      const cat = CATEGORIES.find((c) => c.id === p.categoryId);
      if (cat) {
        addFacetValue(buckets, 'collection', cat.name);
      }
    }
  }

  const groupMeta: Array<{ key: string; label: string }> = [
    { key: 'segment', label: 'Subcategoría' },
    { key: 'gender', label: 'Género' },
    { key: 'volumeSize', label: 'Tamaño / Presentación' },
    { key: 'concentrationType', label: 'Tipo (Concentración)' },
    { key: 'olfactiveFamily', label: 'Familia olfativa' },
    { key: 'olfactiveNotes', label: 'Notas principales' },
    { key: 'variantSize', label: 'Talla' },
    { key: 'techSpec', label: 'Capacidad / Formato' },
    { key: 'collection', label: 'Línea / Uso' },
    { key: 'material', label: 'Material' },
  ];

  const groups: DynamicAttributeGroup[] = [];
  for (const meta of groupMeta) {
    const valMap = buckets.get(meta.key);
    if (!valMap || valMap.size === 0) continue;
    const options = Array.from(valMap.entries())
      .map(([value, count]) => ({ value, count }))
      .slice(0, 6);
    if (options.length > 0) {
      groups.push({ key: meta.key, label: meta.label, options });
    }
  }

  return groups;
}

function matchesDynamicAttr(product: Product, key: string, selected: string[]): boolean {
  if (selected.length === 0) return true;
  switch (key) {
    case 'segment':
      return Boolean(
        product.segment && selected.includes(SEGMENT_LABELS[product.segment])
      );
    case 'gender':
      return Boolean(product.gender && selected.includes(product.gender));
    case 'volumeSize':
      return selected.some(
        (val) =>
          product.volumeSize === val ||
          product.variants.some((v) => v.label === val)
      );
    case 'concentrationType':
      return Boolean(
        product.concentrationType && selected.includes(product.concentrationType)
      );
    case 'olfactiveFamily':
      return Boolean(
        product.olfactiveFamily && selected.includes(product.olfactiveFamily)
      );
    case 'olfactiveNotes':
      return Boolean(
        product.olfactiveNotes?.some((note) => selected.includes(note))
      );
    case 'variantSize':
    case 'techSpec':
      return product.variants.some((v) => selected.includes(v.label));
    case 'collection': {
      const catName = CATEGORIES.find((c) => c.id === product.categoryId)?.name;
      return Boolean(catName && selected.includes(catName));
    }
    case 'material':
      return Boolean(
        product.materialLabel && selected.includes(product.materialLabel)
      );
    default:
      return true;
  }
}

export function filterByMarketplaceState(
  products: Product[],
  filters: MarketplaceFilterState
): Product[] {
  return products.filter((p) => {
    if (p.paused) return false;

    if (filters.department !== 'all' && p.department !== filters.department) {
      return false;
    }

    if (filters.bestBrandsOnly && !p.isBestBrand) {
      return false;
    }

    if (filters.officialStoresOnly) {
      const store = getOfficialStoreForProduct(p);
      if (store.badge !== 'KYC_VERIFIED' && !p.officialStoreId) return false;
    }

    if (filters.selectedBrand && p.brand !== filters.selectedBrand) {
      return false;
    }

    if (filters.arrivesTomorrow && !p.deliveryOptions?.arrivesTomorrow) {
      return false;
    }

    if (filters.pickupToday && !p.deliveryOptions?.pickupToday) {
      return false;
    }

    if (filters.homeDelivery && p.deliveryOptions?.homeDelivery === false) {
      return false;
    }

    if (filters.inStoreStock) {
      const hasStock = p.variants.some((v) => v.stock > 0);
      if (!hasStock || p.deliveryOptions?.inStoreStock === false) return false;
    }

    if (filters.deliveryLocation) {
      const cities = p.deliveryOptions?.cities;
      if (cities && cities.length > 0 && !cities.includes(filters.deliveryLocation)) {
        return false;
      }
    }

    const effectivePrice = getEffectiveProductPrice(p, filters.pricingMode).unitPrice;
    if (
      filters.minPriceCop !== null &&
      Number.isFinite(filters.minPriceCop) &&
      effectivePrice < filters.minPriceCop
    ) {
      return false;
    }
    if (
      filters.maxPriceCop !== null &&
      Number.isFinite(filters.maxPriceCop) &&
      effectivePrice > filters.maxPriceCop
    ) {
      return false;
    }

    if (filters.activeCouponsOnly && p.discountPercent <= 0 && !p.promoBadge) {
      return false;
    }

    if (filters.minRating > 0 && p.rating < filters.minRating) {
      return false;
    }

    for (const [key, selectedValues] of Object.entries(filters.dynamicAttrs)) {
      if (!matchesDynamicAttr(p, key, selectedValues)) {
        return false;
      }
    }

    return true;
  });
}

export function countActiveMarketplaceFilters(
  filters: MarketplaceFilterState,
  quickFilter: QuickFilterType = 'all',
  searchQuery = '',
  selectedStoreId: OfficialStoreId | null = null,
  priceRange: 'all' | 'under50' | '50to150' | 'over150' = 'all'
): number {
  let count = 0;
  if (quickFilter !== 'all') count += 1;
  if (searchQuery.trim().length > 0) count += 1;
  if (selectedStoreId !== null) count += 1;
  if (priceRange !== 'all') count += 1;
  if (filters.department !== 'all') count += 1;
  if (filters.bestBrandsOnly) count += 1;
  if (filters.officialStoresOnly) count += 1;
  if (filters.selectedBrand) count += 1;
  if (filters.arrivesTomorrow) count += 1;
  if (filters.pickupToday) count += 1;
  if (filters.homeDelivery) count += 1;
  if (filters.inStoreStock) count += 1;
  if (filters.minPriceCop !== null) count += 1;
  if (filters.maxPriceCop !== null) count += 1;
  if (filters.activeCouponsOnly) count += 1;
  if (filters.minRating > 0) count += 1;
  if (filters.pricingMode === 'mayorista') count += 1;
  for (const vals of Object.values(filters.dynamicAttrs)) {
    count += vals.length;
  }
  return count;
}

export interface MarketplaceBreadcrumbStep {
  id: string;
  label: string;
  onClick?: () => void;
}

export function buildMarketplaceBreadcrumbs(params: {
  viewKind: 'store' | 'immersion' | 'dashboard' | 'merchant';
  filters: MarketplaceFilterState;
  quickFilter: QuickFilterType;
  selectedStoreId: OfficialStoreId | null;
  searchQuery: string;
  activeCategoryId?: CategoryId;
  activeProduct?: Product;
  onGoHome: () => void;
  onSelectDepartment: (dept: Exclude<DepartmentId, 'all'>) => void;
  onSelectCategory?: (catId: CategoryId) => void;
}): MarketplaceBreadcrumbStep[] {
  const steps: MarketplaceBreadcrumbStep[] = [
    {
      id: 'home',
      label: 'Inicio',
      onClick: params.onGoHome,
    },
  ];

  if (params.viewKind === 'merchant') {
    steps.push({ id: 'merchant', label: 'Mi Comercio' });
    return steps.slice(0, 3);
  }

  if (params.viewKind === 'dashboard') {
    steps.push({ id: 'dashboard', label: 'Panel WECOM' });
    return steps.slice(0, 3);
  }

  if (params.viewKind === 'immersion' && params.activeProduct) {
    const dept = params.activeProduct.department
      ? DEPARTMENTS.find((d) => d.id === params.activeProduct?.department)
      : undefined;
    const cat = CATEGORIES.find((c) => c.id === params.activeProduct?.categoryId);

    if (dept) {
      steps.push({
        id: `dept-${dept.id}`,
        label:
          dept.id === 'belleza-salud' && params.activeProduct.concentrationType
            ? 'Belleza - Perfumes'
            : dept.label,
        onClick: () => params.onSelectDepartment(dept.id),
      });
    } else if (cat) {
      steps.push({
        id: `cat-${cat.id}`,
        label: cat.name,
        onClick: params.onSelectCategory
          ? () => params.onSelectCategory?.(cat.id)
          : undefined,
      });
    }

    const { cleanTitle } = formatEditorialTitle(params.activeProduct.name);
    steps.push({
      id: `prod-${params.activeProduct.id}`,
      label: cleanTitle,
    });
    return steps.slice(0, 3);
  }

  if (params.selectedStoreId) {
    const storeName =
      getOfficialStoreById(params.selectedStoreId)?.name ?? 'Tienda Oficial';
    steps.push({ id: 'store', label: storeName });
    return steps.slice(0, 3);
  }

  if (params.filters.department !== 'all') {
    const dept = DEPARTMENTS.find((d) => d.id === params.filters.department);
    if (dept) {
      steps.push({
        id: `dept-${dept.id}`,
        label: dept.label,
        onClick: () => params.onSelectDepartment(dept.id),
      });
    }
  } else if (params.filters.bestBrandsOnly) {
    steps.push({ id: 'best-brands', label: 'Mejores Marcas' });
  } else if (params.quickFilter !== 'all') {
    const quickLabels: Record<QuickFilterType, string> = {
      all: 'Catálogo',
      flash: 'Ofertas Relámpago',
      top: 'Top Ventas',
      tech: 'Tecnología & Electro',
      living: 'Hogar & Botánica',
      under49: 'Menos de $50.000',
    };
    steps.push({ id: 'quick', label: quickLabels[params.quickFilter] });
  }

  if (params.filters.selectedBrand) {
    steps.push({
      id: `brand-${params.filters.selectedBrand}`,
      label: params.filters.selectedBrand,
    });
  } else if (params.searchQuery.trim()) {
    steps.push({
      id: 'search',
      label: `“${params.searchQuery.trim()}”`,
    });
  } else if (params.filters.pricingMode === 'mayorista' && steps.length < 3) {
    steps.push({ id: 'mayorista', label: 'Precio al por mayor' });
  }

  return steps.slice(0, 3);
}
