/**
 * WECOM · Veloza — Adapter de staging de producto con IA.
 *
 * Diseño:
 * - Gateway **opcional** `VITE_AI_STAGING_GATEWAY_URL`. Sin esa variable (o si
 *   el gateway falla) el adapter entra en **modo local inmediato**: composición
 *   en Canvas 2D dentro del propio cliente, 100% offline y **sin API keys**.
 * - Escenas soportadas: `studio-relight`, `lifestyle-in-use`, `model-tryon`
 *   y `color-variant`.
 * - `requestAiProductStaging()` **nunca lanza**: siempre resuelve
 *   `{ imageUrl, mode: 'gateway' | 'local', scene }`.
 *
 * El cliente solo transporta la imagen de origen y los metadatos públicos
 * (categoría y nombre). Las claves, si existen, viven en el gateway.
 */

export type AiProductStagingScene =
  | 'studio-relight'
  | 'lifestyle-in-use'
  | 'model-tryon'
  | 'color-variant';

export type AiProductStagingMode = 'gateway' | 'local';

export interface AiProductStagingRequest {
  /** Foto de origen (data URL o URL http(s)). */
  imageUrl: string;
  scene: AiProductStagingScene;
  /** `CategoryId` de WECOM (se envía tal cual como string). */
  categoryId: string;
  productName: string;
  /** Override opcional del endpoint; tiene prioridad sobre el env. */
  gatewayUrl?: string;
  signal?: AbortSignal;
}

export interface AiProductStagingResult {
  imageUrl: string;
  mode: AiProductStagingMode;
  scene: AiProductStagingScene;
}

export const AI_PRODUCT_STAGING_SCENES: readonly AiProductStagingScene[] = [
  'studio-relight',
  'lifestyle-in-use',
  'model-tryon',
  'color-variant',
];

export const AI_PRODUCT_STAGING_SCENE_LABELS: Record<
  AiProductStagingScene,
  string
> = {
  'studio-relight': 'Relight de estudio',
  'lifestyle-in-use': 'Ambientar en escena real',
  'model-tryon': 'Prueba en modelo',
  'color-variant': 'Variante de color',
};

const IMAGE_LOAD_TIMEOUT_MS = 4000;
const STAGING_CANVAS_SIZE = 1024;
const STAGING_CACHE_MAX_ENTRIES = 32;
const EXPORT_QUALITY = 0.92;

/** `urlBase::scene::categoryId` → data URL ya ambientada. */
const stagingCache = new Map<string, string>();

interface ScenePalette {
  top: string;
  bottom: string;
  floor: string;
  glow: string;
}

const SCENE_PALETTES: Record<AiProductStagingScene, ScenePalette> = {
  'studio-relight': {
    top: '#FBF9F4',
    bottom: '#DDD6C9',
    floor: '#CFC7B8',
    glow: 'rgba(255,255,255,0.92)',
  },
  'lifestyle-in-use': {
    top: '#EFE4D4',
    bottom: '#C4AF95',
    floor: '#93806A',
    glow: 'rgba(255,238,208,0.85)',
  },
  'model-tryon': {
    top: '#F2F3F4',
    bottom: '#CBD0D6',
    floor: '#B7BDC4',
    glow: 'rgba(255,255,255,0.95)',
  },
  'color-variant': {
    top: '#F6F2EA',
    bottom: '#DCD4C6',
    floor: '#C9C0B1',
    glow: 'rgba(255,255,255,0.8)',
  },
};

/** Acento estable por categoría (misma categoría → misma paleta). */
const CATEGORY_ACCENTS = [
  '#C84B28',
  '#045743',
  '#C49A45',
  '#7C3AED',
  '#0EA5E9',
  '#DB2777',
  '#65A30D',
  '#B45309',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function accentFromCategoryId(categoryId: string): string {
  const seed = (categoryId || 'wecom').trim().toLowerCase();
  return CATEGORY_ACCENTS[hashString(seed) % CATEGORY_ACCENTS.length];
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toRgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function mixHex(from: string, to: string, ratio: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  if (!a || !b) return from;
  const t = Math.min(1, Math.max(0, ratio));
  const mix = (x: number, y: number) => Math.round(x + (y - x) * t);
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(mix(a[0], b[0]))}${hex(mix(a[1], b[1]))}${hex(
    mix(a[2], b[2])
  )}`;
}

function floorRgba(floorHex: string, alpha: number): string {
  const rgb = parseHex(floorHex);
  return rgb ? toRgba(rgb, alpha) : `rgba(147,128,106,${alpha})`;
}

/**
 * Resuelve el gateway opcional: `gatewayUrl` explícito →
 * `import.meta.env.VITE_AI_STAGING_GATEWAY_URL` → `''` (modo local).
 */
export function resolveAiProductStagingGatewayUrl(explicitUrl?: string): string {
  const explicit = typeof explicitUrl === 'string' ? explicitUrl.trim() : '';
  if (explicit) return explicit;
  try {
    const value: unknown = import.meta.env.VITE_AI_STAGING_GATEWAY_URL;
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    return '';
  }
}

/** Sin gateway configurado → el cliente trabaja en modo local inmediato. */
export function isAiProductStagingLocalMode(explicitUrl?: string): boolean {
  return resolveAiProductStagingGatewayUrl(explicitUrl) === '';
}

function canUseCanvas2D(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext && canvas.getContext('2d'));
  } catch {
    return false;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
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

function blobToDataUrl(blob: Blob): Promise<string | null> {
  if (typeof FileReader === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

function exportStagingCanvas(canvas: HTMLCanvasElement): string {
  try {
    const jpeg = canvas.toDataURL('image/jpeg', EXPORT_QUALITY);
    if (jpeg.startsWith('data:image/jpeg')) return jpeg;
    const png = canvas.toDataURL('image/png');
    return png.startsWith('data:image/png') ? png : '';
  } catch {
    // Canvas tintado por CORS (`SecurityError`) o serialización no soportada.
    return '';
  }
}

/** Fondo editorial por escena: pared + luz ambiente + suelo. */
function drawSceneBackdrop(
  ctx: CanvasRenderingContext2D,
  size: number,
  scene: AiProductStagingScene,
  accent: string
): void {
  const palette = SCENE_PALETTES[scene];
  const top =
    scene === 'color-variant' ? mixHex(palette.top, accent, 0.16) : palette.top;
  const bottom =
    scene === 'color-variant'
      ? mixHex(palette.bottom, accent, 0.3)
      : palette.bottom;

  const wall = ctx.createLinearGradient(0, 0, 0, size);
  wall.addColorStop(0, top);
  wall.addColorStop(1, bottom);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, size, size);

  // Luz principal (key light) desplazada a la izquierda.
  const key = ctx.createRadialGradient(
    size * 0.3,
    size * 0.24,
    8,
    size * 0.3,
    size * 0.24,
    size * 0.74
  );
  key.addColorStop(0, palette.glow);
  key.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, size, size);

  if (scene === 'studio-relight') {
    // Relleno lateral derecho para separar la pieza del fondo.
    const fill = ctx.createRadialGradient(
      size * 0.84,
      size * 0.38,
      6,
      size * 0.84,
      size * 0.38,
      size * 0.56
    );
    fill.addColorStop(0, 'rgba(255,255,255,0.55)');
    fill.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
  }

  if (scene === 'lifestyle-in-use') {
    // Ventana cálida simulada detrás del producto.
    const windowLight = ctx.createRadialGradient(
      size * 0.72,
      size * 0.3,
      4,
      size * 0.72,
      size * 0.3,
      size * 0.42
    );
    windowLight.addColorStop(0, 'rgba(255,246,224,0.75)');
    windowLight.addColorStop(1, 'rgba(255,246,224,0)');
    ctx.fillStyle = windowLight;
    ctx.fillRect(0, 0, size, size);
  }

  if (scene === 'color-variant') {
    // Franjas diagonales con el acento de la categoría.
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = accent;
    for (let i = -2; i < 7; i++) {
      const x = i * (size / 4);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + size * 0.16, 0);
      ctx.lineTo(x + size * 0.16 + size, size);
      ctx.lineTo(x + size, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  if (scene === 'model-tryon') {
    // Silueta de busto muy tenue detrás del producto.
    ctx.save();
    ctx.fillStyle = 'rgba(26,24,22,0.07)';
    ctx.beginPath();
    ctx.moveTo(size * 0.16, size);
    ctx.bezierCurveTo(
      size * 0.19,
      size * 0.62,
      size * 0.34,
      size * 0.44,
      size * 0.5,
      size * 0.44
    );
    ctx.bezierCurveTo(
      size * 0.66,
      size * 0.44,
      size * 0.81,
      size * 0.62,
      size * 0.84,
      size
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Suelo continuo con horizonte suave.
  const floorY = size * 0.68;
  const floor = ctx.createLinearGradient(0, floorY, 0, size);
  floor.addColorStop(0, floorRgba(palette.floor, 0));
  floor.addColorStop(0.3, floorRgba(palette.floor, 0.5));
  floor.addColorStop(1, floorRgba(palette.floor, 0.92));
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, size, size - floorY);

  ctx.strokeStyle = floorRgba(palette.floor, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(size, floorY);
  ctx.stroke();
}

function drawProduct(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number
): boolean {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return false;

  const maxBox = size * 0.6;
  const scale = Math.min(maxBox / iw, maxBox / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (size - dw) / 2;
  const dy = size * 0.5 - dh / 2 - size * 0.05;
  const contactY = dy + dh;

  // Sombra de contacto elíptica bajo la pieza.
  ctx.save();
  ctx.translate(size / 2, contactY);
  ctx.scale(1, 0.24);
  ctx.translate(-size / 2, -contactY);
  const shadow = ctx.createRadialGradient(
    size / 2,
    contactY,
    2,
    size / 2,
    contactY,
    dw * 0.58
  );
  shadow.addColorStop(0, 'rgba(0,0,0,0.36)');
  shadow.addColorStop(0.55, 'rgba(0,0,0,0.15)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(size / 2, contactY, dw * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.drawImage(img, dx, dy, dw, dh);
  return true;
}

function drawVignette(ctx: CanvasRenderingContext2D, size: number): void {
  const vignette = ctx.createRadialGradient(
    size / 2,
    size * 0.46,
    size * 0.3,
    size / 2,
    size * 0.5,
    size * 0.8
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, size, size);
}

/**
 * Compone la escena localmente en Canvas 2D. Devuelve `imageUrl` sin tocar
 * cuando no hay Canvas 2D, la imagen no carga o el navegador bloquea la
 * serialización (CORS). Nunca lanza excepciones.
 */
async function composeLocalStagingImage(
  imageUrl: string,
  scene: AiProductStagingScene,
  categoryId: string
): Promise<string> {
  if (!imageUrl) return imageUrl;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return imageUrl;
  }
  if (!canUseCanvas2D()) return imageUrl;

  const cacheKey = `${imageUrl}::${scene}::${categoryId}`;
  const cached = stagingCache.get(cacheKey);
  if (cached) return cached;

  try {
    const img = await loadHtmlImage(imageUrl);
    if (!img) return imageUrl;

    const canvas = document.createElement('canvas');
    canvas.width = STAGING_CANVAS_SIZE;
    canvas.height = STAGING_CANVAS_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return imageUrl;

    const accent = accentFromCategoryId(categoryId);
    drawSceneBackdrop(ctx, STAGING_CANVAS_SIZE, scene, accent);

    if (!drawProduct(ctx, img, STAGING_CANVAS_SIZE)) return imageUrl;
    drawVignette(ctx, STAGING_CANVAS_SIZE);

    const staged = exportStagingCanvas(canvas);
    if (!staged) return imageUrl;

    stagingCache.set(cacheKey, staged);
    while (stagingCache.size > STAGING_CACHE_MAX_ENTRIES) {
      const oldest = stagingCache.keys().next().value;
      if (oldest === undefined) break;
      stagingCache.delete(oldest);
    }
    return staged;
  } catch {
    return imageUrl;
  }
}

function pickGatewayImageUrl(json: Record<string, unknown>): string {
  const base64 = json.imageBase64 ?? json.stagedImageBase64;
  if (typeof base64 === 'string' && base64.trim()) {
    const clean = base64.trim().replace(/^data:[^;]+;base64,/, '');
    return `data:image/png;base64,${clean}`;
  }
  const candidates = [
    json.imageUrl,
    json.image,
    json.stagedImageUrl,
    json.outputUrl,
    json.url,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

/**
 * POST al gateway opcional. Devuelve `null` ante cualquier fallo para que el
 * llamador caiga a modo local sin romper la experiencia.
 */
async function requestGatewayStaging(
  request: AiProductStagingRequest & { imageUrl: string },
  gatewayUrl: string
): Promise<string | null> {
  try {
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify({
        scene: request.scene,
        image: request.imageUrl,
        imageUrl: request.imageUrl,
        categoryId: request.categoryId,
        productName: request.productName,
        source: 'wecom-veloza-seller-publish',
      }),
    });

    if (!res || !res.ok) return null;

    const contentType =
      (typeof res.headers?.get === 'function'
        ? res.headers.get('content-type')
        : null) ?? '';

    if (contentType.includes('application/json')) {
      const json = (await res.json()) as Record<string, unknown>;
      return pickGatewayImageUrl(json) || null;
    }

    if (contentType.startsWith('image/')) {
      const blob = await res.blob();
      return blob ? await blobToDataUrl(blob) : null;
    }

    // Sin content-type utilizable: se intenta JSON como último recurso.
    const json = (await res.json()) as Record<string, unknown>;
    return pickGatewayImageUrl(json) || null;
  } catch {
    return null;
  }
}

/**
 * Staging de producto con IA.
 *
 * - Con `VITE_AI_STAGING_GATEWAY_URL` (o `gatewayUrl`): `mode: 'gateway'`.
 * - Sin gateway, o si el gateway falla: `mode: 'local'` de forma inmediata,
 *   componiendo la escena en cliente sin API keys.
 */
export async function requestAiProductStaging(
  request: AiProductStagingRequest
): Promise<AiProductStagingResult> {
  const scene = request.scene;
  const imageUrl =
    typeof request.imageUrl === 'string' ? request.imageUrl.trim() : '';
  const categoryId =
    typeof request.categoryId === 'string' ? request.categoryId.trim() : '';
  const gatewayUrl = resolveAiProductStagingGatewayUrl(request.gatewayUrl);

  if (imageUrl && gatewayUrl) {
    const gatewayImage = await requestGatewayStaging(
      { ...request, imageUrl, categoryId },
      gatewayUrl
    );
    if (gatewayImage) {
      return { imageUrl: gatewayImage, mode: 'gateway', scene };
    }
  }

  const localImage = imageUrl
    ? await composeLocalStagingImage(imageUrl, scene, categoryId)
    : imageUrl;

  return { imageUrl: localImage, mode: 'local', scene };
}
