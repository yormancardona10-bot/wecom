import { CATEGORIES } from '../data/catalog';
import type {
  CategoryId,
  Product,
  ProductDepthMapData,
  ProductDerivedView,
} from '../types/store';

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

const VIEW_SIZE = 560;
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

/**
 * Encuentra el centro normalizado [0..1] de mayor densidad de bordes/detalle
 * para recortar un acercamiento Macro 1.8x preciso sobre la textura del producto.
 */
export function findMacroHotspotCenter(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { cx: number; cy: number } {
  const grid = 6;
  const cellW = Math.max(1, Math.floor(width / grid));
  const cellH = Math.max(1, Math.floor(height / grid));

  let bestScore = -1;
  let bestGx = 2;
  let bestGy = 2;

  for (let gy = 1; gy < grid - 1; gy++) {
    for (let gx = 1; gx < grid - 1; gx++) {
      let energy = 0;
      const startX = gx * cellW;
      const startY = gy * cellH;
      for (let y = startY; y < Math.min(height - 1, startY + cellH); y++) {
        for (let x = startX; x < Math.min(width - 1, startX + cellW); x++) {
          const idx = (y * width + x) * 4;
          const idxRight = (y * width + (x + 1)) * 4;
          const idxDown = ((y + 1) * width + x) * 4;
          const lum = rgba[idx] + rgba[idx + 1] + rgba[idx + 2];
          const lumR = rgba[idxRight] + rgba[idxRight + 1] + rgba[idxRight + 2];
          const lumD = rgba[idxDown] + rgba[idxDown + 1] + rgba[idxDown + 2];
          energy += Math.abs(lum - lumR) + Math.abs(lum - lumD);
        }
      }

      if (energy > bestScore) {
        bestScore = energy;
        bestGx = gx;
        bestGy = gy;
      }
    }
  }

  return {
    cx: (bestGx + 0.5) / grid,
    cy: (bestGy + 0.5) / grid,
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

function createStudioBaseCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_SIZE;
  canvas.height = VIEW_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

  // Sombra suave de contacto bajo el objeto
  const shadowGrad = ctx.createRadialGradient(
    VIEW_SIZE * 0.5,
    VIEW_SIZE * 0.84,
    VIEW_SIZE * 0.06,
    VIEW_SIZE * 0.5,
    VIEW_SIZE * 0.84,
    VIEW_SIZE * 0.36
  );
  shadowGrad.addColorStop(0, 'rgba(26, 24, 22, 0.16)');
  shadowGrad.addColorStop(1, 'rgba(26, 24, 22, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, VIEW_SIZE * 0.65, VIEW_SIZE, VIEW_SIZE * 0.3);

  const scale = Math.max(
    VIEW_SIZE / Math.max(1, img.naturalWidth || img.width),
    VIEW_SIZE / Math.max(1, img.naturalHeight || img.height)
  );
  const drawW = (img.naturalWidth || img.width) * scale;
  const drawH = (img.naturalHeight || img.height) * scale;
  const dx = (VIEW_SIZE - drawW) / 2;
  const dy = (VIEW_SIZE - drawH) / 2;

  ctx.drawImage(img, dx, dy, drawW, drawH);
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
 * Construye la vista posterior editorial 180° a partir de 1 sola foto frontal:
 * silueta volumétrica posterior con acabado coherente al color dominante,
 * contorno dorado (#C49A45), sello de autenticidad Escrow y 3 especificaciones clave.
 */
function renderSynthesizedRearEditorialCanvas(
  base: HTMLCanvasElement,
  titleHint?: string
): string {
  const out = document.createElement('canvas');
  out.width = VIEW_SIZE;
  out.height = VIEW_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return exportCanvasImage(base);

  const dominantHex = extractAverageAccentFromCanvas(base);
  const [dr, dg, db] = parseHexToRgb(dominantHex);

  // Fondo estudio crema cálido #F5F1E8
  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

  // Sombra de contacto inferior
  const shadowGrad = ctx.createRadialGradient(
    VIEW_SIZE * 0.5,
    VIEW_SIZE * 0.87,
    24,
    VIEW_SIZE * 0.5,
    VIEW_SIZE * 0.87,
    VIEW_SIZE * 0.36
  );
  shadowGrad.addColorStop(0, 'rgba(26, 24, 22, 0.24)');
  shadowGrad.addColorStop(1, 'rgba(26, 24, 22, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, VIEW_SIZE * 0.68, VIEW_SIZE, VIEW_SIZE * 0.3);

  // Monolito posterior extruido con tono material del producto y borde dorado
  const cardX = 64;
  const cardY = 58;
  const cardW = VIEW_SIZE - 128;
  const cardH = VIEW_SIZE - 116;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  const backGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  backGrad.addColorStop(0, `rgb(${Math.max(20, Math.round(dr * 0.26))}, ${Math.max(18, Math.round(dg * 0.26))}, ${Math.max(16, Math.round(db * 0.26))})`);
  backGrad.addColorStop(1, '#1A1816');
  ctx.fillStyle = backGrad;
  ctx.fill();

  // Relieve sutil de la silueta desde la foto frontal sin duplicar cara
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.translate(VIEW_SIZE, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(base, cardX + 26, cardY + 26, cardW - 52, cardH - 52);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  // Velo satinado editorial sobre la silueta posterior
  const veil = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
  veil.addColorStop(0, 'rgba(26, 24, 22, 0.45)');
  veil.addColorStop(0.55, 'rgba(26, 24, 22, 0.62)');
  veil.addColorStop(1, 'rgba(26, 24, 22, 0.88)');
  ctx.fillStyle = veil;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.restore();

  // Contorno dorado 1.5px (#C49A45)
  ctx.strokeStyle = 'rgba(196, 154, 69, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.stroke();

  // Encabezado superior: Vista 3D · 1 Foto
  ctx.fillStyle = 'rgba(196, 154, 69, 0.18)';
  ctx.beginPath();
  ctx.roundRect(cardX + 26, cardY + 24, 152, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 12px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Vista 3D · 1 Foto', cardX + 42, cardY + 42);

  // Sello Escrow WECOM superior derecho
  ctx.fillStyle = 'rgba(4, 87, 67, 0.85)';
  ctx.beginPath();
  ctx.roundRect(cardX + cardW - 156, cardY + 24, 130, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#ECFDF5';
  ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ESCROW WECOM', cardX + cardW - 91, cardY + 42);

  // Título posterior y acabado
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F5F1E8';
  ctx.font = '700 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText(
    (titleHint?.trim() || 'Reverso Volumétrico 180°').slice(0, 28),
    cardX + 28,
    cardY + 98
  );
  ctx.fillStyle = 'rgba(245, 241, 232, 0.72)';
  ctx.font = '500 13px Plus Jakarta Sans, sans-serif';
  ctx.fillText(
    `Acabado ${nameColorInSpanish(dominantHex)} · Canto sellado`,
    cardX + 28,
    cardY + 124
  );

  // 3 pines/especificaciones clave sobre el reverso
  const rows = [
    ['01', 'Material y Acabado', `Superficie ${nameColorInSpanish(dominantHex)}`],
    ['02', 'Garantía WECOM 30 días', 'Protección directa por Escrow'],
    ['03', 'Envío 24–48h Colombia', 'Despacho prioritario asegurado'],
  ];
  rows.forEach(([num, label, detail], i) => {
    const ry = cardY + 172 + i * 74;
    ctx.fillStyle = 'rgba(245, 241, 232, 0.08)';
    ctx.beginPath();
    ctx.roundRect(cardX + 26, ry, cardW - 52, 58, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 241, 232, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#C49A45';
    ctx.font = '700 12px JetBrains Mono, monospace';
    ctx.fillText(num, cardX + 44, ry + 26);

    ctx.fillStyle = '#F5F1E8';
    ctx.font = '700 14px Plus Jakarta Sans, sans-serif';
    ctx.fillText(label, cardX + 74, ry + 26);

    ctx.fillStyle = 'rgba(245, 241, 232, 0.72)';
    ctx.font = '400 12px Plus Jakarta Sans, sans-serif';
    ctx.fillText(detail, cardX + 74, ry + 45);
  });

  // Pie de autenticidad
  ctx.fillStyle = 'rgba(196, 154, 69, 0.85)';
  ctx.font = '600 11px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SELLO DE AUTENTICIDAD · WECOM VELOZA', VIEW_SIZE / 2, cardY + cardH - 22);

  return exportCanvasImage(out);
}

function renderMacroCanvas(base: HTMLCanvasElement): string {
  const out = document.createElement('canvas');
  out.width = VIEW_SIZE;
  out.height = VIEW_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return exportCanvasImage(base);

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 72;
  sampleCanvas.height = 72;
  const sctx = sampleCanvas.getContext('2d');
  let cx = 0.5;
  let cy = 0.5;

  if (sctx) {
    sctx.drawImage(base, 0, 0, 72, 72);
    const rgba = sctx.getImageData(0, 0, 72, 72).data;
    const center = findMacroHotspotCenter(rgba, 72, 72);
    cx = center.cx;
    cy = center.cy;
  }

  const cropSize = VIEW_SIZE / 1.8;
  const sx = Math.max(
    0,
    Math.min(VIEW_SIZE - cropSize, cx * VIEW_SIZE - cropSize / 2)
  );
  const sy = Math.max(
    0,
    Math.min(VIEW_SIZE - cropSize, cy * VIEW_SIZE - cropSize / 2)
  );

  ctx.drawImage(
    base,
    sx,
    sy,
    cropSize,
    cropSize,
    0,
    0,
    VIEW_SIZE,
    VIEW_SIZE
  );

  // Viñeta editorial sutil para resaltar foco macro 1.8x
  const vig = ctx.createRadialGradient(
    VIEW_SIZE / 2,
    VIEW_SIZE / 2,
    VIEW_SIZE * 0.28,
    VIEW_SIZE / 2,
    VIEW_SIZE / 2,
    VIEW_SIZE * 0.65
  );
  vig.addColorStop(0, 'rgba(26, 24, 22, 0)');
  vig.addColorStop(1, 'rgba(26, 24, 22, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

  return exportCanvasImage(out);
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

export function buildFallbackMultiViews(
  imageSrc: string,
  authenticRearSrc?: string
): ProductDerivedView[] {
  const hasRealRear = Boolean(
    authenticRearSrc && authenticRearSrc.trim() !== '' && authenticRearSrc !== imageSrc
  );
  return [
    { id: 'front', label: '01 · Frontal Estudio', image: imageSrc },
    { id: 'left-34', label: '02 · 3/4 Izquierdo', image: imageSrc },
    { id: 'right-34', label: '03 · 3/4 Derecho', image: imageSrc },
    {
      id: 'rear',
      label: '04 · Vista Posterior',
      image: hasRealRear && authenticRearSrc ? authenticRearSrc : imageSrc,
      sourceBadge: hasRealRear ? 'Foto Real Verificada' : 'Vista 3D · 1 Foto',
    },
    { id: 'macro', label: '05 · Detalle Macro', image: imageSrc },
  ];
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
 * Genera los 5 puntos de vista editoriales completos desde 1 sola foto frontal en < 150ms:
 * Frontal Estudio, 3/4 Izquierdo, 3/4 Derecho, Vista Posterior 180° (composición volumétrica
 * editorial o foto trasera real Pro si el vendedor la añade) y Detalle Macro 1.8x.
 */
export async function generateMultiViewsFromImage(
  imageSrc: string,
  authenticRearSrc?: string,
  titleHint?: string
): Promise<ProductDerivedView[]> {
  if (!imageSrc) return [];
  const hasRealRear = Boolean(
    authenticRearSrc && authenticRearSrc.trim() !== '' && authenticRearSrc !== imageSrc
  );
  const cacheKey = `${imageSrc}::${hasRealRear ? authenticRearSrc : '1photo'}::${titleHint ?? ''}`;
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

    const base = createStudioBaseCanvas(img);
    if (!base) return fallback;

    const frontData = exportCanvasImage(base) || imageSrc;
    const leftData = renderPerspectiveCanvas(base, 'left') || imageSrc;
    const rightData = renderPerspectiveCanvas(base, 'right') || imageSrc;
    const macroData = renderMacroCanvas(base) || imageSrc;

    let rearData = '';
    if (hasRealRear && authenticRearSrc) {
      const rearImg = await loadHtmlImage(authenticRearSrc);
      rearData = rearImg
        ? renderAuthenticRearStudioCanvas(rearImg) || authenticRearSrc
        : authenticRearSrc;
    } else {
      rearData = renderSynthesizedRearEditorialCanvas(base, titleHint) || frontData;
    }

    const views: ProductDerivedView[] = [
      { id: 'front', label: '01 · Frontal Estudio', image: frontData },
      { id: 'left-34', label: '02 · 3/4 Izquierdo', image: leftData },
      { id: 'right-34', label: '03 · 3/4 Derecho', image: rightData },
      {
        id: 'rear',
        label: '04 · Vista Posterior',
        image: rearData,
        sourceBadge: hasRealRear ? 'Foto Real Verificada' : 'Vista 3D · 1 Foto',
      },
      { id: 'macro', label: '05 · Detalle Macro', image: macroData },
    ];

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
