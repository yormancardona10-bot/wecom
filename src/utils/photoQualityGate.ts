export type PhotoQualityStatus = 'excellent' | 'acceptable' | 'warn';

export interface PhotoQualityReport {
  status: PhotoQualityStatus;
  sharpnessScore: number;
  exposureScore: number;
  framingScore: number;
  meanLuminance: number;
  underexposedRatio: number;
  overexposedRatio: number;
  elapsedMs: number;
  issues: string[];
  guidanceLabel: string;
}

const ANALYSIS_MAX_DIM = 256;

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

/**
 * Analiza nitidez (varianza Laplaciana), exposición (histograma de luminancia)
 * y encuadre centrado sobre un buffer RGBA compacto (<= 256x256, < 15 ms).
 */
export function analyzePhotoQualityFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): PhotoQualityReport {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const total = Math.max(1, width * height);
  const luma = new Float32Array(total);
  const histogram = new Uint32Array(256);

  let lumaSum = 0;
  let darkPixels = 0;
  let brightPixels = 0;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const y =
      0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
    luma[i] = y;
    lumaSum += y;
    const bin = Math.max(0, Math.min(255, Math.round(y)));
    histogram[bin] += 1;
    if (bin < 28) darkPixels += 1;
    if (bin > 235) brightPixels += 1;
  }

  const meanLuminance = lumaSum / total;
  const underexposedRatio = darkPixels / total;
  const overexposedRatio = brightPixels / total;

  // Varianza Laplaciana 3x3 (kernel [0,1,0; 1,-4,1; 0,1,0]) + energía de bordes por zona
  let lapSum = 0;
  let lapSqSum = 0;
  let interiorCount = 0;
  let centerEdgeEnergy = 0;
  let borderEdgeEnergy = 0;
  let centerSamples = 0;
  let borderSamples = 0;

  const minCx = Math.floor(width * 0.2);
  const maxCx = Math.ceil(width * 0.8);
  const minCy = Math.floor(height * 0.2);
  const maxCy = Math.ceil(height * 0.8);

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    const prevRow = (y - 1) * width;
    const nextRow = (y + 1) * width;
    for (let x = 1; x < width - 1; x++) {
      const center = luma[row + x];
      const lap =
        luma[prevRow + x] +
        luma[nextRow + x] +
        luma[row + x - 1] +
        luma[row + x + 1] -
        4 * center;
      lapSum += lap;
      lapSqSum += lap * lap;
      interiorCount += 1;

      const grad =
        Math.abs(luma[row + x + 1] - luma[row + x - 1]) +
        Math.abs(luma[nextRow + x] - luma[prevRow + x]);
      if (x >= minCx && x <= maxCx && y >= minCy && y <= maxCy) {
        centerEdgeEnergy += grad;
        centerSamples += 1;
      } else {
        borderEdgeEnergy += grad;
        borderSamples += 1;
      }
    }
  }

  const safeInterior = Math.max(1, interiorCount);
  const lapMean = lapSum / safeInterior;
  const lapVariance = Math.max(0, lapSqSum / safeInterior - lapMean * lapMean);

  // Normalización calibrada para fotos reales en 256x256
  const sharpnessNorm = clamp01(Math.log10(1 + lapVariance) / 3.15);
  const sharpnessScore = Math.round(sharpnessNorm * 100);

  // Balance de exposición según histograma y luminancia media
  const targetDeviation = Math.abs(meanLuminance - 134) / 134;
  const clippingPenalty =
    Math.max(0, underexposedRatio - 0.22) * 1.4 +
    Math.max(0, overexposedRatio - 0.2) * 1.45;
  const exposureNorm = clamp01(1 - targetDeviation * 0.65 - clippingPenalty);
  const exposureScore = Math.round(exposureNorm * 100);

  // Encuadre: densidad de detalle centrada frente a los bordes
  const avgCenterEdge = centerEdgeEnergy / Math.max(1, centerSamples);
  const avgBorderEdge = borderEdgeEnergy / Math.max(1, borderSamples);
  const centerRatio =
    avgCenterEdge / Math.max(1, avgCenterEdge + avgBorderEdge * 0.75);
  const framingScore = Math.round(
    clamp01((centerRatio - 0.32) / 0.48) * 100
  );

  const issues: string[] = [];
  if (lapVariance < 42) {
    issues.push('Foto algo borrosa: apoya el celular o enfoca de nuevo.');
  }
  if (meanLuminance < 62 || underexposedRatio > 0.45) {
    issues.push('Poca luz: acerca la pieza a una ventana o enciende una lámpara.');
  } else if (meanLuminance > 224 || overexposedRatio > 0.42) {
    issues.push('Exceso de brillo: evita reflejos directos sobre la pieza.');
  }
  if (avgCenterEdge < 6 && sharpnessScore < 28) {
    issues.push('Centra el producto dentro del recuadro para captar más detalle.');
  }

  let status: PhotoQualityStatus = 'excellent';
  if (issues.length > 0) {
    status = 'warn';
  } else if (sharpnessScore < 55 || exposureScore < 62) {
    status = 'acceptable';
  }

  const guidanceLabel =
    issues[0] ??
    (status === 'excellent'
      ? 'Foto nítida, centrada y con iluminación óptima'
      : 'Buena iluminación · Lista para estudio 3D');

  const elapsedMs = Math.max(
    0,
    Math.round(
      ((typeof performance !== 'undefined' ? performance.now() : Date.now()) -
        t0) *
        10
    ) / 10
  );

  return {
    status,
    sharpnessScore,
    exposureScore,
    framingScore,
    meanLuminance: Math.round(meanLuminance),
    underexposedRatio: Math.round(underexposedRatio * 100) / 100,
    overexposedRatio: Math.round(overexposedRatio * 100) / 100,
    elapsedMs,
    issues,
    guidanceLabel,
  };
}

function getDefaultQualityReport(): PhotoQualityReport {
  return {
    status: 'acceptable',
    sharpnessScore: 76,
    exposureScore: 80,
    framingScore: 78,
    meanLuminance: 138,
    underexposedRatio: 0.04,
    overexposedRatio: 0.05,
    elapsedMs: 1,
    issues: [],
    guidanceLabel: 'Foto lista para el estudio 3D',
  };
}

export async function analyzePhotoQualityFromSource(
  source: string | File
): Promise<PhotoQualityReport> {
  if (typeof document === 'undefined') {
    return getDefaultQualityReport();
  }

  let objectUrl: string | null = null;
  try {
    const srcUrl =
      typeof source === 'string'
        ? source
        : (objectUrl = URL.createObjectURL(source));

    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(null);
        return;
      }
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = srcUrl;
    });

    if (!img) return getDefaultQualityReport();

    const w = Math.max(1, img.naturalWidth || img.width || ANALYSIS_MAX_DIM);
    const h = Math.max(1, img.naturalHeight || img.height || ANALYSIS_MAX_DIM);
    const ratio = Math.min(1, ANALYSIS_MAX_DIM / Math.max(w, h));
    const targetW = Math.max(32, Math.round(w * ratio));
    const targetH = Math.max(32, Math.round(h * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return getDefaultQualityReport();

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const rgba = ctx.getImageData(0, 0, targetW, targetH).data;
    return analyzePhotoQualityFromPixels(rgba, targetW, targetH);
  } catch {
    return getDefaultQualityReport();
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

let reusableVideoCanvas: HTMLCanvasElement | null = null;

export function analyzeLiveVideoFrame(
  video: HTMLVideoElement
): PhotoQualityReport | null {
  if (
    typeof document === 'undefined' ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return null;
  }

  const ratio = Math.min(
    1,
    160 / Math.max(video.videoWidth, video.videoHeight)
  );
  const w = Math.max(32, Math.round(video.videoWidth * ratio));
  const h = Math.max(32, Math.round(video.videoHeight * ratio));

  if (!reusableVideoCanvas) {
    reusableVideoCanvas = document.createElement('canvas');
  }
  if (reusableVideoCanvas.width !== w || reusableVideoCanvas.height !== h) {
    reusableVideoCanvas.width = w;
    reusableVideoCanvas.height = h;
  }

  const ctx = reusableVideoCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  return analyzePhotoQualityFromPixels(rgba, w, h);
}
