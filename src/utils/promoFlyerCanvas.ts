import { CATEGORIES, formatCOP } from '../data/catalog';
import type { Product } from '../types/store';
import { formatEditorialTitle } from './catalogFormatters';
import {
  buildProductPromoShareUrl,
  type PromoAspectRatio,
} from './promoAudioSynth';
import { buildDeterministicQrMatrix } from './qrSvg';

export interface FlyerRenderResult {
  dataUrl: string;
  shareUrl: string;
  elapsedMs: number;
}

function loadFlyerImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 2000);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = src;
  });
}

function drawQrOnCanvas(
  ctx: CanvasRenderingContext2D,
  matrix: boolean[][],
  x: number,
  y: number,
  size: number
) {
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 10, size + 20, size + 20, 14);
  ctx.fill();

  const modules = matrix.length;
  const cell = size / modules;
  ctx.fillStyle = '#1A1816';

  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(
          x + c * cell,
          y + r * cell,
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }
}

/**
 * Genera instantáneamente (< 100ms) un Flyer PNG 9:16 o 1:1 en <canvas> con foto de estudio,
 * precio tachado vs oferta COP, insignia terracota #C84B28 y código QR escaneable a ?sku=<id>.
 */
export async function renderPromoFlyerPng(
  product: Product,
  aspect: PromoAspectRatio
): Promise<FlyerRenderResult> {
  const startedAt = performance.now();
  const shareUrl = buildProductPromoShareUrl(product.id);
  const qrMatrix = buildDeterministicQrMatrix(shareUrl, 21);

  if (typeof document === 'undefined') {
    return { dataUrl: '', shareUrl, elapsedMs: 0 };
  }

  const width = aspect === '9:16' ? 1080 : 1080;
  const height = aspect === '9:16' ? 1920 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', shareUrl, elapsedMs: 0 };
  }

  const category =
    CATEGORIES.find((c) => c.id === product.categoryId) ?? CATEGORIES[0];
  const { cleanTitle } = formatEditorialTitle(product.name);
  const hooks =
    product.promoHooks && product.promoHooks.length > 0
      ? product.promoHooks
      : product.specs;

  // Fondo crema editorial #F5F1E8
  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(0, 0, width, height);

  // Marco editorial 1px
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Cabecera superior
  ctx.fillStyle = '#1A1816';
  ctx.font = '800 28px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WECOM · OFICIAL', 64, 92);

  ctx.fillStyle = '#57534E';
  ctx.font = '600 18px JetBrains Mono, monospace';
  ctx.fillText(`${category.number} · ${category.name.toUpperCase()}`, 64, 124);

  // Badge descuento en terracota #C84B28
  ctx.fillStyle = '#C84B28';
  ctx.beginPath();
  ctx.roundRect(width - 268, 60, 204, 58, 29);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`-${product.discountPercent}% HOY`, width - 166, 98);

  // Foto de estudio
  const img = await loadFlyerImage(product.image);
  const isVertical = aspect === '9:16';
  const photoBoxX = 64;
  const photoBoxY = isVertical ? 168 : 162;
  const photoBoxW = isVertical ? width - 128 : 500;
  const photoBoxH = isVertical ? 840 : 560;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();

  if (img) {
    const scale = Math.max(
      photoBoxW / Math.max(1, img.naturalWidth || img.width),
      photoBoxH / Math.max(1, img.naturalHeight || img.height)
    );
    const dw = (img.naturalWidth || img.width) * scale;
    const dh = (img.naturalHeight || img.height) * scale;
    ctx.drawImage(
      img,
      photoBoxX + (photoBoxW - dw) / 2,
      photoBoxY + (photoBoxH - dh) / 2,
      dw,
      dh
    );
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(196, 154, 69, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, 28);
  ctx.stroke();

  // Bloque comercial: título, ganchos, precio tachado vs oferta
  const infoX = isVertical ? 64 : 604;
  const infoW = isVertical ? width - 128 : width - 668;
  const infoY = isVertical ? photoBoxY + photoBoxH + 64 : 210;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1A1816';
  ctx.font = `800 ${isVertical ? 48 : 36}px Plus Jakarta Sans, sans-serif`;

  const words = cleanTitle.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= infoW) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length >= 2) break;
    }
  }
  if (line && lines.length < 2) lines.push(line);

  let cursorY = infoY;
  lines.forEach((ln) => {
    ctx.fillText(ln, infoX, cursorY);
    cursorY += isVertical ? 54 : 44;
  });

  // 3 ganchos clave
  ctx.font = `500 ${isVertical ? 24 : 20}px Plus Jakarta Sans, sans-serif`;
  ctx.fillStyle = '#57534E';
  hooks.slice(0, 3).forEach((hook) => {
    cursorY += isVertical ? 36 : 30;
    ctx.fillText(`• ${hook.slice(0, 42)}`, infoX, cursorY);
  });

  // Precios
  const priceY = isVertical ? cursorY + 86 : 620;
  ctx.fillStyle = '#78716C';
  ctx.font = `600 ${isVertical ? 28 : 22}px JetBrains Mono, monospace`;
  const oldLabel = `Antes ${formatCOP(product.originalPrice)}`;
  ctx.fillText(oldLabel, infoX, priceY);
  const oldWidth = ctx.measureText(oldLabel).width;
  ctx.strokeStyle = '#78716C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(infoX, priceY - 8);
  ctx.lineTo(infoX + oldWidth, priceY - 8);
  ctx.stroke();

  ctx.fillStyle = '#C84B28';
  ctx.font = `800 ${isVertical ? 76 : 58}px Plus Jakarta Sans, sans-serif`;
  ctx.fillText(formatCOP(product.price), infoX, priceY + (isVertical ? 78 : 62));

  // Franja inferior oscura con QR escaneable a ?sku=<id>
  const footerH = isVertical ? 290 : 220;
  const footerY = height - footerH - 44;
  ctx.fillStyle = '#1A1816';
  ctx.beginPath();
  ctx.roundRect(48, footerY, width - 96, footerH, 24);
  ctx.fill();

  const qrSize = isVertical ? 200 : 156;
  const qrX = width - 48 - qrSize - 38;
  const qrY = footerY + (footerH - qrSize) / 2;
  drawQrOnCanvas(ctx, qrMatrix, qrX, qrY, qrSize);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#C49A45';
  ctx.font = '700 18px JetBrains Mono, monospace';
  ctx.fillText('ESCANEA Y COMPRA EN 1 TOQUE', 84, footerY + 62);

  ctx.fillStyle = '#F5F1E8';
  ctx.font = `700 ${isVertical ? 32 : 26}px Plus Jakarta Sans, sans-serif`;
  ctx.fillText('Compra Protegida Escrow', 84, footerY + 110);

  ctx.fillStyle = 'rgba(245, 241, 232, 0.78)';
  ctx.font = `500 ${isVertical ? 21 : 18}px Plus Jakarta Sans, sans-serif`;
  ctx.fillText('Envío 24–48h Colombia · Vista 360° real', 84, footerY + 150);

  ctx.fillStyle = '#FDBA74';
  ctx.font = '500 16px JetBrains Mono, monospace';
  ctx.fillText(`?sku=${product.id}`, 84, footerY + footerH - 34);

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
    shareUrl,
    elapsedMs: Math.round(performance.now() - startedAt),
  };
}
