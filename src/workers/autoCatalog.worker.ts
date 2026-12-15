import type { ImageToTextPipeline } from '@huggingface/transformers';

export interface AutoCatalogWorkerRequest {
  type: 'CAPTION_IMAGE';
  imageBlob: Blob;
}

export type AutoCatalogWorkerResponse =
  | {
      type: 'CAPTION_READY';
      caption: string;
      backend: 'webgpu' | 'wasm';
    }
  | {
      type: 'CAPTION_FALLBACK';
      reason: string;
    };

const MODEL_ID = 'Xenova/vit-gpt2-image-captioning';
let transformersPromise: Promise<typeof import('@huggingface/transformers')> | null =
  null;
let captionerPromise: Promise<{
  captioner: ImageToTextPipeline;
  backend: 'webgpu' | 'wasm';
}> | null = null;

function loadTransformers() {
  if (!transformersPromise) {
    transformersPromise = import('@huggingface/transformers');
  }
  return transformersPromise;
}

async function loadCaptioner() {
  if (captionerPromise) return captionerPromise;

  captionerPromise = (async () => {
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
        const captioner = await pipeline('image-to-text', MODEL_ID, {
          device: 'webgpu',
          dtype: 'fp32',
        });
        return { captioner, backend: 'webgpu' as const };
      } catch {
        // Fallback automático a WASM q8
      }
    }

    const captioner = await pipeline('image-to-text', MODEL_ID, {
      device: 'wasm',
      dtype: 'q8',
    });
    return { captioner, backend: 'wasm' as const };
  })();

  return captionerPromise;
}

self.addEventListener('message', (event: MessageEvent<AutoCatalogWorkerRequest>) => {
  const payload = event.data;
  if (!payload || payload.type !== 'CAPTION_IMAGE') return;

  void (async () => {
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('CAPTION_TIMEOUT')), 3500);
      });

      const { captioner, backend } = await Promise.race([
        loadCaptioner(),
        timeoutPromise,
      ]);

      const { RawImage } = await loadTransformers();
      const rawImg = await RawImage.fromBlob(payload.imageBlob);
      const out = await captioner(rawImg, { max_new_tokens: 18 });
      const first = Array.isArray(out) ? out[0] : out;
      const caption =
        first && typeof first === 'object' && 'generated_text' in first
          ? String((first as { generated_text?: unknown }).generated_text ?? '').trim()
          : '';

      if (caption) {
        self.postMessage({
          type: 'CAPTION_READY',
          caption,
          backend,
        } satisfies AutoCatalogWorkerResponse);
      } else {
        self.postMessage({
          type: 'CAPTION_FALLBACK',
          reason: 'EMPTY_CAPTION',
        } satisfies AutoCatalogWorkerResponse);
      }
    } catch {
      self.postMessage({
        type: 'CAPTION_FALLBACK',
        reason: 'OFFLINE_OR_TIMEOUT',
      } satisfies AutoCatalogWorkerResponse);
    }
  })();
});
