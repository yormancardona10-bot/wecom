import type { ImageFeatureExtractionPipeline } from '@huggingface/transformers';
import { resolveCatalogImageUrl } from '../utils/visualSearchUrl';

export interface CatalogVisualItem {
  id: string;
  imageUrl: string;
  categoryId: string;
}

export interface VisualSearchRequest {
  type: 'SEARCH_BY_IMAGE';
  imageBlob: Blob;
  catalog: CatalogVisualItem[];
  origin: string;
}

export interface VisualSearchMatch {
  productId: string;
  similarityPct: number;
}

export type VisualSearchResponse =
  | {
      type: 'PROGRESS';
      progress: number;
      stage: string;
      backend: 'webgpu' | 'wasm' | 'heuristic';
    }
  | {
      type: 'RESULTS';
      matches: VisualSearchMatch[];
      backend: 'webgpu' | 'wasm' | 'heuristic';
    }
  | {
      type: 'ERROR';
      message: string;
    };

const MODEL_ID = 'Xenova/clip-vit-base-patch32';
let transformersModulePromise: Promise<typeof import('@huggingface/transformers')> | null =
  null;
let extractorPromise: Promise<{
  extractor: ImageFeatureExtractionPipeline;
  backend: 'webgpu' | 'wasm';
}> | null = null;
const cachedEmbeddings = new Map<string, number[]>();

function loadTransformers() {
  if (!transformersModulePromise) {
    transformersModulePromise = import('@huggingface/transformers');
  }
  return transformersModulePromise;
}

function postMessageTyped(msg: VisualSearchResponse): void {
  self.postMessage(msg);
}

function normalizeVector(vec: number[]): number[] {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) {
    norm += vec[i] * vec[i];
  }
  const denom = Math.sqrt(norm) || 1;
  return vec.map((v) => v / denom);
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom > 0 ? dot / denom : 0;
}

async function computePerceptualSignature(blob: Blob): Promise<number[]> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    const bytes = new Uint8Array(await blob.slice(0, 512).arrayBuffer());
    const hist = new Array<number>(32).fill(0);
    for (let i = 0; i < bytes.length; i++) {
      hist[bytes[i] % 32] += 1;
    }
    return normalizeVector(hist);
  }

  const bitmap = await createImageBitmap(blob);
  const grid = 8;
  const canvas = new OffscreenCanvas(grid, grid);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return new Array<number>(64).fill(1 / 8);
  }

  ctx.drawImage(bitmap, 0, 0, grid, grid);
  const aspect = bitmap.width / Math.max(1, bitmap.height);
  bitmap.close();

  const imgData = ctx.getImageData(0, 0, grid, grid).data;
  const features: number[] = [];

  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  for (let i = 0; i < imgData.length; i += 4) {
    const r = imgData[i] / 255;
    const g = imgData[i + 1] / 255;
    const b = imgData[i + 2] / 255;
    avgR += r;
    avgG += g;
    avgB += b;
    features.push(r, g, b);
  }
  const pxCount = grid * grid;
  features.push(avgR / pxCount, avgG / pxCount, avgB / pxCount, Math.min(2, aspect) / 2);
  return normalizeVector(features);
}

async function loadNeuralExtractor(): Promise<{
  extractor: ImageFeatureExtractionPipeline;
  backend: 'webgpu' | 'wasm';
}> {
  if (extractorPromise) return extractorPromise;

  extractorPromise = (async () => {
    const { env, pipeline } = await loadTransformers();
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
    }

    const hasWebGpu =
      typeof navigator !== 'undefined' &&
      'gpu' in navigator &&
      Boolean((navigator as Navigator & { gpu?: unknown }).gpu);

    const onProgress = (info: { status?: string; progress?: number }) => {
      if (typeof info.progress === 'number') {
        postMessageTyped({
          type: 'PROGRESS',
          progress: Math.min(92, Math.max(8, Math.round(info.progress))),
          stage:
            info.status === 'ready'
              ? 'Modelo listo en caché local'
              : 'Descargando modelo visual (cacheado offline)...',
          backend: hasWebGpu ? 'webgpu' : 'wasm',
        });
      }
    };

    if (hasWebGpu) {
      try {
        const extractor = await pipeline('image-feature-extraction', MODEL_ID, {
          device: 'webgpu',
          dtype: 'fp32',
          progress_callback: onProgress,
        });
        return { extractor, backend: 'webgpu' as const };
      } catch {
        // Fallback automático a WASM SIMD q8
      }
    }

    const extractor = await pipeline('image-feature-extraction', MODEL_ID, {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: onProgress,
    });
    return { extractor, backend: 'wasm' as const };
  })();

  return extractorPromise;
}

async function runHeuristicSearch(
  imageBlob: Blob,
  catalog: CatalogVisualItem[],
  origin: string
): Promise<VisualSearchMatch[]> {
  postMessageTyped({
    type: 'PROGRESS',
    progress: 45,
    stage: 'Analizando paleta y composición cromática local...',
    backend: 'heuristic',
  });

  const queryVec = await computePerceptualSignature(imageBlob);

  // Deduplicar URLs compartidas para acelerar comparación
  const urlVecMap = new Map<string, number[]>();
  const uniqueUrls = Array.from(new Set(catalog.map((c) => c.imageUrl)));

  await Promise.all(
    uniqueUrls.map(async (relUrl) => {
      try {
        const fullUrl = resolveCatalogImageUrl(relUrl, origin);
        if (!fullUrl) return;
        const res = await fetch(fullUrl);
        if (!res.ok) return;
        const blob = await res.blob();
        urlVecMap.set(relUrl, await computePerceptualSignature(blob));
      } catch {
        // Ignorar imágenes inaccesibles
      }
    })
  );

  postMessageTyped({
    type: 'PROGRESS',
    progress: 95,
    stage: 'Ordenando afinidad visual...',
    backend: 'heuristic',
  });

  const matches: VisualSearchMatch[] = catalog.map((item) => {
    const itemVec = urlVecMap.get(item.imageUrl);
    const sim = itemVec ? cosineSimilarity(queryVec, itemVec) : 0.45;
    const pct = Math.max(52, Math.min(99, Math.round(sim * 100)));
    return { productId: item.id, similarityPct: pct };
  });

  return matches.sort((a, b) => b.similarityPct - a.similarityPct).slice(0, 6);
}

self.addEventListener('message', (event: MessageEvent<VisualSearchRequest>) => {
  const payload = event.data;
  if (!payload || payload.type !== 'SEARCH_BY_IMAGE') return;

  void (async () => {
    try {
      postMessageTyped({
        type: 'PROGRESS',
        progress: 6,
        stage: 'Inicializando motor visual (WebGPU → WASM)...',
        backend: 'webgpu',
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('MODEL_TIMEOUT')), 9000);
      });

      const { extractor, backend } = await Promise.race([
        loadNeuralExtractor(),
        timeoutPromise,
      ]);

      const { cos_sim, RawImage } = await loadTransformers();
      const queryImg = await RawImage.fromBlob(payload.imageBlob);
      const queryTensor = await extractor(queryImg, { pool: true });
      const queryVec = normalizeVector(
        Array.from(queryTensor.data as Float32Array)
      );

      postMessageTyped({
        type: 'PROGRESS',
        progress: 94,
        stage: 'Calculando similitud coseno en el catálogo...',
        backend,
      });

      const uniqueUrls = Array.from(
        new Set(payload.catalog.map((item) => item.imageUrl))
      );

      for (const relUrl of uniqueUrls) {
        if (cachedEmbeddings.has(relUrl)) continue;
        const fullUrl = resolveCatalogImageUrl(relUrl, payload.origin);
        if (!fullUrl) continue;
        const raw = await RawImage.fromURL(fullUrl);
        const tensor = await extractor(raw, { pool: true });
        cachedEmbeddings.set(
          relUrl,
          normalizeVector(Array.from(tensor.data as Float32Array))
        );
      }

      const matches: VisualSearchMatch[] = payload.catalog
        .map((item) => {
          const itemVec = cachedEmbeddings.get(item.imageUrl);
          const sim = itemVec ? cos_sim(queryVec, itemVec) : 0;
          const pct = Math.max(40, Math.min(99, Math.round((sim + 1) * 50)));
          return { productId: item.id, similarityPct: pct };
        })
        .sort((a, b) => b.similarityPct - a.similarityPct)
        .slice(0, 6);

      postMessageTyped({ type: 'RESULTS', matches, backend });
    } catch {
      // Respaldo determinístico instantáneo si el navegador está offline o sin caché del modelo
      try {
        const matches = await runHeuristicSearch(
          payload.imageBlob,
          payload.catalog,
          payload.origin
        );
        postMessageTyped({ type: 'RESULTS', matches, backend: 'heuristic' });
      } catch {
        postMessageTyped({
          type: 'ERROR',
          message: 'No pudimos analizar esa imagen. Intenta con otro JPG o PNG.',
        });
      }
    }
  })();
});
