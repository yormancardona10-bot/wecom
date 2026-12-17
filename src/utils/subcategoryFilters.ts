import { getOfficialStoreForProduct } from '../data/officialStores';
import type { Product } from '../types/store';

export type SubfilterId =
  | 'all'
  | 'audio'
  | 'wearables'
  | 'barista'
  | 'fashion'
  | 'optics'
  | 'living'
  | 'fast24h'
  | 'under50k'
  | 'flash';

export type SortOptionId =
  | 'curated'
  | 'price_asc'
  | 'discount_desc'
  | 'price_desc'
  | 'rating';

export interface SubfilterFacet {
  id: SubfilterId;
  label: string;
  count: number;
}

export const SORT_OPTIONS: Array<{ id: SortOptionId; label: string }> = [
  { id: 'curated', label: 'Destacados' },
  { id: 'price_asc', label: 'Menor precio' },
  { id: 'discount_desc', label: 'Mayor descuento' },
  { id: 'price_desc', label: 'Mayor precio' },
  { id: 'rating', label: 'Mejor valorados' },
];

const FACET_DEFS: Array<{ id: Exclude<SubfilterId, 'all'>; label: string }> = [
  { id: 'audio', label: 'Audio' },
  { id: 'wearables', label: 'Wearables' },
  { id: 'barista', label: 'Barista & Cocina' },
  { id: 'fashion', label: 'Moda & Calzado' },
  { id: 'optics', label: 'Óptica & Viaje' },
  { id: 'living', label: 'Cerámica & Botánica' },
  { id: 'fast24h', label: 'Envío 24h' },
  { id: 'under50k', label: '< $50.000 COP' },
  { id: 'flash', label: 'Relámpago' },
];

export function matchesSubfilter(product: Product, subfilterId: SubfilterId): boolean {
  if (subfilterId === 'all') return true;

  const text = `${product.name} ${product.shortLabel} ${product.description}`.toLowerCase();

  switch (subfilterId) {
    case 'audio':
      return (
        product.categoryId === 'tech-core' &&
        /aud[ií]fono|bocina|parlante|sonido|anc/.test(text)
      );
    case 'wearables':
      return (
        product.categoryId === 'tech-core' &&
        /reloj|watch|pulsera|wearable|dock|carga|teclado/.test(text)
      );
    case 'barista':
      return product.categoryId === 'electro-lab';
    case 'fashion':
      return (
        product.categoryId === 'moda-atelier' ||
        product.categoryId === 'footwear-studio'
      );
    case 'optics':
      return (
        product.categoryId === 'optics-film' ||
        product.categoryId === 'carry-travel'
      );
    case 'living':
      return (
        product.categoryId === 'living-objects' ||
        product.categoryId === 'botanic-lab'
      );
    case 'fast24h': {
      const store = getOfficialStoreForProduct(product);
      return store.dispatchSla === '24-48h' && (product.isTopSeller || product.isFlashDeal);
    }
    case 'under50k':
      return product.price < 50000;
    case 'flash':
      return product.isFlashDeal;
  }
}

export function buildDynamicSubfilters(products: Product[]): SubfilterFacet[] {
  const facets: SubfilterFacet[] = [
    { id: 'all', label: 'Todos', count: products.length },
  ];

  if (products.length === 0) return facets;

  for (const def of FACET_DEFS) {
    let count = 0;
    for (const p of products) {
      if (matchesSubfilter(p, def.id)) {
        count += 1;
      }
    }
    if (count > 0 && count < products.length) {
      facets.push({
        id: def.id,
        label: def.label,
        count,
      });
    }
  }

  return facets;
}

export type PriceRangeId = 'all' | 'under49' | '50to150' | 'over150';

export const PRICE_RANGE_OPTIONS: Array<{ id: PriceRangeId; label: string }> = [
  { id: 'all', label: 'Todo precio' },
  { id: 'under49', label: '< $49.900' },
  { id: '50to150', label: '$50.000 – $150.000' },
  { id: 'over150', label: '> $150.000' },
];

export function matchesPriceRange(price: number, priceRange: PriceRangeId): boolean {
  switch (priceRange) {
    case 'under49':
      return price <= 49900;
    case '50to150':
      return price > 49900 && price <= 150000;
    case 'over150':
      return price > 150000;
    case 'all':
    default:
      return true;
  }
}

export function applySubfilterAndSort(
  products: Product[],
  subfilterId: SubfilterId,
  sortBy: SortOptionId,
  priceRange: PriceRangeId = 'all'
): Product[] {
  const filtered = products.filter(
    (p) =>
      (subfilterId === 'all' || matchesSubfilter(p, subfilterId)) &&
      matchesPriceRange(p.price, priceRange)
  );

  switch (sortBy) {
    case 'price_asc':
      return filtered.sort((a, b) => a.price - b.price);
    case 'discount_desc':
      return filtered.sort((a, b) => b.discountPercent - a.discountPercent);
    case 'price_desc':
      return filtered.sort((a, b) => b.price - a.price);
    case 'rating':
      return filtered.sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.reviewCount - a.reviewCount;
      });
    case 'curated':
    default:
      return filtered;
  }
}
