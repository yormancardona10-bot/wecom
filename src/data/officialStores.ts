import type { CategoryId, OfficialStoreId, Product } from '../types/store';

export interface OfficialStore {
  id: OfficialStoreId;
  name: string;
  city: string;
  badge: 'KYC_VERIFIED' | 'PRO_STORE';
  badgeLabel: string;
  dispatchSla: '24-48h';
  responseMedian: string;
  escrowProtected: true;
  specialty: string;
  categories: CategoryId[];
  accentHex: string;
}

export const OFFICIAL_STORES: OfficialStore[] = [
  {
    id: 'atelier-bogota',
    name: 'Atelier Bogotá',
    city: 'Bogotá D.C.',
    badge: 'KYC_VERIFIED',
    badgeLabel: 'KYC Verificada',
    dispatchSla: '24-48h',
    responseMedian: '< 12 min',
    escrowProtected: true,
    specialty: 'Sastrería merino, lino orgánico y marroquinería de ruta',
    categories: ['moda-atelier', 'carry-travel'],
    accentHex: '#9E1B32',
  },
  {
    id: 'studio-medellin',
    name: 'Studio Medellín',
    city: 'Medellín',
    badge: 'PRO_STORE',
    badgeLabel: 'Pro Store',
    dispatchSla: '24-48h',
    responseMedian: '< 9 min',
    escrowProtected: true,
    specialty: 'Audio Hi-Fi, wearables de titanio y equipamiento barista',
    categories: ['tech-core', 'electro-lab'],
    accentHex: '#0F1D3A',
  },
  {
    id: 'optics-lab-co',
    name: 'Optics Lab CO',
    city: 'Medellín',
    badge: 'KYC_VERIFIED',
    badgeLabel: 'KYC Verificada',
    dispatchSla: '24-48h',
    responseMedian: '< 11 min',
    escrowProtected: true,
    specialty: 'Acetato italiano Mazzucchelli y calzado urbano de piel',
    categories: ['optics-film', 'footwear-studio'],
    accentHex: '#163038',
  },
  {
    id: 'botanic-house',
    name: 'Botanic House',
    city: 'Villa de Leyva · Bogotá',
    badge: 'PRO_STORE',
    badgeLabel: 'Pro Store',
    dispatchSla: '24-48h',
    responseMedian: '< 10 min',
    escrowProtected: true,
    specialty: 'Cerámica gres a 1.240°C, travertino y ritual botánico',
    categories: ['living-objects', 'botanic-lab'],
    accentHex: '#1E3528',
  },
];

const STORE_BY_ID = new Map<OfficialStoreId, OfficialStore>(
  OFFICIAL_STORES.map((s) => [s.id, s])
);

const STORE_BY_CATEGORY = new Map<CategoryId, OfficialStore>();
for (const store of OFFICIAL_STORES) {
  for (const catId of store.categories) {
    STORE_BY_CATEGORY.set(catId, store);
  }
}

export function getOfficialStoreById(
  storeId: OfficialStoreId | string | null | undefined
): OfficialStore | undefined {
  if (!storeId) return undefined;
  return STORE_BY_ID.get(storeId as OfficialStoreId);
}

export function getOfficialStoreForProduct(
  product: Pick<Product, 'categoryId' | 'officialStoreId'>
): OfficialStore {
  if (product.officialStoreId) {
    const direct = STORE_BY_ID.get(product.officialStoreId as OfficialStoreId);
    if (direct) return direct;
  }
  return STORE_BY_CATEGORY.get(product.categoryId) ?? OFFICIAL_STORES[0];
}

export function filterProductsByOfficialStore(
  products: Product[],
  storeId: OfficialStoreId | string | null | undefined
): Product[] {
  if (!storeId) return products;
  return products.filter(
    (p) => getOfficialStoreForProduct(p).id === storeId
  );
}

export function countProductsByOfficialStore(
  products: Product[]
): Record<OfficialStoreId, number> {
  const counts: Record<OfficialStoreId, number> = {
    'atelier-bogota': 0,
    'studio-medellin': 0,
    'optics-lab-co': 0,
    'botanic-house': 0,
  };
  for (const prod of products) {
    const store = getOfficialStoreForProduct(prod);
    counts[store.id] += 1;
  }
  return counts;
}
