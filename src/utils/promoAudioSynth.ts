import { formatCOP } from '../data/catalog';
import type { Product } from '../types/store';
import { formatEditorialTitle } from './catalogFormatters';

export type PromoAspectRatio = '9:16' | '1:1';

export interface PromoReelBeat {
  id: 'intro' | 'orbit-360' | 'macro-escrow' | 'cta-cop';
  startSec: number;
  endSec: number;
  headline: string;
  subline: string;
  badgeText: string;
}

export interface PromoReelScript {
  productId: string;
  cleanTitle: string;
  priceFormatted: string;
  originalPriceFormatted: string;
  discountPercent: number;
  hooks: string[];
  shareUrl: string;
  durationSec: number;
  fps: number;
  beats: PromoReelBeat[];
}

export const WECOM_PUBLIC_ORIGIN = 'https://yormancardona10-bot.github.io/wecom/';

export function buildProductPromoShareUrl(productId: string): string {
  const cleanId = encodeURIComponent(productId.trim());
  return `${WECOM_PUBLIC_ORIGIN}?sku=${cleanId}`;
}

export function resolveSkuDeepLink(
  search: string,
  catalogProducts: Product[]
): Product | null {
  if (!search || !search.includes('sku=')) return null;
  try {
    const params = new URLSearchParams(search);
    const sku = params.get('sku')?.trim();
    if (!sku) return null;
    const lowered = sku.toLowerCase();
    return (
      catalogProducts.find(
        (p) =>
          p.id.toLowerCase() === lowered || p.code.toLowerCase() === lowered
      ) ?? null
    );
  } catch {
    return null;
  }
}

export function buildPromoReelScript(product: Product): PromoReelScript {
  const { cleanTitle } = formatEditorialTitle(product.name);
  const rawHooks =
    product.promoHooks && product.promoHooks.length > 0
      ? product.promoHooks
      : product.specs;
  const hooks = [
    rawHooks[0] ?? 'Acabado de alta durabilidad',
    rawHooks[1] ?? 'Envío 24–48h Colombia asegurado',
    rawHooks[2] ?? 'Compra Protegida Escrow WECOM',
  ];

  const discountPct = Math.max(1, Math.min(85, Math.round(product.discountPercent)));
  const priceFormatted = formatCOP(product.price);
  const originalPriceFormatted = formatCOP(product.originalPrice);

  return {
    productId: product.id,
    cleanTitle,
    priceFormatted,
    originalPriceFormatted,
    discountPercent: discountPct,
    hooks,
    shareUrl: buildProductPromoShareUrl(product.id),
    durationSec: 8,
    fps: 30,
    beats: [
      {
        id: 'intro',
        startSec: 0.0,
        endSec: 2.2,
        headline: cleanTitle,
        subline: product.promoBadge ?? 'Curaduría Oficial WECOM',
        badgeText: `-${discountPct}% HOY · EDICIÓN VELOZA`,
      },
      {
        id: 'orbit-360',
        startSec: 2.2,
        endSec: 4.8,
        headline: 'Inspección 360° y Reverso 180°',
        subline: hooks.slice(0, 3).join(' · '),
        badgeText: 'VISTA 360° COMPLETA',
      },
      {
        id: 'macro-escrow',
        startSec: 4.8,
        endSec: 6.6,
        headline: 'Detalle Macro Verificado',
        subline: 'Garantía WECOM 30 días con custodia',
        badgeText: 'Compra Protegida Escrow',
      },
      {
        id: 'cta-cop',
        startSec: 6.6,
        endSec: 8.0,
        headline: priceFormatted,
        subline: `Antes ${originalPriceFormatted} · Envío 24–48h Colombia`,
        badgeText: 'COMPRA SEGURA EN WECOM',
      },
    ],
  };
}

export function detectVideoEncoderSupport(): {
  supported: boolean;
  reason?: string;
} {
  if (typeof VideoEncoder === 'undefined') {
    return {
      supported: false,
      reason: 'VideoEncoder no disponible en este navegador',
    };
  }
  if (typeof OffscreenCanvas === 'undefined') {
    return {
      supported: false,
      reason: 'OffscreenCanvas no disponible en este entorno',
    };
  }
  if (typeof Worker === 'undefined') {
    return {
      supported: false,
      reason: 'Web Workers no disponibles',
    };
  }
  return { supported: true };
}

export async function canEncodePromoMp4(): Promise<boolean> {
  const basic = detectVideoEncoderSupport();
  if (!basic.supported) return false;
  try {
    const res = await VideoEncoder.isConfigSupported({
      codec: 'avc1.42001f',
      width: 720,
      height: 1280,
      bitrate: 2_400_000,
      framerate: 30,
    });
    return Boolean(res?.supported);
  } catch {
    return true;
  }
}

function synthesizeMathPlanarAudio(
  durationSec: number,
  sampleRate: number
): Float32Array {
  const totalFrames = Math.floor(durationSec * sampleRate);
  const planar = new Float32Array(totalFrames * 2);
  const beatTimes = [0, 2.2, 4.8, 6.6];
  const chords = [261.63, 329.63, 392.0, 523.25];

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sampleRate;
    const pulsePhase = (t * 2) % 1;
    const env = Math.exp(-pulsePhase * 4.5) * 0.16;
    const chordIdx = Math.min(3, Math.floor((t / durationSec) * 4));
    const rootFreq = chords[chordIdx];

    let chime = 0;
    for (let b = 0; b < beatTimes.length; b++) {
      const dt = t - beatTimes[b];
      if (dt >= 0 && dt < 0.45) {
        chime += Math.sin(2 * Math.PI * (rootFreq * 2) * dt) * Math.exp(-dt * 9) * 0.22;
      }
    }

    const warmPad =
      Math.sin(2 * Math.PI * rootFreq * t) * 0.08 +
      Math.sin(2 * Math.PI * (rootFreq * 1.5) * t) * env;
    const sample = Math.max(-0.85, Math.min(0.85, warmPad + chime));
    planar[i] = sample;
    planar[totalFrames + i] = sample * 0.96;
  }
  return planar;
}

/**
 * Sintetiza pista de audio editorial de 8 segundos usando OfflineAudioContext
 * (con respaldo matemático puro si OfflineAudioContext no existe en el entorno).
 * Devuelve Float32Array planar (canal L seguido de canal R) a 44.1 kHz.
 */
export async function synthesizePromoAudioPlanar(
  durationSec = 8,
  sampleRate = 44100
): Promise<{ planarData: Float32Array; sampleRate: number; channels: number }> {
  const totalFrames = Math.floor(durationSec * sampleRate);

  if (typeof OfflineAudioContext === 'undefined') {
    return {
      planarData: synthesizeMathPlanarAudio(durationSec, sampleRate),
      sampleRate,
      channels: 2,
    };
  }

  try {
    const ctx = new OfflineAudioContext(2, totalFrames, sampleRate);
    const notes = [261.63, 329.63, 392.0, 440.0, 523.25, 392.0, 493.88, 523.25];
    const stepSec = durationSec / 16;

    for (let i = 0; i < 16; i++) {
      const start = i * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i % notes.length], start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(i % 4 === 0 ? 0.14 : 0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + stepSec * 0.92);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + stepSec);
    }

    // Golpes suaves en las transiciones del guion (0s, 2.2s, 4.8s, 6.6s)
    for (const beatAt of [0, 2.2, 4.8, 6.6]) {
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(880, beatAt);
      bell.frequency.exponentialRampToValueAtTime(587.33, beatAt + 0.25);
      bellGain.gain.setValueAtTime(0.11, beatAt);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, beatAt + 0.35);
      bell.connect(bellGain);
      bellGain.connect(ctx.destination);
      bell.start(beatAt);
      bell.stop(beatAt + 0.36);
    }

    const rendered = await ctx.startRendering();
    const planarData = new Float32Array(rendered.length * 2);
    planarData.set(rendered.getChannelData(0), 0);
    planarData.set(rendered.getChannelData(1), rendered.length);

    return {
      planarData,
      sampleRate: rendered.sampleRate,
      channels: 2,
    };
  } catch {
    return {
      planarData: synthesizeMathPlanarAudio(durationSec, sampleRate),
      sampleRate,
      channels: 2,
    };
  }
}
