import { CATEGORIES, PRODUCTS } from '../data/catalog';
import type { CategoryId, Product } from '../types/store';
import { formatEditorialTitle } from './catalogFormatters';
import {
  nameColorInSpanish,
  suggestCategoryByTextAndColor,
  validateSellerPricing,
} from './multiViewGenerator';
import { computeMarketPriceBand } from './negotiation';

export type PromoBadgeOption =
  | 'Oferta Relámpago'
  | 'Top Curaduría'
  | 'Envío Gratis';

export interface AutoCatalogSuggestion {
  cleanTitle: string;
  categoryId: CategoryId;
  promoHooks: string[];
  promoBadge: PromoBadgeOption;
  suggestedPriceCop: number;
  suggestedOriginalCop: number;
  discountPercent: number;
  description: string;
  source: 'vision-worker' | 'heuristic';
}

const ENGLISH_NOUN_TO_ES: Array<{
  pattern: RegExp;
  esTitle: string;
  categoryId: CategoryId;
}> = [
  { pattern: /\b(headphone|headphones|earphone|earbud|speaker)\b/i, esTitle: 'Audífonos Estudio Inalámbricos', categoryId: 'tech-core' },
  { pattern: /\b(watch|smartwatch|clock)\b/i, esTitle: 'Reloj Minimalista de Precisión', categoryId: 'tech-core' },
  { pattern: /\b(keyboard|mouse|phone|smartphone|charger|laptop)\b/i, esTitle: 'Accesorio Tech Minimalista', categoryId: 'tech-core' },
  { pattern: /\b(glasses|sunglasses|eyewear|camera|lens)\b/i, esTitle: 'Gafas / Óptica de Acetato', categoryId: 'optics-film' },
  { pattern: /\b(shoe|shoes|sneaker|sneakers|boot|boots|sandal)\b/i, esTitle: 'Tenis Urbanos de Autor', categoryId: 'footwear-studio' },
  { pattern: /\b(bag|backpack|handbag|wallet|luggage|purse)\b/i, esTitle: 'Morral / Bolso de Viaje', categoryId: 'carry-travel' },
  { pattern: /\b(coffee|espresso|kettle|mug|cup|blender|toaster)\b/i, esTitle: 'Pieza Espresso & Cocina', categoryId: 'electro-lab' },
  { pattern: /\b(lamp|light|vase|ceramic|bowl|candle|chair|table|bottle)\b/i, esTitle: 'Objeto Escultórico para Hogar', categoryId: 'living-objects' },
  { pattern: /\b(plant|flower|pot|succulent|bonsai|leaf)\b/i, esTitle: 'Maceta Botánica de Diseño', categoryId: 'botanic-lab' },
  { pattern: /\b(shirt|jacket|coat|dress|blazer|sweater|linen|t-shirt)\b/i, esTitle: 'Prenda Editorial Contemporánea', categoryId: 'moda-atelier' },
];

const CATEGORY_DEFAULT_NOUN: Record<CategoryId, string> = {
  'tech-core': 'Gadget de Audio & Escritorio',
  'moda-atelier': 'Prenda Editorial Contemporánea',
  'electro-lab': 'Objeto Electro de Autor',
  'living-objects': 'Pieza Escultórica de Hogar',
  'footwear-studio': 'Calzado Urbano de Diseño',
  'optics-film': 'Gafas & Óptica de Estudio',
  'carry-travel': 'Pieza Carry & Viaje',
  'botanic-lab': 'Objeto Botánico de Autor',
};

const CATEGORY_HOOKS: Record<CategoryId, string[]> = {
  'tech-core': [
    'Acabado de alta durabilidad y bajo consumo',
    'Despacho prioritario 24–48h en Colombia',
    'Compra protegida con custodia Escrow WECOM',
  ],
  'moda-atelier': [
    'Textura fresca con caída y confección limpia',
    'Despacho prioritario 24–48h en Colombia',
    'Garantía de cambio y custodia Escrow WECOM',
  ],
  'electro-lab': [
    'Calibración estable y uso diario eficiente',
    'Despacho asegurado 24–48h a todo el país',
    'Protección directa con Escrow WECOM 30 días',
  ],
  'living-objects': [
    'Acabado mineral de alta resistencia al uso',
    'Empaque reforzado y envío 24–48h Colombia',
    'Garantía WECOM con custodia Escrow incluida',
  ],
  'footwear-studio': [
    'Suela ergonómica antideslizante de uso urbano',
    'Envío rápido 24–48h con cambio garantizado',
    'Pago protegido con custodia Escrow WECOM',
  ],
  'optics-film': [
    'Montura ligera con acabado óptico de estudio',
    'Estuche rígido y despacho 24–48h Colombia',
    'Protección Escrow WECOM por 30 días',
  ],
  'carry-travel': [
    'Costuras reforzadas y acabado resistente al agua',
    'Despacho prioritario 24–48h a todo el país',
    'Compra protegida con custodia Escrow WECOM',
  ],
  'botanic-lab': [
    'Cerámica porosa con drenaje equilibrado',
    'Empaque protegido y envío 24–48h Colombia',
    'Garantía WECOM con custodia Escrow incluida',
  ],
};

function sanitizeRawFileName(rawName?: string): string {
  if (!rawName) return '';
  const withoutExt = rawName.replace(/\.[a-z0-9]{2,5}$/i, '');
  const withoutWarehouse = withoutExt
    .replace(/\b(IMG|DSC|PXL|WA|VID|PHOTO|SCREENSHOT)[_-]?\d+\b/gi, ' ')
    .replace(/\b(SKU|REF|COD|ITEM)[-_:\s]*[A-Z0-9-]+\b/gi, ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const { cleanTitle } = formatEditorialTitle(withoutWarehouse);
  if (cleanTitle.length < 3 || /^\d+$/.test(cleanTitle)) return '';
  return cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
}

export function translateCaptionToSpanishTitle(
  caption: string,
  colorName: string,
  fallbackCategoryId: CategoryId
): { title: string; categoryId: CategoryId } {
  for (const entry of ENGLISH_NOUN_TO_ES) {
    if (entry.pattern.test(caption)) {
      return {
        title: `${entry.esTitle} ${colorName}`.slice(0, 68),
        categoryId: entry.categoryId,
      };
    }
  }
  const baseNoun =
    CATEGORY_DEFAULT_NOUN[fallbackCategoryId] ?? 'Pieza Editorial WECOM';
  return {
    title: `${baseNoun} ${colorName}`.slice(0, 68),
    categoryId: fallbackCategoryId,
  };
}

export function buildHeuristicAutoCatalog(params: {
  fileName?: string;
  dominantHex?: string;
  suggestedCategoryId?: CategoryId;
  catalogProducts?: Product[];
  caption?: string;
}): AutoCatalogSuggestion {
  const catalog =
    params.catalogProducts && params.catalogProducts.length > 0
      ? params.catalogProducts
      : PRODUCTS;
  const fallbackCategory =
    params.suggestedCategoryId &&
    CATEGORIES.some((c) => c.id === params.suggestedCategoryId)
      ? params.suggestedCategoryId
      : 'tech-core';
  const colorName = nameColorInSpanish(params.dominantHex ?? '#1A1816');

  let cleanTitle = '';
  let categoryId: CategoryId = fallbackCategory;

  if (params.caption && params.caption.trim().length > 2) {
    const mapped = translateCaptionToSpanishTitle(
      params.caption,
      colorName,
      fallbackCategory
    );
    cleanTitle = mapped.title;
    categoryId = mapped.categoryId;
  } else {
    const fromFile = sanitizeRawFileName(params.fileName);
    if (fromFile) {
      cleanTitle = `${fromFile} · ${colorName}`.slice(0, 68);
      categoryId = suggestCategoryByTextAndColor(fromFile, fallbackCategory);
    } else {
      cleanTitle = `${CATEGORY_DEFAULT_NOUN[fallbackCategory]} ${colorName}`.slice(
        0,
        68
      );
      categoryId = fallbackCategory;
    }
  }

  const categoryPool = catalog.filter((p) => p.categoryId === categoryId);
  const pool = categoryPool.length > 0 ? categoryPool : catalog;
  const avgPrice =
    pool.reduce((acc, p) => acc + p.price, 0) / Math.max(1, pool.length);
  const avgOriginal =
    pool.reduce((acc, p) => acc + p.originalPrice, 0) / Math.max(1, pool.length);
  const band = computeMarketPriceBand(
    Math.round(avgPrice / 100) * 100,
    Math.round(avgOriginal / 100) * 100
  );

  const suggestedPriceCop = Math.max(9900, Math.round(band.p50 / 100) * 100);
  const suggestedOriginalCop = Math.max(
    suggestedPriceCop + 15000,
    Math.round((suggestedPriceCop * 1.45) / 100) * 100
  );
  const pricing = validateSellerPricing(suggestedPriceCop, suggestedOriginalCop);

  const promoBadge: PromoBadgeOption =
    pricing.discountPercent >= 30
      ? 'Oferta Relámpago'
      : suggestedPriceCop >= 110000
        ? 'Envío Gratis'
        : 'Top Curaduría';

  const promoHooks = CATEGORY_HOOKS[categoryId] ?? CATEGORY_HOOKS['tech-core'];

  return {
    cleanTitle,
    categoryId,
    promoHooks,
    promoBadge,
    suggestedPriceCop,
    suggestedOriginalCop,
    discountPercent: pricing.discountPercent,
    description: `${cleanTitle} con acabado ${colorName}, despacho 24–48h en Colombia y garantía protegida por Escrow.`,
    source: params.caption ? 'vision-worker' : 'heuristic',
  };
}

async function runVisionCaptionWorker(imageBlob: Blob): Promise<string | null> {
  if (typeof Worker === 'undefined') return null;

  return new Promise((resolve) => {
    let settled = false;
    let worker: Worker | null = null;

    const finish = (caption: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker?.terminate();
      resolve(caption);
    };

    const timer = window.setTimeout(() => finish(null), 3200);

    try {
      worker = new Worker(
        new URL('../workers/autoCatalog.worker.ts', import.meta.url),
        { type: 'module' }
      );
      worker.onmessage = (
        ev: MessageEvent<{ type: string; caption?: string }>
      ) => {
        if (ev.data?.type === 'CAPTION_READY' && ev.data.caption) {
          finish(ev.data.caption);
        } else {
          finish(null);
        }
      };
      worker.onerror = () => finish(null);
      worker.postMessage({ type: 'CAPTION_IMAGE', imageBlob });
    } catch {
      finish(null);
    }
  });
}

/**
 * Auto-cataloga comercialmente una pieza desde 1 sola foto usando el Worker de visión
 * con respaldo instantáneo heurístico offline.
 */
export async function autoCatalogFromPhoto(params: {
  imageDataUrl: string;
  fileName?: string;
  dominantHex?: string;
  suggestedCategoryId?: CategoryId;
  catalogProducts?: Product[];
}): Promise<AutoCatalogSuggestion> {
  let caption: string | null = null;
  if (typeof Worker !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(params.imageDataUrl);
      const blob = await res.blob();
      caption = await runVisionCaptionWorker(blob);
    } catch {
      caption = null;
    }
  }

  return buildHeuristicAutoCatalog({
    fileName: params.fileName,
    dominantHex: params.dominantHex,
    suggestedCategoryId: params.suggestedCategoryId,
    catalogProducts: params.catalogProducts,
    caption: caption ?? undefined,
  });
}
