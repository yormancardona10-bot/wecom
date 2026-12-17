import { CATEGORIES } from '../data/catalog';
import type { CategoryId } from '../types/store';

export interface ProcessedSnapPhoto {
  dataUrl: string;
  dominantHex: string;
  suggestedCategoryId: CategoryId;
  width: number;
  height: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function matchNearestCategoryByColor(rgb: [number, number, number]): CategoryId {
  let bestId: CategoryId = CATEGORIES[0].id;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const cat of CATEGORIES) {
    const [cr, cg, cb] = hexToRgb(cat.bgColor);
    const [ar, ag, ab] = hexToRgb(cat.accentColor);
    const dBg =
      (rgb[0] - cr) ** 2 + (rgb[1] - cg) ** 2 + (rgb[2] - cb) ** 2;
    const dAc =
      (rgb[0] - ar) ** 2 + (rgb[1] - ag) ** 2 + (rgb[2] - ab) ** 2;
    const minDist = Math.min(dBg, dAc);
    if (minDist < bestDist) {
      bestDist = minDist;
      bestId = cat.id;
    }
  }

  return bestId;
}

/**
 * Redimensiona en cliente a máx 1200px, re-codifica a WebP (0.82) eliminando EXIF
 * y extrae color dominante para sugerir categoría cromática.
 */
export async function processSnapPhotoFile(
  file: File
): Promise<ProcessedSnapPhoto> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1200;
    const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * ratio));
    const targetH = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexto canvas 2D no disponible.');
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Sampleo compacto 24x24 para extraer color acento/dominante sin bloqueo
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 24;
    sampleCanvas.height = 24;
    const sctx = sampleCanvas.getContext('2d');
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    if (sctx) {
      sctx.drawImage(canvas, 0, 0, 24, 24);
      const data = sctx.getImageData(0, 0, 24, 24).data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maxCh = Math.max(r, g, b);
        const minCh = Math.min(r, g, b);
        // Dar prioridad a píxeles con saturación moderada sobre fondos blancos
        const weight = maxCh - minCh > 18 ? 3 : 1;
        rSum += r * weight;
        gSum += g * weight;
        bSum += b * weight;
        count += weight;
      }
    }

    const avgRgb: [number, number, number] =
      count > 0
        ? [rSum / count, gSum / count, bSum / count]
        : [28, 25, 23];

    let dataUrl = canvas.toDataURL('image/webp', 0.82);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }

    return {
      dataUrl,
      dominantHex: rgbToHex(avgRgb[0], avgRgb[1], avgRgb[2]),
      suggestedCategoryId: matchNearestCategoryByColor(avgRgb),
      width: targetW,
      height: targetH,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
