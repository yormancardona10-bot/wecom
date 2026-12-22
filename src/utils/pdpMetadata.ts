import { CATEGORIES } from '../data/catalog';
import type { OfficialStore } from '../data/officialStores';
import type {
  AntioquiaMunicipality,
  Product,
} from '../types/store';
import type { DeliveryEstimate } from './deliveryEstimator';
import { ABURRA_MUNICIPALITIES } from './deliveryEstimator';
import { getRecommendedProducts } from './recommender';

export const ABURRA_MUNICIPALITY_STORAGE_KEY = 'wecom_aburra_municipality_v1';

export function loadSavedMunicipality(): AntioquiaMunicipality {
  if (typeof window === 'undefined') return 'Medellín';
  try {
    const raw = window.localStorage.getItem(ABURRA_MUNICIPALITY_STORAGE_KEY);
    if (
      raw &&
      ABURRA_MUNICIPALITIES.includes(raw as AntioquiaMunicipality)
    ) {
      return raw as AntioquiaMunicipality;
    }
  } catch {
    // Ignorar error de almacenamiento
  }
  return 'Medellín';
}

export function saveMunicipality(mun: AntioquiaMunicipality): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ABURRA_MUNICIPALITY_STORAGE_KEY, mun);
  } catch {
    // Ignorar error de almacenamiento
  }
}

export interface ProductSpecificationRow {
  label: string;
  value: string;
}

const CARE_BY_CATEGORY: Record<string, string> = {
  'tech-core': 'Limpiar con paño de microfibra seco. Evitar humedad directa y fuentes de calor.',
  'moda-atelier': 'Lavar con agua fría y jabón neutro. Secar a la sombra sin retorcer.',
  'electro-lab': 'Desconectar antes de limpiar. Descalcificar periódicamente según instructivo.',
  'footwear-studio': 'Cepillar en seco con cerdas suaves. Proteger gamuza con impermeabilizante.',
  'optics-film': 'Limpiar lentes con microfibra óptica y guardar en estuche rígido.',
  'carry-travel': 'Hidratar cuero o lona con crema neutra cada 90 días. Evitar sobrecarga.',
  'living-objects': 'Limpiar con paño húmedo suave sin abrasivos químicos.',
  'botanic-lab': 'Drenar exceso de agua en piezas botánicas y mantener lejos de radiación directa.',
};

const RESTRICTIONS_BY_CATEGORY: Record<string, string> = {
  'tech-core': 'Uso electrónico interior/urbano. Para devolución por retracto mantener sello intacto.',
  'moda-atelier': 'No aplicar plancha directa sobre estampados o fibras técnicas.',
  'electro-lab': 'Conectar únicamente a toma 110V–120V certificada en Colombia.',
  'footwear-studio': 'Probar en superficie limpia interior antes de estrenar para conservar retracto.',
  'optics-film': 'No usar solventes o alcohol sobre recubrimiento antirreflejo.',
  'carry-travel': 'Evitar contacto prolongado con tintes o disolventes.',
  'living-objects': 'Piezas cerámicas frágiles; manipular lejos del borde de superficies.',
  'botanic-lab': 'Consumibles o formulaciones botánicas: sin retracto si el sello fue abierto.',
};

export function buildProductSpecifications(params: {
  product: Product;
  officialStore: OfficialStore;
  deliveryEstimate: DeliveryEstimate;
  internalRef?: string | null;
}): ProductSpecificationRow[] {
  const { product, officialStore, deliveryEstimate, internalRef } = params;
  const categoryName =
    CATEGORIES.find((c) => c.id === product.categoryId)?.name ?? 'Curaduría WECOM';

  const packageItems =
    product.specs.length > 0
      ? `${product.specs.slice(0, 3).join(' · ')} · Tarjeta Escrow PIN/QR`
      : `${product.shortLabel} · Manual de cuidado · Tarjeta Escrow PIN/QR`;

  const materialPieces = [
    product.materialLabel,
    product.dimensionsLabel,
    product.weightLabel ? `Peso ${product.weightLabel}` : null,
  ].filter(Boolean);

  return [
    { label: 'Marca / Taller', value: officialStore.name },
    { label: 'Categoría', value: categoryName },
    {
      label: 'Referencia SKU',
      value: internalRef ? `${product.code} (${internalRef})` : product.code,
    },
    {
      label: 'Garantía',
      value: '30 días por defectos de fabricación · Custodia Escrow WECOM',
    },
    {
      label: 'Modo de entrega',
      value: `${deliveryEstimate.windowLabel} en ${deliveryEstimate.municipality} · Retiro gratis hoy ($0 COP)`,
    },
    {
      label: 'Materiales y medidas',
      value:
        materialPieces.length > 0
          ? materialPieces.join(' · ')
          : 'Acabado curado de taller oficial',
    },
    {
      label: 'Cuidados',
      value:
        CARE_BY_CATEGORY[product.categoryId] ??
        'Limpiar con paño suave y conservar en lugar seco.',
    },
    {
      label: 'Restricciones de uso',
      value:
        RESTRICTIONS_BY_CATEGORY[product.categoryId] ??
        'Conservar empaque y sellos originales para retracto legal.',
    },
    {
      label: 'Contenido del empaque',
      value: packageItems,
    },
  ];
}

export interface PdpDiscoveryCarousels {
  oftenViewedNext: Product[];
  similarOptions: Product[];
  alsoInterested: Product[];
}

export function buildPdpDiscoveryCarousels(
  activeProduct: Product,
  catalogProducts: Product[]
): PdpDiscoveryCarousels {
  const others = catalogProducts.filter((p) => p.id !== activeProduct.id);
  const sameCategory = others.filter(
    (p) => p.categoryId === activeProduct.categoryId
  );
  const diffCategory = others.filter(
    (p) => p.categoryId !== activeProduct.categoryId
  );

  // 1. "Varias personas después miran": alto interés + afinidad de precio
  const oftenViewedNext = [...others]
    .sort((a, b) => {
      const scoreA =
        a.viewsCount * 0.01 +
        (a.isTopSeller ? 80 : 0) +
        (a.categoryId === activeProduct.categoryId ? 40 : 0);
      const scoreB =
        b.viewsCount * 0.01 +
        (b.isTopSeller ? 80 : 0) +
        (b.categoryId === activeProduct.categoryId ? 40 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 8);

  // 2. "Más opciones similares": misma categoría primero, completando con rango de precio similar
  const sortedSame = [...sameCategory].sort(
    (a, b) =>
      Math.abs(a.price - activeProduct.price) -
      Math.abs(b.price - activeProduct.price)
  );
  const priceNeighbor = [...diffCategory].sort(
    (a, b) =>
      Math.abs(a.price - activeProduct.price) -
      Math.abs(b.price - activeProduct.price)
  );
  const similarOptions = [...sortedSame, ...priceNeighbor].slice(0, 8);

  // 3. "También podría interesarte": motor de recomendación cruzada
  const recommended = getRecommendedProducts(
    catalogProducts,
    [activeProduct.id],
    8
  ).map((r) => r.product);
  const alsoInterested =
    recommended.length > 0 ? recommended : diffCategory.slice(0, 8);

  return {
    oftenViewedNext,
    similarOptions,
    alsoInterested,
  };
}
