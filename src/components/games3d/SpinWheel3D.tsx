import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { Clock, Disc, Sparkles, Tag } from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { soundFx } from '../../utils/soundFx';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

export interface WheelSegment {
  id: string;
  topText: string;
  bottomText: string;
  points: number;
  couponCode: string | null;
  color: string;
  textColor: string;
  title: string;
  description: string;
}

const SEGMENTS: WheelSegment[] = [
  {
    id: 'pts50',
    topText: '+50',
    bottomText: 'PUNTOS',
    points: 50,
    couponCode: null,
    color: '#F5F1E8',
    textColor: '#1A1816',
    title: '+50 Puntos WECOM',
    description: 'Sumados al instante a tu rango editorial.',
  },
  {
    id: 'wecom25',
    topText: '25%',
    bottomText: 'OFF',
    points: 20,
    couponCode: 'WECOM25',
    color: '#C84B28',
    textColor: '#F5F1E8',
    title: '25% OFF · WECOM25',
    description: 'Descuento extra desde $60.000 COP + 20 pts.',
  },
  {
    id: 'pts60',
    topText: '+60',
    bottomText: 'PUNTOS',
    points: 60,
    couponCode: null,
    color: '#1A1816',
    textColor: '#F5F1E8',
    title: '+60 Puntos Club WECOM',
    description: 'Acelera hacia tu rango Coleccionista WECOM.',
  },
  {
    id: 'envio',
    topText: 'ENVÍO',
    bottomText: 'GRATIS',
    points: 25,
    couponCode: 'ENVIOGRATIS',
    color: '#045743',
    textColor: '#F5F1E8',
    title: 'Envío Gratis · ENVIOGRATIS',
    description: 'Despacho nacional $0 COP + 25 pts.',
  },
  {
    id: 'wecom30',
    topText: '30%',
    bottomText: 'OFF',
    points: 30,
    couponCode: 'WECOM30',
    color: '#C49A45',
    textColor: '#1A1816',
    title: '30% OFF · WECOM30',
    description: 'Cupón editorial de 30% extra + 30 pts.',
  },
  {
    id: 'pts100',
    topText: '+100',
    bottomText: 'PUNTOS',
    points: 100,
    couponCode: null,
    color: '#F5F1E8',
    textColor: '#1A1816',
    title: '+100 Puntos WECOM',
    description: 'Gran impulso directo a tu billetera de puntos.',
  },
  {
    id: 'wecom35',
    topText: '35%',
    bottomText: 'OFF',
    points: 40,
    couponCode: 'WECOM35',
    color: '#C84B28',
    textColor: '#F5F1E8',
    title: '35% OFF · WECOM35',
    description: '35% adicional desde $50.000 COP + 40 pts.',
  },
  {
    id: 'wecom40',
    topText: '40%',
    bottomText: 'OFF',
    points: 50,
    couponCode: 'WECOM35',
    color: '#1A1816',
    textColor: '#D4AF37',
    title: '40% OFF · WECOM35',
    description: 'Premio mayor de la ruleta + 50 pts.',
  },
];

const SEGMENT_COUNT = SEGMENTS.length;
const SEGMENT_ANGLE = (Math.PI * 2) / SEGMENT_COUNT;
const SPIN_DURATION_SEC = 5.0;

function createRadialSegmentTexture(seg: WheelSegment): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 1024);

    ctx.fillStyle = seg.textColor;
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;

    ctx.font = '900 210px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.topText, 512, 340);

    ctx.font = '800 108px system-ui, sans-serif';
    ctx.fillText(seg.bottomText, 512, 530);

    // Ícono vectorial de estrella/diamante
    ctx.beginPath();
    ctx.moveTo(512, 660);
    ctx.lineTo(540, 700);
    ctx.lineTo(512, 740);
    ctx.lineTo(484, 700);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function getTimeUntilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diff = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

interface WheelSceneProps {
  spinning: boolean;
  targetAngle: number;
  startAngle: number;
  spinElapsedRef: React.MutableRefObject<number>;
  winnerIndex: number | null;
  onSpinTick: (remainingSec: number, progress: number) => void;
  onSpinFinish: () => void;
  onSwipeSpin: (velocity: number) => void;
}

function WheelScene({
  spinning,
  targetAngle,
  startAngle,
  spinElapsedRef,
  winnerIndex,
  onSpinTick,
  onSpinFinish,
  onSwipeSpin,
}: WheelSceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const { camera } = useThree();
  const wheelGroupRef = useRef<THREE.Group>(null);
  const pointerGroupRef = useRef<THREE.Group>(null);
  const ledRefs = useRef<Array<THREE.Mesh | null>>([]);
  const lastPinIndexRef = useRef<number>(-1);
  const pointerAngleRef = useRef<number>(0);
  const pointerVelRef = useRef<number>(0);
  const dragStartRef = useRef<{ x: number; time: number } | null>(null);
  const finishTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    camera.lookAt(0, 0.1, 0);
  }, [camera]);

  useEffect(() => {
    if (spinning) {
      finishTriggeredRef.current = false;
      lastPinIndexRef.current = -1;
    }
  }, [spinning]);

  const sectorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const innerR = 0.36;
    const outerR = 1.42;
    const halfA = SEGMENT_ANGLE / 2 - 0.012;
    shape.moveTo(Math.cos(-halfA) * innerR, Math.sin(-halfA) * innerR);
    shape.lineTo(Math.cos(-halfA) * outerR, Math.sin(-halfA) * outerR);
    shape.absarc(0, 0, outerR, -halfA, halfA, false);
    shape.lineTo(Math.cos(halfA) * innerR, Math.sin(halfA) * innerR);
    shape.absarc(0, 0, innerR, halfA, -halfA, true);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.15,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    geom.center();
    const box = new THREE.Box3().setFromBufferAttribute(
      geom.attributes.position as THREE.BufferAttribute
    );
    geom.translate(0, 0, -(box.min.z + box.max.z) / 2);
    return geom;
  }, []);

  const segmentTextures = useMemo(
    () => SEGMENTS.map((seg) => createRadialSegmentTexture(seg)),
    []
  );
  const centerTexture = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#F5F1E8',
        fontSize: 135,
        width: 512,
        height: 256,
      }),
    []
  );

  useEffect(() => {
    return () => {
      sectorGeometry.dispose();
      segmentTextures.forEach((t) => t.dispose());
      centerTexture.dispose();
    };
  }, [sectorGeometry, segmentTextures, centerTexture]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const wheel = wheelGroupRef.current;
    if (!wheel) return;

    let angularSpeed = 0.2;

    if (spinning) {
      spinElapsedRef.current += dt;
      const t = Math.min(1, spinElapsedRef.current / SPIN_DURATION_SEC);
      const eased = 1 - Math.pow(1 - t, 3.2);
      const currentAngle = startAngle + (targetAngle - startAngle) * eased;
      const prevAngle = wheel.rotation.z;
      wheel.rotation.z = currentAngle;
      angularSpeed = Math.abs(currentAngle - prevAngle) / Math.max(dt, 0.001);

      const remaining = Math.max(0, SPIN_DURATION_SEC - spinElapsedRef.current);
      onSpinTick(remaining, t);

      const normalized =
        (((currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
      const pinIndex = Math.floor(normalized / SEGMENT_ANGLE);
      if (pinIndex !== lastPinIndexRef.current && lastPinIndexRef.current !== -1) {
        pointerVelRef.current = -Math.min(14, 4 + angularSpeed * 0.65);
        haptics.tick();
        soundFx.playTick();
      }
      lastPinIndexRef.current = pinIndex;

      if (t >= 1 && !finishTriggeredRef.current) {
        finishTriggeredRef.current = true;
        onSpinFinish();
      }
    } else if (winnerIndex === null && !reducedMotion) {
      wheel.rotation.z += dt * 0.18;
    }

    const springK = 220;
    const damping = 16;
    const force = -springK * pointerAngleRef.current - damping * pointerVelRef.current;
    pointerVelRef.current += force * dt;
    pointerAngleRef.current += pointerVelRef.current * dt;
    if (pointerGroupRef.current) {
      pointerGroupRef.current.rotation.z = pointerAngleRef.current;
    }

    // 24 bombillas LED cálidas (respiración en reposo, chase al girar, parpadeo festivo al ganar)
    const chaseSpeed = spinning ? 6 + angularSpeed * 1.6 : 2.5;
    const activeLed = Math.floor(state.clock.elapsedTime * chaseSpeed) % 24;
    const winFlash =
      winnerIndex !== null && !spinning
        ? Math.sin(state.clock.elapsedTime * 10) > 0
          ? 2.6
          : 0.4
        : null;
    for (let i = 0; i < 24; i++) {
      const mesh = ledRefs.current[i];
      if (!mesh) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (winFlash !== null) {
        mat.emissiveIntensity = winFlash;
      } else {
        const isLit = i === activeLed || (i + 12) % 24 === activeLed;
        mat.emissiveIntensity = isLit ? 2.2 : 0.25;
      }
    }

    // Acercamiento dramático al frenar y al ganar
    const isSlowing = spinning && spinElapsedRef.current > SPIN_DURATION_SEC * 0.7;
    const targetZ =
      winnerIndex !== null && !spinning ? 4.65 : isSlowing ? 4.9 : 5.35;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, dt * 3.5);
  });

  return (
    <group position={[0, -0.18, 0]}>
      {/* Pedestal arquitectónico mármol/carbón + soporte trasero */}
      <mesh position={[0, -1.78, -0.05]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.98, 0.18, 36]} />
        <meshStandardMaterial color="#EAE3D5" metalness={0.15} roughness={0.35} />
      </mesh>
      <mesh position={[0, -1.67, -0.05]} castShadow>
        <cylinderGeometry args={[0.8, 0.8, 0.04, 36]} />
        <meshStandardMaterial color="#D4AF37" metalness={0.88} roughness={0.16} />
      </mesh>
      <mesh position={[0, -0.95, -0.24]} castShadow>
        <cylinderGeometry args={[0.14, 0.18, 1.45, 24]} />
        <meshStandardMaterial color="#1A1816" metalness={0.6} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.1, -0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 0.28, 24]} />
        <meshStandardMaterial color="#D4AF37" metalness={0.88} roughness={0.16} />
      </mesh>

      {/* Puntero 3D en las 12 en punto apuntando hacia abajo */}
      <group ref={pointerGroupRef} position={[0, 1.66, 0.22]}>
        <mesh position={[0, -0.14, 0]} rotation={[0, 0, Math.PI]} castShadow>
          <coneGeometry args={[0.13, 0.34, 4]} />
          <meshStandardMaterial color="#C84B28" metalness={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.09, 24]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.18} />
        </mesh>
      </group>

      {/* Tambor giratorio 3D */}
      <group
        ref={wheelGroupRef}
        onPointerDown={(e) => {
          if (spinning) return;
          e.stopPropagation();
          dragStartRef.current = { x: e.clientX, time: performance.now() };
        }}
        onPointerUp={(e) => {
          if (spinning || !dragStartRef.current) return;
          const dx = e.clientX - dragStartRef.current.x;
          const dtMs = Math.max(16, performance.now() - dragStartRef.current.time);
          dragStartRef.current = null;
          if (Math.abs(dx) > 18) {
            onSwipeSpin(dx / dtMs);
          }
        }}
      >
        {/* Aro exterior escalonado oro cepillado + anillo interior cromado */}
        <mesh castShadow receiveShadow>
          <torusGeometry args={[1.48, 0.095, 22, 64]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.88} roughness={0.16} />
        </mesh>
        <mesh position={[0, 0, 0.04]} castShadow>
          <torusGeometry args={[1.38, 0.025, 14, 64]} />
          <meshStandardMaterial color="#F1EDE4" metalness={0.92} roughness={0.12} />
        </mesh>
        <mesh position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <cylinderGeometry args={[1.5, 1.5, 0.12, 48]} />
          <meshStandardMaterial color="#1A1816" metalness={0.45} roughness={0.4} />
        </mesh>

        {/* 24 bombillas LED */}
        {Array.from({ length: 24 }).map((_, idx) => {
          const angle = (idx / 24) * Math.PI * 2;
          return (
            <mesh
              key={idx}
              ref={(el) => {
                ledRefs.current[idx] = el;
              }}
              position={[Math.cos(angle) * 1.48, Math.sin(angle) * 1.48, 0.095]}
            >
              <sphereGeometry args={[0.034, 12, 12]} />
              <meshStandardMaterial
                color="#FFF8E7"
                emissive="#F5C451"
                emissiveIntensity={0.6}
                roughness={0.18}
              />
            </mesh>
          );
        })}

        {/* 8 gajos + varillas doradas + pines cromados */}
        {SEGMENTS.map((seg, idx) => {
          const angle = idx * SEGMENT_ANGLE + Math.PI / 2;
          const isWinner = winnerIndex === idx && !spinning;
          const zOffset = isWinner ? 0.14 : 0.02;
          const pinAngle = angle + SEGMENT_ANGLE / 2;

          return (
            <group key={seg.id}>
              <group rotation={[0, 0, angle]} position={[0, 0, zOffset]}>
                <mesh castShadow receiveShadow position={[0.88, 0, 0]}>
                  <primitive object={sectorGeometry} attach="geometry" />
                  <meshStandardMaterial
                    color={seg.color}
                    roughness={0.38}
                    metalness={0.14}
                    emissive={isWinner ? seg.color : '#000000'}
                    emissiveIntensity={isWinner ? 0.28 : 0}
                  />
                </mesh>
                {/* Etiqueta radial orientada hacia afuera (nunca al revés) */}
                <mesh
                  position={[0.92, 0, 0.105]}
                  rotation={[0, 0, -Math.PI / 2]}
                >
                  <planeGeometry args={[0.56, 0.56]} />
                  <meshBasicMaterial map={segmentTextures[idx]} transparent />
                </mesh>
              </group>

              {/* Varilla divisoria dorada */}
              <mesh
                position={[
                  Math.cos(pinAngle) * 0.88,
                  Math.sin(pinAngle) * 0.88,
                  0.1,
                ]}
                rotation={[0, 0, pinAngle + Math.PI / 2]}
                castShadow
              >
                <cylinderGeometry args={[0.012, 0.012, 1.04, 10]} />
                <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.2} />
              </mesh>

              {/* Pin cromado */}
              <mesh
                position={[
                  Math.cos(pinAngle) * 1.38,
                  Math.sin(pinAngle) * 1.38,
                  0.12,
                ]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow
              >
                <cylinderGeometry args={[0.026, 0.026, 0.12, 12]} />
                <meshStandardMaterial color="#F1EDE4" metalness={0.92} roughness={0.12} />
              </mesh>
            </group>
          );
        })}

        {/* Medallón central WECOM */}
        <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.36, 0.38, 0.13, 32]} />
          <meshStandardMaterial color="#1A1816" metalness={0.55} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.19]}>
          <torusGeometry args={[0.34, 0.026, 12, 32]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0, 0.198]}>
          <planeGeometry args={[0.48, 0.24]} />
          <meshBasicMaterial map={centerTexture} transparent />
        </mesh>
      </group>

      <ContactShadows
        position={[0, -1.87, 0]}
        opacity={0.28}
        scale={6}
        blur={2.4}
        far={3}
        color="#1A1816"
      />
    </group>
  );
}

interface SpinWheel3DProps {
  hasSpunToday: boolean;
  lastWheelPrize: string | null;
  onCompleteSpin: (
    bonusPoints: number,
    prizeCode: string | null,
    prizeLabel: string
  ) => void;
  onApplyCoupon: (code: string) => void;
}

export function SpinWheel3D({
  hasSpunToday,
  lastWheelPrize,
  onCompleteSpin,
  onApplyCoupon,
}: SpinWheel3DProps) {
  const [spinning, setSpinning] = useState(false);
  const [startAngle, setStartAngle] = useState(0);
  const [targetAngle, setTargetAngle] = useState(0);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [wonSegment, setWonSegment] = useState<WheelSegment | null>(null);
  const [remainingSec, setRemainingSec] = useState(SPIN_DURATION_SEC);
  const [progress, setProgress] = useState(0);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight);
  const spinElapsedRef = useRef(0);

  useEffect(() => {
    if (!hasSpunToday) return;
    const id = window.setInterval(() => {
      setCountdown(getTimeUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasSpunToday]);

  const startSpin = (direction = 1) => {
    if (spinning || hasSpunToday) return;
    const nextWinner = Math.floor(Math.random() * SEGMENT_COUNT);
    const baseTarget = -nextWinner * SEGMENT_ANGLE;
    const extraTurns =
      (5 + Math.floor(Math.random() * 2)) * Math.PI * 2 * (direction >= 0 ? -1 : 1);
    setStartAngle(0);
    setTargetAngle(baseTarget + extraTurns);
    setWinnerIndex(nextWinner);
    setWonSegment(null);
    setRemainingSec(SPIN_DURATION_SEC);
    setProgress(0);
    spinElapsedRef.current = 0;
    setSpinning(true);
    haptics.tap();
  };

  const handleSpinFinish = () => {
    setSpinning(false);
    setRemainingSec(0);
    setProgress(1);
    if (winnerIndex === null) return;
    const seg = SEGMENTS[winnerIndex];
    setWonSegment(seg);
    haptics.reward();
    soundFx.playReward();
    fireEditorialConfetti();
    onCompleteSpin(seg.points, seg.couponCode, seg.title);
    trackEvent({
      type: 'game_played',
      meta: JSON.stringify({
        game: 'wheel_3d',
        prize: seg.title,
        points: seg.points,
      }),
    });
  };

  return (
    <div className="space-y-4">
      <Scene3DContainer
        cameraPosition={[0, 0.85, 5.4]}
        fov={38}
        overlay={
          <>
            {spinning && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 w-[230px] bg-[#F5F1E8]/85 text-[#1A1816] px-3.5 py-2 rounded-full border border-[#1A1816]/10 shadow-sm backdrop-blur-md">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span>
                    {remainingSec > 0.1
                      ? `Deteniendo en ${remainingSec.toFixed(1)}s`
                      : '¡Premio!'}
                  </span>
                  <span className="text-[#C84B28]">{Math.round(progress * 100)}%</span>
                </div>
                <div className="mt-1.5 h-px w-full bg-[#1A1816]/12 overflow-hidden">
                  <div
                    className="h-full bg-[#C84B28] transition-[width] duration-75"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {!spinning && !hasSpunToday && !wonSegment && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-white/85 border border-[#1A1816]/15 text-[11px] text-[#57534E] pointer-events-none whitespace-nowrap">
                Arrastra la ruleta o pulsa Girar
              </div>
            )}
          </>
        }
      >
        <WheelScene
          spinning={spinning}
          targetAngle={targetAngle}
          startAngle={startAngle}
          spinElapsedRef={spinElapsedRef}
          winnerIndex={winnerIndex}
          onSpinTick={(rem, prog) => {
            setRemainingSec(rem);
            setProgress(prog);
          }}
          onSpinFinish={handleSpinFinish}
          onSwipeSpin={(vel) => startSpin(vel)}
        />
      </Scene3DContainer>

      {wonSegment ? (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFFDF7] to-[#F9F2DF] border border-[#C49A45]/50 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[#C49A45]/20 text-[#9A7422] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1A1816]">{wonSegment.title}</p>
              <p className="text-xs text-[#57534E]">{wonSegment.description}</p>
            </div>
          </div>
          {wonSegment.couponCode && (
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => onApplyCoupon(wonSegment.couponCode!)}
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              Aplicar en mi bolsa ahora
            </ActionButton>
          )}
        </div>
      ) : hasSpunToday ? (
        <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/15 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#1A1816]">
              Ya usaste tu giro gratuito de hoy
            </p>
            <p className="text-[11px] text-[#57534E]">
              Último premio: {lastWheelPrize ?? 'Registrado en Mis Premios'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECE6DA] font-mono text-xs font-bold text-[#1A1816] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>{countdown}</span>
          </div>
        </div>
      ) : (
        <KineticRewardButton
          variant="terracotta"
          fullWidth
          readyPulse={!spinning}
          disabled={spinning}
          onClick={() => startSpin(1)}
        >
          <Disc className="w-4 h-4" aria-hidden="true" />
          {spinning ? 'Girando ruleta...' : 'Girar Ruleta'}
        </KineticRewardButton>
      )}
    </div>
  );
}
