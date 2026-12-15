import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Ticket,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { fireEditorialConfetti } from '../hooks/useGamificationStore';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import {
  probeWebGLCapabilities,
  useReducedMotionPreference,
} from '../utils/webglSupport';
import type { Catch3DItem } from './three/CouponCatch3DCanvas';
import { ActionButton } from './ui/ActionButton';

const CouponCatch3DCanvas = lazy(() => import('./three/CouponCatch3DCanvas'));

type CatchItemKind = 'ticket' | 'bolt' | 'crate';

interface FallingItem {
  id: number;
  xPct: number;
  yPct: number;
  speedPerSec: number;
  kind: CatchItemKind;
}

interface FloatingFeedback {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  tone: 'gold' | 'boost' | 'danger';
}

interface CouponCatchGameProps {
  hasPlayedToday: boolean;
  bestScore?: number;
  onFinishGame: (score: number, prizeCode: string | null) => void;
  onApplyCoupon: (code: string) => void;
}

const ROUND_DURATION_SEC = 25;
const COUPON_UNLOCK_SCORE = 60;

export function CouponCatchGame({
  hasPlayedToday,
  bestScore = 0,
  onFinishGame,
  onApplyCoupon,
}: CouponCatchGameProps) {
  const reducedMotion = useReducedMotionPreference();
  const webgl = useMemo(() => probeWebGLCapabilities(), []);
  const use3D = webgl.supported && !reducedMotion;

  const [phase, setPhase] = useState<'welcome' | 'countdown' | 'playing' | 'done'>(
    'welcome'
  );
  const [countdownLabel, setCountdownLabel] = useState('3');
  const [timeLeftSec, setTimeLeftSec] = useState(ROUND_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [multiplier, setMultiplier] = useState<1 | 2>(1);
  const [basketX, setBasketX] = useState(50);
  const [basketPulse, setBasketPulse] = useState(false);
  const [items, setItems] = useState<FallingItem[]>([]);
  const [items3D, setItems3D] = useState<Catch3DItem[]>([]);
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);
  const [localBest, setLocalBest] = useState(bestScore);
  const [lastWonCode, setLastWonCode] = useState<string | null>(null);

  const arenaRef = useRef<HTMLDivElement>(null);
  const basketXRef = useRef(50);
  const scoreRef = useRef(0);
  const multiplierRef = useRef<1 | 2>(1);
  const boostUntilRef = useRef(0);
  const comboStreakRef = useRef(0);
  const itemsRef = useRef<FallingItem[]>([]);
  const nextItemIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const keysPressedRef = useRef<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const onFinishRef = useRef(onFinishGame);
  onFinishRef.current = onFinishGame;
  const timersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    setLocalBest((prev) => Math.max(prev, bestScore));
  }, [bestScore]);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      activeTimers.forEach((id) => window.clearTimeout(id));
      activeTimers.clear();
    };
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const tid = window.setTimeout(() => {
      timersRef.current.delete(tid);
      fn();
    }, ms);
    timersRef.current.add(tid);
  }, []);

  const moveBasketTo = useCallback((nextX: number) => {
    const clamped = Math.max(10, Math.min(90, nextX));
    basketXRef.current = clamped;
    setBasketX(clamped);
  }, []);

  const pushFeedback = useCallback(
    (xPct: number, yPct: number, text: string, tone: FloatingFeedback['tone']) => {
      const id = Date.now() + Math.random();
      setFeedbacks((prev) => [...prev.slice(-4), { id, xPct, yPct, text, tone }]);
      scheduleTimeout(() => {
        setFeedbacks((prev) => prev.filter((f) => f.id !== id));
      }, 720);
    },
    [scheduleTimeout]
  );

  // Cuenta regresiva 3 · 2 · 1 · ¡YA!
  useEffect(() => {
    if (phase !== 'countdown') return;

    const steps = ['3', '2', '1', '¡YA!'];
    const stepMs = reducedMotion ? 160 : 620;
    let idx = 0;
    setCountdownLabel(steps[0]);
    haptics.tick();

    const timer = window.setInterval(() => {
      idx += 1;
      if (idx < steps.length) {
        setCountdownLabel(steps[idx]);
        haptics.tick();
      } else {
        window.clearInterval(timer);
        setPhase('playing');
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [phase, reducedMotion]);

  // Teclado ← / → / A / D durante la partida
  useEffect(() => {
    if (phase !== 'playing') {
      keysPressedRef.current = { left: false, right: false };
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysPressedRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysPressedRef.current.right = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysPressedRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysPressedRef.current.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase]);

  const handleCollectKind = useCallback(
    (kind: CatchItemKind, xPct: number) => {
      const now = performance.now();
      setBasketPulse(true);
      scheduleTimeout(() => setBasketPulse(false), 120);

      if (kind === 'ticket') {
        const pts = 15 * multiplierRef.current;
        scoreRef.current += pts;
        comboStreakRef.current += 1;
        setScore(scoreRef.current);
        haptics.tick();
        soundFx.playCatchCombo(comboStreakRef.current);
        pushFeedback(xPct, 74, `+${pts}`, 'gold');
      } else if (kind === 'bolt') {
        multiplierRef.current = 2;
        boostUntilRef.current = now + 5000;
        comboStreakRef.current += 1;
        setMultiplier(2);
        haptics.tap();
        soundFx.playCatchCombo(comboStreakRef.current + 2);
        pushFeedback(xPct, 72, '¡COMBO x2!', 'boost');
      } else {
        scoreRef.current = Math.max(0, scoreRef.current - 10);
        multiplierRef.current = 1;
        comboStreakRef.current = 0;
        setScore(scoreRef.current);
        setMultiplier(1);
        haptics.tap();
        soundFx.playPenalty();
        pushFeedback(xPct, 74, '-10', 'danger');
      }
    },
    [pushFeedback, scheduleTimeout]
  );

  // Game Loop 60 FPS independiente de Hz (2D fallback o sincronizador de reloj + spawner 3D)
  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    const startedAt = performance.now();
    let lastFrameAt = startedAt;
    spawnTimerRef.current = 0.25;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrameAt) / 1000);
      lastFrameAt = now;

      const elapsedSec = (now - startedAt) / 1000;
      const remaining = Math.max(0, ROUND_DURATION_SEC - elapsedSec);
      setTimeLeftSec(remaining);

      // Movimiento por teclado / botones mantenidos
      if (keysPressedRef.current.left) {
        moveBasketTo(basketXRef.current - 76 * dt);
      }
      if (keysPressedRef.current.right) {
        moveBasketTo(basketXRef.current + 76 * dt);
      }

      // Vigencia de Combo x2 (5s)
      if (multiplierRef.current === 2 && now > boostUntilRef.current) {
        multiplierRef.current = 1;
        setMultiplier(1);
      }

      // Generación de ítems (ticket, destello x2, caja dañada)
      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        spawnTimerRef.current = 0.56 + Math.random() * 0.28;
        const roll = Math.random();
        const kind: CatchItemKind =
          roll < 0.62 ? 'ticket' : roll < 0.8 ? 'bolt' : 'crate';
        const nextId = nextItemIdRef.current++;
        const xPct = 12 + Math.random() * 76;
        if (use3D) {
          setItems3D((prev) => [
            ...prev.slice(-14),
            { id: nextId, xPct, kind, spinSeed: Math.random() * Math.PI },
          ]);
        } else {
          itemsRef.current.push({
            id: nextId,
            xPct,
            yPct: -6,
            speedPerSec:
              kind === 'bolt' ? 48 : kind === 'crate' ? 42 : 36 + Math.random() * 14,
            kind,
          });
        }
      }

      if (!use3D) {
        // Avance y colisión 2D cuando WebGL está deshabilitado o en reduced-motion
        const surviving: FallingItem[] = [];
        for (const item of itemsRef.current) {
          const nextY = item.yPct + item.speedPerSec * dt;
          const inCatchBand = nextY >= 77 && nextY <= 92;
          const hitsBasket = Math.abs(item.xPct - basketXRef.current) <= 11.5;

          if (inCatchBand && hitsBasket) {
            handleCollectKind(item.kind, item.xPct);
            continue;
          }

          if (nextY < 104) {
            surviving.push({ ...item, yPct: nextY });
          }
        }

        itemsRef.current = surviving;
        setItems([...surviving]);
      }

      if (remaining <= 0) {
        const finalScore = scoreRef.current;
        const wonCode = finalScore >= COUPON_UNLOCK_SCORE ? 'FLASH25' : null;
        setLocalBest((prev) => Math.max(prev, finalScore));
        setLastWonCode(wonCode);
        setItems([]);
        setItems3D([]);
        setPhase('done');
        if (wonCode) {
          haptics.reward();
          soundFx.playReward();
          fireEditorialConfetti();
        } else {
          haptics.success();
          soundFx.playDrop();
        }
        onFinishRef.current(finalScore, wonCode);
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, use3D, moveBasketTo, handleCollectKind]);

  const startRound = () => {
    haptics.tap();
    itemsRef.current = [];
    scoreRef.current = 0;
    multiplierRef.current = 1;
    comboStreakRef.current = 0;
    setItems([]);
    setItems3D([]);
    setFeedbacks([]);
    setScore(0);
    setMultiplier(1);
    setTimeLeftSec(ROUND_DURATION_SEC);
    setLastWonCode(null);
    moveBasketTo(50);
    setPhase('countdown');
  };

  const handleArenaPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== 'playing') return;
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    moveBasketTo(pct);
  };

  const prizeToApply = lastWonCode ?? (hasPlayedToday ? 'FLASH25' : 'VELOZA20');

  return (
    <div className="space-y-3">
      {/* Barra superior limpia con exactamente 3 indicadores */}
      <div className="grid grid-cols-3 border border-[#1C1917]/15 rounded-xl overflow-hidden divide-x divide-[#1C1917]/15 bg-white text-center">
        <div className="px-2.5 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-[#57534E]">
            Tiempo restante
          </p>
          <p className="font-mono text-sm font-bold text-[#C84B28] tabular-nums inline-flex items-center gap-1">
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{timeLeftSec.toFixed(1)}s</span>
          </p>
        </div>

        <div className="px-2.5 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-[#57534E]">
            Puntos actuales
          </p>
          <p className="font-mono text-sm font-bold text-[#1A1816] tabular-nums">
            {score} pts
          </p>
        </div>

        <div className="px-2.5 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-[#57534E]">
            Multiplicador
          </p>
          <p
            className={`font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1 ${
              multiplier === 2 ? 'text-[#2F5E4E]' : 'text-[#57534E]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>x{multiplier}</span>
          </p>
        </div>
      </div>

      {/* Tablero de Juego 60 FPS (3D Rapier en GPU o 2D accesible) */}
      <div
        ref={arenaRef}
        onPointerDown={handleArenaPointer}
        onPointerMove={handleArenaPointer}
        className={`relative rounded-2xl overflow-hidden bg-[#ECE6DA] border border-[#1C1917]/15 select-none touch-none flex items-center justify-center ${
          phase === 'playing' && use3D ? 'min-h-[320px] sm:min-h-[380px]' : 'h-64'
        }`}
      >
        {phase === 'welcome' && (
          <div className="w-full h-full p-4 flex flex-col justify-between bg-[#F5F1E8]/95">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#1A1816]">
                ¿Qué atrapar y qué esquivar?
              </p>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-[#1C1917]/12 text-[#57534E] inline-flex items-center gap-1">
                <Trophy className="w-3 h-3 text-[#C49A45]" aria-hidden="true" />
                Récord: {localBest} pts
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-white border border-[#1C1917]/12 flex items-start gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#C49A45]/20 text-[#8F6B1E] flex items-center justify-center shrink-0">
                  <Ticket className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-[#1A1816]">
                    Ticket Dorado
                  </p>
                  <p className="text-[10px] text-[#57534E] leading-tight">
                    +15 pts / Cupón. Suma para liberar FLASH25.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-[#1C1917]/12 flex items-start gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#C84B28]/15 text-[#C84B28] flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-[#1A1816]">
                    Destello Relámpago
                  </p>
                  <p className="text-[10px] text-[#57534E] leading-tight">
                    Activa Combo ×2 durante 5 segundos.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-[#1C1917]/12 flex items-start gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#D9381E]/15 text-[#D9381E] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-[#1A1816]">
                    Caja Dañada
                  </p>
                  <p className="text-[10px] text-[#57534E] leading-tight">
                    -10 pts y rompe tu combo. ¡Evítalo!
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-[#57534E]">
                Meta del cupón <strong>FLASH25</strong>: {COUPON_UNLOCK_SCORE} pts · Ratón, dedo o flechas
              </p>
              <ActionButton variant="primary" size="md" onClick={startRound}>
                Empezar partida (25s)
              </ActionButton>
            </div>
          </div>
        )}

        {phase === 'countdown' && (
          <div className="text-center space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#57534E]">
              Prepárate para atrapar
            </p>
            <p className="text-5xl font-extrabold text-[#C84B28] tabular-nums">
              {countdownLabel}
            </p>
          </div>
        )}

        {phase === 'playing' && use3D && (
          <div className="w-full">
            <Suspense
              fallback={
                <div className="h-[320px] sm:h-[380px] rounded-2xl bg-[#1A1816] text-[#F5F1E8] flex items-center justify-center font-mono text-xs">
                  Iniciando físicas 3D...
                </div>
              }
            >
              <CouponCatch3DCanvas
                items={items3D}
                basketXPct={basketX}
                multiplier={multiplier}
                basketPulse={basketPulse}
                onMoveBasketPct={moveBasketTo}
                onItemHitBasket={(hit) => {
                  setItems3D((prev) => prev.filter((it) => it.id !== hit.id));
                  handleCollectKind(hit.kind, hit.xPct);
                }}
                onItemOutOfBounds={(id) => {
                  setItems3D((prev) => prev.filter((it) => it.id !== id));
                }}
                overlay={
                  <div className="w-full h-full relative">
                    <span className="absolute top-3 left-3 font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-black/55 text-[#F5F1E8] border border-white/15">
                      Arena 3D · Rapier
                    </span>
                    {feedbacks.map((fb) => (
                      <span
                        key={fb.id}
                        aria-hidden="true"
                        style={{ left: `${fb.xPct}%`, top: `${fb.yPct}%` }}
                        className={`pointer-events-none absolute -translate-x-1/2 font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-white/95 border border-[#1C1917]/15 shadow-xs ${
                          fb.tone === 'boost'
                            ? 'text-[#2F5E4E]'
                            : fb.tone === 'danger'
                              ? 'text-[#C84B28]'
                              : 'text-[#8F6B1E]'
                        }`}
                      >
                        {fb.text}
                      </span>
                    ))}
                  </div>
                }
                fallback2d={
                  <div className="relative h-64 w-full bg-[#ECE6DA]">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        aria-hidden="true"
                        style={{ left: `${item.xPct}%`, top: `${item.yPct}%` }}
                        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl border bg-[#C49A45] text-[#1A1816] flex items-center justify-center"
                      >
                        <Ticket className="w-4 h-4" />
                      </div>
                    ))}
                  </div>
                }
              />
            </Suspense>
          </div>
        )}

        {phase === 'playing' && !use3D && (
          <>
            {/* Objetos cayendo (modo 2D accesible / sin WebGL) */}
            {items.map((item) => (
              <div
                key={item.id}
                aria-hidden="true"
                style={{
                  left: `${item.xPct}%`,
                  top: `${item.yPct}%`,
                }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-xl border flex items-center justify-center shadow-sm ${
                  item.kind === 'ticket'
                    ? 'bg-[#C49A45] text-[#1A1816] border-[#1C1917]/20'
                    : item.kind === 'bolt'
                      ? 'bg-[#2F5E4E] text-white border-white/40'
                      : 'bg-[#C84B28] text-white border-[#1C1917]/25'
                }`}
              >
                {item.kind === 'ticket' ? (
                  <Ticket className="w-4 h-4" />
                ) : item.kind === 'bolt' ? (
                  <Zap className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
              </div>
            ))}

            {/* Textos flotantes al atrapar */}
            {feedbacks.map((fb) => (
              <span
                key={fb.id}
                aria-hidden="true"
                style={{ left: `${fb.xPct}%`, top: `${fb.yPct}%` }}
                className={`pointer-events-none absolute -translate-x-1/2 font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-white/90 border border-[#1C1917]/10 shadow-xs ${
                  fb.tone === 'boost'
                    ? 'text-[#2F5E4E]'
                    : fb.tone === 'danger'
                      ? 'text-[#C84B28]'
                      : 'text-[#8F6B1E]'
                }`}
              >
                {fb.text}
              </span>
            ))}

            {/* Canasta Receptora */}
            <div
              aria-hidden="true"
              style={{ left: `${basketX}%` }}
              className={`pointer-events-none absolute bottom-3 -translate-x-1/2 w-20 h-9 rounded-xl border border-[#1C1917] flex items-center justify-center gap-1.5 shadow-md transition-transform duration-100 ${
                multiplier === 2
                  ? 'bg-[#2F5E4E] text-[#F5F1E8]'
                  : 'bg-[#1A1816] text-[#F5F1E8]'
              } ${basketPulse ? 'scale-110' : 'scale-100'}`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono text-[10px] font-bold">BOLSA</span>
            </div>
          </>
        )}

        {phase === 'done' && (
          <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center bg-[#F5F1E8]/95 space-y-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-bold text-[#2F5E4E]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>¡Partida completada!</span>
            </span>

            <div className="space-y-1">
              <p className="text-xl font-extrabold text-[#1A1816] tabular-nums">
                Puntaje final: {score} pts
              </p>
              <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
                Récord personal: {localBest} pts · Sumaste +{Math.max(15, score)} pts a tu Club Veloza
              </p>
              <p className="text-xs font-semibold text-[#2F5E4E] pt-0.5">
                {lastWonCode
                  ? '¡Desbloqueaste el cupón FLASH25 (25% extra)!'
                  : `Sigue practicando o usa tu beneficio activo (${prizeToApply}) en tu bolsa.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <ActionButton
                variant="primary"
                size="md"
                onClick={() => {
                  haptics.tap();
                  onApplyCoupon(prizeToApply);
                }}
              >
                Usar premio en mi bolsa
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="md"
                onClick={startRound}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Jugar otra vez</span>
              </ActionButton>
            </div>
          </div>
        )}
      </div>

      {/* Controles táctiles opcionales ◀ / ▶ debajo del tablero para móvil y teclado */}
      {phase === 'playing' && (
        <div className="flex items-center justify-between gap-3">
          <ActionButton
            variant="secondary"
            size="md"
            onPointerDown={() => {
              keysPressedRef.current.left = true;
            }}
            onPointerUp={() => {
              keysPressedRef.current.left = false;
            }}
            onPointerLeave={() => {
              keysPressedRef.current.left = false;
            }}
            onClick={() => moveBasketTo(basketXRef.current - 12)}
            aria-label="Mover canasta a la izquierda"
            className="flex-1"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Izquierda</span>
          </ActionButton>

          <ActionButton
            variant="secondary"
            size="md"
            onPointerDown={() => {
              keysPressedRef.current.right = true;
            }}
            onPointerUp={() => {
              keysPressedRef.current.right = false;
            }}
            onPointerLeave={() => {
              keysPressedRef.current.right = false;
            }}
            onClick={() => moveBasketTo(basketXRef.current + 12)}
            aria-label="Mover canasta a la derecha"
            className="flex-1"
          >
            <span>Derecha</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>
      )}
    </div>
  );
}
