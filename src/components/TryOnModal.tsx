import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Camera,
  Download,
  ImagePlus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { Product, ProductVariant } from '../types/store';
import { haptics } from '../utils/haptics';
import { installMediaPipeConsoleGuard } from '../utils/mediapipeConsoleGuard';
import { ActionButton } from './ui/ActionButton';

interface TryOnModalProps {
  isOpen: boolean;
  product: Product;
  activeVariant?: ProductVariant;
  remainingStock: number;
  onSelectVariant: (variantId: string) => void;
  onDropInBasket: () => void;
  onClose: () => void;
}

interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

type FaceLandmarkerInstance = {
  detectForVideo: (
    videoFrame: HTMLVideoElement,
    timestamp: number
  ) => { faceLandmarks?: LandmarkPoint[][] };
  detect: (image: HTMLImageElement | HTMLCanvasElement) => {
    faceLandmarks?: LandmarkPoint[][];
  };
  close: () => void;
};

type RuntimeBackend = 'loading' | 'webgpu-mediapipe' | 'cpu-mediapipe' | 'manual-fallback';
type SourceMode = 'camera' | 'portrait';

interface OverlayTransform {
  centerX: number;
  centerY: number;
  ipdPx: number;
  rollRad: number;
  yawFactor: number;
  templeWidthPx: number;
}

function drawEditorialPortrait(
  canvas: HTMLCanvasElement,
  preset: 'studio-a' | 'studio-b'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  if (preset === 'studio-a') {
    bgGrad.addColorStop(0, '#E9E2D4');
    bgGrad.addColorStop(1, '#D5CBB8');
  } else {
    bgGrad.addColorStop(0, '#DFD7C8');
    bgGrad.addColorStop(1, '#C9BCA6');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Grilla sutil editorial 1px
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h * 0.44);
  ctx.lineTo(w, h * 0.44);
  ctx.stroke();

  const cx = w * 0.5;
  const cy = h * 0.45;
  const tilt = preset === 'studio-b' ? -0.05 : 0.03;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Hombros / cuello
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.36, w * 0.28, h * 0.19, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = preset === 'studio-a' ? '#D6A684' : '#C38B68';
  ctx.fillRect(-w * 0.055, h * 0.14, w * 0.11, h * 0.12);

  // Rostro estilizado editorial para calibración
  ctx.fillStyle = preset === 'studio-a' ? '#DFB393' : '#CC9673';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.165, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cabello superior
  ctx.fillStyle = '#1C1917';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.12, w * 0.175, h * 0.125, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Cejas
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.095, -h * 0.055);
  ctx.quadraticCurveTo(-w * 0.06, -h * 0.072, -w * 0.025, -h * 0.052);
  ctx.moveTo(w * 0.025, -h * 0.052);
  ctx.quadraticCurveTo(w * 0.06, -h * 0.072, w * 0.095, -h * 0.055);
  ctx.stroke();

  // Ojos
  ctx.fillStyle = '#1C1917';
  ctx.beginPath();
  ctx.ellipse(-w * 0.062, -h * 0.02, 7, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.062, -h * 0.02, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nariz y boca minimalista
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.015);
  ctx.lineTo(preset === 'studio-b' ? -5 : 3, h * 0.05);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(158, 27, 50, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w * 0.04, h * 0.105);
  ctx.quadraticCurveTo(0, h * 0.12, w * 0.04, h * 0.105);
  ctx.stroke();

  ctx.restore();
}

function drawProductOverlay25D(
  ctx: CanvasRenderingContext2D,
  product: Product,
  variant: ProductVariant | undefined,
  transform: OverlayTransform
): void {
  const frameColor = variant?.colorHex || '#1C1917';
  const isHeadphones = product.id.includes('studio-anc') || product.categoryId === 'tech-core';
  const isBlueBlock = product.id.includes('blueblock');

  ctx.save();
  ctx.translate(transform.centerX, transform.centerY);
  ctx.rotate(transform.rollRad);

  const yawScale = Math.max(0.76, 1 - Math.abs(transform.yawFactor) * 0.45);
  ctx.scale(yawScale, 1);

  if (isHeadphones) {
    // Overlay 2.5D Audífonos Studio ANC sobre sienes y arco craneal
    const halfSpan = Math.max(70, transform.templeWidthPx * 0.64);
    const arcHeight = halfSpan * 1.15;

    // Diadema superior
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = Math.max(10, halfSpan * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -arcHeight * 0.15, halfSpan, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();

    // Detalle interno metálico
    ctx.strokeStyle = 'rgba(245, 241, 232, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -arcHeight * 0.15, halfSpan - 3, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Copas izquierda y derecha
    const cupW = halfSpan * 0.28;
    const cupH = halfSpan * 0.48;
    [-halfSpan, halfSpan].forEach((xPos) => {
      ctx.save();
      ctx.translate(xPos, 8);
      ctx.fillStyle = frameColor;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-cupW / 2, -cupH / 2, cupW, cupH, cupW * 0.45);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
    return;
  }

  // Overlay 2.5D Gafas / Montura (Optics & Film)
  const totalWidth = Math.max(110, transform.ipdPx * 2.25);
  const lensW = totalWidth * 0.39;
  const lensH = lensW * 0.72;
  const bridgeW = totalWidth * 0.14;
  const leftCenterX = -(bridgeW / 2 + lensW / 2);
  const rightCenterX = bridgeW / 2 + lensW / 2;

  // Sombra suave bajo la montura
  ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  // Puente nasal
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = Math.max(4, lensW * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-bridgeW * 0.65, -lensH * 0.12);
  ctx.quadraticCurveTo(0, -lensH * 0.24, bridgeW * 0.65, -lensH * 0.12);
  ctx.stroke();

  // Varillas en perspectiva
  ctx.lineWidth = Math.max(3, lensW * 0.07);
  ctx.beginPath();
  ctx.moveTo(leftCenterX - lensW / 2, -lensH * 0.18);
  ctx.lineTo(leftCenterX - lensW * 0.72, -lensH * 0.32);
  ctx.moveTo(rightCenterX + lensW / 2, -lensH * 0.18);
  ctx.lineTo(rightCenterX + lensW * 0.72, -lensH * 0.32);
  ctx.stroke();

  // Lentes + aro en acetato
  [leftCenterX, rightCenterX].forEach((lx) => {
    const grad = ctx.createLinearGradient(
      lx - lensW / 2,
      -lensH / 2,
      lx + lensW / 2,
      lensH / 2
    );
    if (isBlueBlock) {
      grad.addColorStop(0, 'rgba(147, 197, 253, 0.24)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
      grad.addColorStop(1, 'rgba(59, 130, 246, 0.18)');
    } else {
      grad.addColorStop(0, 'rgba(28, 25, 23, 0.78)');
      grad.addColorStop(0.55, 'rgba(68, 64, 60, 0.66)');
      grad.addColorStop(1, 'rgba(28, 25, 23, 0.84)');
    }

    ctx.fillStyle = grad;
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = Math.max(5, lensW * 0.105);

    ctx.beginPath();
    ctx.roundRect(
      lx - lensW / 2,
      -lensH / 2,
      lensW,
      lensH,
      [lensW * 0.22, lensW * 0.22, lensW * 0.38, lensW * 0.38]
    );
    ctx.fill();
    ctx.stroke();

    // Brillo especular editorial sobre lente
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx - lensW * 0.28, -lensH * 0.26);
    ctx.lineTo(lx - lensW * 0.06, -lensH * 0.08);
    ctx.stroke();
    ctx.restore();
  });

  ctx.restore();
}

export default function TryOnModal({
  isOpen,
  product,
  activeVariant,
  remainingStock,
  onSelectVariant,
  onDropInBasket,
  onClose,
}: TryOnModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const portraitBufferRef = useRef<HTMLCanvasElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarkerInstance | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const [sourceMode, setSourceMode] = useState<SourceMode>('camera');
  const [backend, setBackend] = useState<RuntimeBackend>('loading');
  const [statusMessage, setStatusMessage] = useState(
    'Inicializando FaceLandmarker 478 pts en GPU local...'
  );
  const [portraitPreset, setPortraitPreset] = useState<'studio-a' | 'studio-b' | 'upload'>('studio-a');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [manualScale, setManualScale] = useState(1);
  const [manualOffset, setManualOffset] = useState({ x: 0, y: 0 });
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [faceDetected, setFaceDetected] = useState(false);

  const draggingManualRef = useRef(false);
  const lastDragRef = useRef({ x: 0, y: 0 });
  const faceDetectedRef = useRef(false);
  const uploadedUrlRef = useRef<string | null>(null);
  const renderParamsRef = useRef({
    product,
    activeVariant,
    manualScale,
    manualOffset,
  });
  renderParamsRef.current = {
    product,
    activeVariant,
    manualScale,
    manualOffset,
  };

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      window.clearTimeout(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  // Carga diferida de @mediapipe/tasks-vision solo cuando el modal está abierto
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const initLandmarker = async () => {
      try {
        setBackend('loading');
        installMediaPipeConsoleGuard();
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
        );

        const modelUrl =
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

        let instance: FaceLandmarkerInstance;
        let usedGpu = false;
        try {
          instance = (await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: modelUrl,
              delegate: 'GPU',
            },
            runningMode: sourceMode === 'camera' ? 'VIDEO' : 'IMAGE',
            numFaces: 1,
          })) as unknown as FaceLandmarkerInstance;
          usedGpu = true;
        } catch {
          instance = (await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: modelUrl,
              delegate: 'CPU',
            },
            runningMode: sourceMode === 'camera' ? 'VIDEO' : 'IMAGE',
            numFaces: 1,
          })) as unknown as FaceLandmarkerInstance;
        }

        if (cancelled) {
          instance.close();
          return;
        }

        landmarkerRef.current?.close();
        landmarkerRef.current = instance;
        setBackend(usedGpu ? 'webgpu-mediapipe' : 'cpu-mediapipe');
        setStatusMessage(
          usedGpu
            ? 'FaceLandmarker 478 pts activo (GPU local · cero servidores)'
            : 'FaceLandmarker 478 pts activo (WASM CPU local)'
        );
      } catch {
        if (cancelled) return;
        setBackend('manual-fallback');
        setStatusMessage(
          'Modo ajuste editorial local activo (arrastra o escala directamente)'
        );
      }
    };

    void initLandmarker();

    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceMode]);

  // Inicializa cámara o cambia automáticamente a retrato de prueba si se niega permiso
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    if (sourceMode !== 'camera') {
      stopCamera();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setSourceMode('portrait');
        setStatusMessage('Cámara no disponible · Usando retrato de prueba local');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
      } catch {
        if (cancelled) return;
        setSourceMode('portrait');
        setStatusMessage(
          'Permiso de cámara denegado · Modo retrato estático activado'
        );
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, sourceMode, stopCamera]);

  const computeTransformFromLandmarks = useCallback(
    (
      landmarks: LandmarkPoint[],
      width: number,
      height: number,
      mirrored: boolean,
      scaleFactor: number,
      offset: { x: number; y: number }
    ): OverlayTransform => {
      const mapX = (nx: number) => (mirrored ? (1 - nx) * width : nx * width);
      const mapY = (ny: number) => ny * height;

      const leftEye = landmarks[33] ?? landmarks[133];
      const rightEye = landmarks[263] ?? landmarks[362];
      const noseBridge = landmarks[168] ?? landmarks[6];
      const leftTemple = landmarks[234];
      const rightTemple = landmarks[454];

      const lx = mapX(leftEye.x);
      const ly = mapY(leftEye.y);
      const rx = mapX(rightEye.x);
      const ry = mapY(rightEye.y);

      const midX = (lx + rx) / 2;
      const midY = (ly + ry) / 2;
      const nx = mapX(noseBridge.x);
      const ny = mapY(noseBridge.y);

      const ipdPx = Math.hypot(rx - lx, ry - ly) * scaleFactor;
      const rollRad = Math.atan2(ry - ly, rx - lx);
      const yawFactor =
        ipdPx > 1 ? Math.max(-0.6, Math.min(0.6, (nx - midX) / ipdPx)) : 0;
      const templeWidthPx =
        leftTemple && rightTemple
          ? Math.hypot(
              mapX(rightTemple.x) - mapX(leftTemple.x),
              mapY(rightTemple.y) - mapY(leftTemple.y)
            ) * scaleFactor
          : ipdPx * 2.1;

      return {
        centerX: (midX * 0.7 + nx * 0.3) + offset.x,
        centerY: (midY * 0.7 + ny * 0.3) + offset.y,
        ipdPx,
        rollRad,
        yawFactor,
        templeWidthPx,
      };
    },
    []
  );

  // Bucle en tiempo real para cámara sin reiniciar rAF al ajustar sliders/drag
  useEffect(() => {
    if (!isOpen || sourceMode !== 'camera') return;
    let lastTimestamp = -1;
    let active = true;

    const updateFaceDetected = (detected: boolean) => {
      if (faceDetectedRef.current !== detected) {
        faceDetectedRef.current = detected;
        setFaceDetected(detected);
      }
    };

    const renderFrame = () => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const {
        product: currProduct,
        activeVariant: currVariant,
        manualScale: currScale,
        manualOffset: currOffset,
      } = renderParamsRef.current;

      if (video && canvas && video.readyState >= 2) {
        const w = canvas.width;
        const h = canvas.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, 0, 0, w, h);
          ctx.restore();

          let transform: OverlayTransform = {
            centerX: w * 0.5 + currOffset.x,
            centerY: h * 0.44 + currOffset.y,
            ipdPx: w * 0.14 * currScale,
            rollRad: 0,
            yawFactor: 0,
            templeWidthPx: w * 0.32 * currScale,
          };

          const landmarker = landmarkerRef.current;
          if (landmarker && backend !== 'manual-fallback') {
            const now = performance.now();
            if (now > lastTimestamp) {
              lastTimestamp = now;
              try {
                const res = landmarker.detectForVideo(video, now);
                const face = res.faceLandmarks?.[0];
                if (face && face.length > 263) {
                  updateFaceDetected(true);
                  transform = computeTransformFromLandmarks(
                    face,
                    w,
                    h,
                    true,
                    currScale,
                    currOffset
                  );
                } else {
                  updateFaceDetected(false);
                }
              } catch {
                // Continuar con último encuadre estable
              }
            }
          }

          drawProductOverlay25D(ctx, currProduct, currVariant, transform);
        }
      }

      if (!reducedMotion) {
        rafRef.current = window.requestAnimationFrame(renderFrame);
      } else {
        rafRef.current = window.setTimeout(
          () => void renderFrame(),
          120
        ) as unknown as number;
      }
    };

    rafRef.current = window.requestAnimationFrame(renderFrame);
    return () => {
      active = false;
      window.cancelAnimationFrame(rafRef.current);
      window.clearTimeout(rafRef.current);
    };
  }, [isOpen, sourceMode, backend, reducedMotion, computeTransformFromLandmarks]);

  // Render en modo retrato estático o foto subida
  useEffect(() => {
    if (!isOpen || sourceMode !== 'portrait') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!portraitBufferRef.current) {
      const buf = document.createElement('canvas');
      buf.width = canvas.width;
      buf.height = canvas.height;
      portraitBufferRef.current = buf;
    }
    const buffer = portraitBufferRef.current;

    const applyDetectionAndDraw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);

      let transform: OverlayTransform = {
        centerX: canvas.width * 0.5 + manualOffset.x,
        centerY:
          canvas.height * (portraitPreset === 'studio-a' ? 0.43 : 0.43) +
          manualOffset.y,
        ipdPx: canvas.width * 0.125 * manualScale,
        rollRad: portraitPreset === 'studio-b' ? -0.05 : 0.03,
        yawFactor: portraitPreset === 'studio-b' ? -0.08 : 0.04,
        templeWidthPx: canvas.width * 0.31 * manualScale,
      };

      const landmarker = landmarkerRef.current;
      if (landmarker && backend !== 'manual-fallback') {
        try {
          const res = landmarker.detect(buffer);
          const face = res.faceLandmarks?.[0];
          if (face && face.length > 263) {
            faceDetectedRef.current = true;
            setFaceDetected(true);
            transform = computeTransformFromLandmarks(
              face,
              canvas.width,
              canvas.height,
              false,
              manualScale,
              manualOffset
            );
          } else {
            faceDetectedRef.current = false;
            setFaceDetected(false);
          }
        } catch {
          faceDetectedRef.current = false;
          setFaceDetected(false);
        }
      }

      drawProductOverlay25D(ctx, product, activeVariant, transform);
    };

    if (portraitPreset === 'upload' && uploadedImageUrl) {
      let cancelled = false;
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        const bctx = buffer.getContext('2d');
        if (!bctx) return;
        bctx.fillStyle = '#E9E2D4';
        bctx.fillRect(0, 0, buffer.width, buffer.height);
        const ratio = Math.max(
          buffer.width / img.width,
          buffer.height / img.height
        );
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        bctx.drawImage(
          img,
          (buffer.width - dw) / 2,
          (buffer.height - dh) / 2,
          dw,
          dh
        );
        applyDetectionAndDraw();
      };
      img.src = uploadedImageUrl;
      return () => {
        cancelled = true;
      };
    }

    drawEditorialPortrait(
      buffer,
      portraitPreset === 'studio-b' ? 'studio-b' : 'studio-a'
    );
    applyDetectionAndDraw();
  }, [
    isOpen,
    sourceMode,
    portraitPreset,
    uploadedImageUrl,
    backend,
    product,
    activeVariant,
    manualScale,
    manualOffset,
    computeTransformFromLandmarks,
  ]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setSnapshotUrl(null);
      faceDetectedRef.current = false;
      setFaceDetected(false);
    }
  }, [isOpen, stopCamera]);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    return () => {
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      if (uploadedUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(uploadedUrlRef.current);
        uploadedUrlRef.current = null;
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleUploadPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    haptics.tap();
    if (uploadedUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(uploadedUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    uploadedUrlRef.current = nextUrl;
    setUploadedImageUrl(nextUrl);
    setPortraitPreset('upload');
    setSourceMode('portrait');
    setManualOffset({ x: 0, y: 0 });
    setManualScale(1);
  };

  const handleCaptureSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    haptics.success();
    const url = canvas.toDataURL('image/png');
    setSnapshotUrl(url);
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    draggingManualRef.current = true;
    lastDragRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingManualRef.current) return;
    const dx = e.clientX - lastDragRef.current.x;
    const dy = e.clientY - lastDragRef.current.y;
    lastDragRef.current = { x: e.clientX, y: e.clientY };
    setManualOffset((prev) => ({
      x: Math.max(-120, Math.min(120, prev.x + dx)),
      y: Math.max(-120, Math.min(120, prev.y + dy)),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tryon-modal-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90dvh] overflow-hidden bg-[#FFFFFF] text-[#1A1816] border border-[#E6E6E2] rounded-3xl shadow-2xl flex flex-col"
      >
        {/* Cabecera Editorial 1px */}
        <div className="shrink-0 px-5 py-3.5 border-b border-[#E6E6E2] bg-[#FFFFFF] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28]">
                PROBADOR VIRTUAL 2.5D · PRIVACIDAD LOCAL
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 border border-[#E6E6E2] bg-[#F8F9FA] rounded-full text-[#57534E]">
                {backend === 'webgpu-mediapipe'
                  ? 'GPU · 478 PTS'
                  : backend === 'cpu-mediapipe'
                    ? 'WASM · 478 PTS'
                    : backend === 'loading'
                      ? 'CARGANDO IA...'
                      : 'AJUSTE MANUAL'}
              </span>
            </div>
            <h2
              id="tryon-modal-title"
              className="text-base sm:text-lg font-semibold truncate mt-0.5 text-[#1A1816]"
            >
              {product.name}
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar probador virtual"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Contenido Principal */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Visor Canvas + HUD 1px */}
          <div className="md:col-span-7 space-y-3 min-w-0">
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#E6E6E2] bg-[#F8F9FA]">
              <video ref={videoRef} playsInline muted className="hidden" />
              <canvas
                ref={canvasRef}
                width={640}
                height={480}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={() => {
                  draggingManualRef.current = false;
                }}
                onPointerCancel={() => {
                  draggingManualRef.current = false;
                }}
                className="w-full h-full object-cover cursor-move touch-none"
              />

              {/* HUD Editorial Superior */}
              <div className="pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#1C1917]/80 text-white font-mono text-[10px] border border-white/20 backdrop-blur-xs">
                  {sourceMode === 'camera'
                    ? faceDetected
                      ? 'ROSTRO DETECTADO · EN VIVO'
                      : 'BUSCANDO ROSTRO...'
                    : 'MODO RETRATO LOCAL'}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF]/90 text-[#1A1816] font-mono text-[10px] border border-[#E6E6E2]">
                  CERO SUBIDA A SERVIDOR
                </span>
              </div>

              {/* Botón Flotante de Captura Rápida */}
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCaptureSnapshot}
                  className="bg-[#FFFFFF]/95 shadow-md hover:bg-white"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Captura rápida</span>
                </ActionButton>
              </div>
            </div>

            <p className="font-mono text-[11px] text-[#57534E]">{statusMessage}</p>

            {/* Controles de fuente: Cámara / Retratos / Subir foto */}
            <div className="flex flex-wrap items-center gap-2.5">
              <ActionButton
                variant="pill-filter"
                active={sourceMode === 'camera'}
                onClick={() => {
                  haptics.tick();
                  setSourceMode('camera');
                }}
              >
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cámara en vivo</span>
              </ActionButton>

              <ActionButton
                variant="pill-filter"
                active={sourceMode === 'portrait' && portraitPreset === 'studio-a'}
                onClick={() => {
                  haptics.tick();
                  setPortraitPreset('studio-a');
                  setSourceMode('portrait');
                }}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retrato 01</span>
              </ActionButton>

              <ActionButton
                variant="pill-filter"
                active={sourceMode === 'portrait' && portraitPreset === 'studio-b'}
                onClick={() => {
                  haptics.tick();
                  setPortraitPreset('studio-b');
                  setSourceMode('portrait');
                }}
              >
                <span>Retrato 02</span>
              </ActionButton>

              <label className="min-h-[44px] sm:h-9 sm:min-h-[36px] px-4 rounded-full bg-[#F8F9FA] hover:bg-[#E6E6E2]/60 border border-[#E6E6E2] text-[#1A1816] text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Subir foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadPhoto}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Panel Lateral: Variantes, Calibración Fina, Captura y Compra Directa */}
          <div className="md:col-span-5 space-y-4 min-w-0">
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] space-y-3">
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-xl font-bold text-[#1C1917]">
                  {formatCOP(product.price + (activeVariant?.priceDelta ?? 0))}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#9E1B32]/10 text-[#9E1B32] text-[11px] font-bold">
                  -{product.discountPercent}% HOY
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#57534E]">
                  Acabado / Variante en prueba:
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const active = v.id === activeVariant?.id;
                    return (
                      <ActionButton
                        key={v.id}
                        variant="pill-filter"
                        active={active}
                        onClick={() => {
                          haptics.tick();
                          onSelectVariant(v.id);
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: v.colorHex }}
                          aria-hidden="true"
                        />
                        <span>{v.label}</span>
                      </ActionButton>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-[#1C1917]/10 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#57534E]">
                    Escala de calce ({Math.round(manualScale * 100)}%)
                  </span>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setManualScale(1);
                      setManualOffset({ x: 0, y: 0 });
                    }}
                    className="text-[#C84B28] hover:text-[#C84B28] px-2"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Centrar</span>
                  </ActionButton>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  value={manualScale}
                  onChange={(e) => setManualScale(Number(e.target.value))}
                  className="w-full accent-[#C84B28] cursor-pointer"
                />
                <p className="text-[10px] text-[#57534E]">
                  Tip: también puedes arrastrar directamente sobre el visor para afinar la posición.
                </p>
              </div>
            </div>

            {snapshotUrl && (
              <div className="p-3 rounded-2xl bg-white border border-[#1C1917]/12 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    <span>Captura lista</span>
                  </span>
                  <a
                    href={snapshotUrl}
                    download={`wecom-tryon-${product.shortLabel.toLowerCase().replace(/\s+/g, '-')}.png`}
                    className="inline-flex items-center gap-1 text-[#C84B28] font-bold hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Descargar PNG</span>
                  </a>
                </div>
                <img
                  src={snapshotUrl}
                  alt={`Captura del probador virtual: ${product.name}`}
                  className="w-full h-28 object-cover rounded-xl border border-[#1C1917]/10"
                />
              </div>
            )}

            <ActionButton
              variant="primary"
              size="md"
              fullWidth
              disabled={remainingStock <= 0}
              onClick={() => {
                haptics.success();
                onDropInBasket();
                onClose();
              }}
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>
                {remainingStock <= 0 ? 'Variante agotada' : 'Agregar a tu bolsa'}
              </span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
