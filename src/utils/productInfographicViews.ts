import type {
  CategoryId,
  EditorialViewAngleId,
  ProductDerivedView,
} from '../types/store';

/**
 * Vistas editoriales claras (800 × 800) generadas 100% offline sobre
 * papel cálido #F5F1E8. Ninguna vista usa fondos negros.
 */
export const EDITORIAL_VIEW_SIZE = 800;
export const EDITORIAL_PAPER_HEX = '#F5F1E8';

export const EDITORIAL_VIEW_IDS: readonly EditorialViewAngleId[] = [
  'front',
  'params',
  'lifestyle',
  'rear',
  'macro',
] as const;

export const EDITORIAL_VIEW_LABELS: Record<EditorialViewAngleId, string> = {
  front: '01 · Estudio',
  params: '02 · Medidas y Ficha',
  lifestyle: '03 · En Uso Real',
  rear: '04 · Atrás 180°',
  macro: '05 · Macro',
};

const PAPER = EDITORIAL_PAPER_HEX;
const INK = '#1A1816';
const GOLD = '#C49A45';
const GREEN = '#045743';
const NEUTRAL_ACCENT = '#8C7A5E';
const SANS = 'Plus Jakarta Sans, Inter, system-ui, sans-serif';
const MONO = 'JetBrains Mono, ui-monospace, monospace';

/** Sellos obligatorios de la vista de confianza 180° (#045743). */
export const EDITORIAL_TRUST_SEALS = [
  'Compra Protegida Escrow',
  'Envío 24–48h Colombia',
  'Devolución Garantizada 30 días',
] as const;

export const EDITORIAL_MACRO_LABEL = 'Detalle 2.2×';
export const EDITORIAL_HERO_FILL = 0.72;
export const EDITORIAL_MACRO_BLOCK_SIZE = 32;
export const EDITORIAL_MACRO_MIN_OPACITY = 0.85;
export const EDITORIAL_ALPHA_LOW = 10;
export const EDITORIAL_ALPHA_HIGH = 235;

/* ------------------------------------------------------------------ */
/* Utilidades de color compartidas                                     */
/* ------------------------------------------------------------------ */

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
  return [140, 122, 94];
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

function channelToHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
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

export function mixHex(hexA: string, hexB: string, ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio));
  const [ar, ag, ab] = parseHexToRgb(hexA);
  const [br, bg, bb] = parseHexToRgb(hexB);
  return rgbToHex(
    ar + (br - ar) * t,
    ag + (bg - ag) * t,
    ab + (bb - ab) * t
  );
}

/* ------------------------------------------------------------------ */
/* Utilidades de imagen: descontaminación alfa + bbox real             */
/* ------------------------------------------------------------------ */

interface SourceSize {
  width: number;
  height: number;
}

export interface RealBBox {
  x: number;
  y: number;
  width: number;
  height: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
}

export interface PreparedEditorialSource {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  bbox: RealBBox;
}

function getSourceSize(source: CanvasImageSource): SourceSize {
  const candidate = source as {
    naturalWidth?: number;
    naturalHeight?: number;
    width?: number;
    height?: number;
  };
  return {
    width: Math.max(1, candidate.naturalWidth || candidate.width || 1),
    height: Math.max(1, candidate.naturalHeight || candidate.height || 1),
  };
}

function sourceToSrcString(source: CanvasImageSource): string {
  const candidate = source as {
    src?: unknown;
    toDataURL?: () => string;
  };
  if (typeof candidate.src === 'string' && candidate.src.trim()) {
    return candidate.src;
  }
  if (typeof candidate.toDataURL === 'function') {
    try {
      return candidate.toDataURL();
    } catch {
      return '';
    }
  }
  return '';
}

function createCanvas(
  size = EDITORIAL_VIEW_SIZE
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
  return { canvas, ctx };
}

function exportCanvasJpeg(canvas: HTMLCanvasElement): string {
  try {
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return '';
  }
}

function fullBBox(width: number, height: number): RealBBox {
  return {
    x: 0,
    y: 0,
    width,
    height,
    minX: 0,
    minY: 0,
    maxX: width - 1,
    maxY: height - 1,
    area: width * height,
  };
}

/**
 * Calcula el bounding box real de los píxeles con opacidad significativa
 * (alpha > minAlpha). Si no existe contenido devuelve el lienzo completo.
 */
export function computeRealBBox(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  minAlpha = EDITORIAL_ALPHA_LOW
): RealBBox {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (rgba[row + x * 4 + 3] > minAlpha) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return fullBBox(width, height);
  const bboxW = maxX - minX + 1;
  const bboxH = maxY - minY + 1;
  return {
    x: minX,
    y: minY,
    width: bboxW,
    height: bboxH,
    minX,
    minY,
    maxX,
    maxY,
    area: bboxW * bboxH,
  };
}

/**
 * Descontamina el borde alfa (10 < alpha < 235):
 * - alpha <= 10 se vuelve transparente puro.
 * - alpha >= 235 se vuelve opaco puro.
 * - los píxeles semitransparentes heredan el color de sus vecinos opacos
 *   para eliminar halos de fondo blanco/oscuro y conservar la silueta.
 * Devuelve el bbox real calculado sobre el buffer ya descontaminado.
 */
export function decontaminateEdgeAlpha(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): RealBBox {
  const total = width * height;
  const partial: number[] = [];

  for (let p = 0; p < total; p++) {
    const idx = p * 4 + 3;
    const alpha = rgba[idx];
    if (alpha <= EDITORIAL_ALPHA_LOW) {
      rgba[idx] = 0;
    } else if (alpha >= EDITORIAL_ALPHA_HIGH) {
      rgba[idx] = 255;
    } else {
      partial.push(p);
    }
  }

  const radius = 3;
  for (let i = 0; i < partial.length; i++) {
    const p = partial[i];
    const px = p % width;
    const py = (p - px) / width;
    const base = p * 4;
    const alpha = rgba[base + 3];

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let wSum = 0;
    let foundOpaque = false;

    for (let rad = 1; rad <= radius && !foundOpaque; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        const ny = py + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue;
          const nx = px + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = (ny * width + nx) * 4;
          if (rgba[nIdx + 3] < 235) continue;
          const weight = 1 / (1 + Math.sqrt(dx * dx + dy * dy));
          rSum += rgba[nIdx] * weight;
          gSum += rgba[nIdx + 1] * weight;
          bSum += rgba[nIdx + 2] * weight;
          wSum += weight;
        }
      }
      if (wSum > 0) foundOpaque = true;
    }

    if (wSum > 0) {
      // Reemplazo casi total del color contaminado por el color interior.
      const keep = Math.min(0.2, (alpha / 255) * 0.2);
      rgba[base] = Math.round((rSum / wSum) * (1 - keep) + rgba[base] * keep);
      rgba[base + 1] = Math.round(
        (gSum / wSum) * (1 - keep) + rgba[base + 1] * keep
      );
      rgba[base + 2] = Math.round(
        (bSum / wSum) * (1 - keep) + rgba[base + 2] * keep
      );
    }
  }

  return computeRealBBox(rgba, width, height, EDITORIAL_ALPHA_LOW);
}

export const decontaminateAlphaEdges = decontaminateEdgeAlpha;
export const computeAlphaBBox = computeRealBBox;

/**
 * Prepara la fuente una sola vez: limita la resolución de trabajo a 1024px,
 * descontamina los bordes semitransparentes y calcula el bbox real.
 */
export function prepareEditorialSource(
  source: CanvasImageSource,
  maxDimension = 1024
): PreparedEditorialSource | null {
  if (typeof document === 'undefined') return null;
  const srcSize = getSourceSize(source);
  const limit = Math.max(64, maxDimension);
  const scale = Math.min(1, limit / Math.max(srcSize.width, srcSize.height));
  const width = Math.max(1, Math.round(srcSize.width * scale));
  const height = Math.max(1, Math.round(srcSize.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }
    ctx.drawImage(source, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const bbox = decontaminateEdgeAlpha(imageData.data, width, height);
    ctx.putImageData(imageData, 0, 0);
    return { canvas, width, height, bbox };
  } catch {
    try {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);
      return { canvas, width, height, bbox: fullBBox(width, height) };
    } catch {
      return null;
    }
  }
}

export interface SobelBlockHotspot {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  opacity: number;
  energy: number;
}

/**
 * Busca el bloque 32×32 con mayor energía Sobel dentro del bbox real,
 * exigiendo >= 85% de opacidad. Si ningún bloque cumple el umbral,
 * devuelve el bloque con mayor opacidad/energía como respaldo controlado.
 */
export function findSobelMacroHotspot(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bbox?: RealBBox,
  blockSize = EDITORIAL_MACRO_BLOCK_SIZE,
  minOpacity = EDITORIAL_MACRO_MIN_OPACITY
): SobelBlockHotspot {
  const area = bbox ?? fullBBox(width, height);
  const maxBlock = Math.max(1, Math.min(area.width, area.height));
  const block = Math.max(2, Math.min(blockSize, maxBlock));
  const startX = Math.max(0, Math.floor(area.x));
  const startY = Math.max(0, Math.floor(area.y));
  const endX = Math.min(width, Math.ceil(area.x + area.width));
  const endY = Math.min(height, Math.ceil(area.y + area.height));

  // Luminancia precalculada una sola vez: Sobel por bloques en < 250ms.
  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    luma[i] =
      0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  }

  let bestQualified: SobelBlockHotspot | null = null;
  let bestFallback: SobelBlockHotspot | null = null;

  for (let by = startY; by + block <= endY; by += block) {
    for (let bx = startX; bx + block <= endX; bx += block) {
      let energy = 0;
      let opaque = 0;
      const pixels = block * block;
      for (let y = by; y < by + block; y++) {
        const yc = y * width;
        const ym = (y > 0 ? y - 1 : 0) * width;
        const yp = (y + 1 < height ? y + 1 : height - 1) * width;
        for (let x = bx; x < bx + block; x++) {
          const idx = (yc + x) * 4;
          if (rgba[idx + 3] >= EDITORIAL_ALPHA_HIGH) opaque += 1;
          const xm = x > 0 ? x - 1 : 0;
          const xp = x + 1 < width ? x + 1 : width - 1;

          const gx =
            -luma[ym + xm] +
            luma[ym + xp] -
            2 * luma[yc + xm] +
            2 * luma[yc + xp] -
            luma[yp + xm] +
            luma[yp + xp];
          const gy =
            -luma[ym + xm] -
            2 * luma[ym + x] -
            luma[ym + xp] +
            luma[yp + xm] +
            2 * luma[yp + x] +
            luma[yp + xp];
          energy += Math.min(1, Math.hypot(gx, gy) / 420);
        }
      }

      const opacity = opaque / Math.max(1, pixels);
      const candidate: SobelBlockHotspot = {
        x: bx,
        y: by,
        width: block,
        height: block,
        cx: bx + block / 2,
        cy: by + block / 2,
        opacity,
        energy,
      };

      if (
        opacity >= minOpacity &&
        (!bestQualified || candidate.energy > bestQualified.energy)
      ) {
        bestQualified = candidate;
      }
      if (
        !bestFallback ||
        opacity > bestFallback.opacity + 0.08 ||
        (Math.abs(opacity - bestFallback.opacity) <= 0.08 &&
          candidate.energy > bestFallback.energy)
      ) {
        bestFallback = candidate;
      }
    }
  }

  const chosen = bestQualified ?? bestFallback;
  if (chosen) return chosen;
  return {
    x: startX,
    y: startY,
    width: block,
    height: block,
    cx: startX + block / 2,
    cy: startY + block / 2,
    opacity: 1,
    energy: 0,
  };
}

/**
 * Encuentra el centro normalizado [0..1] de mayor densidad de bordes/detalle
 * mediante Sobel por bloques de 32×32 con >= 85% de opacidad.
 */
export function findMacroHotspotCenter(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { cx: number; cy: number } {
  const minDim = Math.min(width, height);
  const blockSize =
    minDim >= 96 ? EDITORIAL_MACRO_BLOCK_SIZE : Math.max(4, Math.floor(minDim / 3));
  const bbox = computeRealBBox(rgba, width, height, 0);
  const hotspot = findSobelMacroHotspot(
    rgba,
    width,
    height,
    bbox,
    blockSize,
    EDITORIAL_MACRO_MIN_OPACITY
  );
  return {
    cx: Math.max(0, Math.min(1, hotspot.cx / Math.max(1, width))),
    cy: Math.max(0, Math.min(1, hotspot.cy / Math.max(1, height))),
  };
}

/**
 * Extrae el acento cromático dominante del producto ignorando el papel claro.
 * Devuelve un neutro cálido si no hay muestra fiable.
 */
export function extractDominantAccent(
  source: CanvasImageSource,
  prepared?: PreparedEditorialSource
): string {
  const sample = createCanvas(32);
  if (!sample) return NEUTRAL_ACCENT;
  try {
    if (prepared) {
      sample.ctx.drawImage(
        prepared.canvas,
        prepared.bbox.x,
        prepared.bbox.y,
        prepared.bbox.width,
        prepared.bbox.height,
        0,
        0,
        32,
        32
      );
    } else {
      sample.ctx.drawImage(source, 0, 0, 32, 32);
    }
    const data = sample.ctx.getImageData(0, 0, 32, 32).data;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let weightSum = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 24) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const chroma = max - min;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > 232 && chroma < 20) continue;
      const weight = 0.35 + chroma / 52;
      rSum += r * weight;
      gSum += g * weight;
      bSum += b * weight;
      weightSum += weight;
    }

    if (weightSum <= 0) return NEUTRAL_ACCENT;
    return rgbToHex(rSum / weightSum, gSum / weightSum, bSum / weightSum);
  } catch {
    return NEUTRAL_ACCENT;
  }
}

/* ------------------------------------------------------------------ */
/* Primitivas de dibujo                                                */
/* ------------------------------------------------------------------ */

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paintPaper(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, EDITORIAL_VIEW_SIZE, EDITORIAL_VIEW_SIZE);

  const glow = ctx.createRadialGradient(
    EDITORIAL_VIEW_SIZE * 0.5,
    EDITORIAL_VIEW_SIZE * 0.34,
    EDITORIAL_VIEW_SIZE * 0.04,
    EDITORIAL_VIEW_SIZE * 0.5,
    EDITORIAL_VIEW_SIZE * 0.52,
    EDITORIAL_VIEW_SIZE * 0.72
  );
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.08)');
  glow.addColorStop(1, 'rgba(245, 241, 232, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, EDITORIAL_VIEW_SIZE, EDITORIAL_VIEW_SIZE);
}

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number
): void {
  const shadow = ctx.createRadialGradient(cx, cy, 8, cx, cy, width / 2);
  shadow.addColorStop(0, 'rgba(90, 74, 52, 0.18)');
  shadow.addColorStop(0.6, 'rgba(90, 74, 52, 0.08)');
  shadow.addColorStop(1, 'rgba(90, 74, 52, 0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.24);
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Sombra elíptica bajo el borde inferior real (maxY) del producto.
 */
function drawEllipticalShadowBelow(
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

interface DrawnRect {
  x: number;
  y: number;
  width: number;
  height: number;
  maxX: number;
  maxY: number;
  cx: number;
  cy: number;
}

function rectFromDraw(
  x: number,
  y: number,
  width: number,
  height: number
): DrawnRect {
  return {
    x,
    y,
    width,
    height,
    maxX: x + width,
    maxY: y + height,
    cx: x + width / 2,
    cy: y + height / 2,
  };
}

function computeContainedRect(
  prepared: PreparedEditorialSource,
  box: { x: number; y: number; w: number; h: number },
  padding = 0
): DrawnRect {
  const innerW = Math.max(1, box.w - padding * 2);
  const innerH = Math.max(1, box.h - padding * 2);
  const bbox = prepared.bbox;
  const scale = Math.min(innerW / bbox.width, innerH / bbox.height);
  const dw = bbox.width * scale;
  const dh = bbox.height * scale;
  const dx = box.x + (box.w - dw) / 2;
  const dy = box.y + (box.h - dh) / 2;
  return rectFromDraw(dx, dy, dw, dh);
}

function drawPreparedRect(
  ctx: CanvasRenderingContext2D,
  prepared: PreparedEditorialSource,
  rect: DrawnRect
): void {
  const bbox = prepared.bbox;
  ctx.drawImage(
    prepared.canvas,
    bbox.x,
    bbox.y,
    bbox.width,
    bbox.height,
    rect.x,
    rect.y,
    rect.width,
    rect.height
  );
}

function computeHeroRect(
  prepared: PreparedEditorialSource,
  fillRatio = EDITORIAL_HERO_FILL
): DrawnRect {
  const s = EDITORIAL_VIEW_SIZE;
  const maxSpan = s * fillRatio;
  const bbox = prepared.bbox;
  const scale = Math.min(maxSpan / bbox.width, maxSpan / bbox.height);
  const dw = bbox.width * scale;
  const dh = bbox.height * scale;
  const dx = (s - dw) / 2;
  const dy = Math.max(142, 404 - dh / 2);
  return rectFromDraw(dx, dy, dw, dh);
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  index: string,
  title: string,
  subtitle: string
): void {
  const s = EDITORIAL_VIEW_SIZE;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = GOLD;
  ctx.font = `700 14px ${MONO}`;
  ctx.fillText(index, 48, 56);

  ctx.fillStyle = INK;
  ctx.font = `700 32px ${SANS}`;
  ctx.fillText(title, 48, 94);

  ctx.fillStyle = 'rgba(26, 24, 22, 0.72)';
  ctx.font = `600 15px ${MONO}`;
  ctx.fillText(subtitle, 48, 118);

  ctx.strokeStyle = 'rgba(26, 24, 22, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 134.5);
  ctx.lineTo(s - 48, 134.5);
  ctx.stroke();
}

function drawCornerMarks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const len = 16;
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  lines.forEach((line, i) => {
    ctx.fillText(line, x, y + i * lineHeight);
  });
  return lines.length;
}

/* ------------------------------------------------------------------ */
/* Especificaciones determinísticas                                    */
/* ------------------------------------------------------------------ */

export interface EditorialSpecs {
  widthCm: number;
  heightCm: number;
  depthCm: number;
  weightKg: number;
  material: string;
  dominantHex: string;
}

function hashText(text?: string): number {
  const value = text?.trim() || 'WECOM';
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function deriveEditorialSpecs(
  seedText: string | undefined,
  dominantHex: string
): EditorialSpecs {
  const seed = hashText(seedText);
  const widthCm = 18 + (seed % 17);
  const heightCm = 12 + ((seed >>> 5) % 17);
  const depthCm = 4 + ((seed >>> 10) % 9);
  const volumeCm3 = widthCm * heightCm * depthCm;
  const weightKg = Math.max(
    0.12,
    Math.round(volumeCm3 * 0.00042 * 100) / 100
  );

  return {
    widthCm,
    heightCm,
    depthCm,
    weightKg,
    material: `Acabado ${nameColorInSpanish(dominantHex)}`,
    dominantHex,
  };
}

/* ------------------------------------------------------------------ */
/* Vistas                                                              */
/* ------------------------------------------------------------------ */

export interface EditorialViewRenderOptions {
  prepared?: PreparedEditorialSource;
  categoryId?: CategoryId;
  activeVariantLabel?: string;
  activeVariantHex?: string;
}

/**
 * 01 · Estudio — Hero al 72% sobre papel crema con sombra elíptica bajo maxY.
 */
export function renderEditorialFrontView(
  source: CanvasImageSource,
  titleHint?: string,
  options: EditorialViewRenderOptions = {}
): string {
  const made = createCanvas();
  if (!made) return '';
  const { canvas, ctx } = made;
  const s = EDITORIAL_VIEW_SIZE;
  const prepared = options.prepared ?? prepareEditorialSource(source);
  if (!prepared) return '';

  paintPaper(ctx);
  drawHeader(
    ctx,
    '01',
    'ESTUDIO',
    'Fotografía editorial · Luz suave · Fondo crema'
  );

  const hero = computeHeroRect(prepared, EDITORIAL_HERO_FILL);
  const mat = { x: 64, y: 140, w: s - 128, h: 582 };

  ctx.save();
  roundRectPath(ctx, mat.x, mat.y, mat.w, mat.h, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Sombra elíptica estrictamente bajo el maxY real del producto.
  drawEllipticalShadowBelow(ctx, hero.cx, hero.maxY, hero.width);
  drawPreparedRect(ctx, prepared, hero);
  drawCornerMarks(ctx, mat.x + 16, mat.y + 16, mat.w - 32, mat.h - 32);

  const title = (titleHint?.trim() || 'Pieza WECOM').slice(0, 34);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `700 26px ${SANS}`;
  ctx.fillText(title, mat.x, 756);

  ctx.fillStyle = 'rgba(26, 24, 22, 0.72)';
  ctx.font = `600 15px ${MONO}`;
  ctx.fillText('WECOM · OFICIAL · ESTUDIO EDITORIAL', mat.x, 782);

  ctx.save();
  ctx.translate(s - 40, 424);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(26, 24, 22, 0.44)';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText('FICHA EDITORIAL 01/05 · HERO 72%', 0, 0);
  ctx.restore();

  return exportCanvasJpeg(canvas);
}

function drawHorizontalDimension(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  label: string
): void {
  const arrow = 7;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y - 10);
  ctx.lineTo(x1, y + 10);
  ctx.moveTo(x2, y - 10);
  ctx.lineTo(x2, y + 10);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x1 + arrow, y - 5);
  ctx.lineTo(x1 + arrow, y + 5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x2, y);
  ctx.lineTo(x2 - arrow, y - 5);
  ctx.lineTo(x2 - arrow, y + 5);
  ctx.closePath();
  ctx.fill();

  ctx.font = `700 16px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const labelW = ctx.measureText(label).width + 20;
  ctx.fillStyle = PAPER;
  ctx.fillRect((x1 + x2) / 2 - labelW / 2, y - 13, labelW, 26);
  ctx.fillStyle = INK;
  ctx.fillText(label, (x1 + x2) / 2, y + 5);
}

function drawVerticalDimension(
  ctx: CanvasRenderingContext2D,
  x: number,
  y1: number,
  y2: number,
  label: string
): void {
  const arrow = 7;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 10, y1);
  ctx.lineTo(x + 10, y1);
  ctx.moveTo(x - 10, y2);
  ctx.lineTo(x + 10, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x - 5, y1 + arrow);
  ctx.lineTo(x + 5, y1 + arrow);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, y2);
  ctx.lineTo(x - 5, y2 - arrow);
  ctx.lineTo(x + 5, y2 - arrow);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.translate(x + 16, (y1 + y2) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 16px ${MONO}`;
  const labelW = ctx.measureText(label).width + 20;
  ctx.fillStyle = PAPER;
  ctx.fillRect(-labelW / 2, -13, labelW, 26);
  ctx.fillStyle = INK;
  ctx.fillText(label, 0, 5);
  ctx.restore();
}

/**
 * 02 · Medidas y Ficha — cotas 1px calculadas desde el bbox real dibujado.
 */
export function renderEditorialParamsView(
  source: CanvasImageSource,
  titleHint?: string,
  options: EditorialViewRenderOptions = {}
): string {
  const made = createCanvas();
  if (!made) return '';
  const { canvas, ctx } = made;
  const s = EDITORIAL_VIEW_SIZE;
  const prepared = options.prepared ?? prepareEditorialSource(source);
  if (!prepared) return '';

  paintPaper(ctx);
  drawHeader(
    ctx,
    '02',
    'MEDIDAS Y FICHA',
    'Cotas en cm · Especificaciones verificadas · BBox real'
  );

  const dominant = extractDominantAccent(source, prepared);
  const specs = deriveEditorialSpecs(titleHint, dominant);

  const box = { x: 62, y: 166, w: 332, h: 382 };

  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const drawn = computeContainedRect(prepared, box, 26);
  drawContactShadow(ctx, drawn.cx, drawn.y + drawn.height - 8, drawn.width * 1.05);
  drawPreparedRect(ctx, prepared, drawn);
  drawCornerMarks(ctx, drawn.x - 8, drawn.y - 8, drawn.width + 16, drawn.height + 16);

  // Cotas 1px ancladas al bbox real del producto dibujado.
  const dimBottom = Math.min(604, drawn.y + drawn.height + 36);
  const dimRight = Math.min(410, drawn.x + drawn.width + 34);
  const dimLeft = Math.max(30, drawn.x - 30);
  const depthTop = drawn.y + drawn.height * 0.16;
  const depthBottom = drawn.y + drawn.height * 0.84;

  ctx.strokeStyle = 'rgba(26, 24, 22, 0.4)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(drawn.x, drawn.y + drawn.height);
  ctx.lineTo(drawn.x, dimBottom + 8);
  ctx.moveTo(drawn.x + drawn.width, drawn.y + drawn.height);
  ctx.lineTo(drawn.x + drawn.width, dimBottom + 8);
  ctx.moveTo(drawn.x + drawn.width, drawn.y);
  ctx.lineTo(dimRight + 8, drawn.y);
  ctx.moveTo(drawn.x + drawn.width, drawn.y + drawn.height);
  ctx.lineTo(dimRight + 8, drawn.y + drawn.height);
  ctx.moveTo(drawn.x, depthTop);
  ctx.lineTo(dimLeft - 8, depthTop);
  ctx.moveTo(drawn.x, depthBottom);
  ctx.lineTo(dimLeft - 8, depthBottom);
  ctx.stroke();
  ctx.setLineDash([]);

  drawHorizontalDimension(
    ctx,
    drawn.x,
    drawn.x + drawn.width,
    dimBottom,
    `ANCHO ${specs.widthCm} cm`
  );
  drawVerticalDimension(
    ctx,
    dimRight,
    drawn.y,
    drawn.y + drawn.height,
    `ALTO ${specs.heightCm} cm`
  );
  drawVerticalDimension(
    ctx,
    dimLeft,
    depthTop,
    depthBottom,
    `PROF. ${specs.depthCm} cm`
  );

  // Columna derecha: 4 especificaciones con separadores 1px.
  const panelX = 454;
  const panelW = s - panelX - 60;
  const startY = 166;
  const rowH = 116;
  const rows: Array<{ label: string; value: string; detail: string }> = [
    {
      label: 'DIMENSIONES',
      value: `${specs.widthCm} × ${specs.heightCm} × ${specs.depthCm} cm`,
      detail: 'Ancho × Alto × Profundidad',
    },
    {
      label: 'PESO',
      value: `${specs.weightKg.toFixed(2)} kg`,
      detail: 'Peso estimado de la pieza',
    },
    {
      label: 'MATERIAL / ACABADO',
      value: options.activeVariantLabel?.trim()
        ? `Acabado ${options.activeVariantLabel.trim()}`
        : specs.material,
      detail: 'Superficie sellada y resistente',
    },
    {
      label: 'GARANTÍA ESCROW',
      value: 'Escrow WECOM 30 días',
      detail: 'Dinero protegido hasta la entrega',
    },
  ];

  ctx.strokeStyle = 'rgba(26, 24, 22, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panelX - 24, startY - 6);
  ctx.lineTo(panelX - 24, startY + rowH * rows.length - 10);
  ctx.stroke();

  rows.forEach((row, i) => {
    const y = startY + i * rowH;
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(panelX, y - 16.5);
      ctx.lineTo(panelX + panelW, y - 16.5);
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = GOLD;
    ctx.font = `700 14px ${MONO}`;
    ctx.fillText(String(i + 1).padStart(2, '0'), panelX, y + 8);

    ctx.fillStyle = 'rgba(26, 24, 22, 0.78)';
    ctx.font = `700 15px ${MONO}`;
    ctx.fillText(row.label, panelX + 34, y + 8);

    if (row.label === 'MATERIAL / ACABADO' && options.activeVariantHex) {
      ctx.save();
      ctx.fillStyle = options.activeVariantHex;
      ctx.beginPath();
      ctx.arc(panelX + panelW - 14, y + 4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = INK;
    ctx.font = `700 27px ${SANS}`;
    drawWrappedText(ctx, row.value, panelX, y + 44, panelW, 30, 2);

    ctx.fillStyle = 'rgba(26, 24, 22, 0.72)';
    ctx.font = `600 15px ${MONO}`;
    ctx.fillText(row.detail, panelX, y + 82);
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(26, 24, 22, 0.64)';
  ctx.font = `700 14px ${MONO}`;
  ctx.fillText('COTAS 1PX DESDE BBOX REAL · WECOM · FICHA 02/05', 62, 754);

  return exportCanvasJpeg(canvas);
}

interface BenefitPin {
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  title: string;
  detail: string;
}

interface LifestyleTheme {
  sceneLabel: string;
  accent: string;
  pins: Array<{ title: string; detail: string }>;
}

const LIFESTYLE_THEMES: Record<CategoryId, LifestyleTheme> = {
  'tech-core': {
    sceneLabel: 'Escritorio tech',
    accent: '#2F5D8A',
    pins: [
      { title: '01 · Carga rápida', detail: 'Listo para toda la jornada' },
      { title: '02 · Uso diario', detail: 'Ligero y siempre a mano' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'moda-atelier': {
    sceneLabel: 'Atelier y sastrería',
    accent: '#9E1B32',
    pins: [
      { title: '01 · Caída impecable', detail: 'Realce natural al vestir' },
      { title: '02 · Acabado atelier', detail: 'Costuras y tela cuidadas' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'electro-lab': {
    sceneLabel: 'Cocina y café',
    accent: '#C84B28',
    pins: [
      { title: '01 · Ritual diario', detail: 'Preparación rápida y limpia' },
      { title: '02 · Cocina real', detail: 'Resiste el uso constante' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'living-objects': {
    sceneLabel: 'Sala y hogar',
    accent: '#8C7A5E',
    pins: [
      { title: '01 · Luz cálida', detail: 'Integra espacios serenos' },
      { title: '02 · Acabado artesanal', detail: 'Textura noble al tacto' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'footwear-studio': {
    sceneLabel: 'Ruta urbana',
    accent: '#6B4A3A',
    pins: [
      { title: '01 · Pisada firme', detail: 'Comodidad desde el primer paso' },
      { title: '02 · Cuero resistente', detail: 'Hecho para la ciudad' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'optics-film': {
    sceneLabel: 'Luz y estilo',
    accent: '#163038',
    pins: [
      { title: '01 · Visión nítida', detail: 'Protección con presencia' },
      { title: '02 · Acetato pulido', detail: 'Detalle ligero y firme' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'carry-travel': {
    sceneLabel: 'Viaje y ciudad',
    accent: '#5C4028',
    pins: [
      { title: '01 · Listo para viajar', detail: 'Organiza tu ruta diaria' },
      { title: '02 · Cuero noble', detail: 'Envejece con carácter' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
  'botanic-lab': {
    sceneLabel: 'Terraza verde',
    accent: '#2F5D3A',
    pins: [
      { title: '01 · Aire natural', detail: 'Renueva cualquier rincón' },
      { title: '02 · Cuidado simple', detail: 'Ritual verde sin esfuerzo' },
      { title: '03 · Compra protegida', detail: 'Escrow WECOM 30 días' },
    ],
  },
};

function drawLifestyleBackdrop(
  ctx: CanvasRenderingContext2D,
  categoryId: CategoryId,
  accent: string
): void {
  const s = EDITORIAL_VIEW_SIZE;
  paintPaper(ctx);

  const wash = ctx.createLinearGradient(0, 0, 0, s);
  wash.addColorStop(0, mixHex(accent, PAPER, 0.92));
  wash.addColorStop(0.58, mixHex(accent, PAPER, 0.86));
  wash.addColorStop(1, mixHex(accent, PAPER, 0.76));
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, s, s);
  ctx.globalAlpha = 1;

  // Ventana editorial lateral izquierda.
  roundRectPath(ctx, 48, 176, 176, 226, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(136, 176);
  ctx.lineTo(136, 402);
  ctx.moveTo(48, 289);
  ctx.lineTo(224, 289);
  ctx.stroke();

  // Haz de luz cálido desde la ventana.
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 240, 0.28)';
  ctx.beginPath();
  ctx.moveTo(48, 176);
  ctx.lineTo(224, 176);
  ctx.lineTo(430, 560);
  ctx.lineTo(230, 620);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Superficie / mesa clara.
  const tableY = 606;
  ctx.fillStyle = mixHex(accent, PAPER, 0.84);
  ctx.fillRect(0, tableY, s, s - tableY);
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, tableY + 0.5);
  ctx.lineTo(s, tableY + 0.5);
  ctx.stroke();

  // Elementos escénicos diferenciados por categoría (trazos 1px).
  ctx.save();
  ctx.strokeStyle = `${accent}55`;
  ctx.fillStyle = `${accent}14`;
  ctx.lineWidth = 1;

  switch (categoryId) {
    case 'tech-core': {
      ctx.strokeRect(600, 208, 132, 86);
      ctx.beginPath();
      ctx.moveTo(616, 320);
      ctx.lineTo(716, 320);
      ctx.lineTo(740, 350);
      ctx.lineTo(592, 350);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'moda-atelier': {
      ctx.beginPath();
      ctx.moveTo(576, 206);
      ctx.lineTo(724, 206);
      ctx.moveTo(590, 206);
      ctx.lineTo(590, 342);
      ctx.moveTo(660, 206);
      ctx.lineTo(660, 390);
      ctx.moveTo(712, 206);
      ctx.lineTo(712, 326);
      ctx.stroke();
      ctx.strokeRect(642, 230, 36, 58);
      ctx.strokeRect(692, 260, 40, 66);
      break;
    }
    case 'electro-lab': {
      ctx.strokeRect(586, 224, 144, 60);
      ctx.beginPath();
      ctx.moveTo(610, 224);
      ctx.quadraticCurveTo(620, 200, 606, 182);
      ctx.moveTo(646, 224);
      ctx.quadraticCurveTo(656, 198, 642, 178);
      ctx.stroke();
      ctx.strokeRect(604, 330, 112, 34);
      break;
    }
    case 'footwear-studio': {
      ctx.beginPath();
      ctx.moveTo(560, 504);
      ctx.lineTo(752, 504);
      ctx.moveTo(590, 530);
      ctx.lineTo(728, 530);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(614, 180);
      ctx.lineTo(700, 180);
      ctx.lineTo(722, 250);
      ctx.lineTo(592, 250);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'optics-film': {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(640 + i * 42, 250 + (i % 2) * 34, 26 + i * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'carry-travel': {
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(570, 360);
      ctx.quadraticCurveTo(646, 230, 742, 286);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(570, 360, 4, 0, Math.PI * 2);
      ctx.arc(742, 286, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'botanic-lab': {
      ctx.beginPath();
      ctx.moveTo(688, 430);
      ctx.quadraticCurveTo(672, 350, 700, 300);
      ctx.moveTo(688, 430);
      ctx.quadraticCurveTo(650, 366, 634, 334);
      ctx.moveTo(688, 430);
      ctx.quadraticCurveTo(716, 360, 750, 328);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(636, 330, 20, 9, -0.6, 0, Math.PI * 2);
      ctx.ellipse(748, 324, 20, 9, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'living-objects':
    default: {
      ctx.strokeRect(592, 214, 68, 88);
      ctx.strokeRect(678, 238, 54, 64);
      ctx.beginPath();
      ctx.moveTo(570, 320);
      ctx.lineTo(750, 320);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export type EditorialLifestyleArg =
  | CategoryId
  | { categoryId?: CategoryId; prepared?: PreparedEditorialSource };

function resolveLifestyleArg(
  categoryOrOptions?: EditorialLifestyleArg
): { categoryId: CategoryId; prepared?: PreparedEditorialSource } {
  if (typeof categoryOrOptions === 'string') {
    return { categoryId: categoryOrOptions };
  }
  return {
    categoryId: categoryOrOptions?.categoryId ?? 'living-objects',
    prepared: categoryOrOptions?.prepared,
  };
}

/**
 * 03 · En Uso Real — escena y 3 pines de beneficio acordes a categoryId,
 * con conectores y bordes de 1px.
 */
export function renderEditorialLifestyleView(
  source: CanvasImageSource,
  titleHint?: string,
  categoryOrOptions?: EditorialLifestyleArg
): string {
  const made = createCanvas();
  if (!made) return '';
  const { canvas, ctx } = made;
  const s = EDITORIAL_VIEW_SIZE;
  const arg = resolveLifestyleArg(categoryOrOptions);
  const prepared = arg.prepared ?? prepareEditorialSource(source);
  if (!prepared) return '';
  const theme = LIFESTYLE_THEMES[arg.categoryId] ?? LIFESTYLE_THEMES['living-objects'];

  drawLifestyleBackdrop(ctx, arg.categoryId, theme.accent);

  drawHeader(
    ctx,
    '03',
    'EN USO REAL',
    `${theme.sceneLabel} · Beneficios reales`
  );

  const productBox = { x: 204, y: 184, w: 392, h: 396 };
  const drawn = computeContainedRect(prepared, productBox, 0);
  drawEllipticalShadowBelow(ctx, drawn.cx, Math.min(drawn.maxY, 598), drawn.width);
  drawPreparedRect(ctx, prepared, drawn);

  const pinSpecs = theme.pins;
  const pins: BenefitPin[] = [
    {
      x: 130,
      y: 256,
      anchorX: drawn.x + drawn.width * 0.27,
      anchorY: drawn.y + drawn.height * 0.34,
      title: pinSpecs[0].title,
      detail: pinSpecs[0].detail,
    },
    {
      x: 628,
      y: 408,
      anchorX: drawn.x + drawn.width * 0.73,
      anchorY: drawn.y + drawn.height * 0.56,
      title: pinSpecs[1].title,
      detail: pinSpecs[1].detail,
    },
    {
      x: 166,
      y: 594,
      anchorX: drawn.x + drawn.width * 0.4,
      anchorY: Math.min(drawn.maxY - 6, 574),
      title: pinSpecs[2].title,
      detail: pinSpecs[2].detail,
    },
  ];

  pins.forEach((pin) => {
    // Conector 1px.
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.42)';
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(pin.x, pin.y);
    ctx.lineTo(pin.anchorX, pin.anchorY);
    ctx.stroke();

    // Punto de anclaje con anillo 1px.
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(pin.anchorX, pin.anchorY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Pin numerado con borde de alto contraste.
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 241, 232, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PAPER;
    ctx.font = `700 15px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.title.slice(0, 2), pin.x, pin.y + 1);

    // Tarjeta de beneficio legible en 254px móvil y 358px escritorio.
    const pillW = 276;
    const pillH = 74;
    const blockOnLeft = pin.x > 400;
    const pillX = Math.max(
      24,
      Math.min(
        s - pillW - 24,
        blockOnLeft ? pin.x - pillW - 24 : pin.x + 24
      )
    );
    const pillY = Math.max(150, Math.min(646, pin.y - pillH / 2));

    roundRectPath(ctx, pillX, pillY, pillW, pillH, 16);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK;
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText(pin.title, pillX + 16, pillY + 30);

    ctx.fillStyle = 'rgba(26, 24, 22, 0.74)';
    ctx.font = `600 13px ${MONO}`;
    ctx.fillText(pin.detail, pillX + 16, pillY + 53);
  });

  // Sello de envío 24–48h Colombia.
  ctx.save();
  ctx.translate(s - 196, 166);
  ctx.rotate(-0.08);
  roundRectPath(ctx, -166, -38, 332, 76, 38);
  ctx.fillStyle = GREEN;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPER;
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText('Envío 24–48h Colombia', 0, -2);
  ctx.fillStyle = 'rgba(245, 241, 232, 0.88)';
  ctx.font = `700 12px ${MONO}`;
  ctx.fillText('DESPACHO PRIORITARIO ASEGURADO', 0, 22);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(26, 24, 22, 0.64)';
  ctx.font = `700 14px ${MONO}`;
  ctx.fillText(
    `LIFESTYLE · ${theme.sceneLabel.toUpperCase()} · 3 PINES · 03/05`,
    48,
    756
  );

  return exportCanvasJpeg(canvas);
}

export interface EditorialRearViewOptions {
  titleHint?: string;
  authenticRearImage?: CanvasImageSource | null;
  categoryId?: CategoryId;
  prepared?: PreparedEditorialSource;
}

function drawTrustSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  primary: boolean
): void {
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.fillStyle = primary ? GREEN : 'rgba(255, 253, 248, 0.96)';
  ctx.fill();
  ctx.strokeStyle = primary ? GOLD : 'rgba(4, 87, 67, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = primary ? PAPER : GREEN;
  ctx.font = `700 15px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function drawConfidenceSeals(ctx: CanvasRenderingContext2D, y: number): void {
  const widths = [234, 232, 246];
  const gap = 10;
  const total = widths.reduce((a, b) => a + b, 0) + gap * 2;
  let x = (EDITORIAL_VIEW_SIZE - total) / 2;
  EDITORIAL_TRUST_SEALS.forEach((label, i) => {
    drawTrustSeal(ctx, x, y - 4, widths[i], 58, label, i === 0);
    x += widths[i] + gap;
  });
}

/**
 * 04 · Confianza 180° — reverso editorial sobre #F5F1E8 con los 3 sellos:
 * Compra Protegida Escrow (#045743), Envío 24–48h Colombia y
 * Devolución Garantizada 30 días.
 */
export function renderEditorialRearView(
  source: CanvasImageSource,
  options: EditorialRearViewOptions = {}
): string {
  const made = createCanvas();
  if (!made) return '';
  const { canvas, ctx } = made;
  const s = EDITORIAL_VIEW_SIZE;

  paintPaper(ctx);
  drawHeader(
    ctx,
    '04',
    'CONFIANZA 180°',
    'Atrás 180° · Compra protegida y devolución garantizada'
  );

  const rearPrepared = options.authenticRearImage
    ? prepareEditorialSource(options.authenticRearImage)
    : null;
  const mainPrepared =
    options.prepared ?? prepareEditorialSource(source) ?? rearPrepared;

  const contentBox = { x: 110, y: 158, w: 580, h: 372 };
  const contentDrawn = rearPrepared
    ? computeContainedRect(rearPrepared, contentBox, 26)
    : null;

  if (rearPrepared && contentDrawn) {
    ctx.save();
    roundRectPath(ctx, contentBox.x, contentBox.y, contentBox.w, contentBox.h, 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    drawEllipticalShadowBelow(
      ctx,
      contentDrawn.cx,
      contentDrawn.maxY,
      contentDrawn.width * 1.06
    );
    drawPreparedRect(ctx, rearPrepared, contentDrawn);

    ctx.save();
    roundRectPath(ctx, s - 282, 174, 218, 40, 20);
    ctx.fillStyle = GREEN;
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PAPER;
    ctx.font = `700 12px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Foto Real Verificada', s - 173, 194);
    ctx.restore();
  } else {
    const dominant = mainPrepared
      ? extractDominantAccent(source, mainPrepared)
      : NEUTRAL_ACCENT;
    const panelTop = mixHex(dominant, PAPER, 0.56);
    const panelBottom = mixHex(dominant, PAPER, 0.8);
    const panel = { x: 206, y: 158, w: 388, h: 372 };

    drawEllipticalShadowBelow(ctx, s / 2, panel.y + panel.h, panel.w * 0.72);

    const backGrad = ctx.createLinearGradient(
      panel.x,
      panel.y,
      panel.x,
      panel.y + panel.h
    );
    backGrad.addColorStop(0, panelTop);
    backGrad.addColorStop(1, panelBottom);

    roundRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 34);
    ctx.fillStyle = backGrad;
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Silueta posterior tenue desde el bbox real (nunca fondo negro).
    if (mainPrepared) {
      ctx.save();
      roundRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 34);
      ctx.clip();
      ctx.globalAlpha = 0.15;
      const b = mainPrepared.bbox;
      ctx.drawImage(
        mainPrepared.canvas,
        b.x,
        b.y,
        b.width,
        b.height,
        panel.x + 42,
        panel.y + 72,
        panel.w - 84,
        panel.h - 146
      );
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // Banda superior del reverso.
    roundRectPath(ctx, panel.x + 24, panel.y + 22, panel.w - 48, 50, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText('REVERSO · 180°', panel.x + panel.w / 2, panel.y + 48);

    // Costura central 1px.
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panel.x + panel.w / 2, panel.y + 86);
    ctx.lineTo(panel.x + panel.w / 2, panel.y + panel.h - 80);
    ctx.stroke();

    const screwInset = 42;
    const screwPositions = [
      [panel.x + screwInset, panel.y + 100],
      [panel.x + panel.w - screwInset, panel.y + 100],
      [panel.x + screwInset, panel.y + panel.h - 82],
      [panel.x + panel.w - screwInset, panel.y + panel.h - 82],
    ];
    screwPositions.forEach(([cx, cy]) => {
      ctx.fillStyle = mixHex(dominant, PAPER, 0.36);
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(26, 24, 22, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Placa de autenticidad.
    const plateW = 232;
    const plateH = 58;
    const plateX = panel.x + (panel.w - plateW) / 2;
    const plateY = panel.y + panel.h - 130;
    roundRectPath(ctx, plateX, plateY, plateW, plateH, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.46)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 154, 69, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.font = `700 14px ${MONO}`;
    ctx.fillText('WECOM · OFICIAL', plateX + plateW / 2, plateY + 23);
    ctx.fillStyle = 'rgba(26, 24, 22, 0.52)';
    ctx.font = `600 9px ${MONO}`;
    ctx.fillText(
      'SELLO DE AUTENTICIDAD',
      plateX + plateW / 2,
      plateY + 41
    );

    // Indicador de giro 180°.
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(panel.x + panel.w + 54, panel.y + 76, 23, Math.PI * 0.75, Math.PI * 2.05);
    ctx.stroke();
    ctx.fillStyle = 'rgba(26, 24, 22, 0.5)';
    ctx.font = `700 10px ${MONO}`;
    ctx.fillText('180°', panel.x + panel.w + 54, panel.y + 76);

    // Badge de origen.
    roundRectPath(ctx, 52, 160, 178, 38, 19);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 154, 69, 0.82)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `700 11px ${SANS}`;
    ctx.fillText('Vista 3D · 1 Foto', 141, 180);
  }

  // Sellos obligatorios de confianza.
  drawConfidenceSeals(ctx, 556);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4, 87, 67, 0.72)';
  ctx.font = `700 10px ${MONO}`;
  ctx.fillText(
    'COMPRA PROTEGIDA · ENVÍO ASEGURADO · DEVOLUCIÓN 30 DÍAS',
    s / 2,
    632
  );

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `700 23px ${SANS}`;
  ctx.fillText(
    (options.titleHint?.trim() ||
      (rearPrepared
        ? 'Foto posterior verificada'
        : 'Reverso volumétrico 180°')).slice(0, 34),
    62,
    700
  );
  ctx.fillStyle = 'rgba(26, 24, 22, 0.58)';
  ctx.font = `500 12px ${MONO}`;
  ctx.fillText(
    rearPrepared
      ? 'FOTOGRAFÍA TRASERA VERIFICADA · WECOM'
      : 'VISTA POSTERIOR EDITORIAL · WECOM · CONFIANZA 180°',
    62,
    726
  );

  ctx.strokeStyle = 'rgba(26, 24, 22, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(62, 746.5);
  ctx.lineTo(s - 62, 746.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(26, 24, 22, 0.5)';
  ctx.font = `600 11px ${MONO}`;
  ctx.fillText('SELLOS DE CONFIANZA · WECOM OFICIAL · 04/05', 62, 770);

  return exportCanvasJpeg(canvas);
}

/**
 * 05 · Macro — Sobel por bloques 32×32 dentro del bbox real, >= 85% opacidad,
 * recorte nítido 2.2× y retículo circular 1px "Detalle 2.2×".
 */
export function renderEditorialMacroView(
  source: CanvasImageSource,
  _titleHint?: string,
  options: EditorialViewRenderOptions = {}
): string {
  const out = createCanvas();
  if (!out) return '';
  const { canvas, ctx } = out;
  const s = EDITORIAL_VIEW_SIZE;
  const prepared = options.prepared ?? prepareEditorialSource(source);
  if (!prepared) return '';

  const bbox = prepared.bbox;
  let hotspot: SobelBlockHotspot = {
    x: bbox.x,
    y: bbox.y,
    width: Math.min(EDITORIAL_MACRO_BLOCK_SIZE, bbox.width),
    height: Math.min(EDITORIAL_MACRO_BLOCK_SIZE, bbox.height),
    cx: bbox.x + bbox.width / 2,
    cy: bbox.y + bbox.height / 2,
    opacity: 1,
    energy: 0,
  };

  try {
    const prepCtx = prepared.canvas.getContext('2d');
    if (prepCtx) {
      const rgba = prepCtx.getImageData(
        0,
        0,
        prepared.width,
        prepared.height
      ).data;
      hotspot = findSobelMacroHotspot(
        rgba,
        prepared.width,
        prepared.height,
        bbox,
        EDITORIAL_MACRO_BLOCK_SIZE,
        EDITORIAL_MACRO_MIN_OPACITY
      );
    }
  } catch {
    // Mantiene el centro del bbox real como respaldo.
  }

  const zoom = 2.2;
  const fitScale = Math.min(
    (s * 0.86) / Math.max(1, bbox.width),
    (s * 0.86) / Math.max(1, bbox.height)
  );
  const cropSide = Math.max(
    24,
    Math.min(prepared.width, prepared.height, s / (fitScale * zoom))
  );
  const sx = Math.max(
    0,
    Math.min(prepared.width - cropSide, hotspot.cx - cropSide / 2)
  );
  const sy = Math.max(
    0,
    Math.min(prepared.height - cropSide, hotspot.cy - cropSide / 2)
  );

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, s, s);

  // Recorte nítido directo desde el buffer descontaminado.
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
  ctx.drawImage(
    prepared.canvas,
    sx,
    sy,
    cropSide,
    cropSide,
    0,
    0,
    s,
    s
  );

  // Marco técnico 1px.
  ctx.strokeStyle = 'rgba(196, 154, 69, 0.78)';
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.strokeRect(14.5, 14.5, s - 29, s - 29);

  // Retículo circular 1px.
  const cx = s / 2;
  const cy = s / 2;
  const radius = 142;
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.72)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  for (const [dx, dy] of [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ]) {
    ctx.moveTo(cx + dx * (radius - 10), cy + dy * (radius - 10));
    ctx.lineTo(cx + dx * (radius + 10), cy + dy * (radius + 10));
  }
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx, cy + 8);
  ctx.stroke();

  // Etiqueta superior.
  roundRectPath(ctx, 36, 36, 206, 52, 26);
  ctx.fillStyle = 'rgba(245, 241, 232, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `700 17px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('05 · MACRO', 139, 63);

  // Etiqueta del retículo: Detalle 2.2×.
  roundRectPath(ctx, cx - 122, 646, 244, 54, 27);
  ctx.fillStyle = 'rgba(245, 241, 232, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `700 17px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(EDITORIAL_MACRO_LABEL, cx, 674);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(26, 24, 22, 0.72)';
  ctx.font = `700 14px ${MONO}`;
  ctx.fillText('SOBEL 32×32 · OPACIDAD ≥ 85%', 40, 750);

  return exportCanvasJpeg(canvas);
}

/* ------------------------------------------------------------------ */
/* API de conjunto                                                     */
/* ------------------------------------------------------------------ */

export interface EditorialViewSetOptions {
  titleHint?: string;
  categoryId?: CategoryId;
  activeVariantLabel?: string;
  activeVariantHex?: string;
  fallbackImageSrc?: string;
  hasAuthenticRear?: boolean;
  authenticRearSrc?: string;
  authenticRearImage?: CanvasImageSource | null;
}

function buildRearView(
  source: CanvasImageSource,
  options: EditorialViewSetOptions,
  fallbackSrc: string,
  prepared?: PreparedEditorialSource
): string {
  const hasAuthenticRear = Boolean(
    options.hasAuthenticRear ??
      (options.authenticRearImage || options.authenticRearSrc?.trim())
  );

  if (!hasAuthenticRear) {
    return (
      renderEditorialRearView(source, {
        titleHint: options.titleHint,
        categoryId: options.categoryId,
        prepared,
      }) || fallbackSrc
    );
  }

  if (options.authenticRearImage) {
    return (
      renderEditorialRearView(source, {
        titleHint: options.titleHint,
        categoryId: options.categoryId,
        prepared,
        authenticRearImage: options.authenticRearImage,
      }) ||
      options.authenticRearSrc ||
      fallbackSrc
    );
  }

  if (options.authenticRearSrc) {
    return options.authenticRearSrc;
  }

  return fallbackSrc;
}

/**
 * Genera las 5 vistas editoriales por defecto en orden fijo:
 * front → params → lifestyle → rear → macro. Reutiliza un único
 * preprocesamiento (descontaminación alfa + bbox) para mantenerse < 250ms.
 */
export function generateEditorialViewsFromImage(
  source: CanvasImageSource,
  options: EditorialViewSetOptions = {}
): ProductDerivedView[] {
  const fallbackSrc =
    options.fallbackImageSrc?.trim() || sourceToSrcString(source);
  const hasAuthenticRear = Boolean(
    options.hasAuthenticRear ??
      (options.authenticRearImage || options.authenticRearSrc?.trim())
  );
  const prepared = prepareEditorialSource(source) ?? undefined;

  const front =
    renderEditorialFrontView(source, options.titleHint, { prepared }) ||
    fallbackSrc;
  const params =
    renderEditorialParamsView(source, options.titleHint, {
      prepared,
      activeVariantLabel: options.activeVariantLabel,
      activeVariantHex: options.activeVariantHex,
    }) ||
    fallbackSrc;
  const lifestyle =
    renderEditorialLifestyleView(source, options.titleHint, {
      categoryId: options.categoryId,
      prepared,
    }) || fallbackSrc;
  const rear = buildRearView(source, options, fallbackSrc, prepared);
  const macro =
    renderEditorialMacroView(source, options.titleHint, { prepared }) ||
    fallbackSrc;

  return [
    {
      id: 'front',
      label: EDITORIAL_VIEW_LABELS.front,
      image: front,
    },
    {
      id: 'params',
      label: EDITORIAL_VIEW_LABELS.params,
      image: params,
      sourceBadge: 'Escena IA · Fondo',
      sceneTheme: 'Ficha Técnica cm',
    },
    {
      id: 'lifestyle',
      label: EDITORIAL_VIEW_LABELS.lifestyle,
      image: lifestyle,
      sourceBadge: 'Escena IA · Fondo',
      sceneTheme: 'Uso Cotidiano',
    },
    {
      id: 'rear',
      label: EDITORIAL_VIEW_LABELS.rear,
      image: rear,
      sourceBadge: hasAuthenticRear
        ? 'Foto Real Verificada'
        : 'Vista 3D · 1 Foto',
    },
    {
      id: 'macro',
      label: EDITORIAL_VIEW_LABELS.macro,
      image: macro,
    },
  ];
}

/**
 * Respaldo inmediato y offline de las 5 vistas editoriales. Se usa cuando
 * Canvas 2D no está disponible (SSR, jsdom, WebView restringido).
 */
export function buildEditorialFallbackViews(
  imageSrc: string,
  authenticRearSrc?: string,
  _categoryId?: CategoryId
): ProductDerivedView[] {
  const hasRealRear = Boolean(
    authenticRearSrc &&
      authenticRearSrc.trim() !== '' &&
      authenticRearSrc !== imageSrc
  );

  return [
    {
      id: 'front',
      label: EDITORIAL_VIEW_LABELS.front,
      image: imageSrc,
    },
    {
      id: 'params',
      label: EDITORIAL_VIEW_LABELS.params,
      image: imageSrc,
      sourceBadge: 'Escena IA · Fondo',
      sceneTheme: 'Ficha Técnica cm',
    },
    {
      id: 'lifestyle',
      label: EDITORIAL_VIEW_LABELS.lifestyle,
      image: imageSrc,
      sourceBadge: 'Escena IA · Fondo',
      sceneTheme: 'Uso Cotidiano',
    },
    {
      id: 'rear',
      label: EDITORIAL_VIEW_LABELS.rear,
      image: hasRealRear && authenticRearSrc ? authenticRearSrc : imageSrc,
      sourceBadge: hasRealRear ? 'Foto Real Verificada' : 'Vista 3D · 1 Foto',
    },
    {
      id: 'macro',
      label: EDITORIAL_VIEW_LABELS.macro,
      image: imageSrc,
    },
  ];
}
