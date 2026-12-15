import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Eye, Sparkles } from 'lucide-react';
import { fireEditorialConfetti } from '../hooks/useGamificationStore';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import {
  probeWebGLCapabilities,
  useReducedMotionPreference,
} from '../utils/webglSupport';
import { ActionButton } from './ui/ActionButton';

const ScratchCard3DCanvas = lazy(() => import('./three/ScratchCard3DCanvas'));

interface ScratchCardModalProps {
  hasScratchedToday: boolean;
  lastScratchPrize: string | null;
  onCompleteScratch: (code: string, bonusPoints: number) => void;
  onApplyCoupon: (code: string) => void;
}

const POSSIBLE_PRIZES = [
  {
    code: 'SCRATCH15',
    label: '15% EXTRA',
    desc: 'Válido en compras desde $40.000 COP',
  },
  {
    code: 'SCRATCH10',
    label: '10% EXTRA',
    desc: 'Sin monto mínimo de compra hoy',
  },
];

const REVEAL_THRESHOLD_PCT = 55;

export function ScratchCardModal({
  hasScratchedToday,
  lastScratchPrize,
  onCompleteScratch,
  onApplyCoupon,
}: ScratchCardModalProps) {
  const reducedMotion = useReducedMotionPreference();
  const webgl = useMemo(() => probeWebGLCapabilities(), []);
  const use3D = webgl.supported && !reducedMotion;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const completedRef = useRef(hasScratchedToday);
  const lastTickAtRef = useRef(0);
  const lastSampleAtRef = useRef(0);

  const [revealed, setRevealed] = useState(hasScratchedToday);
  const [scratchPct, setScratchPct] = useState(hasScratchedToday ? 100 : 0);
  const [copied, setCopied] = useState(false);

  const [prize] = useState(() => {
    if (lastScratchPrize) {
      return (
        POSSIBLE_PRIZES.find((p) => p.code === lastScratchPrize) ??
        POSSIBLE_PRIZES[0]
      );
    }
    return POSSIBLE_PRIZES[Math.floor(Math.random() * POSSIBLE_PRIZES.length)];
  });

  useEffect(() => {
    if (hasScratchedToday || revealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Textura editorial metálica arena/bronce con trama 1px
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#DFC496');
    grad.addColorStop(0.5, '#C7A06B');
    grad.addColorStop(1, '#A97F4B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(26, 24, 22, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 16; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 16, h);
      ctx.stroke();
    }

    ctx.fillStyle = '#1A1816';
    ctx.font = '700 13px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'Desliza tu dedo o ratón aquí para descubrir tu premio',
      w / 2,
      h / 2 - 6
    );
    ctx.fillStyle = 'rgba(26, 24, 22, 0.72)';
    ctx.font = '600 11px JetBrains Mono, monospace';
    ctx.fillText('WECOM · LÁMINA DE PREMIO DIARIO', w / 2, h / 2 + 16);
  }, [hasScratchedToday, revealed]);

  const finalizeReveal = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setScratchPct(100);
    setRevealed(true);
    haptics.reward();
    soundFx.playReward();
    fireEditorialConfetti();
    onCompleteScratch(prize.code, 40);
  };

  const checkScratchedArea = () => {
    if (completedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imgData.data;
    let transparent = 0;
    const stride = 16;
    const totalSamples = Math.floor(pixels.length / stride);

    for (let i = 3; i < pixels.length; i += stride) {
      if (pixels[i] < 128) transparent++;
    }

    const pct = Math.min(100, Math.round((transparent / totalSamples) * 100));
    setScratchPct(pct);

    if (pct >= REVEAL_THRESHOLD_PCT) {
      finalizeReveal();
    }
  };

  const scratchAt = (clientX: number, clientY: number) => {
    if (completedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    const now = performance.now();
    if (now - lastTickAtRef.current > 95) {
      lastTickAtRef.current = now;
      haptics.tick();
    }
    if (now - lastSampleAtRef.current > 150) {
      lastSampleAtRef.current = now;
      checkScratchedArea();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prize.code);
    } catch {
      // Ignore clipboard permissions
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between text-xs text-[#57534E]">
        <span>
          {revealed
            ? 'Tarjeta descubierta hoy (+40 pts)'
            : `Raspa al menos el ${REVEAL_THRESHOLD_PCT}% para revelar tu código`}
        </span>
        <span className="font-mono font-semibold tabular-nums">
          {scratchPct}%
        </span>
      </div>

      {/* Tarjeta Física Raspa y Gana (3D metálico o respaldo 2D canvas) */}
      {(() => {
        const card2DNode = (
          <div className="relative h-48 rounded-2xl overflow-hidden bg-white border border-[#1C1917]/15 flex flex-col items-center justify-center p-5 text-center select-none shadow-sm">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#2F5E4E]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Premio Revelado (+40 pts)</span>
              </span>
              <p className="text-2xl font-extrabold text-[#1A1816]">{prize.label}</p>
              <p className="font-mono text-base font-bold text-[#C84B28] tracking-wider">
                {prize.code}
              </p>
              <p className="text-xs text-[#57534E]">{prize.desc}</p>
            </div>

            {!revealed && (
              <canvas
                ref={canvasRef}
                width={460}
                height={192}
                aria-label="Área raspable para descubrir tu premio"
                onPointerDown={(e) => {
                  isDrawingRef.current = true;
                  (e.target as HTMLCanvasElement).setPointerCapture?.(e.pointerId);
                  scratchAt(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDrawingRef.current) return;
                  scratchAt(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  isDrawingRef.current = false;
                  checkScratchedArea();
                }}
                onPointerCancel={() => {
                  isDrawingRef.current = false;
                  checkScratchedArea();
                }}
                className="absolute inset-0 w-full h-full touch-none cursor-crosshair transition-opacity duration-300"
              />
            )}
          </div>
        );

        if (use3D) {
          return (
            <Suspense fallback={card2DNode}>
              <ScratchCard3DCanvas
                prizeLabel={prize.label}
                prizeCode={prize.code}
                prizeDesc={prize.desc}
                revealed={revealed}
                onProgressPct={(pct) => setScratchPct(pct)}
                onScratchTick={() => haptics.tick()}
                onRevealComplete={finalizeReveal}
                fallback2d={card2DNode}
                overlay={
                  <div className="p-3 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-black/55 text-[#F5F1E8] border border-white/15">
                      Placa VIP 3D
                    </span>
                    <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-md bg-black/55 text-[#FDBA74] border border-white/15 tabular-nums">
                      {revealed ? '¡Premio revelado!' : `${scratchPct}% raspado`}
                    </span>
                  </div>
                }
              />
            </Suspense>
          );
        }

        return card2DNode;
      })()}

      {!revealed ? (
        <div className="flex justify-center">
          <ActionButton
            variant="ghost"
            size="sm"
            onClick={finalizeReveal}
            className="font-mono text-xs"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Revelar sin raspar</span>
          </ActionButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ActionButton variant="secondary" size="md" onClick={handleCopy}>
            {copied ? (
              <>
                <Check
                  className="w-3.5 h-3.5 text-[#2F5E4E]"
                  aria-hidden="true"
                />
                <span className="text-[#2F5E4E]">Código copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copiar {prize.code}</span>
              </>
            )}
          </ActionButton>

          <ActionButton
            variant="primary"
            size="md"
            onClick={() => {
              haptics.tap();
              onApplyCoupon(prize.code);
            }}
          >
            Aplicar cupón en mi bolsa
          </ActionButton>
        </div>
      )}
    </div>
  );
}
