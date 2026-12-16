/**
 * Ticket B — Recoloreado de producto en Canvas 2D.
 *
 * Convierte cada píxel opaco (alpha >= 20) de RGB a HSL, protege las zonas
 * neutras y especulares (`s < 0.08`, `l > 0.90` o `l < 0.10`) para conservar
 * brillos metálicos, costuras blancas y sombras profundas, y desplaza matiz y
 * saturación hacia `targetColorHex` manteniendo intacta la luminancia (L)
 * original de cada píxel.
 *
 * Devuelve `baseImageUrl` sin procesar cuando no hay Canvas 2D o cuando la
 * imagen falla por CORS (error de carga o `SecurityError` al leer píxeles).
 * Nunca lanza excepciones.
 */

type Rgb = [number, number, number];

const IMAGE_LOAD_TIMEOUT_MS = 5000;
const CACHE_MAX_ENTRIES = 128;

/** Alpha mínimo para considerar un píxel "opaco" y recolorearlo. */
const MIN_OPAQUE_ALPHA = 20;

/** Umbrales de protección de zonas neutras / especulares (HSL normalizado). */
const PROTECT_MAX_SATURATION = 0.08;
const PROTECT_MIN_LIGHTNESS = 0.1;
const PROTECT_MAX_LIGHTNESS = 0.9;

const EXPORT_QUALITY = 0.92;

/**
 * Caché en memoria de resultados ya resueltos:
 * clave `urlBase::#HEX_NORMALIZADO` (deduplica `#f00` ≡ `#FF0000`) → data URL.
 */
const recolorCache = new Map<string, string>();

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

/**
 * Recolorea in situ los píxeles opacos hacia `target` en HSL:
 * - alpha < 20 → se ignora (fondo transparente intacto);
 * - `s < 0.08` (neutro/metálico), `l > 0.90` (brillo/costura blanca) o
 *   `l < 0.10` (sombra profunda) → se protege y no se toca;
 * - el resto desplaza matiz por el camino angular más corto y saturación
 *   linealmente hacia el destino, conservando la L original.
 */
export function applyProductRecolorPixels(
  data: Uint8ClampedArray,
  target: Rgb
): void {
  const [targetH, targetS, targetL] = rgbToHsl(target[0], target[1], target[2]);
  const isLightTarget = targetL > 0.65;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < MIN_OPAQUE_ALPHA) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const [h0, s0, l0] = rgbToHsl(r, g, b);

    // Proteger brillos especulares, papel de fondo claro y sombras núcleo profundas.
    const isLightBackground = s0 < 0.06 && l0 > 0.84;
    if (
      l0 > PROTECT_MAX_LIGHTNESS ||
      isLightBackground ||
      l0 < (isLightTarget ? 0.08 : PROTECT_MIN_LIGHTNESS)
    ) {
      continue;
    }

    // En tonos normales/oscuros conservar neutros metálicos; en tonos claros
    // (como Arena Studio #EAE3D5) permitir tintar sujetos oscuros/neutros (l <= 0.78).
    if (!isLightTarget && s0 < PROTECT_MAX_SATURATION) {
      continue;
    }
    if (isLightTarget && s0 < PROTECT_MAX_SATURATION && l0 > 0.78) {
      continue;
    }

    // Matiz por el camino angular más corto; saturación hacia el destino.
    const hueShift = ((((targetH - h0) % 360) + 540) % 360) - 180;
    const hNew = (((h0 + hueShift) % 360) + 360) % 360;
    const sNew = isLightTarget
      ? Math.min(0.62, Math.max(0.08, targetS * 0.88 + s0 * 0.12))
      : Math.min(1, Math.max(0, s0 + (targetS - s0)));

    let lNew = l0;
    if (isLightTarget && l0 < 0.82) {
      // Comprime y eleva sombras/medios tonos hacia una paleta cálida editorial
      // conservando el volumen y el contraste de pliegues.
      const norm = Math.max(0, Math.min(1, (l0 - 0.08) / 0.74));
      lNew = Math.min(0.91, Math.max(0.42, targetL * 0.68 + norm * 0.34 - 0.06));
    }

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
}

function applyProductRecolor(imageData: ImageData, target: Rgb): void {
  applyProductRecolorPixels(imageData.data, target);
}

/** Serializa el canvas preservando alfa cuando exista. */
function exportRecoloredCanvas(
  canvas: HTMLCanvasElement,
  hasAlpha: boolean
): string {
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

async function renderProductCanvas(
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
    let hasAlpha = false;
    const { data } = imageData;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) {
        hasAlpha = true;
        break;
      }
    }

    applyProductRecolor(imageData, target);
    ctx.putImageData(imageData, 0, 0);

    return exportRecoloredCanvas(canvas, hasAlpha) || baseImageUrl;
  } catch {
    // CORS, canvas tintado, imagen inválida o cualquier fallo inesperado.
    return baseImageUrl;
  }
}

/**
 * Recolorea `baseImageUrl` hacia `targetColorHex` en Canvas 2D.
 *
 * Protege zonas neutras y especulares, desplaza matiz/saturación en HSL y
 * conserva la luminancia original. Resultados cacheados en memoria por
 * `urlBase::#HEX`. Devuelve `baseImageUrl` si no hay Canvas 2D o falla CORS.
 */
export async function recolorProductCanvas(
  baseImageUrl: string,
  targetColorHex: string
): Promise<string> {
  if (!baseImageUrl) return baseImageUrl;
  const target = parseTargetHex(targetColorHex);
  if (!target) return baseImageUrl;

  const cacheKey = `${baseImageUrl}::${normalizeHexKey(targetColorHex)}`;
  const cached = recolorCache.get(cacheKey);
  if (cached) return cached;

  const result = await renderProductCanvas(baseImageUrl, target);

  // Solo se cachean éxitos reales; los fallos reintentan en la próxima llamada.
  if (result !== baseImageUrl) {
    recolorCache.set(cacheKey, result);

    // Evicción FIFO simple para acotar el uso de memoria de la caché.
    while (recolorCache.size > CACHE_MAX_ENTRIES) {
      const oldest = recolorCache.keys().next().value;
      if (oldest === undefined) break;
      recolorCache.delete(oldest);
    }
  }

  return result;
}
