/**
 * Ticket B — Motor de recoloreado de variantes de producto.
 *
 * Segmenta el sujeto frente al fondo claro del estudio (muestreo del borde +
 * distancia de color con pluma de antialiasing), desplaza matiz y saturación
 * hacia `targetColorHex` en espacio HSL por el camino angular más corto y
 * preserva intacta la luminosidad (L) original de cada píxel para mantener
 * pliegues, sombras y brillos fotorrealistas.
 *
 * Devuelve `baseImageUrl` sin procesar cuando no hay Canvas 2D, cuando la
 * imagen falla por CORS (error de carga o SecurityError al leer píxeles) o
 * ante cualquier error inesperado. Nunca lanza excepciones.
 */

type Rgb = [number, number, number];

const IMAGE_LOAD_TIMEOUT_MS = 5000;
const CACHE_MAX_ENTRIES = 128;
const BG_SAMPLE_INSET = 2;
const BG_FEATHER_LOW = 18;
const BG_FEATHER_HIGH = 54;
const LIGHT_BG_MIN_LUMA = 140;
const BG_ACHROM_MAX_CHROMA = 12;
const BG_ACHROM_MIN_LUMA = 228;
const EXPORT_QUALITY = 0.92;

/**
 * Caché en memoria de resultados: clave `urlBase::#HEX_NORMALIZADO`
 * (deduplica shorthand `#f00` ≡ `#FF0000`) → promesa ya resuelta.
 * Guardar la promesa deduplica también llamadas concurrentes en vuelo.
 */
const variantRecolorCache = new Map<string, Promise<string>>();

function canUseCanvas2D(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext && canvas.getContext('2d'));
  } catch {
    return false;
  }
}

/** Parsea un hex 3/6 dígitos con o sin `#`. Devuelve `null` si es inválido. */
function parseTargetHex(hex: string): Rgb | null {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return null;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function normalizeHexKey(hex: string): string {
  const parsed = parseTargetHex(hex);
  if (!parsed) return hex.trim().toUpperCase();
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(parsed[0])}${toHex(parsed[1])}${toHex(parsed[2])}`.toUpperCase();
}

/** RGB → HSL: h en grados [0,360), s y l en [0,1]. */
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
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) * 60;
  } else {
    h = ((rn - gn) / d + 4) * 60;
  }
  return [h, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    // Petición CORS explícita: sin ella el canvas quedaría tintado y
    // getImageData lanzaría SecurityError.
    img.crossOrigin = 'anonymous';
    let settled = false;
    let timer = 0;
    const finish = (value: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      if (timer) window.clearTimeout(timer);
      resolve(value);
    };
    timer = window.setTimeout(() => finish(null), IMAGE_LOAD_TIMEOUT_MS);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Estima el color de fondo claro del estudio con la mediana por canal de
 * muestras del borde (robusta frente a sombras o producto que toca un borde).
 */
function estimateBackgroundColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): Rgb | null {
  if (width < 6 || height < 6) return null;
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const step = Math.max(1, Math.floor(Math.max(width, height) / 96));
  const maxX = width - 1 - BG_SAMPLE_INSET;
  const maxY = height - 1 - BG_SAMPLE_INSET;

  const push = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 10) return;
    rs.push(data[idx]);
    gs.push(data[idx + 1]);
    bs.push(data[idx + 2]);
  };

  for (let x = BG_SAMPLE_INSET; x <= maxX; x += step) {
    push(x, BG_SAMPLE_INSET);
    push(x, maxY);
  }
  for (let y = BG_SAMPLE_INSET; y <= maxY; y += step) {
    push(BG_SAMPLE_INSET, y);
    push(maxX, y);
  }

  if (rs.length < 4) return null;
  return [median(rs), median(gs), median(bs)];
}

/**
 * Aplica el recoloreado HSL sobre los píxeles del sujeto segmentado.
 * Devuelve `true` si la imagen tiene transparencia (para elegir formato de
 * exportación sin destruir el alfa).
 */
function applyVariantRecolor(imageData: ImageData, target: Rgb): boolean {
  const { data, width, height } = imageData;
  const bg = estimateBackgroundColor(data, width, height);
  const hasBg = bg !== null;
  const bgR = hasBg ? bg[0] : 0;
  const bgG = hasBg ? bg[1] : 0;
  const bgB = hasBg ? bg[2] : 0;
  const bgLuma = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
  const isLightBg = bgLuma >= LIGHT_BG_MIN_LUMA;

  // Matiz y saturación destino en HSL. La L destino se ignora a propósito:
  // la luminosidad que manda es la original de cada píxel del producto.
  const [targetH, targetS] = rgbToHsl(target[0], target[1], target[2]);

  let hasAlpha = false;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 255) hasAlpha = true;
    if (alpha === 0) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // --- Segmentación sujeto vs. fondo claro -------------------------------
    let weight = 1;
    if (hasBg) {
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= BG_FEATHER_LOW) continue;
      weight =
        dist >= BG_FEATHER_HIGH
          ? 1
          : (dist - BG_FEATHER_LOW) / (BG_FEATHER_HIGH - BG_FEATHER_LOW);

      if (isLightBg) {
        const maxCh = Math.max(r, g, b);
        const minCh = Math.min(r, g, b);
        const chroma = maxCh - minCh;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        // Barrido blanco / brillo especular del fondo: no se recolorea.
        if (chroma <= BG_ACHROM_MAX_CHROMA && luma >= BG_ACHROM_MIN_LUMA) {
          continue;
        }
      }
    }

    // --- RGB → HSL del píxel original -------------------------------------
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const maxC = Math.max(rn, gn, bn);
    const minC = Math.min(rn, gn, bn);
    const l0 = (maxC + minC) / 2;
    const delta = maxC - minC;
    let s0 = 0;
    let h0 = 0;
    if (delta > 0) {
      s0 = l0 > 0.5 ? delta / (2 - maxC - minC) : delta / (maxC + minC);
      if (maxC === rn) {
        h0 = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
      } else if (maxC === gn) {
        h0 = ((bn - rn) / delta + 2) * 60;
      } else {
        h0 = ((rn - gn) / delta + 4) * 60;
      }
    }

    // --- Desplazamiento hacia el destino (L intacta) -----------------------
    // Matiz por el camino angular más corto; saturación lineal hacia target.
    const hueShift = ((((targetH - h0) % 360) + 540) % 360) - 180;
    const hNew = (((h0 + hueShift * weight) % 360) + 360) % 360;
    const sNew = Math.min(1, Math.max(0, s0 + (targetS - s0) * weight));
    const lNew = l0;

    // --- HSL → RGB ---------------------------------------------------------
    let nr: number;
    let ng: number;
    let nb: number;
    if (sNew === 0) {
      nr = lNew * 255;
      ng = lNew * 255;
      nb = lNew * 255;
    } else {
      const q = lNew < 0.5 ? lNew * (1 + sNew) : lNew + sNew - lNew * sNew;
      const p = 2 * lNew - q;
      const hn = hNew / 360;
      nr = hueToRgb(p, q, (hn + 1 / 3) % 1) * 255;
      ng = hueToRgb(p, q, hn) * 255;
      nb = hueToRgb(p, q, (hn + 2 / 3) % 1) * 255;
    }

    data[i] = Math.round(nr);
    data[i + 1] = Math.round(ng);
    data[i + 2] = Math.round(nb);
  }

  return hasAlpha;
}

function exportVariantCanvas(canvas: HTMLCanvasElement, hasAlpha: boolean): string {
  try {
    const webp = canvas.toDataURL('image/webp', EXPORT_QUALITY);
    if (webp.startsWith('data:image/webp')) return webp;
    if (hasAlpha) {
      const png = canvas.toDataURL('image/png');
      if (png.startsWith('data:image/png')) return png;
    }
    const jpeg = canvas.toDataURL('image/jpeg', EXPORT_QUALITY);
    if (jpeg.startsWith('data:image/jpeg')) return jpeg;
    return '';
  } catch {
    return '';
  }
}

async function renderProductVariantRecolor(
  baseImageUrl: string,
  target: Rgb
): Promise<string> {
  if (!canUseCanvas2D()) return baseImageUrl;

  try {
    const img = await loadHtmlImage(baseImageUrl);
    if (!img) return baseImageUrl;

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return baseImageUrl;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return baseImageUrl;

    ctx.drawImage(img, 0, 0, width, height);

    // Lanza SecurityError si el canvas quedó tintado por CORS.
    const imageData = ctx.getImageData(0, 0, width, height);
    const hasAlpha = applyVariantRecolor(imageData, target);
    ctx.putImageData(imageData, 0, 0);

    return exportVariantCanvas(canvas, hasAlpha) || baseImageUrl;
  } catch {
    return baseImageUrl;
  }
}

/**
 * Recolorea la variante `baseImageUrl` hacia `targetColorHex`:
 * segmenta el sujeto frente al fondo claro, desplaza matiz y saturación en
 * HSL y conserva la luminosidad original (pliegues, sombras y brillos).
 *
 * Resultados cacheados en memoria por `urlBase::#HEX`.
 * Devuelve `baseImageUrl` si no hay Canvas 2D o falla CORS.
 */
export async function recolorProductVariant(
  baseImageUrl: string,
  targetColorHex: string
): Promise<string> {
  if (!baseImageUrl) return baseImageUrl;
  const target = parseTargetHex(targetColorHex);
  if (!target) return baseImageUrl;

  const cacheKey = `${baseImageUrl}::${normalizeHexKey(targetColorHex)}`;
  const cached = variantRecolorCache.get(cacheKey);
  if (cached) return cached;

  const task = renderProductVariantRecolor(baseImageUrl, target);
  variantRecolorCache.set(cacheKey, task);

  // Evicción FIFO simple para acotar el uso de memoria de la caché.
  while (variantRecolorCache.size > CACHE_MAX_ENTRIES) {
    const oldest = variantRecolorCache.keys().next().value;
    if (oldest === undefined) break;
    variantRecolorCache.delete(oldest);
  }

  return task;
}
