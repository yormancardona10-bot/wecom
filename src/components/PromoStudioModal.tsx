import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Play,
  QrCode,
  Share2,
  ShieldCheck,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { saveProductPromoVideo } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { AiVideoModelId, Product } from '../types/store';
import {
  AI_VIDEO_GATEWAYS,
  AI_VIDEO_MODELS,
  buildSkuReferenceBundle,
  generateAiVideo,
  getAiVideoModel,
  isAiVideoSimulationMode,
  type AiVideoGatewayId,
  type AiVideoGenerationResult,
} from '../utils/aiVideoProviders';
import { haptics } from '../utils/haptics';
import {
  buildFallbackMultiViews,
  generateMultiViewsFromImage,
} from '../utils/multiViewGenerator';
import {
  buildProductPromoShareUrl,
  buildPromoReelScript,
  canEncodePromoMp4,
  detectVideoEncoderSupport,
  synthesizePromoAudioPlanar,
  type PromoAspectRatio,
} from '../utils/promoAudioSynth';
import { renderPromoFlyerPng } from '../utils/promoFlyerCanvas';
import { buildDeterministicQrMatrix } from '../utils/qrSvg';
import { soundFx } from '../utils/soundFx';
import {
  ProductTruthComparator,
  type ApprovePromoVideoPayload,
} from './ProductTruthComparator';
import { ActionButton } from './ui/ActionButton';
import { pushEditorialToast } from './ui/EditorialToast';

interface PromoStudioModalProps {
  isOpen: boolean;
  product: Product | null;
  onClose: () => void;
}

export function PromoStudioModal({
  isOpen,
  product,
  onClose,
}: PromoStudioModalProps) {
  const [activeTab, setActiveTab] = useState<'reel' | 'flyer' | 'ai-video'>(
    'reel'
  );
  const [aspect, setAspect] = useState<PromoAspectRatio>('9:16');
  const [encoderSupported, setEncoderSupported] = useState<boolean>(
    () => detectVideoEncoderSupport().supported
  );

  // Reel state
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoStage, setVideoStage] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [liveClockSec, setLiveClockSec] = useState(0);

  // Flyer state
  const [flyerUrl, setFlyerUrl] = useState<string | null>(null);
  const [flyerElapsedMs, setFlyerElapsedMs] = useState<number>(0);
  const [copiedLink, setCopiedLink] = useState(false);

  // Video IA Estudio state (Fase 21)
  const [aiModel, setAiModel] = useState<AiVideoModelId>('kling-3.0');
  const [aiGateway, setAiGateway] = useState<AiVideoGatewayId>('fal');
  const [aiTakeSeed, setAiTakeSeed] = useState(1);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<AiVideoGenerationResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [publishedPromoVideo, setPublishedPromoVideo] = useState<{
    url: string;
    provider: AiVideoModelId;
  } | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const videoUrlRef = useRef<string | null>(null);

  useDialogA11y(isOpen, onClose);

  const script = useMemo(
    () => (product ? buildPromoReelScript(product) : null),
    [product]
  );

  const category = useMemo(
    () =>
      product
        ? CATEGORIES.find((c) => c.id === product.categoryId) ?? CATEGORIES[0]
        : CATEGORIES[0],
    [product]
  );

  const shareUrl = useMemo(
    () => (product ? buildProductPromoShareUrl(product.id) : ''),
    [product]
  );

  const qrMatrix = useMemo(
    () => (shareUrl ? buildDeterministicQrMatrix(shareUrl, 21) : []),
    [shareUrl]
  );

  const aiSkuReferences = useMemo(
    () =>
      product
        ? buildSkuReferenceBundle(product, product.galleryViews)
        : [],
    [product]
  );

  const aiSimulationMode = useMemo(() => isAiVideoSimulationMode(), []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void canEncodePromoMp4().then((ok) => {
      if (active) setEncoderSupported(ok);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Limpiar URL de video y worker al cerrar o cambiar producto
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    setVideoUrl(null);
    setVideoBlob(null);
    setVideoProgress(0);
    setVideoStage('');
    setVideoError(null);
    setGeneratingVideo(false);
    setLiveClockSec(0);
    setCopiedLink(false);
    setAiResult(null);
    setAiError(null);
    setAiGenerating(false);
    setAiTakeSeed(1);
    setPublishedPromoVideo(null);
  }, [product?.id, aspect, isOpen]);

  // Generar toma Image-to-Video al abrir la pestaña o cambiar motor/gateway/toma
  useEffect(() => {
    if (!isOpen || activeTab !== 'ai-video' || !product) return;
    let cancelled = false;
    setAiGenerating(true);
    setAiError(null);

    void generateAiVideo({
      product,
      model: aiModel,
      gateway: aiGateway,
      referenceViews: product.galleryViews,
      takeSeed: aiTakeSeed,
    })
      .then((res) => {
        if (cancelled) return;
        setAiResult(res);
        setAiGenerating(false);
        if (!res.ok) setAiError(res.message);
      })
      .catch(() => {
        if (cancelled) return;
        setAiGenerating(false);
        setAiError('No pudimos generar la toma IA con las vistas del SKU.');
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, aiModel, aiGateway, aiTakeSeed, product?.id]);

  // Animación en vivo del storyboard (también funciona como respaldo sin VideoEncoder)
  useEffect(() => {
    if (!isOpen || activeTab !== 'reel' || videoUrl) return;
    const timer = window.setInterval(() => {
      setLiveClockSec((prev) => {
        const next = prev + 0.2;
        return next >= 8 ? 0 : Number(next.toFixed(1));
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [isOpen, activeTab, videoUrl]);

  // Generar Flyer PNG instantáneo (< 100ms)
  useEffect(() => {
    if (!isOpen || !product) return;
    let cancelled = false;
    void renderPromoFlyerPng(product, aspect).then((res) => {
      if (!cancelled) {
        setFlyerUrl(res.dataUrl || null);
        setFlyerElapsedMs(res.elapsedMs);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, product, aspect]);

  if (!isOpen || !product || !script) return null;

  const currentBeatIdx =
    liveClockSec >= 6.6
      ? 3
      : liveClockSec >= 4.8
        ? 2
        : liveClockSec >= 2.2
          ? 1
          : 0;
  const currentBeat = script.beats[currentBeatIdx];
  const fallbackViews =
    product.galleryViews && product.galleryViews.length > 0
      ? product.galleryViews
      : buildFallbackMultiViews(product.image);

  const previewAngleImage =
    currentBeatIdx === 1
      ? fallbackViews[Math.floor((liveClockSec * 2) % fallbackViews.length)]?.image ??
        product.image
      : currentBeatIdx === 2
        ? fallbackViews.find((v) => v.id === 'macro')?.image ?? product.image
        : product.image;

  const handleGenerateMp4 = async () => {
    if (!detectVideoEncoderSupport().supported || !encoderSupported) {
      setVideoError(
        'Tu navegador no permite codificar MP4 directo. Usa la vista en vivo o descarga el Flyer PNG con QR.'
      );
      return;
    }

    setGeneratingVideo(true);
    setVideoError(null);
    setVideoProgress(4);
    setVideoStage('Sintetizando audio comercial 44.1 kHz...');

    try {
      const views =
        product.galleryViews && product.galleryViews.length >= 5
          ? product.galleryViews
          : await generateMultiViewsFromImage(
              product.image,
              undefined,
              product.shortLabel
            );

      const viewBlobs: Array<{ id: string; blob: Blob }> = [];
      for (const v of views) {
        try {
          const res = await fetch(v.image);
          if (res.ok) {
            viewBlobs.push({ id: v.id, blob: await res.blob() });
          }
        } catch {
          // Ignorar si alguna vista remota bloquea CORS
        }
      }

      if (viewBlobs.length === 0) {
        const res = await fetch(product.image);
        if (res.ok) {
          viewBlobs.push({ id: 'front', blob: await res.blob() });
        }
      }

      const audio = await synthesizePromoAudioPlanar(8, 44100);

      workerRef.current?.terminate();
      const worker = new Worker(
        new URL('../workers/promoVideo.worker.ts', import.meta.url),
        { type: 'module' }
      );
      workerRef.current = worker;

      worker.onmessage = (
        ev: MessageEvent<
          | { type: 'PROGRESS'; progress: number; stage: string }
          | { type: 'DONE'; mp4Buffer: ArrayBuffer }
          | { type: 'UNSUPPORTED'; reason: string }
          | { type: 'ERROR'; message: string }
        >
      ) => {
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === 'PROGRESS') {
          setVideoProgress(msg.progress);
          setVideoStage(msg.stage);
        } else if (msg.type === 'DONE') {
          const blob = new Blob([msg.mp4Buffer], { type: 'video/mp4' });
          const nextUrl = URL.createObjectURL(blob);
          if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
          videoUrlRef.current = nextUrl;
          setVideoBlob(blob);
          setVideoUrl(nextUrl);
          setVideoProgress(100);
          setVideoStage('Reel MP4 listo para descargar y compartir');
          setGeneratingVideo(false);
          worker.terminate();
          workerRef.current = null;
          soundFx.playReward();
          haptics.success();
        } else if (msg.type === 'UNSUPPORTED') {
          setEncoderSupported(false);
          setVideoError(msg.reason);
          setGeneratingVideo(false);
          worker.terminate();
          workerRef.current = null;
        } else if (msg.type === 'ERROR') {
          setVideoError(msg.message);
          setGeneratingVideo(false);
          worker.terminate();
          workerRef.current = null;
        }
      };

      worker.onerror = () => {
        setVideoError('No pudimos iniciar el codificador MP4 en segundo plano.');
        setGeneratingVideo(false);
        worker.terminate();
        workerRef.current = null;
      };

      worker.postMessage(
        {
          type: 'RENDER_PROMO_MP4',
          aspect,
          script,
          viewBlobs,
          accentColor: category.accentColor,
          bgColor: category.bgColor,
          audioPlanar: audio.planarData,
          audioSampleRate: audio.sampleRate,
          audioChannels: audio.channels,
        },
        [audio.planarData.buffer]
      );
    } catch {
      setGeneratingVideo(false);
      setVideoError('No pudimos preparar los recursos para el Reel MP4.');
    }
  };

  const handleDownloadMp4 = () => {
    if (!videoUrl) return;
    haptics.success();
    const a = document.createElement('a');
    a.href = videoUrl;
    a.download = `wecom-reel-${product.id}-${aspect.replace(':', 'x')}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownloadFlyer = () => {
    if (!flyerUrl) return;
    haptics.success();
    const a = document.createElement('a');
    a.href = flyerUrl;
    a.download = `wecom-flyer-${product.id}-${aspect.replace(':', 'x')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShareNative = async () => {
    haptics.tap();
    const shareText = `${script.cleanTitle} a ${script.priceFormatted} (-${script.discountPercent}% HOY) · Envío 24–48h Colombia`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        if (activeTab === 'reel' && videoBlob && typeof File !== 'undefined') {
          const mp4File = new File(
            [videoBlob],
            `wecom-reel-${product.id}.mp4`,
            { type: 'video/mp4' }
          );
          if (navigator.canShare?.({ files: [mp4File] })) {
            await navigator.share({
              title: script.cleanTitle,
              text: shareText,
              files: [mp4File],
            });
            return;
          }
        }

        if (activeTab === 'flyer' && flyerUrl && typeof File !== 'undefined') {
          const res = await fetch(flyerUrl);
          const pngBlob = await res.blob();
          const pngFile = new File(
            [pngBlob],
            `wecom-flyer-${product.id}.png`,
            { type: 'image/png' }
          );
          if (navigator.canShare?.({ files: [pngFile] })) {
            await navigator.share({
              title: script.cleanTitle,
              text: shareText,
              files: [pngFile],
            });
            return;
          }
        }

        await navigator.share({
          title: `${script.cleanTitle} · WECOM`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Usuario canceló o navegador no soportó archivos; continuar a copiar enlace
      }
    }

    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedLink(true);
      pushEditorialToast({
        title: 'Enlace promocional copiado',
        description: shareUrl,
        tone: 'success',
      });
    } catch {
      pushEditorialToast({
        title: 'Enlace listo para compartir',
        description: shareUrl,
        tone: 'info',
      });
    }
  };

  const handleCopyShareUrl = async () => {
    haptics.tick();
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(true);
    }
  };

  const handleRegenerateAiVideo = () => {
    if (aiGenerating) return;
    setAiTakeSeed((prev) => prev + 1);
  };

  const handleApproveAiVideo = async (payload: ApprovePromoVideoPayload) => {
    if (!product) return;
    const modelSpec = getAiVideoModel(payload.promoVideoProvider);
    const saved = await saveProductPromoVideo(
      product,
      payload.promoVideoUrl,
      payload.promoVideoProvider
    );
    setPublishedPromoVideo({
      url: saved.promoVideoUrl ?? payload.promoVideoUrl,
      provider: saved.promoVideoProvider ?? payload.promoVideoProvider,
    });
    pushEditorialToast({
      title: 'Video IA publicado en la ficha',
      description: `${modelSpec.label} · ${product.shortLabel}`,
      tone: 'success',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-studio-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90dvh] bg-[#FFFFFF] text-[#1A1816] border border-[#E6E6E2] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <div className="shrink-0 px-5 sm:px-7 py-4 border-b border-[#E6E6E2] bg-[#FFFFFF] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#C84B28]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>ESTUDIO PUBLICITARIO EN 1 CLIC</span>
            </div>
            <h2
              id="promo-studio-title"
              className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1816] line-clamp-2 leading-snug"
            >
              Publicidad para {script.cleanTitle}
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar estudio publicitario"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Pestañas + Selector de Formato (9:16 | 1:1) */}
        <div className="shrink-0 px-5 sm:px-7 py-3 border-b border-[#E6E6E2] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Tipo de pieza publicitaria"
            className="flex items-center rounded-xl border border-[#E6E6E2] bg-[#FFFFFF] p-1 gap-1 overflow-x-auto no-scrollbar max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reel'}
              onClick={() => {
                haptics.tick();
                setActiveTab('reel');
              }}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'reel'
                  ? 'bg-[#1A1816] text-white'
                  : 'text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reel MP4 · 8s</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'flyer'}
              onClick={() => {
                haptics.tick();
                setActiveTab('flyer');
              }}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'flyer'
                  ? 'bg-[#1A1816] text-white'
                  : 'text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Flyer con QR</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai-video'}
              onClick={() => {
                haptics.tick();
                setActiveTab('ai-video');
              }}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'ai-video'
                  ? 'bg-[#1A1816] text-white'
                  : 'text-[#57534E] hover:text-[#1A1816]'
              }`}
            >
              <Video className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Video IA Estudio</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Formato de salida"
            className="inline-flex flex-wrap rounded-xl border border-[#E6E6E2] bg-[#FFFFFF] p-1 gap-1 max-w-full"
          >
            {(['9:16', '1:1'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                aria-pressed={aspect === ratio}
                onClick={() => {
                  haptics.tick();
                  setAspect(ratio);
                }}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-mono font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  aspect === ratio
                    ? 'bg-[#C84B28] text-white'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                {ratio === '9:16' ? '9:16 Reels/WhatsApp' : '1:1 Post Feed'}
              </button>
            ))}
          </div>
        </div>

        {/* Contenido Principal */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-7">
          {activeTab === 'reel' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Vista previa MP4 o Storyboard Animado en vivo */}
              <div className="md:col-span-5 flex flex-col items-center">
                {videoUrl ? (
                  <div
                    className={`w-full rounded-2xl overflow-hidden bg-[#1A1816] border border-[#1A1816]/20 shadow-xl ${
                      aspect === '9:16' ? 'max-w-[270px] aspect-[9/16]' : 'max-w-[340px] aspect-square'
                    }`}
                  >
                    <video
                      src={videoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    style={{ backgroundColor: category.bgColor }}
                    className={`relative w-full rounded-2xl overflow-hidden border border-[#C49A45]/50 shadow-xl p-4 flex flex-col justify-between text-white ${
                      aspect === '9:16' ? 'max-w-[270px] aspect-[9/16]' : 'max-w-[340px] aspect-square'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="font-bold tracking-wider">WECOM</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#C84B28] text-white font-bold">
                        {currentBeat.badgeText}
                      </span>
                    </div>

                    <div className="my-auto flex flex-col items-center gap-3">
                      <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden bg-white border border-[#C49A45]/60 shadow-lg">
                        <img
                          src={previewAngleImage}
                          alt={script.cleanTitle}
                          className="w-full h-full object-cover transition-transform duration-500 scale-105"
                        />
                      </div>
                      <div className="text-center space-y-1">
                        <p className="text-sm font-bold leading-tight">
                          {currentBeat.headline}
                        </p>
                        <p className="text-[11px] text-white/80 line-clamp-2">
                          {currentBeat.subline}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono text-white/80">
                        <span>Vista previa 8s</span>
                        <span className="tabular-nums">{liveClockSec.toFixed(1)}s / 8.0s</span>
                      </div>
                      <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, (liveClockSec / 8) * 100)}%` }}
                          className="h-full bg-[#C84B28] transition-all duration-150"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Guion de 4 escenas + Exportación MP4 */}
              <div className="md:col-span-7 space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/10 space-y-2.5">
                  <p className="text-xs font-bold text-[#1A1816]">
                    Guion automático de 8 segundos (30 FPS + audio sintetizado)
                  </p>
                  <ul className="space-y-2 text-xs">
                    {script.beats.map((b, idx) => {
                      const isNow = idx === currentBeatIdx && !videoUrl;
                      return (
                        <li
                          key={b.id}
                          className={`p-2.5 rounded-xl border transition-colors ${
                            isNow
                              ? 'bg-[#1A1816] text-white border-[#1A1816]'
                              : 'bg-[#F8F9FA] text-[#1A1816] border-[#E6E6E2]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] opacity-80">
                            <span>
                              {b.startSec.toFixed(1)}s – {b.endSec.toFixed(1)}s
                            </span>
                            <span>{b.badgeText}</span>
                          </div>
                          <p className="font-bold mt-0.5">{b.headline}</p>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {!encoderSupported && (
                  <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#C84B28]/30 text-xs text-[#7C2D12] space-y-1.5">
                    <p className="font-bold">
                      Modo Vista Animada en Vivo activo
                    </p>
                    <p>
                      Este navegador no habilita VideoEncoder para MP4 en worker. Puedes compartir el enlace directo o descargar el Flyer PNG con QR al instante.
                    </p>
                  </div>
                )}

                {videoError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#9E1B32]/10 border border-[#9E1B32]/20 text-xs font-semibold text-[#9E1B32]"
                  >
                    {videoError}
                  </div>
                )}

                {generatingVideo && (
                  <div className="p-3.5 rounded-xl bg-white border border-[#1A1816]/12 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>{videoStage || 'Renderizando Reel MP4...'}</span>
                      <span className="font-mono tabular-nums">{videoProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#E6E6E2] overflow-hidden">
                      <div
                        style={{ width: `${videoProgress}%` }}
                        className="h-full bg-[#C84B28] transition-all duration-200"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {videoUrl ? (
                    <ActionButton
                      variant="primary"
                      size="md"
                      onClick={handleDownloadMp4}
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Descargar MP4 ({aspect})</span>
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="primary"
                      size="md"
                      loading={generatingVideo}
                      disabled={generatingVideo || !encoderSupported}
                      onClick={() => void handleGenerateMp4()}
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {generatingVideo
                          ? 'Renderizando MP4...'
                          : `Generar Reel MP4 (${aspect})`}
                      </span>
                    </ActionButton>
                  )}

                  <ActionButton
                    variant="secondary"
                    size="md"
                    onClick={() => void handleShareNative()}
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>Compartir</span>
                  </ActionButton>

                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab('flyer')}
                  >
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ir a Flyer QR</span>
                  </ActionButton>
                </div>
              </div>
            </div>
          ) : activeTab === 'flyer' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Preview Flyer PNG con respaldo QR */}
              <div className="md:col-span-5 flex flex-col items-center">
                {flyerUrl ? (
                  <img
                    src={flyerUrl}
                    alt={`Flyer publicitario ${script.cleanTitle}`}
                    className={`w-full rounded-2xl border border-[#E6E6E2] shadow-xl object-contain bg-[#F8F9FA] ${
                      aspect === '9:16' ? 'max-w-[270px]' : 'max-w-[340px]'
                    }`}
                  />
                ) : (
                  <div className="w-full max-w-[300px] p-5 rounded-2xl bg-white border border-[#1A1816]/15 text-center space-y-3">
                    <p className="text-sm font-bold text-[#1A1816]">
                      {script.cleanTitle}
                    </p>
                    <p className="text-lg font-extrabold text-[#C84B28]">
                      {script.priceFormatted}
                    </p>
                    <svg
                      viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                      className="w-28 h-28 mx-auto bg-white p-1 border border-[#1A1816]/10"
                      aria-label={`Código QR para ${shareUrl}`}
                    >
                      {qrMatrix.map((row, r) =>
                        row.map((cell, c) =>
                          cell ? (
                            <rect
                              key={`${r}-${c}`}
                              x={c}
                              y={r}
                              width={1}
                              height={1}
                              fill="#1A1816"
                            />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>
                )}
              </div>

              {/* Detalles del Flyer y enlace directo ?sku=<id> */}
              <div className="md:col-span-7 space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1A1816]">
                      Flyer comercial PNG ({aspect}) con QR directo
                    </span>
                    <span className="font-mono text-[10px] text-[#045743] font-semibold">
                      Renderizado en {Math.max(1, flyerElapsedMs)} ms
                    </span>
                  </div>
                  <p className="text-xs text-[#57534E]">
                    Incluye foto de estudio, precio tachado vs. oferta en COP, insignia -{script.discountPercent}% en terracota y código QR que abre directamente esta pieza en WECOM.
                  </p>
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2]">
                    <code className="text-[11px] font-mono text-[#1A1816] truncate flex-1 min-w-0">
                      {shareUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyShareUrl()}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E6E6E2] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-[#F8F9FA]"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3 h-3 text-[#045743]" aria-hidden="true" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#045743]/10 border border-[#045743]/20 flex items-center gap-2 text-xs text-[#045743] font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Cuando un cliente escanee el QR o abra el enlace, WECOM abrirá la ficha 360° de este producto automáticamente.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <ActionButton
                    variant="primary"
                    size="md"
                    disabled={!flyerUrl}
                    onClick={handleDownloadFlyer}
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Descargar Flyer PNG ({aspect})</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="md"
                    onClick={() => void handleShareNative()}
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>Compartir por WhatsApp / IG</span>
                  </ActionButton>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Configuración Multi-Modelo Image-to-Video */}
              <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1A1816]">
                      Router Multi-Modelo Image-to-Video
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      Elige motor cinematográfico y gateway. Sin URL configurada se activa la simulación local offline.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                      aiSimulationMode
                        ? 'bg-[#FEF3C7] text-[#92400E] border border-[#C49A45]/40'
                        : 'bg-[#045743]/10 text-[#045743] border border-[#045743]/25'
                    }`}
                  >
                    {aiSimulationMode
                      ? 'Modo simulación local offline'
                      : 'Gateway conectado'}
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Motor de video IA"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  {AI_VIDEO_MODELS.map((engine) => (
                    <button
                      key={engine.id}
                      type="button"
                      aria-pressed={aiModel === engine.id}
                      onClick={() => {
                        haptics.tick();
                        setAiModel(engine.id);
                      }}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        aiModel === engine.id
                          ? 'bg-[#1A1816] text-white border-[#1A1816]'
                          : 'bg-[#F8F9FA] text-[#1A1816] border-[#E6E6E2] hover:border-[#1A1816]/35'
                      }`}
                    >
                      <span className="block text-xs font-bold">
                        {engine.label}
                      </span>
                      <span
                        className={`block text-[11px] font-semibold mt-0.5 ${
                          aiModel === engine.id
                            ? 'text-[#FDE68A]'
                            : 'text-[#C84B28]'
                        }`}
                      >
                        {engine.scenario}
                      </span>
                      <span
                        className={`block text-[10px] mt-1 leading-snug ${
                          aiModel === engine.id
                            ? 'text-white/70'
                            : 'text-[#57534E]'
                        }`}
                      >
                        {engine.summary}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#57534E]">
                    Gateway:
                  </span>
                  {AI_VIDEO_GATEWAYS.map((gw) => (
                    <button
                      key={gw.id}
                      type="button"
                      aria-pressed={aiGateway === gw.id}
                      title={gw.summary}
                      onClick={() => {
                        haptics.tick();
                        setAiGateway(gw.id);
                      }}
                      className={`min-h-[34px] px-3 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                        aiGateway === gw.id
                          ? 'bg-[#C84B28] text-white border-[#C84B28]'
                          : 'bg-white text-[#57534E] border-[#1A1816]/15 hover:text-[#1A1816]'
                      }`}
                    >
                      {gw.label}
                    </button>
                  ))}
                </div>

                {/* Fidelidad al SKU: 4 vistas obligatorias */}
                <div className="rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#1A1816]">
                      Fidelidad al SKU · Image-to-Video obligatorio
                    </span>
                    <span className="text-[10px] font-mono text-[#045743] font-semibold">
                      4 referencias: front · left-34 · rear · macro
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {aiSkuReferences.map((frame) => (
                      <div key={frame.view} className="space-y-1 min-w-0">
                        <div className="rounded-lg overflow-hidden border border-[#E6E6E2] bg-white aspect-square">
                          <img
                            src={frame.image}
                            alt={`Referencia ${frame.label}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-[10px] font-semibold text-center text-[#1A1816] truncate">
                          {frame.label}
                        </p>
                        <p className="text-[10px] font-mono text-center text-[#57534E]">
                          {frame.view}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {aiError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#9E1B32]/10 border border-[#9E1B32]/20 text-xs font-semibold text-[#9E1B32]"
                >
                  {aiError}
                </div>
              )}

              {publishedPromoVideo && (
                <div className="p-3.5 rounded-xl bg-[#045743]/10 border border-[#045743]/25 text-xs font-semibold text-[#045743] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Video IA publicado en la ficha con{' '}
                    {getAiVideoModel(publishedPromoVideo.provider).label}.
                  </span>
                </div>
              )}

              <ProductTruthComparator
                product={product}
                result={aiResult}
                generating={aiGenerating}
                onRegenerate={handleRegenerateAiVideo}
                onApprove={handleApproveAiVideo}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
