import type { ProductDepthMapData } from '../types/store';
import { computeHeuristicDepthMapFromPixels } from '../utils/multiViewGenerator';

export interface DepthWorkerRequest {
  type: 'ESTIMATE_DEPTH';
  imageBlob: Blob;
}

export type DepthWorkerResponse =
  | {
      type: 'DEPTH_READY';
      depthMap: ProductDepthMapData;
    }
  | {
      type: 'DEPTH_ERROR';
      message: string;
    };

const DEPTH_MODEL_ID = 'onnx-community/depth-anything-v2-small';
const DEPTH_GRID = 48;

let transformersPromise: Promise<typeof import('@huggingface/transformers')> | null =
  null;
let depthPipelinePromise: Promise<unknown> | null = null;

function loadTransformers() {
  if (!transformersPromise) {
    transformersPromise = import('@huggingface/transformers');
  }
  return transformersPromise;
}

async function getDepthEstimator() {
  if (depthPipelinePromise) return depthPipelinePromise;

  depthPipelinePromise = (async () => {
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

    if (hasWebGpu) {
      try {
        return await pipeline('depth-estimation', DEPTH_MODEL_ID, {
          device: 'webgpu',
          dtype: 'fp32',
        });
      } catch {
        // Fallback automático a WASM q8 en dispositivos móviles sin soporte WebGPU completo
      }
    }

    return pipeline('depth-estimation', DEPTH_MODEL_ID, {
      device: 'wasm',
      dtype: 'q8',
    });
  })();

  return depthPipelinePromise;
}

async function estimateHeuristicInWorker(
  blob: Blob
): Promise<ProductDepthMapData> {
  if (
    typeof OffscreenCanvas === 'undefined' ||
    typeof createImageBitmap === 'undefined'
  ) {
    const center = (DEPTH_GRID - 1) / 2;
    const values = new Array<number>(DEPTH_GRID * DEPTH_GRID);
    for (let y = 0; y < DEPTH_GRID; y++) {
      for (let x = 0; x < DEPTH_GRID; x++) {
        const dx = (x - center) / center;
        const dy = (y - center) / center;
        values[y * DEPTH_GRID + x] = Math.round(
          Math.max(0, 1 - (dx * dx + dy * dy) * 0.65) * 255
        );
      }
    }
    return {
      width: DEPTH_GRID,
      height: DEPTH_GRID,
      values,
      source: 'heuristic',
    };
  }

  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(DEPTH_GRID, DEPTH_GRID);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('OffscreenCanvas 2D no disponible');
  }

  ctx.drawImage(bitmap, 0, 0, DEPTH_GRID, DEPTH_GRID);
  bitmap.close();
  const rgba = ctx.getImageData(0, 0, DEPTH_GRID, DEPTH_GRID).data;
  return computeHeuristicDepthMapFromPixels(rgba, DEPTH_GRID, DEPTH_GRID);
}

async function estimateNeuralInWorker(
  blob: Blob
): Promise<ProductDepthMapData> {
  const { RawImage } = await loadTransformers();
  const raw = await RawImage.fromBlob(blob);
  const estimator = (await getDepthEstimator()) as (
    img: unknown
  ) => Promise<{
    predicted_depth?: { data: Float32Array; dims: number[] };
  }>;

  const output = await estimator(raw);
  const pred = output?.predicted_depth;
  if (!pred || !pred.data || pred.dims.length < 2) {
    throw new Error('Tensor de profundidad inválido');
  }

  const srcH = pred.dims[pred.dims.length - 2];
  const srcW = pred.dims[pred.dims.length - 1];
  const sampled = new Float32Array(DEPTH_GRID * DEPTH_GRID);
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;

  for (let y = 0; y < DEPTH_GRID; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y / DEPTH_GRID) * srcH));
    for (let x = 0; x < DEPTH_GRID; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x / DEPTH_GRID) * srcW));
      const v = pred.data[sy * srcW + sx];
      sampled[y * DEPTH_GRID + x] = v;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }

  const span = maxV - minV || 1;
  const values = new Array<number>(DEPTH_GRID * DEPTH_GRID);
  for (let i = 0; i < sampled.length; i++) {
    values[i] = Math.round(((sampled[i] - minV) / span) * 255);
  }

  return {
    width: DEPTH_GRID,
    height: DEPTH_GRID,
    values,
    source: 'neural',
  };
}

self.addEventListener('message', (event: MessageEvent<DepthWorkerRequest>) => {
  const payload = event.data;
  if (!payload || payload.type !== 'ESTIMATE_DEPTH') return;

  void (async () => {
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('NEURAL_TIMEOUT')), 3400);
      });

      const depthMap = await Promise.race([
        estimateNeuralInWorker(payload.imageBlob),
        timeoutPromise,
      ]);

      self.postMessage({
        type: 'DEPTH_READY',
        depthMap,
      } satisfies DepthWorkerResponse);
    } catch {
      try {
        const heuristicMap = await estimateHeuristicInWorker(payload.imageBlob);
        self.postMessage({
          type: 'DEPTH_READY',
          depthMap: heuristicMap,
        } satisfies DepthWorkerResponse);
      } catch {
        self.postMessage({
          type: 'DEPTH_ERROR',
          message: 'No pudimos calcular el mapa de profundidad.',
        } satisfies DepthWorkerResponse);
      }
    }
  })();
});
