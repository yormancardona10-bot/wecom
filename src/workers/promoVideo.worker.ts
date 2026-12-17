import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
} from 'mediabunny';
import type { PromoAspectRatio, PromoReelScript } from '../utils/promoAudioSynth';

export interface PromoVideoRenderRequest {
  type: 'RENDER_PROMO_MP4';
  aspect: PromoAspectRatio;
  script: PromoReelScript;
  viewBlobs: Array<{ id: string; blob: Blob }>;
  accentColor: string;
  bgColor: string;
  audioPlanar: Float32Array;
  audioSampleRate: number;
  audioChannels: number;
}

export type PromoVideoRenderResponse =
  | { type: 'PROGRESS'; progress: number; stage: string }
  | { type: 'DONE'; mp4Buffer: ArrayBuffer }
  | { type: 'UNSUPPORTED'; reason: string }
  | { type: 'ERROR'; message: string };

function postTyped(
  msg: PromoVideoRenderResponse,
  transfer?: Transferable[]
): void {
  if (transfer && transfer.length > 0) {
    self.postMessage(msg, { transfer });
  } else {
    self.postMessage(msg);
  }
}

function drawRoundedRect(
  ctx: OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawWrappedText(
  ctx: OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });
  return y + lines.length * lineHeight;
}

function renderReelFrame(
  ctx: OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  tSec: number,
  script: PromoReelScript,
  bitmaps: Map<string, ImageBitmap>,
  bgColor: string,
  accentColor: string
) {
  const isVertical = height > width;
  const frontBmp =
    bitmaps.get('front') ?? Array.from(bitmaps.values())[0] ?? null;
  const leftBmp = bitmaps.get('left-34') ?? frontBmp;
  const rightBmp = bitmaps.get('right-34') ?? frontBmp;
  const rearBmp = bitmaps.get('rear') ?? frontBmp;
  const macroBmp = bitmaps.get('macro') ?? frontBmp;

  // Fondo editorial oscuro contrastado con gradiente de categoría
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#1A1816');
  bgGrad.addColorStop(0.52, bgColor || '#26211D');
  bgGrad.addColorStop(1, '#12100E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Grilla sutil 1px
  ctx.strokeStyle = 'rgba(245, 241, 232, 0.05)';
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Determinar escena del guion 8s
  let beatIdx = 0;
  if (tSec >= 6.6) beatIdx = 3;
  else if (tSec >= 4.8) beatIdx = 2;
  else if (tSec >= 2.2) beatIdx = 1;
  const beat = script.beats[beatIdx];

  // Marco de estudio central para la fotografía
  const cardSize = isVertical ? Math.round(width * 0.78) : Math.round(width * 0.48);
  const cardX = Math.round((width - cardSize) / 2);
  const cardY = isVertical ? Math.round(height * 0.22) : Math.round(height * 0.16);

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 32);
  ctx.fillStyle = '#F5F1E8';
  ctx.fill();
  ctx.clip();

  let activeBmp = frontBmp;
  let zoom = 1;
  let offsetX = 0;
  let flipX = 1;

  if (beatIdx === 0) {
    // 0.0 - 2.2s: Ken Burns zoom suave
    const p = Math.min(1, tSec / 2.2);
    activeBmp = frontBmp;
    zoom = 1.0 + p * 0.16;
  } else if (beatIdx === 1) {
    // 2.2 - 4.8s: Giro 360° / 180° recorriendo vistas
    const p = (tSec - 2.2) / 2.6;
    if (p < 0.28) activeBmp = leftBmp;
    else if (p < 0.62) activeBmp = rearBmp;
    else if (p < 0.85) activeBmp = rightBmp;
    else activeBmp = frontBmp;
    zoom = 1.04;
    offsetX = Math.sin(p * Math.PI * 2) * 10;
  } else if (beatIdx === 2) {
    // 4.8 - 6.6s: Macro + Escrow
    const p = (tSec - 4.8) / 1.8;
    activeBmp = macroBmp;
    zoom = 1.12 + p * 0.18;
  } else {
    // 6.6 - 8.0s: Cierre comercial
    const p = Math.min(1, (tSec - 6.6) / 1.4);
    activeBmp = frontBmp;
    zoom = 1.08 - p * 0.04;
    flipX = 1;
  }

  if (activeBmp) {
    const scale =
      Math.max(cardSize / activeBmp.width, cardSize / activeBmp.height) * zoom;
    const dw = activeBmp.width * scale;
    const dh = activeBmp.height * scale;
    ctx.translate(cardX + cardSize / 2 + offsetX, cardY + cardSize / 2);
    ctx.scale(flipX, 1);
    ctx.drawImage(activeBmp, -dw / 2, -dh / 2, dw, dh);
  }
  ctx.restore();

  // Contorno dorado 2px alrededor del estudio
  ctx.strokeStyle = 'rgba(196, 154, 69, 0.78)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 32);
  ctx.stroke();

  // Marca superior WECOM · OFICIAL
  ctx.fillStyle = '#F5F1E8';
  ctx.font = '700 22px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WECOM · OFICIAL', 48, 72);

  // Píldora superior derecha de urgencia / escena
  const badgeW = isVertical ? 320 : 300;
  ctx.fillStyle = beatIdx === 2 ? '#045743' : '#C84B28';
  drawRoundedRect(ctx, width - badgeW - 44, 46, badgeW, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(beat.badgeText.slice(0, 28), width - badgeW / 2 - 44, 72);

  // Texto principal inferior
  const textY = cardY + cardSize + (isVertical ? 70 : 48);
  ctx.textAlign = 'center';

  if (beatIdx === 3) {
    // Precio animado en COP
    const pop = Math.min(1, (tSec - 6.6) / 0.35);
    ctx.fillStyle = 'rgba(245, 241, 232, 0.65)';
    ctx.font = '600 22px JetBrains Mono, monospace';
    ctx.fillText(`Antes ${script.originalPriceFormatted}`, width / 2, textY);

    ctx.fillStyle = '#FDE68A';
    ctx.font = `800 ${Math.round(54 + pop * 8)}px Plus Jakarta Sans, sans-serif`;
    ctx.fillText(script.priceFormatted, width / 2, textY + 62);

    ctx.fillStyle = '#F5F1E8';
    ctx.font = '700 22px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Envío 24–48h Colombia · Compra hoy', width / 2, textY + 114);
  } else {
    ctx.fillStyle = '#F5F1E8';
    ctx.font = `700 ${isVertical ? 36 : 32}px Plus Jakarta Sans, sans-serif`;
    const nextY = drawWrappedText(
      ctx,
      beat.headline,
      width / 2,
      textY,
      width - 108,
      isVertical ? 42 : 38,
      2
    );

    ctx.fillStyle = accentColor || '#FDBA74';
    ctx.font = `600 ${isVertical ? 20 : 18}px Plus Jakarta Sans, sans-serif`;
    drawWrappedText(
      ctx,
      beat.subline,
      width / 2,
      nextY + 14,
      width - 116,
      26,
      2
    );
  }

  // En escena 2 (giro 360°), mostrar los 3 ganchos comerciales como tarjetas limpias
  if (beatIdx === 1 && isVertical) {
    script.hooks.slice(0, 3).forEach((hook, idx) => {
      const hy = textY + 118 + idx * 54;
      ctx.fillStyle = 'rgba(245, 241, 232, 0.1)';
      drawRoundedRect(ctx, 64, hy, width - 128, 42, 12);
      ctx.fill();
      ctx.fillStyle = '#F5F1E8';
      ctx.font = '600 18px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`0${idx + 1} · ${hook.slice(0, 44)}`, 84, hy + 27);
    });
  }

  // Barra de progreso editorial inferior
  const progressRatio = Math.min(1, tSec / script.durationSec);
  ctx.fillStyle = 'rgba(245, 241, 232, 0.18)';
  drawRoundedRect(ctx, 48, height - 42, width - 96, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#C84B28';
  drawRoundedRect(
    ctx,
    48,
    height - 42,
    Math.max(12, (width - 96) * progressRatio),
    6,
    3
  );
  ctx.fill();
}

self.addEventListener(
  'message',
  (event: MessageEvent<PromoVideoRenderRequest>) => {
    const req = event.data;
    if (!req || req.type !== 'RENDER_PROMO_MP4') return;

    void (async () => {
      const bitmaps = new Map<string, ImageBitmap>();
      try {
        if (
          typeof VideoEncoder === 'undefined' ||
          typeof OffscreenCanvas === 'undefined'
        ) {
          postTyped({
            type: 'UNSUPPORTED',
            reason: 'WebCodecs no disponible en este navegador',
          });
          return;
        }

        const width = req.aspect === '9:16' ? 720 : 1080;
        const height = req.aspect === '9:16' ? 1280 : 1080;
        const fps = req.script.fps || 30;
        const totalFrames = Math.round(req.script.durationSec * fps);

        postTyped({
          type: 'PROGRESS',
          progress: 6,
          stage: 'Preparando fotogramas de estudio...',
        });

        for (const item of req.viewBlobs) {
          try {
            const bmp = await createImageBitmap(item.blob);
            bitmaps.set(item.id, bmp);
          } catch {
            // Ignorar vista corrupta
          }
        }

        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          postTyped({
            type: 'ERROR',
            message: 'No pudimos inicializar OffscreenCanvas 2D.',
          });
          return;
        }

        const format = new Mp4OutputFormat();
        const target = new BufferTarget();
        const output = new Output({ format, target });

        const videoCodec = await getFirstEncodableVideoCodec(
          format.getSupportedVideoCodecs(),
          { width, height }
        );
        if (!videoCodec) {
          postTyped({
            type: 'UNSUPPORTED',
            reason: 'Ningún códec de video MP4 compatible con hardware/WebCodecs.',
          });
          return;
        }

        const videoSource = new CanvasSource(canvas, {
          codec: videoCodec,
          bitrate: QUALITY_HIGH,
        });
        output.addVideoTrack(videoSource, { frameRate: fps });

        const audioCodec = await getFirstEncodableAudioCodec(
          format.getSupportedAudioCodecs(),
          {
            numberOfChannels: req.audioChannels,
            sampleRate: req.audioSampleRate,
          }
        );

        let audioSource: AudioSampleSource | null = null;
        if (audioCodec) {
          audioSource = new AudioSampleSource({
            codec: audioCodec,
            bitrate: QUALITY_HIGH,
          });
          output.addAudioTrack(audioSource);
        }

        await output.start();

        if (audioSource && req.audioPlanar.length > 0) {
          const totalAudioFrames = Math.floor(
            req.audioPlanar.length / req.audioChannels
          );
          const chunkFrames = req.audioSampleRate; // bloques de 1s
          for (let offset = 0; offset < totalAudioFrames; offset += chunkFrames) {
            const len = Math.min(chunkFrames, totalAudioFrames - offset);
            const chunkPlanar = new Float32Array(len * req.audioChannels);
            for (let ch = 0; ch < req.audioChannels; ch++) {
              const chStart = ch * totalAudioFrames + offset;
              chunkPlanar.set(
                req.audioPlanar.subarray(chStart, chStart + len),
                ch * len
              );
            }
            const sample = new AudioSample({
              data: chunkPlanar,
              format: 'f32-planar',
              numberOfChannels: req.audioChannels,
              sampleRate: req.audioSampleRate,
              timestamp: offset / req.audioSampleRate,
            });
            await audioSource.add(sample);
            sample.close();
          }
          audioSource.close();
        }

        for (let frame = 0; frame < totalFrames; frame++) {
          const tSec = frame / fps;
          renderReelFrame(
            ctx,
            width,
            height,
            tSec,
            req.script,
            bitmaps,
            req.bgColor,
            req.accentColor
          );
          await videoSource.add(tSec, 1 / fps);

          if (frame % 15 === 0) {
            const pct = Math.min(
              94,
              12 + Math.round((frame / totalFrames) * 82)
            );
            postTyped({
              type: 'PROGRESS',
              progress: pct,
              stage: `Codificando MP4 (${frame + 1}/${totalFrames} cuadros)...`,
            });
          }
        }

        videoSource.close();
        await output.finalize();

        const mp4Buffer = target.buffer;
        if (!mp4Buffer) {
          postTyped({
            type: 'ERROR',
            message: 'No se generó el buffer MP4 final.',
          });
          return;
        }

        postTyped({ type: 'DONE', mp4Buffer }, [mp4Buffer]);
      } catch (err) {
        postTyped({
          type: 'ERROR',
          message:
            err instanceof Error
              ? err.message
              : 'Error codificando el video promocional.',
        });
      } finally {
        for (const bmp of bitmaps.values()) {
          bmp.close();
        }
      }
    })();
  }
);
