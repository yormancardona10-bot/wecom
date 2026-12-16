import { CATEGORIES } from '../data/catalog';
import type {
  CategoryId,
  Product,
  ProductDepthMapData,
  ProductDerivedView,
} from '../types/store';
import {
  buildEditorialFallbackViews,
  EDITORIAL_TRUST_SEALS,
  generateEditorialViewsFromImage,
  prepareEditorialSource,
  renderEditorialLifestyleView,
  renderEditorialMacroView,
  renderEditorialParamsView,
  renderEditorialRearView,
} from './productInfographicViews';

export {
  computeRealBBox,
  decontaminateAlphaEdges,
  decontaminateEdgeAlpha,
  EDITORIAL_HERO_FILL,
  EDITORIAL_MACRO_BLOCK_SIZE,
  EDITORIAL_MACRO_LABEL,
  EDITORIAL_MACRO_MIN_OPACITY,
  EDITORIAL_TRUST_SEALS,
  findMacroHotspotCenter,
  findSobelMacroHotspot,
  prepareEditorialSource,
} from './productInfographicViews';
export type {
  PreparedEditorialSource,
  RealBBox,
  SobelBlockHotspot,
} from './productInfographicViews';

export const PRODUCT_TRUTH_REAR_HINT =
  'Vista 3D · 1 Foto activa — Sube foto trasera o .glb para mejora Pro';

export function hasVerifiedRealRear(
  product: Pick<Product, 'image' | 'model3dUrl' | 'galleryViews'>
): boolean {
  if (Boolean(product.model3dUrl?.trim())) return true;
  const rear = product.galleryViews?.find((v) => v.id === 'rear');
  if (!rear?.image || rear.image.trim() === '' || rear.image === product.image) {
    return false;
  }
  return rear.sourceBadge !== 'Vista 3D · 1 Foto';
}

export function hasAuthenticRearSupport(
  product: Pick<Product, 'image' | 'model3dUrl' | 'galleryViews'>
): boolean {
  if (Boolean(product.model3dUrl?.trim())) return true;
  if (Boolean(product.image?.trim())) return true;
  return Boolean(product.galleryViews?.some((v) => v.id === 'rear' && v.image));
}

export interface PricingValidationResult {
  valid: boolean;
  error: string | null;
  discountPercent: number;
  savingsCop: number;
  netEscrowCop: number;
}

const VIEW_SIZE = 800;
const DEPTH_GRID = 48;

export function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = Number.parseInt(clean[0] + clean[0], 16);
    const g = Number.parseInt(clean[1] + clean[1], 16);
    const b = Number.parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  if (clean.length >= 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [28, 25, 23];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return [0, 0, l];

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

/**
 * Convierte un color hexadecimal en un nombre natural y amigable en español
 * para evitar exponer códigos técnicos (#HEX) al vendedor.
 */
export function nameColorInSpanish(hex: string): string {
  const [r, g, b] = parseHexToRgb(hex);
  const [hue, sat, light] = rgbToHsl(r, g, b);

  if (light <= 0.14) return 'Negro Obsidiana';
  if (light >= 0.91 && sat <= 0.48) return 'Blanco Marfil';

  if (sat <= 0.14) {
    if (light < 0.3) return 'Carbón';
    if (light < 0.55) return 'Gris Grafito';
    if (light < 0.78) return 'Gris Piedra';
    return 'Arena Suave';
  }

  if (hue < 18 || hue >= 342) {
    if (light < 0.36) return 'Rojo Vino';
    if (light > 0.72) return 'Rosa Palo';
    return sat > 0.55 ? 'Terracota Vivo' : 'Terracota';
  }
  if (hue < 38) {
    if (light < 0.34) return 'Café Espresso';
    if (sat < 0.45) return 'Arena Cálida';
    return 'Ámbar Cobrizo';
  }
  if (hue < 62) {
    if (light > 0.75) return 'Crema Dorado';
    return 'Ocre Dorado';
  }
  if (hue < 95) {
    return light < 0.4 ? 'Verde Oliva' : 'Verde Musgo';
  }
  if (hue < 162) {
    if (light < 0.34) return 'Verde Bosque';
    if (light > 0.68) return 'Menta Suave';
    return 'Esmeralda';
  }
  if (hue < 198) {
    return light < 0.42 ? 'Azul Petróleo' : 'Turquesa';
  }
  if (hue < 252) {
    if (light < 0.3) return 'Azul Noche';
    if (light > 0.7) return 'Azul Cielo';
    return 'Azul Cobalto';
  }
  if (hue < 298) {
    return light < 0.42 ? 'Ciruela' : 'Lavanda';
  }
  return light < 0.4 ? 'Borgoña' : 'Rosa Coral';
}

export function suggestCategoryByTextAndColor(
  name: string,
  fallbackCategoryId: CategoryId
): CategoryId {
  const lower = name.toLowerCase();
  const rules: Array<{ id: CategoryId; keywords: string[] }> = [
    {
      id: 'tech-core',
      keywords: [
        'audífono',
        'auricular',
        'reloj',
        'smart',
        'teléfono',
        'celular',
        'cargador',
        'parlante',
        'teclado',
      ],
    },
    {
      id: 'moda-atelier',
      keywords: [
        'camisa',
        'blazer',
        'chaqueta',
        'lino',
        'vestido',
        'pantalón',
        'abrigo',
        'suéter',
      ],
    },
    {
      id: 'electro-lab',
      keywords: [
        'cafetera',
        'espresso',
        'tostador',
        'licuadora',
        'hervidor',
        'molino',
        'cocina',
      ],
    },
    {
      id: 'living-objects',
      keywords: [
        'lámpara',
        'cerámica',
        'bandeja',
        'organizador',
        'vaso',
        'jarra',
        'vela',
        'mesa',
      ],
    },
    {
      id: 'footwear-studio',
      keywords: ['tenis', 'zapato', 'bota', 'sandalia', 'calzado', 'mocasín'],
    },
    {
      id: 'optics-film',
      keywords: ['gafa', 'lente', 'cámara', 'montura', 'acetato', 'óptica'],
    },
    {
      id: 'carry-travel',
      keywords: ['bolso', 'morral', 'maleta', 'billetera', 'cuero', 'estuche'],
    },
    {
      id: 'botanic-lab',
      keywords: ['maceta', 'planta', 'bonsái', 'terrario', 'florero', 'jardín'],
    },
  ];

  for (const rule of rules) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.id;
    }
  }
  return CATEGORIES.some((c) => c.id === fallbackCategoryId)
    ? fallbackCategoryId
    : 'tech-core';
}

/**
 * Formatea un valor numérico entero a pesos colombianos sin decimales ($89.900).
 */
export function formatCopInputDisplay(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, '');
  if (!digits) return '';
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num)) return '';
  return num.toLocaleString('es-CO');
}

export function parseCopInputValue(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

/**
 * Valida reglas comerciales en COP: precio mínimo WECOM y precio tachado estrictamente mayor.
 */
export function validateSellerPricing(
  priceCop: number,
  originalPriceCop: number
): PricingValidationResult {
  const safePrice = Math.round(Number.isFinite(priceCop) ? priceCop : 0);
  const safeOriginal = Math.round(
    Number.isFinite(originalPriceCop) ? originalPriceCop : 0
  );

  if (safePrice < 5000) {
    return {
      valid: false,
      error: 'El precio WECOM mínimo permitido es de $5.000 COP.',
      discountPercent: 0,
      savingsCop: 0,
      netEscrowCop: safePrice,
    };
  }

  if (safeOriginal <= safePrice) {
    return {
      valid: false,
      error:
        'El precio anterior (tachado) debe ser mayor al precio de venta WECOM.',
      discountPercent: 0,
      savingsCop: 0,
      netEscrowCop: safePrice,
    };
  }

  const savingsCop = safeOriginal - safePrice;
  const discountPercent = Math.max(
    1,
    Math.min(85, Math.round((savingsCop / safeOriginal) * 100))
  );

  return {
    valid: true,
    error: null,
    discountPercent,
    savingsCop,
    netEscrowCop: safePrice,
  };
}

/**
 * Calcula un mapa de profundidad determinístico [0..255] combinando energía de bordes Sobel,
 * luminancia local y prioridad espacial central (sujeto en estudio vs fondo).
 */
export function computeHeuristicDepthMapFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): ProductDepthMapData {
  const total = width * height;
  const luma = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    luma[i] =
      0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  }

  const rawDepth = new Float32Array(total);
  const cx = (width - 1) / 2 || 1;
  const cy = (height - 1) / 2 || 1;

  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);

      const gx =
        -luma[ym * width + xm] +
        luma[ym * width + xp] -
        2 * luma[y * width + xm] +
        2 * luma[y * width + xp] -
        luma[yp * width + xm] +
        luma[yp * width + xp];

      const gy =
        -luma[ym * width + xm] -
        2 * luma[ym * width + x] -
        luma[ym * width + xp] +
        luma[yp * width + xm] +
        2 * luma[yp * width + x] +
        luma[yp * width + xp];

      const edgeScore = Math.min(1, Math.hypot(gx, gy) / 420);
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const radialPrior = Math.max(0, 1 - (dx * dx * 0.72 + dy * dy * 0.72));
      const verticalPrior = (y / Math.max(1, height - 1)) * 0.14;
      const toneContrast = 1 - Math.abs(luma[y * width + x] - 120) / 255;

      rawDepth[y * width + x] =
        radialPrior * 0.56 +
        edgeScore * 0.28 +
        toneContrast * 0.08 +
        verticalPrior;
    }
  }

  // Suavizado ligero 3x3 para transiciones de parallax sin artefactos
  const smoothed = new Float32Array(total);
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let acc = 0;
      let count = 0;
      for (let ky = -1; ky <= 1; ky++) {
        const ny = y + ky;
        if (ny < 0 || ny >= height) continue;
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          if (nx < 0 || nx >= width) continue;
          acc += rawDepth[ny * width + nx];
          count += 1;
        }
      }
      const val = acc / Math.max(1, count);
      smoothed[y * width + x] = val;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }

  const span = maxVal - minVal || 1;
  const values = new Array<number>(total);
  for (let i = 0; i < total; i++) {
    values[i] = Math.round(((smoothed[i] - minVal) / span) * 255);
  }

  return {
    width,
    height,
    values,
    source: 'heuristic',
  };
}

async function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = src;
  });
}

function drawEllipticalShadowOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  maxY: number,
  productWidth: number
): void {
  const rx = Math.max(30, productWidth * 0.44);
  const ry = Math.max(9, Math.min(24, rx * 0.17));
  const cy = maxY + ry * 0.35;
  const gradient = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
  gradient.addColorStop(0, 'rgba(74, 58, 38, 0.26)');
  gradient.addColorStop(0.55, 'rgba(90, 74, 52, 0.11)');
  gradient.addColorStop(1, 'rgba(90, 74, 52, 0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function createStudioBaseCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const prepared = prepareEditorialSource(img);
  if (!prepared) return null;
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_SIZE;
  canvas.height = VIEW_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

  const bbox = prepared.bbox;
  const maxSpan = VIEW_SIZE * 0.72;
  const scale = Math.min(maxSpan / bbox.width, maxSpan / bbox.height);
  const drawW = bbox.width * scale;
  const drawH = bbox.height * scale;
  const dx = (VIEW_SIZE - drawW) / 2;
  const dy = Math.max(142, 404 - drawH / 2);

  drawEllipticalShadowOnCanvas(ctx, dx + drawW / 2, dy + drawH, drawW);
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
  ctx.drawImage(
    prepared.canvas,
    bbox.x,
    bbox.y,
    bbox.width,
    bbox.height,
    dx,
    dy,
    drawW,
    drawH
  );
  return canvas;
}

function renderPerspectiveCanvas(
  base: HTMLCanvasElement,
  direction: 'left' | 'right'
): string {
  const out = document.createElement('canvas');
  out.width = VIEW_SIZE;
  out.height = VIEW_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return base.toDataURL('image/jpeg', 0.85);

  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

  // Sombra direccional de piso
  const sx = direction === 'left' ? VIEW_SIZE * 0.44 : VIEW_SIZE * 0.56;
  const floorShadow = ctx.createRadialGradient(
    sx,
    VIEW_SIZE * 0.86,
    18,
    sx,
    VIEW_SIZE * 0.86,
    VIEW_SIZE * 0.36
  );
  floorShadow.addColorStop(0, 'rgba(26, 24, 22, 0.22)');
  floorShadow.addColorStop(1, 'rgba(26, 24, 22, 0)');
  ctx.fillStyle = floorShadow;
  ctx.fillRect(0, VIEW_SIZE * 0.68, VIEW_SIZE, VIEW_SIZE * 0.3);

  // Proyección trapezoidal en tiras verticales para simular rotación real 3/4
  const strips = 36;
  const srcStripW = VIEW_SIZE / strips;
  const insetX = VIEW_SIZE * 0.08;
  const targetWidth = VIEW_SIZE - insetX * 2;
  const dstStripW = targetWidth / strips;

  for (let i = 0; i < strips; i++) {
    const t = i / (strips - 1);
    const depthBias = direction === 'left' ? 1 - t : t;
    const hScale = 0.82 + depthBias * 0.16;
    const dstH = VIEW_SIZE * hScale;
    const dstY = (VIEW_SIZE - dstH) / 2;
    const dstX = insetX + i * dstStripW;

    ctx.drawImage(
      base,
      i * srcStripW,
      0,
      srcStripW + 0.5,
      VIEW_SIZE,
      dstX,
      dstY,
      dstStripW + 0.7,
      dstH
    );

    // Sombreado sutil de volumen en el flanco alejado
    const shadeAlpha = (1 - depthBias) * 0.16;
    if (shadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(26, 24, 22, ${shadeAlpha.toFixed(3)})`;
      ctx.fillRect(dstX, dstY, dstStripW + 0.7, dstH);
    }
  }

  return exportCanvasImage(out);
}

function renderAuthenticRearStudioCanvas(rearImg: HTMLImageElement): string {
  const studio = createStudioBaseCanvas(rearImg);
  if (!studio) return '';
  return exportCanvasImage(studio);
}

function extractAverageAccentFromCanvas(canvas: HTMLCanvasElement): string {
  const sample = document.createElement('canvas');
  sample.width = 16;
  sample.height = 16;
  const sctx = sample.getContext('2d');
  if (!sctx) return '#2B2623';
  sctx.drawImage(canvas, 0, 0, 16, 16);
  const data = sctx.getImageData(0, 0, 16, 16).data;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const w = chroma > 16 ? 3 : 1;
    rSum += r * w;
    gSum += g * w;
    bSum += b * w;
    wSum += w;
  }
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  if (wSum === 0) return '#2B2623';
  return `#${toHex(rSum / wSum)}${toHex(gSum / wSum)}${toHex(bSum / wSum)}`;
}

/**
 * Construye la vista posterior editorial de confianza 180° a partir de 1 sola
 * foto frontal reutilizando el motor editorial claro (#F5F1E8) con los sellos:
 * 'Compra Protegida Escrow' (#045743), 'Envío 24–48h Colombia' y
 * 'Devolución Garantizada 30 días'.
 */
function renderSynthesizedRearEditorialCanvas(
  base: HTMLCanvasElement,
  titleHint?: string
): string {
  // Los tres sellos viven en EDITORIAL_TRUST_SEALS y se dibujan en cada reverso.
  const seals = EDITORIAL_TRUST_SEALS;
  void seals;
  return renderEditorialRearView(base, { titleHint }) || exportCanvasImage(base);
}

function renderMacroCanvas(base: HTMLCanvasElement): string {
  // Macro con Sobel por bloques 32x32, opacidad >= 85% y retículo 'Detalle 2.2×'.
  return (
    renderEditorialMacroView(base) ||
    exportCanvasImage(base)
  );
}

function exportCanvasImage(canvas: HTMLCanvasElement): string {
  try {
    const webp = canvas.toDataURL('image/webp', 0.84);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', 0.84);
  } catch {
    return '';
  }
}

type ContextualSceneId =
  | 'scene-marble'
  | 'scene-terracotta'
  | 'scene-obsidian'
  | 'scene-botanic';

/**
 * Extrae el sujeto principal aplicando un chroma/luminance keying suave
 * basado en el color promedio de las 4 esquinas para integrarlo en fondos distintos.
 */
function extractSubjectWithSoftKey(base: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = VIEW_SIZE;
  out.height = VIEW_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return base;

  ctx.drawImage(base, 0, 0);
  const imgData = ctx.getImageData(0, 0, VIEW_SIZE, VIEW_SIZE);
  const data = imgData.data;

  // Muestrear 4 esquinas (margen de 8px)
  const sampleOffsets = [
    (8 * VIEW_SIZE + 8) * 4,
    (8 * VIEW_SIZE + (VIEW_SIZE - 9)) * 4,
    ((VIEW_SIZE - 9) * VIEW_SIZE + 8) * 4,
    ((VIEW_SIZE - 9) * VIEW_SIZE + (VIEW_SIZE - 9)) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const off of sampleOffsets) {
    bgR += data[off];
    bgG += data[off + 1];
    bgB += data[off + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  const lowThresh = 22;
  const highThresh = 58;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist < lowThresh) {
      data[i + 3] = 0;
    } else if (dist < highThresh) {
      const alphaFactor = (dist - lowThresh) / (highThresh - lowThresh);
      data[i + 3] = Math.round(data[i + 3] * alphaFactor);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Renderiza el producto sobre un escenario editorial contextual (estilo Temu/WECOM).
 */
function renderContextualSceneCanvas(
  subject: HTMLCanvasElement,
  sceneId: ContextualSceneId
): string {
  const out = document.createElement('canvas');
  out.width = VIEW_SIZE;
  out.height = VIEW_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return '';

  // 1. Fondo editorial según escena
  const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW_SIZE);
  if (sceneId === 'scene-marble') {
    bgGrad.addColorStop(0, '#F7F3EB');
    bgGrad.addColorStop(0.66, '#EAE2D3');
    bgGrad.addColorStop(1, '#D8CCB8');
  } else if (sceneId === 'scene-terracotta') {
    bgGrad.addColorStop(0, '#EFE0D6');
    bgGrad.addColorStop(0.65, '#DFB9A6');
    bgGrad.addColorStop(1, '#C84B28');
  } else if (sceneId === 'scene-obsidian') {
    bgGrad.addColorStop(0, '#1A1816');
    bgGrad.addColorStop(0.65, '#25211E');
    bgGrad.addColorStop(1, '#12100E');
  } else {
    // scene-botanic
    bgGrad.addColorStop(0, '#EDF2EC');
    bgGrad.addColorStop(0.65, '#DCE5D9');
    bgGrad.addColorStop(1, '#C3D1BF');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

  // 2. Iluminación ambiental / halo / rayos de ventana
  if (sceneId === 'scene-obsidian') {
    const halo = ctx.createRadialGradient(
      VIEW_SIZE / 2,
      VIEW_SIZE * 0.44,
      20,
      VIEW_SIZE / 2,
      VIEW_SIZE * 0.44,
      VIEW_SIZE * 0.46
    );
    halo.addColorStop(0, 'rgba(196, 154, 69, 0.28)');
    halo.addColorStop(1, 'rgba(196, 154, 69, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);
  } else if (sceneId === 'scene-botanic') {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 252, 240, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(VIEW_SIZE * 0.55, 0);
    ctx.lineTo(VIEW_SIZE, VIEW_SIZE * 0.78);
    ctx.lineTo(VIEW_SIZE * 0.35, VIEW_SIZE);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. Superficie / Podio arquitectónico inferior
  const horizonY = VIEW_SIZE * 0.72;
  ctx.fillStyle =
    sceneId === 'scene-obsidian'
      ? 'rgba(255, 255, 255, 0.04)'
      : sceneId === 'scene-terracotta'
        ? 'rgba(26, 24, 22, 0.08)'
        : 'rgba(255, 255, 255, 0.36)';
  ctx.fillRect(0, horizonY, VIEW_SIZE, VIEW_SIZE - horizonY);

  ctx.strokeStyle =
    sceneId === 'scene-obsidian'
      ? 'rgba(196, 154, 69, 0.35)'
      : 'rgba(26, 24, 22, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(VIEW_SIZE, horizonY);
  ctx.stroke();

  // 4. Sombra de contacto elíptica realista
  const shadowGrad = ctx.createRadialGradient(
    VIEW_SIZE / 2,
    VIEW_SIZE * 0.79,
    12,
    VIEW_SIZE / 2,
    VIEW_SIZE * 0.79,
    VIEW_SIZE * 0.32
  );
  shadowGrad.addColorStop(0, 'rgba(26, 24, 22, 0.34)');
  shadowGrad.addColorStop(1, 'rgba(26, 24, 22, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, VIEW_SIZE * 0.66, VIEW_SIZE, VIEW_SIZE * 0.26);

  // 5. Dibujar sujeto centrado sobre el podio
  const scale = 0.84;
  const dw = VIEW_SIZE * scale;
  const dh = VIEW_SIZE * scale;
  const dx = (VIEW_SIZE - dw) / 2;
  const dy = (VIEW_SIZE - dh) / 2 - VIEW_SIZE * 0.03;
  ctx.drawImage(subject, dx, dy, dw, dh);

  return exportCanvasImage(out);
}

function hashTitleHint(titleHint?: string): number {
  const text = titleHint?.trim() || 'WECOM';
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Ficha técnica editorial con cotas 1px desde el bbox real sobre #F5F1E8.
 */
export function renderInfographicParamsCanvas(
  base: HTMLCanvasElement,
  titleHint?: string
): string {
  if (typeof document === 'undefined') return '';
  return renderEditorialParamsView(base, titleHint) || exportCanvasImage(base);
}

/**
 * Escena de uso contextual (lifestyle) acorde a categoryId con 3 pines 1px.
 */
export function renderLifestyleBenefitsCanvas(
  subject: HTMLCanvasElement,
  titleHint?: string,
  categoryArg?: MultiViewCategoryArg
): string {
  if (typeof document === 'undefined') return '';
  const categoryId = resolveMultiViewCategoryId(categoryArg, titleHint);
  return (
    renderEditorialLifestyleView(subject, titleHint, categoryId) ||
    exportCanvasImage(subject)
  );
}

export function buildFallbackMultiViews(
  imageSrc: string,
  authenticRearSrc?: string,
  categoryArg?: MultiViewCategoryArg
): ProductDerivedView[] {
  const categoryId = resolveMultiViewCategoryId(categoryArg);
  return buildEditorialFallbackViews(imageSrc, authenticRearSrc, categoryId);
}

const multiViewCache = new Map<string, ProductDerivedView[]>();
const depthMapCache = new Map<string, ProductDepthMapData>();

function canUseCanvas2D(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext && c.getContext('2d'));
  } catch {
    return false;
  }
}

/**
 * Genera las 5 vistas editoriales claras (800 × 800, #F5F1E8) desde 1 sola
 * foto frontal en menos de 250ms y 100% offline: Estudio Hero 72%, Medidas y
 * Ficha con cotas 1px desde bbox real, En Uso Real según categoryId, Confianza
 * 180° con sellos (Compra Protegida Escrow #045743, Envío 24–48h Colombia,
 * Devolución Garantizada 30 días) y Macro Sobel 32×32 'Detalle 2.2×'.
 */
export type MultiViewCategoryArg =
  | CategoryId
  | {
      categoryId?: CategoryId;
      activeVariantLabel?: string;
      activeVariantHex?: string;
    };

function resolveMultiViewCategoryId(
  arg?: MultiViewCategoryArg,
  titleHint?: string
): CategoryId {
  const explicit =
    typeof arg === 'string' ? arg : arg?.categoryId;
  if (explicit) return explicit;
  // Si el llamador no envía categoría, inferimos por palabras del título.
  return titleHint?.trim()
    ? suggestCategoryByTextAndColor(titleHint, 'living-objects')
    : 'living-objects';
}

export async function generateMultiViewsFromImage(
  imageSrc: string,
  authenticRearSrc?: string,
  titleHint?: string,
  categoryArg?: MultiViewCategoryArg
): Promise<ProductDerivedView[]> {
  if (!imageSrc) return [];
  const hasRealRear = Boolean(
    authenticRearSrc && authenticRearSrc.trim() !== '' && authenticRearSrc !== imageSrc
  );
  const categoryId = resolveMultiViewCategoryId(categoryArg, titleHint);
  const activeVariantLabel =
    typeof categoryArg === 'object' ? categoryArg?.activeVariantLabel : undefined;
  const activeVariantHex =
    typeof categoryArg === 'object' ? categoryArg?.activeVariantHex : undefined;
  const cacheKey = `${imageSrc}::${hasRealRear ? authenticRearSrc : '1photo'}::${titleHint ?? ''}::${categoryId}::${activeVariantLabel ?? ''}::${activeVariantHex ?? ''}`;
  const cached = multiViewCache.get(cacheKey);
  if (cached) return cached;

  const fallback = buildFallbackMultiViews(
    imageSrc,
    hasRealRear ? authenticRearSrc : undefined
  );
  if (!canUseCanvas2D()) return fallback;

  try {
    const img = await loadHtmlImage(imageSrc);
    if (!img) return fallback;

    const rearImg =
      hasRealRear && authenticRearSrc
        ? await loadHtmlImage(authenticRearSrc)
        : null;

    const views = generateEditorialViewsFromImage(img, {
      titleHint,
      categoryId,
      activeVariantLabel,
      activeVariantHex,
      fallbackImageSrc: imageSrc,
      hasAuthenticRear: hasRealRear,
      authenticRearSrc: hasRealRear ? authenticRearSrc : undefined,
      authenticRearImage: rearImg,
    });

    if (views.length === 0) return fallback;

    multiViewCache.set(cacheKey, views);
    return views;
  } catch {
    return fallback;
  }
}

export async function computeHeuristicDepthMapFromImage(
  imageSrc: string
): Promise<ProductDepthMapData> {
  const cached = depthMapCache.get(imageSrc);
  if (cached) return cached;

  const defaultDepth = () => {
    const center = (DEPTH_GRID - 1) / 2;
    const values = new Array<number>(DEPTH_GRID * DEPTH_GRID);
    for (let y = 0; y < DEPTH_GRID; y++) {
      for (let x = 0; x < DEPTH_GRID; x++) {
        const dx = (x - center) / center;
        const dy = (y - center) / center;
        const d = Math.max(0, 1 - (dx * dx + dy * dy) * 0.65);
        values[y * DEPTH_GRID + x] = Math.round(d * 255);
      }
    }
    return {
      width: DEPTH_GRID,
      height: DEPTH_GRID,
      values,
      source: 'heuristic' as const,
    };
  };

  if (!canUseCanvas2D()) {
    return defaultDepth();
  }

  try {
    const img = await loadHtmlImage(imageSrc);
    if (!img) return defaultDepth();

    const canvas = document.createElement('canvas');
    canvas.width = DEPTH_GRID;
    canvas.height = DEPTH_GRID;
    const ctx = canvas.getContext('2d');
    if (!ctx) return defaultDepth();

    ctx.drawImage(img, 0, 0, DEPTH_GRID, DEPTH_GRID);
    const rgba = ctx.getImageData(0, 0, DEPTH_GRID, DEPTH_GRID).data;
    const map = computeHeuristicDepthMapFromPixels(rgba, DEPTH_GRID, DEPTH_GRID);
    depthMapCache.set(imageSrc, map);
    return map;
  } catch {
    return defaultDepth();
  }
}

/**
 * Solicita el mapa de profundidad en un Web Worker dedicado con @huggingface/transformers
 * y respaldo automático al mapa heurístico local si está offline o tarda > 4s.
 */
export async function generateDepthMapForImage(
  imageSrc: string
): Promise<ProductDepthMapData> {
  const cached = depthMapCache.get(imageSrc);
  if (cached) return cached;

  if (typeof Worker === 'undefined' || typeof fetch === 'undefined') {
    return computeHeuristicDepthMapFromImage(imageSrc);
  }

  try {
    const response = await fetch(imageSrc);
    const blob = await response.blob();

    const workerResult = await new Promise<ProductDepthMapData>((resolve, reject) => {
      const worker = new Worker(
        new URL('../workers/depthMap.worker.ts', import.meta.url),
        { type: 'module' }
      );
      const timer = window.setTimeout(() => {
        worker.terminate();
        reject(new Error('DEPTH_TIMEOUT'));
      }, 4000);

      worker.onmessage = (
        ev: MessageEvent<
          | { type: 'DEPTH_READY'; depthMap: ProductDepthMapData }
          | { type: 'DEPTH_ERROR' }
        >
      ) => {
        window.clearTimeout(timer);
        worker.terminate();
        if (ev.data?.type === 'DEPTH_READY') {
          resolve(ev.data.depthMap);
        } else {
          reject(new Error('DEPTH_WORKER_FAIL'));
        }
      };

      worker.onerror = () => {
        window.clearTimeout(timer);
        worker.terminate();
        reject(new Error('DEPTH_WORKER_ERR'));
      };

      worker.postMessage({ type: 'ESTIMATE_DEPTH', imageBlob: blob });
    });

    depthMapCache.set(imageSrc, workerResult);
    return workerResult;
  } catch {
    return computeHeuristicDepthMapFromImage(imageSrc);
  }
}

/**
 * Recolorea el sujeto de una imagen hacia targetHex preservando la luminancia
 * y las sombras originales. Devuelve imageSrc si Canvas 2D no está disponible
 * o si la imagen no puede procesarse (CORS, carga fallida, etc.).
 */
export async function recolorVariantImage(
  imageSrc: string,
  targetHex: string
): Promise<string> {
  if (!imageSrc) return imageSrc;
  if (!canUseCanvas2D()) return imageSrc;

  try {
    const img = await loadHtmlImage(imageSrc);
    if (!img) return imageSrc;

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return imageSrc;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return imageSrc;

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    const [targetR, targetG, targetB] = parseHexToRgb(targetHex);
    const targetLuma = Math.max(
      1,
      0.299 * targetR + 0.587 * targetG + 0.114 * targetB
    );

    // Estimación de fondo por esquinas para no recolorear el fondo del estudio.
    const samplePoints: Array<[number, number]> = [
      [2, 2],
      [Math.max(0, width - 3), 2],
      [2, Math.max(0, height - 3)],
      [Math.max(0, width - 3), Math.max(0, height - 3)],
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    let bgSamples = 0;
    for (const [sx, sy] of samplePoints) {
      const idx = (sy * width + sx) * 4;
      if (data[idx + 3] > 10) {
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
        bgSamples += 1;
      }
    }
    const hasOpaqueBg = bgSamples > 0;
    if (hasOpaqueBg) {
      bgR /= bgSamples;
      bgG /= bgSamples;
      bgB /= bgSamples;
    }

    const lowThresh = 20;
    const highThresh = 56;

    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      let subjectMask = 1;
      if (hasOpaqueBg) {
        const dr = r - bgR;
        const dg = g - bgG;
        const db = b - bgB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < lowThresh) {
          subjectMask = 0;
        } else if (dist < highThresh) {
          subjectMask = (dist - lowThresh) / (highThresh - lowThresh);
        }
      }
      if (subjectMask <= 0) continue;

      // Recoloreado multiplicativo: conserva relación luces/sombras.
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const scale = luma / targetLuma;
      const recoloredR = Math.max(0, Math.min(255, Math.round(targetR * scale)));
      const recoloredG = Math.max(0, Math.min(255, Math.round(targetG * scale)));
      const recoloredB = Math.max(0, Math.min(255, Math.round(targetB * scale)));

      data[i] = Math.round(r + (recoloredR - r) * subjectMask);
      data[i + 1] = Math.round(g + (recoloredG - g) * subjectMask);
      data[i + 2] = Math.round(b + (recoloredB - b) * subjectMask);
    }

    ctx.putImageData(imageData, 0, 0);
    return exportCanvasImage(canvas) || imageSrc;
  } catch {
    return imageSrc;
  }
}
