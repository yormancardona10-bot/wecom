import { formatCOP } from '../data/catalog';
import type {
  AiVideoModelId,
  Product,
  ProductDerivedView,
} from '../types/store';

export type { AiVideoModelId };

export type AiVideoGatewayId = 'fal' | 'replicate' | 'runway' | 'higgsfield';

export type RequiredSkuViewId = 'front' | 'left-34' | 'rear' | 'macro';

export interface AiVideoEngineSpec {
  id: AiVideoModelId;
  label: string;
  scenario: string;
  summary: string;
  defaultDurationSec: number;
  aspectRatio: '9:16' | '16:9' | '1:1';
  nativeAudio: boolean;
  cameraStyle: string;
}

export interface AiVideoGatewaySpec {
  id: AiVideoGatewayId;
  label: string;
  summary: string;
  endpointHint: string;
}

export const REQUIRED_SKU_VIEWS: RequiredSkuViewId[] = [
  'front',
  'left-34',
  'rear',
  'macro',
];

export const AI_VIDEO_MODELS: AiVideoEngineSpec[] = [
  {
    id: 'kling-3.0',
    label: 'Kling 3.0',
    scenario: 'Órbita 360°',
    summary:
      'Recorrido orbital continuo alrededor de la pieza con cámara cinematográfica estable.',
    defaultDurationSec: 5,
    aspectRatio: '9:16',
    nativeAudio: false,
    cameraStyle: 'órbita 360° continua con parallax suave',
  },
  {
    id: 'veo-3.1',
    label: 'Veo 3.1',
    scenario: 'Escena de Uso + Audio Nativo',
    summary:
      'Producto en escena de uso realista con audio nativo ambiente y voz en español.',
    defaultDurationSec: 8,
    aspectRatio: '9:16',
    nativeAudio: true,
    cameraStyle: 'plano medio de uso cotidiano con acercamiento final',
  },
  {
    id: 'seedance-2.0',
    label: 'Seedance 2.0',
    scenario: 'Anuncio Multi-Toma 9:16',
    summary:
      'Montaje publicitario vertical de varias tomas con ritmo de pauta social.',
    defaultDurationSec: 10,
    aspectRatio: '9:16',
    nativeAudio: false,
    cameraStyle: 'montaje multi-toma 9:16 con cortes rítmicos',
  },
];

export const AI_VIDEO_GATEWAYS: AiVideoGatewaySpec[] = [
  {
    id: 'fal',
    label: 'fal.ai',
    summary: 'Cola serverless para modelos generativos de video.',
    endpointHint: '/fal/image-to-video',
  },
  {
    id: 'replicate',
    label: 'Replicate',
    summary: 'Ejecución de predicciones versionadas por modelo.',
    endpointHint: '/replicate/predictions',
  },
  {
    id: 'runway',
    label: 'Runway',
    summary: 'API Gen-4 Image-to-Video con control de cámara.',
    endpointHint: '/runway/image-to-video',
  },
  {
    id: 'higgsfield',
    label: 'Higgsfield',
    summary: 'Movimientos de cámara cinematográficos para producto.',
    endpointHint: '/higgsfield/image-to-video',
  },
];

export interface SkuReferenceFrame {
  view: RequiredSkuViewId;
  label: string;
  image: string;
  mandatory: true;
  isFallback: boolean;
}

export interface AiVideoSkuFidelity {
  mandatoryImageToVideo: boolean;
  requiredViews: RequiredSkuViewId[];
  providedViews: RequiredSkuViewId[];
  missingViews: RequiredSkuViewId[];
  maxIdentityDrift: number;
}

export interface GenerateAiVideoRequest {
  product: Product;
  model?: AiVideoModelId;
  gateway?: AiVideoGatewayId;
  referenceViews?: ProductDerivedView[];
  gatewayUrl?: string;
  dryRun?: boolean;
  takeSeed?: number;
  signal?: AbortSignal;
}

export interface AiVideoGenerationResult {
  ok: boolean;
  mode: 'gateway' | 'simulation';
  model: AiVideoModelId;
  gateway: AiVideoGatewayId;
  videoUrl: string;
  posterUrl: string;
  mediaKind: 'video' | 'image-animatic';
  durationSec: number;
  aspectRatio: string;
  nativeAudio: boolean;
  prompt: string;
  shareUrl: string;
  referenceImages: Record<RequiredSkuViewId, string>;
  skuFidelity: AiVideoSkuFidelity;
  takeSeed: number;
  message: string;
}

const VIEW_LABELS: Record<RequiredSkuViewId, string> = {
  front: 'Frontal Estudio',
  'left-34': '3/4 Izquierdo',
  rear: 'Vista Posterior',
  macro: 'Detalle Macro',
};

export function getAiVideoModel(id: AiVideoModelId): AiVideoEngineSpec {
  return AI_VIDEO_MODELS.find((m) => m.id === id) ?? AI_VIDEO_MODELS[0];
}

export function getAiVideoGateway(id: AiVideoGatewayId): AiVideoGatewaySpec {
  return AI_VIDEO_GATEWAYS.find((g) => g.id === id) ?? AI_VIDEO_GATEWAYS[0];
}

export function resolveAiVideoGatewayUrl(explicitUrl?: string): string {
  if (explicitUrl?.trim()) return explicitUrl.trim();
  const envUrl =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | undefined> }).env
          ?.VITE_AI_VIDEO_GATEWAY_URL
      : undefined;
  return envUrl?.trim() ?? '';
}

export function isAiVideoSimulationMode(explicitUrl?: string): boolean {
  return resolveAiVideoGatewayUrl(explicitUrl) === '';
}

/**
 * Construye el paquete obligatorio Image-to-Video con las 4 vistas del SKU:
 * front, left-34, rear y macro. Si alguna vista no está materializada usa la
 * foto real principal como respaldo fiel para no inventar geometría.
 */
export function buildSkuReferenceBundle(
  product: Pick<Product, 'image' | 'galleryViews'>,
  referenceViews?: ProductDerivedView[]
): SkuReferenceFrame[] {
  const views = referenceViews?.length
    ? referenceViews
    : product.galleryViews ?? [];
  const baseImage = product.image;

  return REQUIRED_SKU_VIEWS.map((view) => {
    const match = views.find((v) => v.id === view && Boolean(v.image?.trim()));
    const image = match?.image?.trim() || baseImage;
    return {
      view,
      label: VIEW_LABELS[view],
      image,
      mandatory: true as const,
      isFallback: !match || match.image === baseImage,
    };
  });
}

export function toReferenceImageRecord(
  frames: SkuReferenceFrame[]
): Record<RequiredSkuViewId, string> {
  const record = {} as Record<RequiredSkuViewId, string>;
  for (const frame of frames) {
    record[frame.view] = frame.image;
  }
  return record;
}

export function evaluateSkuFidelity(
  frames: SkuReferenceFrame[]
): AiVideoSkuFidelity {
  const provided = frames
    .filter((f) => Boolean(f.image))
    .map((f) => f.view);
  const missing = REQUIRED_SKU_VIEWS.filter((v) => !provided.includes(v));
  return {
    mandatoryImageToVideo: true,
    requiredViews: [...REQUIRED_SKU_VIEWS],
    providedViews: provided,
    missingViews: missing,
    maxIdentityDrift: 0.04,
  };
}

export function buildAiVideoPrompt(
  model: AiVideoModelId,
  product: Pick<Product, 'name' | 'shortLabel' | 'price' | 'code' | 'description'>,
  frames: SkuReferenceFrame[]
): string {
  const spec = getAiVideoModel(model);
  const priceCop = `${formatCOP(product.price)} COP`;
  const viewList = frames.map((f) => `${f.view} (${f.label})`).join(', ');

  const base = [
    `Image-to-Video obligatorio para el SKU ${product.code} · ${product.shortLabel}.`,
    `Fidelidad estricta a las 4 referencias reales: ${viewList}.`,
    `Escenario: ${spec.scenario}. Cámara: ${spec.cameraStyle}. Formato ${spec.aspectRatio}, ${spec.defaultDurationSec}s.`,
    `Conservar silueta, proporciones, color, materiales, marca y acabados idénticos a las fotos de referencia.`,
    `Precio promocional en COP: ${product.price} (${priceCop}).`,
  ];

  if (model === 'kling-3.0') {
    base.push(
      'Trayectoria orbital de 360 grados sin morphing ni deformación del producto; iluminación de estudio coherente con la vista posterior y macro.',
    );
  } else if (model === 'veo-3.1') {
    base.push(
      'Escena de uso cotidiana realista con audio nativo: ambiente natural, foley sutil del producto y locución breve en español colombiano mencionando el precio en COP.',
    );
  } else {
    base.push(
      'Anuncio multi-toma 9:16: toma de producto, toma macro de detalle y toma de uso; transiciones limpias con estética editorial WECOM.',
    );
  }

  if (product.description?.trim()) {
    base.push(`Contexto de ficha: ${product.description.slice(0, 180)}`);
  }

  return base.join(' ');
}

export const AI_VIDEO_NEGATIVE_PROMPT =
  'No alterar silueta, color, logotipos, materiales ni precio; sin morphing, sin texto ilegible, sin deformar proporciones del SKU.';

export function buildAiVideoGatewayPayload(
  request: GenerateAiVideoRequest,
  frames: SkuReferenceFrame[],
  prompt: string
): Record<string, unknown> {
  const model = request.model ?? 'kling-3.0';
  const gateway = request.gateway ?? 'fal';
  const spec = getAiVideoModel(model);

  return {
    mode: 'image-to-video',
    engine: model,
    gateway,
    product: {
      id: request.product.id,
      code: request.product.code,
      name: request.product.name,
      priceCop: request.product.price,
      priceFormattedCop: `${formatCOP(request.product.price)} COP`,
      categoryId: request.product.categoryId,
    },
    referenceImages: toReferenceImageRecord(frames),
    referenceViews: frames.map((f) => ({
      view: f.view,
      label: f.label,
      mandatory: true,
      isFallback: f.isFallback,
    })),
    skuFidelity: evaluateSkuFidelity(frames),
    prompt,
    negativePrompt: AI_VIDEO_NEGATIVE_PROMPT,
    aspectRatio: spec.aspectRatio,
    durationSec: spec.defaultDurationSec,
    nativeAudio: spec.nativeAudio,
    takeSeed: request.takeSeed ?? 1,
  };
}

export function isPlayableVideoUrl(url?: string): boolean {
  if (!url) return false;
  const clean = url.trim();
  if (!clean) return false;
  if (clean.startsWith('blob:')) return true;
  if (clean.startsWith('data:video/')) return true;
  if (/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(clean)) return true;
  if (
    /^https?:\/\//i.test(clean) &&
    !/\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(clean)
  ) {
    return true;
  }
  return false;
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported !== 'function' ||
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return '';
}

function loadImageForCanvas(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer =
      typeof window !== 'undefined'
        ? window.setTimeout(() => resolve(null), 1200)
        : null;
    img.onload = () => {
      if (timer && typeof window !== 'undefined') window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (timer && typeof window !== 'undefined') window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Genera un animatic WebM local (sin red) con las vistas del SKU cuando el
 * navegador ofrece Canvas + MediaRecorder. Fuera de navegador devuelve un
 * animatic estático basado en el poster real del producto.
 */
async function buildOfflineSimulationMedia(
  frames: SkuReferenceFrame[],
  product: Product,
  model: AiVideoModelId,
  takeSeed: number
): Promise<{ url: string; mediaKind: 'video' | 'image-animatic' }> {
  const posterUrl = frames[0]?.image || product.image;
  const canRecord =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function';

  if (!canRecord) {
    return { url: posterUrl, mediaKind: 'image-animatic' };
  }

  const mimeType = pickSupportedRecorderMime();
  if (!mimeType) {
    return { url: posterUrl, mediaKind: 'image-animatic' };
  }

  try {
    const spec = getAiVideoModel(model);
    const isVertical = spec.aspectRatio === '9:16';
    const canvas = document.createElement('canvas');
    canvas.width = isVertical ? 540 : 720;
    canvas.height = isVertical ? 960 : 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { url: posterUrl, mediaKind: 'image-animatic' };

    const loaded = await Promise.all(
      frames.map((f) => loadImageForCanvas(f.image))
    );
    const stream = canvas.captureStream(24);
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: BlobPart[] = [];

    const blob = await new Promise<Blob | null>((resolve) => {
      let settled = false;
      const finish = (value: Blob | null) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        finish(chunks.length > 0 ? new Blob(chunks, { type: mimeType }) : null);
      };
      recorder.onerror = () => finish(null);

      const durationMs = 1300;
      const startAt = performance.now();

      const drawFrame = () => {
        const elapsed = performance.now() - startAt;
        const progress = Math.min(1, elapsed / durationMs);
        const viewFloat = progress * (frames.length - 1);
        const viewIdx = Math.min(
          frames.length - 1,
          Math.floor(viewFloat)
        );
        const img = loaded[viewIdx];

        ctx.fillStyle = '#1A1816';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, '#2B2623');
        grad.addColorStop(1, '#0F0E0D');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (img && (img.naturalWidth || img.width) > 0) {
          const zoom = 1.04 + progress * 0.08;
          const iw = img.naturalWidth || img.width;
          const ih = img.naturalHeight || img.height;
          const scale = Math.max(canvas.width / iw, canvas.height / ih) * zoom;
          const dw = iw * scale;
          const dh = ih * scale;
          const dx = (canvas.width - dw) / 2;
          const dy = (canvas.height - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
        }

        const veil = ctx.createLinearGradient(0, 0, 0, canvas.height);
        veil.addColorStop(0, 'rgba(26,24,22,0.28)');
        veil.addColorStop(0.65, 'rgba(26,24,22,0.05)');
        veil.addColorStop(1, 'rgba(26,24,22,0.82)');
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#F5F1E8';
        ctx.font = '700 26px Plus Jakarta Sans, sans-serif';
        ctx.fillText(spec.label, 32, 56);
        ctx.fillStyle = '#C49A45';
        ctx.font = '600 16px JetBrains Mono, monospace';
        ctx.fillText(`${spec.scenario} · TOMA #${takeSeed}`, 32, 84);
        ctx.fillStyle = '#F5F1E8';
        ctx.font = '700 24px Plus Jakarta Sans, sans-serif';
        ctx.fillText(product.shortLabel.slice(0, 30), 32, canvas.height - 74);
        ctx.fillStyle = '#C49A45';
        ctx.font = '700 22px JetBrains Mono, monospace';
        ctx.fillText(`${formatCOP(product.price)} COP`, 32, canvas.height - 38);

        if (elapsed < durationMs) {
          window.requestAnimationFrame(drawFrame);
        } else if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      recorder.start();
      window.requestAnimationFrame(drawFrame);
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
        window.setTimeout(() => finish(null), 600);
      }, 2200);
    });

    if (!blob || blob.size === 0) {
      return { url: posterUrl, mediaKind: 'image-animatic' };
    }
    return { url: URL.createObjectURL(blob), mediaKind: 'video' };
  } catch {
    return { url: posterUrl, mediaKind: 'image-animatic' };
  }
}

async function simulateAiVideo(
  request: GenerateAiVideoRequest,
  frames: SkuReferenceFrame[],
  model: AiVideoModelId,
  gateway: AiVideoGatewayId,
  prompt: string,
  takeSeed: number,
  ok: boolean,
  message: string
): Promise<AiVideoGenerationResult> {
  const spec = getAiVideoModel(model);
  const media = await buildOfflineSimulationMedia(
    frames,
    request.product,
    model,
    takeSeed
  );
  const refs = toReferenceImageRecord(frames);

  return {
    ok,
    mode: 'simulation',
    model,
    gateway,
    videoUrl: media.url,
    posterUrl: frames[0]?.image || request.product.image,
    mediaKind: media.mediaKind,
    durationSec: spec.defaultDurationSec,
    aspectRatio: spec.aspectRatio,
    nativeAudio: spec.nativeAudio,
    prompt,
    shareUrl: `https://yormancardona10-bot.github.io/wecom/?sku=${encodeURIComponent(
      request.product.id
    )}`,
    referenceImages: refs,
    skuFidelity: evaluateSkuFidelity(frames),
    takeSeed,
    message,
  };
}

/**
 * Router Multi-Modelo Image-to-Video.
 * - Usa `VITE_AI_VIDEO_GATEWAY_URL` (o `gatewayUrl`) cuando está configurado.
 * - Sin gateway activa simulación local 100% offline con las 4 vistas del SKU.
 */
export async function generateAiVideo(
  request: GenerateAiVideoRequest
): Promise<AiVideoGenerationResult> {
  const model: AiVideoModelId = request.model ?? 'kling-3.0';
  const gateway: AiVideoGatewayId = request.gateway ?? 'fal';
  const takeSeed = request.takeSeed ?? 1;
  const frames = buildSkuReferenceBundle(request.product, request.referenceViews);
  const prompt = buildAiVideoPrompt(model, request.product, frames);
  const gatewayUrl = resolveAiVideoGatewayUrl(request.gatewayUrl);
  const useSimulation = request.dryRun === true || !gatewayUrl;

  if (useSimulation) {
    const spec = getAiVideoModel(model);
    return simulateAiVideo(
      request,
      frames,
      model,
      gateway,
      prompt,
      takeSeed,
      true,
      `Simulación local offline · ${spec.label} (${spec.scenario}) con 4 vistas fieles del SKU.`
    );
  }

  try {
    const payload = buildAiVideoGatewayPayload(request, frames, prompt);
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }

    const contentType = res.headers.get('content-type') ?? '';
    let videoUrl = '';
    if (contentType.includes('application/json')) {
      const json = (await res.json()) as {
        videoUrl?: string;
        url?: string;
        outputUrl?: string;
        videoBase64?: string;
      };
      if (json.videoBase64) {
        const clean = json.videoBase64.replace(/^data:[^;]+;base64,/, '');
        videoUrl = `data:video/mp4;base64,${clean}`;
      } else {
        videoUrl = json.videoUrl || json.url || json.outputUrl || '';
      }
    } else if (contentType.includes('video/')) {
      const blob = await res.blob();
      videoUrl = URL.createObjectURL(blob);
    }

    if (!videoUrl) {
      throw new Error('INVALID_GATEWAY_PAYLOAD');
    }

    const spec = getAiVideoModel(model);
    return {
      ok: true,
      mode: 'gateway',
      model,
      gateway,
      videoUrl,
      posterUrl: frames[0]?.image || request.product.image,
      mediaKind: 'video',
      durationSec: spec.defaultDurationSec,
      aspectRatio: spec.aspectRatio,
      nativeAudio: spec.nativeAudio,
      prompt,
      shareUrl: `https://yormancardona10-bot.github.io/wecom/?sku=${encodeURIComponent(
        request.product.id
      )}`,
      referenceImages: toReferenceImageRecord(frames),
      skuFidelity: evaluateSkuFidelity(frames),
      takeSeed,
      message: `Toma generada vía ${getAiVideoGateway(gateway).label} con ${spec.label}.`,
    };
  } catch {
    return simulateAiVideo(
      request,
      frames,
      model,
      gateway,
      prompt,
      takeSeed,
      false,
      'Gateway de video no disponible; se activó simulación local offline con las 4 vistas del SKU.'
    );
  }
}
