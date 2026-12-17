import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import {
  analyzeLiveVideoFrame,
  type PhotoQualityReport,
} from '../utils/photoQualityGate';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { ActionButton } from './ui/ActionButton';

interface CameraCaptureOverlayProps {
  targetSide: 'front' | 'rear';
  onCaptureFile: (file: File) => void;
  onClose: () => void;
}

export function CameraCaptureOverlay({
  targetSide,
  onCaptureFile,
  onClose,
}: CameraCaptureOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<'starting' | 'ready' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveReport, setLiveReport] = useState<PhotoQualityReport | null>(null);

  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    const startCamera = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setStatus('error');
        setErrorMsg(
          'Tu navegador no permite cámara en vivo aquí. Puedes subir un archivo JPG, PNG o WebP.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStatus('ready');
      } catch {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg(
            'No obtuvimos permiso de cámara. Sube una fotografía desde tu galería para continuar.'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, []);

  // Evaluación ligera de encuadre y exposición en vivo (~4 fps)
  useEffect(() => {
    if (status !== 'ready') return;
    const timer = window.setInterval(() => {
      if (!videoRef.current) return;
      const report = analyzeLiveVideoFrame(videoRef.current);
      if (report) {
        setLiveReport(report);
      }
    }, 240);
    return () => window.clearInterval(timer);
  }, [status]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const side = Math.min(1200, Math.max(video.videoWidth, video.videoHeight));
    const ratio = side / Math.max(video.videoWidth, video.videoHeight);
    const w = Math.max(1, Math.round(video.videoWidth * ratio));
    const h = Math.max(1, Math.round(video.videoHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File(
          [blob],
          `wecom-${targetSide}-${Date.now()}.jpg`,
          { type: 'image/jpeg' }
        );
        soundFx.playDrop();
        haptics.success();
        onCaptureFile(file);
        onClose();
      },
      'image/jpeg',
      0.9
    );
  };

  const isOptimal = liveReport?.status === 'excellent';
  const isWarn = liveReport?.status === 'warn';

  return (
    <div
      className="rounded-2xl border border-[#1A1816]/15 bg-[#1A1816] text-[#F5F1E8] overflow-hidden space-y-3 p-4"
      role="region"
      aria-label={
        targetSide === 'rear'
          ? 'Cámara guiada para foto trasera real'
          : 'Cámara guiada para foto frontal'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#F5F1E8]">
            {targetSide === 'rear'
              ? 'Cámara · Foto trasera real (180°)'
              : 'Cámara · Foto frontal principal'}
          </p>
          <p className="text-[11px] text-[#F5F1E8]/70 truncate">
            {targetSide === 'rear'
              ? 'Gira la pieza 180° y céntrala dentro de la retícula'
              : 'Coloca la pieza sobre un fondo claro y uniforme'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar cámara"
          className="min-w-[34px] min-h-[34px] rounded-lg border border-white/15 flex items-center justify-center text-[#F5F1E8]/80 hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {status === 'error' ? (
        <div className="p-5 rounded-xl bg-white/5 border border-white/10 text-center space-y-2">
          <AlertTriangle
            className="w-5 h-5 text-[#FDBA74] mx-auto"
            aria-hidden="true"
          />
          <p className="text-xs text-[#F5F1E8]/85 max-w-[34ch] mx-auto">
            {errorMsg}
          </p>
        </div>
      ) : (
        <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-black border border-white/15">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="w-full h-full object-cover"
          />

          {/* Retícula guía adaptativa en SVG 1px */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 300"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            {/* Guías de tercios */}
            <line
              x1="133"
              y1="0"
              x2="133"
              y2="300"
              stroke="rgba(245,241,232,0.22)"
              strokeWidth="1"
            />
            <line
              x1="266"
              y1="0"
              x2="266"
              y2="300"
              stroke="rgba(245,241,232,0.22)"
              strokeWidth="1"
            />
            <line
              x1="0"
              y1="100"
              x2="400"
              y2="100"
              stroke="rgba(245,241,232,0.22)"
              strokeWidth="1"
            />
            <line
              x1="0"
              y1="200"
              x2="400"
              y2="200"
              stroke="rgba(245,241,232,0.22)"
              strokeWidth="1"
            />

            {/* Marco central adaptativo */}
            <rect
              x="75"
              y="35"
              width="250"
              height="230"
              rx="14"
              fill="none"
              stroke={isOptimal ? '#86EFAC' : isWarn ? '#FDBA74' : '#C49A45'}
              strokeWidth="1.5"
              strokeDasharray={isOptimal ? undefined : '8 6'}
            />
          </svg>

          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 bg-[#1A1816]/85 border border-white/15 rounded-lg px-3 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#F5F1E8]">
              {isOptimal ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-[#86EFAC] shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="w-3.5 h-3.5 text-[#FDBA74] shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>
                {liveReport?.guidanceLabel ??
                  (status === 'starting'
                    ? 'Iniciando lente del estudio...'
                    : 'Centra la pieza dentro del marco')}
              </span>
            </span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <ActionButton
          type="button"
          variant="secondary"
          surface="dark"
          size="sm"
          onClick={onClose}
        >
          Cancelar
        </ActionButton>
        <ActionButton
          type="button"
          variant="primary"
          surface="dark"
          size="sm"
          disabled={status !== 'ready'}
          onClick={handleCapture}
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Capturar ahora</span>
        </ActionButton>
      </div>
    </div>
  );
}
