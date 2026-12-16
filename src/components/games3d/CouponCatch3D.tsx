import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, RoundedBox, Sparkles } from '@react-three/drei';
import { Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { ChevronLeft, ChevronRight, Play, RotateCcw, Sparkles as SparklesIcon, Tag, Zap } from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { soundFx } from '../../utils/soundFx';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { Scene3DContainer } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

type ItemKind = 'ticket' | 'prism' | 'magnet' | 'damaged';

interface FallingItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  rotSpeed: number;
}

interface FloatingFeedback {
  id: number;
  text: string;
  color: string;
  large?: boolean;
}

function createCouponTicketTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#D4AF37');
    grad.addColorStop(0.5, '#F2D06B');
    grad.addColorStop(1, '#B88928');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(18, 18, 476, 220);
    ctx.setLineDash([]);

    ctx.fillStyle = '#1A1816';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CUPÓN %', 256, 98);

    ctx.fillStyle = '#045743';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('+15 PTS', 256, 170);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function CatchCollector({
  targetXRef,
  comboActive,
  magnetActive,
  bounceTriggerRef,
  bagXRef,
}: {
  targetXRef: React.MutableRefObject<number>;
  comboActive: boolean;
  magnetActive: boolean;
  bounceTriggerRef: React.MutableRefObject<number>;
  bagXRef: React.MutableRefObject<number>;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const meshGroupRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const currentXRef = useRef(0);
  const bagLogoTex = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#1A1816',
        fontSize: 120,
        width: 512,
        height: 256,
      }),
    []
  );

  useEffect(() => {
    return () => bagLogoTex.dispose();
  }, [bagLogoTex]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const prevX = currentXRef.current;
    const clampedTarget = THREE.MathUtils.clamp(targetXRef.current, -2.4, 2.4);
    const speedMult = comboActive ? 18 : 14;
    currentXRef.current = THREE.MathUtils.lerp(prevX, clampedTarget, dt * speedMult);
    bagXRef.current = currentXRef.current;
    const vx = (currentXRef.current - prevX) / Math.max(dt, 0.001);

    if (bodyRef.current) {
      bodyRef.current.setNextKinematicTranslation({
        x: currentXRef.current,
        y: -1.35,
        z: 0,
      });
    }
    if (meshGroupRef.current) {
      meshGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        meshGroupRef.current.rotation.z,
        THREE.MathUtils.clamp(-vx * 0.025, -0.25, 0.25),
        dt * 10
      );
      if (bounceTriggerRef.current > 0) {
        bounceTriggerRef.current = Math.max(0, bounceTriggerRef.current - dt * 4);
      }
      const b = Math.sin(bounceTriggerRef.current * Math.PI) * 0.16;
      meshGroupRef.current.scale.set(1 + b, 1 - b * 0.7, 1 + b);
    }
    if (auraRef.current) {
      auraRef.current.visible = comboActive || magnetActive;
      auraRef.current.rotation.y = state.clock.elapsedTime * 2.2;
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      position={[0, -1.35, 0]}
      colliders="cuboid"
      name="collector"
    >
      <group ref={meshGroupRef}>
        <RoundedBox args={[1.15, 0.62, 0.56]} radius={0.06} smoothness={4} castShadow>
          <meshStandardMaterial
            color="#EFE9DC"
            metalness={0.08}
            roughness={0.68}
            emissive={comboActive ? '#00C896' : magnetActive ? '#C84B28' : '#000000'}
            emissiveIntensity={comboActive ? 0.18 : magnetActive ? 0.14 : 0}
          />
        </RoundedBox>
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[1.2, 0.06, 0.6]} />
          <meshStandardMaterial
            color={comboActive ? '#00C896' : '#C49A45'}
            metalness={0.82}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.02, 0.285]}>
          <planeGeometry args={[0.72, 0.36]} />
          <meshBasicMaterial map={bagLogoTex} transparent />
        </mesh>
        <mesh position={[0, 0.34, 0.16]} castShadow>
          <torusGeometry args={[0.2, 0.028, 10, 24, Math.PI]} />
          <meshStandardMaterial color="#C84B28" roughness={0.35} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.34, -0.16]} castShadow>
          <torusGeometry args={[0.2, 0.028, 10, 24, Math.PI]} />
          <meshStandardMaterial color="#C84B28" roughness={0.35} metalness={0.25} />
        </mesh>

        {/* Escudo/aura energética */}
        <mesh ref={auraRef} visible={false}>
          <torusGeometry args={[0.85, 0.025, 10, 32]} />
          <meshStandardMaterial
            color={comboActive ? '#00C896' : '#F5C451'}
            emissive={comboActive ? '#00C896' : '#F5C451'}
            emissiveIntensity={1.2}
          />
        </mesh>
      </group>
    </RigidBody>
  );
}

function FallingRigidItem({
  item,
  ticketGeom,
  ticketTex,
  boltGeom,
  magnetActive,
  bagXRef,
  onResolve,
}: {
  item: FallingItem;
  ticketGeom: THREE.ExtrudeGeometry;
  ticketTex: THREE.CanvasTexture;
  boltGeom: THREE.ExtrudeGeometry;
  magnetActive: boolean;
  bagXRef: React.MutableRefObject<number>;
  onResolve: (id: number, caught: boolean, kind: ItemKind) => void;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const meshRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const resolvedRef = useRef(false);

  useFrame((_, delta) => {
    if (resolvedRef.current) return;
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * item.rotSpeed;
      if (item.kind === 'ticket') {
        meshRef.current.rotation.x += delta * 0.8;
      }
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 3.2;
      ringRef.current.rotation.x += delta * 1.8;
    }
    if (bodyRef.current) {
      const pos = bodyRef.current.translation();
      // Atracción magnética centrípeta (r = 5.5) para tickets y rayos x2 (nunca bombas)
      if (magnetActive && (item.kind === 'ticket' || item.kind === 'prism') && pos.y > -1.5) {
        const dx = bagXRef.current - pos.x;
        const dy = -1.35 - pos.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 5.5 && dist > 0.05) {
          const pull = (1 - dist / 5.5) * 14 + 4;
          bodyRef.current.setLinvel(
            {
              x: THREE.MathUtils.lerp(bodyRef.current.linvel().x, (dx / dist) * pull, delta * 8),
              y: THREE.MathUtils.lerp(bodyRef.current.linvel().y, (dy / dist) * pull - 1.2, delta * 5),
              z: 0,
            },
            true
          );
        }
      }
      if (pos.y < -2.35) {
        resolvedRef.current = true;
        onResolve(item.id, false, item.kind);
      }
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      position={[item.x, item.y, 0]}
      gravityScale={0.52}
      restitution={item.kind === 'damaged' ? 0.65 : 0.2}
      onCollisionEnter={({ other }) => {
        if (resolvedRef.current) return;
        if (other.rigidBodyObject?.name === 'collector') {
          resolvedRef.current = true;
          onResolve(item.id, true, item.kind);
        }
      }}
    >
      <group ref={meshRef}>
        {item.kind === 'ticket' && (
          <group>
            <mesh geometry={ticketGeom} castShadow>
              <meshStandardMaterial color="#D4AF37" metalness={0.78} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.048]}>
              <planeGeometry args={[0.52, 0.26]} />
              <meshBasicMaterial map={ticketTex} />
            </mesh>
            <mesh position={[0, 0, -0.048]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.52, 0.26]} />
              <meshBasicMaterial map={ticketTex} />
            </mesh>
          </group>
        )}
        {item.kind === 'prism' && (
          <group>
            <mesh geometry={boltGeom} castShadow>
              <meshStandardMaterial
                color="#045743"
                emissive="#00C896"
                emissiveIntensity={0.65}
                metalness={0.45}
                roughness={0.18}
              />
            </mesh>
            <mesh ref={ringRef}>
              <torusGeometry args={[0.34, 0.02, 10, 32]} />
              <meshStandardMaterial
                color="#F5C451"
                emissive="#F5C451"
                emissiveIntensity={0.5}
              />
            </mesh>
          </group>
        )}
        {item.kind === 'magnet' && (
          <group>
            <mesh castShadow>
              <torusGeometry args={[0.2, 0.065, 12, 24, Math.PI]} />
              <meshStandardMaterial color="#C84B28" metalness={0.5} roughness={0.28} />
            </mesh>
            <mesh position={[-0.2, -0.06, 0]}>
              <boxGeometry args={[0.13, 0.12, 0.13]} />
              <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.18} />
            </mesh>
            <mesh position={[0.2, -0.06, 0]}>
              <boxGeometry args={[0.13, 0.12, 0.13]} />
              <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.18} />
            </mesh>
          </group>
        )}
        {item.kind === 'damaged' && (
          <group>
            <mesh castShadow>
              <sphereGeometry args={[0.24, 24, 24]} />
              <meshStandardMaterial color="#1A1816" roughness={0.65} metalness={0.2} />
            </mesh>
            {/* Mecha chispeante superior */}
            <mesh position={[0, 0.26, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.12, 8]} />
              <meshStandardMaterial color="#C49A45" />
            </mesh>
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial color="#FF5722" emissive="#FF5722" emissiveIntensity={2} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.42, 0.07, 0.42]} />
              <meshStandardMaterial color="#C84B28" emissive="#C84B28" emissiveIntensity={0.35} />
            </mesh>
            <mesh rotation={[0, 0, -Math.PI / 4]}>
              <boxGeometry args={[0.42, 0.07, 0.42]} />
              <meshStandardMaterial color="#C84B28" emissive="#C84B28" emissiveIntensity={0.35} />
            </mesh>
          </group>
        )}
      </group>
    </RigidBody>
  );
}

function CatchScene({
  playing,
  frenzy,
  targetXRef,
  comboActive,
  magnetActive,
  bounceTriggerRef,
  shakeRef,
  onCatchItem,
}: {
  playing: boolean;
  frenzy: boolean;
  targetXRef: React.MutableRefObject<number>;
  comboActive: boolean;
  magnetActive: boolean;
  bounceTriggerRef: React.MutableRefObject<number>;
  shakeRef: React.MutableRefObject<number>;
  onCatchItem: (kind: ItemKind) => void;
}) {
  const { camera } = useThree();
  const [items, setItems] = useState<FallingItem[]>([]);
  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const bagXRef = useRef(0);

  const ticketTex = useMemo(() => createCouponTicketTexture(), []);
  const ticketGeom = useMemo(() => {
    const s = new THREE.Shape();
    const w = 0.28;
    const h = 0.15;
    s.moveTo(-w, -h);
    s.lineTo(w, -h);
    s.lineTo(w, -0.05);
    s.absarc(w, 0, 0.05, -Math.PI / 2, Math.PI / 2, true);
    s.lineTo(w, h);
    s.lineTo(-w, h);
    s.lineTo(-w, 0.05);
    s.absarc(-w, 0, 0.05, Math.PI / 2, -Math.PI / 2, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    g.center();
    return g;
  }, []);

  const boltGeom = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0.05, 0.28);
    s.lineTo(-0.14, 0.02);
    s.lineTo(0.0, 0.02);
    s.lineTo(-0.08, -0.28);
    s.lineTo(0.16, -0.01);
    s.lineTo(0.02, -0.01);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    g.center();
    return g;
  }, []);

  useEffect(() => {
    return () => {
      ticketTex.dispose();
      ticketGeom.dispose();
      boltGeom.dispose();
    };
  }, [ticketTex, ticketGeom, boltGeom]);

  useEffect(() => {
    if (!playing) {
      setItems([]);
      spawnTimerRef.current = 0;
    }
  }, [playing]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (shakeRef.current > 0) {
      shakeRef.current = Math.max(0, shakeRef.current - dt * 3.5);
      camera.position.x = (Math.random() - 0.5) * shakeRef.current * 0.22;
      camera.position.y = 0.2 + (Math.random() - 0.5) * shakeRef.current * 0.22;
    } else {
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, dt * 10);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.2, dt * 10);
    }

    if (!playing) return;
    spawnTimerRef.current += dt;
    const interval = frenzy ? 0.34 : 0.54;
    if (spawnTimerRef.current >= interval) {
      spawnTimerRef.current = 0;
      const roll = Math.random();
      const kind: ItemKind = frenzy
        ? roll < 0.78
          ? 'ticket'
          : 'prism'
        : roll < 0.56
          ? 'ticket'
          : roll < 0.72
            ? 'prism'
            : roll < 0.8
              ? 'magnet'
              : 'damaged';
      setItems((prev) => [
        ...prev.slice(-16),
        {
          id: nextIdRef.current++,
          kind,
          x: (Math.random() - 0.5) * 4.2,
          y: 2.35,
          rotSpeed: 1.6 + Math.random() * 1.8,
        },
      ]);
    }
  });

  const handleResolve = useCallback(
    (id: number, caught: boolean, kind: ItemKind) => {
      setItems((prev) => prev.filter((it) => it.id !== id));
      if (caught) onCatchItem(kind);
    },
    [onCatchItem]
  );

  return (
    <Physics gravity={[0, -5.8, 0]}>
      {/* Muro de fondo crema editorial amplio (>= 26 unidades) sin franjas negras laterales */}
      <mesh position={[0, 0, -1.5]} receiveShadow>
        <planeGeometry args={[28, 16]} />
        <meshStandardMaterial color="#F5F1E8" roughness={0.95} />
      </mesh>
      <mesh position={[0, -1.82, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 12]} />
        <meshStandardMaterial color="#EAE2D0" roughness={0.9} />
      </mesh>
      {/* Estanterías minimalistas de fondo */}
      <mesh position={[-2.2, 0.9, -1.1]}>
        <boxGeometry args={[1.4, 0.06, 0.3]} />
        <meshStandardMaterial color="#D5CCB8" roughness={0.8} />
      </mesh>
      <mesh position={[2.2, 0.3, -1.1]}>
        <boxGeometry args={[1.4, 0.06, 0.3]} />
        <meshStandardMaterial color="#D5CCB8" roughness={0.8} />
      </mesh>
      <mesh position={[-3.2, 0, -0.4]} castShadow>
        <boxGeometry args={[0.24, 5.5, 0.35]} />
        <meshStandardMaterial color="#1A1816" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[3.2, 0, -0.4]} castShadow>
        <boxGeometry args={[0.24, 5.5, 0.35]} />
        <meshStandardMaterial color="#1A1816" metalness={0.4} roughness={0.35} />
      </mesh>

      <Sparkles count={22} scale={[6, 4, 2]} size={1.8} speed={0.3} color="#D4AF37" />

      <CatchCollector
        targetXRef={targetXRef}
        comboActive={comboActive}
        magnetActive={magnetActive}
        bounceTriggerRef={bounceTriggerRef}
        bagXRef={bagXRef}
      />
      {items.map((item) => (
        <FallingRigidItem
          key={item.id}
          item={item}
          ticketGeom={ticketGeom}
          ticketTex={ticketTex}
          boltGeom={boltGeom}
          magnetActive={magnetActive}
          bagXRef={bagXRef}
          onResolve={handleResolve}
        />
      ))}

      <ContactShadows
        position={[0, -1.78, 0]}
        opacity={0.35}
        scale={7}
        blur={2.2}
        far={3}
        color="#1A1816"
      />
    </Physics>
  );
}

interface CouponCatch3DProps {
  hasPlayedToday: boolean;
  bestScore: number;
  onFinish: (score: number, prizeCode: string | null) => void;
  onApplyCoupon: (code: string) => void;
}

export function CouponCatch3D({
  hasPlayedToday,
  bestScore,
  onFinish,
  onApplyCoupon,
}: CouponCatch3DProps) {
  const [phase, setPhase] = useState<'intro' | 'countdown' | 'playing' | 'summary'>('intro');
  const [sceneReady, setSceneReady] = useState(false);
  const [countdownNum, setCountdownNum] = useState(3);
  const [timeLeft, setTimeLeft] = useState(25);
  const [score, setScore] = useState(0);
  const [comboUntil, setComboUntil] = useState(0);
  const [magnetUntil, setMagnetUntil] = useState(0);
  const [redFlash, setRedFlash] = useState(false);
  const [localBest, setLocalBest] = useState(bestScore);
  const [feedback, setFeedback] = useState<FloatingFeedback | null>(null);
  const targetXRef = useRef(0);
  const scoreRef = useRef(0);
  const comboUntilRef = useRef(0);
  const magnetUntilRef = useRef(0);
  const bounceTriggerRef = useRef(0);
  const shakeRef = useRef(0);
  const feedbackIdRef = useRef(1);

  const comboActive = Date.now() < comboUntil;
  const magnetActive = Date.now() < magnetUntil;
  const frenzy = phase === 'playing' && timeLeft <= 5;

  useEffect(() => {
    if (comboUntil <= 0) return;
    const ms = comboUntil - Date.now();
    if (ms <= 0) {
      setComboUntil(0);
      return;
    }
    const id = window.setTimeout(() => setComboUntil(0), ms + 20);
    return () => window.clearTimeout(id);
  }, [comboUntil]);

  useEffect(() => {
    if (magnetUntil <= 0) return;
    const ms = magnetUntil - Date.now();
    if (ms <= 0) {
      setMagnetUntil(0);
      return;
    }
    const id = window.setTimeout(() => setMagnetUntil(0), ms + 20);
    return () => window.clearTimeout(id);
  }, [magnetUntil]);

  useEffect(() => {
    setLocalBest(bestScore);
  }, [bestScore]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdownNum <= 0) {
      setPhase('playing');
      return;
    }
    const id = window.setTimeout(() => {
      haptics.tick();
      setCountdownNum((c) => c - 1);
    }, 650);
    return () => window.clearTimeout(id);
  }, [phase, countdownNum]);

  useEffect(() => {
    if (phase !== 'playing' || !sceneReady) return;
    if (timeLeft <= 0) {
      setPhase('summary');
      const finalScore = scoreRef.current;
      const prizeCode = finalScore >= 60 ? 'FLASH25' : null;
      if (finalScore > localBest) setLocalBest(finalScore);
      if (prizeCode) {
        haptics.reward();
        soundFx.playReward();
        fireEditorialConfetti();
      } else {
        haptics.success();
      }
      onFinish(finalScore, prizeCode);
      trackEvent({
        type: 'game_played',
        meta: JSON.stringify({
          game: 'catch_3d',
          score: finalScore,
          prizeCode: prizeCode ?? 'none',
        }),
      });
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, sceneReady, timeLeft, localBest, onFinish]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        targetXRef.current = Math.max(-2.4, targetXRef.current - 0.55);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        targetXRef.current = Math.min(2.4, targetXRef.current + 0.55);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  const startMatch = () => {
    scoreRef.current = 0;
    comboUntilRef.current = 0;
    magnetUntilRef.current = 0;
    targetXRef.current = 0;
    setScore(0);
    setComboUntil(0);
    setMagnetUntil(0);
    setTimeLeft(25);
    setCountdownNum(3);
    setFeedback(null);
    setPhase('countdown');
    haptics.tap();
  };

  const handleCatchItem = useCallback((kind: ItemKind) => {
    const now = Date.now();
    const isCombo = now < comboUntilRef.current;
    bounceTriggerRef.current = 1;

    if (kind === 'ticket') {
      const pts = isCombo ? 30 : 15;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setFeedback({
        id: feedbackIdRef.current++,
        text: isCombo ? `+${pts} x2!` : `+${pts}`,
        color: '#C49A45',
        large: isCombo,
      });
      haptics.tap();
      soundFx.playDrop();
    } else if (kind === 'prism') {
      const until = now + 5000;
      comboUntilRef.current = until;
      setComboUntil(until);
      scoreRef.current += 20;
      setScore(scoreRef.current);
      setFeedback({ id: feedbackIdRef.current++, text: '¡COMBO x2!', color: '#045743', large: true });
      haptics.reward();
      soundFx.playReward();
    } else if (kind === 'magnet') {
      const base = Math.max(now, magnetUntilRef.current);
      const added = magnetUntilRef.current > now ? 3000 : 5000;
      const until = base + added;
      magnetUntilRef.current = until;
      setMagnetUntil(until);
      scoreRef.current += 10;
      setScore(scoreRef.current);
      setFeedback({
        id: feedbackIdRef.current++,
        text: added === 3000 ? '¡IMÁN +3s!' : '¡IMÁN 5s!',
        color: '#C84B28',
        large: true,
      });
      haptics.reward();
      soundFx.playReward();
    } else {
      comboUntilRef.current = 0;
      setComboUntil(0);
      scoreRef.current = Math.max(0, scoreRef.current - 10);
      setScore(scoreRef.current);
      shakeRef.current = 1.0;
      setRedFlash(true);
      window.setTimeout(() => setRedFlash(false), 260);
      setFeedback({ id: feedbackIdRef.current++, text: '-10', color: '#C84B28' });
      haptics.tick();
    }
  }, []);

  const prizeToApply = score >= 60 ? 'FLASH25' : hasPlayedToday ? 'FLASH25' : 'WECOM25';

  return (
    <div className="space-y-3">
      <div
        onPointerMove={(e) => {
          if (phase !== 'playing') return;
          const rect = e.currentTarget.getBoundingClientRect();
          const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          targetXRef.current = norm * 2.4;
        }}
      >
        <Scene3DContainer
          cameraPosition={[0, 0.2, 5.2]}
          fov={42}
          className={
            redFlash
              ? 'ring-4 ring-[#C84B28]/70'
              : frenzy
                ? 'ring-2 ring-[#D4AF37]/80'
                : ''
          }
          onSceneReady={() => setSceneReady(true)}
          overlay={
            <>
              {(phase === 'playing' || phase === 'countdown') && (
                <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between pointer-events-none">
                  <div className="px-3 py-1 rounded-full bg-[#F5F1E8]/95 border border-[#1A1816]/15 text-[#1A1816] text-xs font-mono font-bold tabular-nums shadow-xs">
                    {score} pts
                    {comboActive && <span className="ml-2 text-[#045743]">COMBO x2</span>}
                    {magnetActive && <span className="ml-2 text-[#C84B28]">IMÁN</span>}
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#F5F1E8]/95 border border-[#1A1816]/15 text-xs font-mono font-bold text-[#1A1816] tabular-nums shadow-xs">
                    {frenzy ? `¡FRENESÍ ${timeLeft}s!` : `${timeLeft}s`}
                  </div>
                </div>
              )}

              {phase === 'playing' && feedback && (
                <div
                  key={feedback.id}
                  className={`absolute top-14 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-white/95 border border-[#1A1816]/15 font-black pointer-events-none animate-bounce ${
                    feedback.large ? 'text-sm' : 'text-xs'
                  }`}
                  style={{ color: feedback.color }}
                >
                  {feedback.text}
                </div>
              )}

              {phase === 'intro' && (
                <div className="absolute inset-0 z-10 bg-[#F5F1E8]/95 flex flex-col items-center justify-center p-5 text-center gap-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-md text-left">
                    <div className="p-2.5 rounded-xl bg-white border border-[#C49A45]/40">
                      <p className="text-[11px] font-bold text-[#C49A45]">Cupón Dorado</p>
                      <p className="text-[11px] text-[#57534E]">+15 pts</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[#045743]/35">
                      <p className="text-[11px] font-bold text-[#045743]">Rayo x2</p>
                      <p className="text-[11px] text-[#57534E]">Combo x2 (5s)</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[#D4AF37]/40">
                      <p className="text-[11px] font-bold text-[#9A7422]">Imán 3D</p>
                      <p className="text-[11px] text-[#57534E]">Atrae cupones</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[#C84B28]/35">
                      <p className="text-[11px] font-bold text-[#C84B28]">Bomba ✕</p>
                      <p className="text-[11px] text-[#57534E]">-10 pts</p>
                    </div>
                  </div>
                  <KineticRewardButton variant="terracotta" readyPulse onClick={startMatch}>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Comenzar partida (25s)
                  </KineticRewardButton>
                </div>
              )}

              {phase === 'countdown' && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F5F1E8]/60 pointer-events-none">
                  <span className="text-5xl font-black text-[#C84B28] tabular-nums">
                    {countdownNum > 0 ? countdownNum : '¡YA!'}
                  </span>
                </div>
              )}

              {phase === 'summary' && (
                <div className="absolute inset-0 z-10 bg-[#F5F1E8]/96 flex flex-col items-center justify-center p-5 text-center gap-3">
                  <SparklesIcon className="w-7 h-7 text-[#C49A45]" aria-hidden="true" />
                  <div>
                    <p className="text-lg font-extrabold text-[#1A1816] tabular-nums">
                      ¡{score} puntos atrapados!
                    </p>
                    <p className="text-xs text-[#57534E]">
                      Récord personal: {localBest} pts ·{' '}
                      {score >= 60
                        ? 'Desbloqueaste el cupón FLASH25'
                        : 'Suma 60+ pts para desbloquear FLASH25'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <ActionButton
                      variant="primary"
                      size="sm"
                      onClick={() => onApplyCoupon(prizeToApply)}
                    >
                      <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                      Usar premio en mi bolsa
                    </ActionButton>
                    <ActionButton variant="secondary" size="sm" onClick={startMatch}>
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Jugar otra vez
                    </ActionButton>
                  </div>
                </div>
              )}
            </>
          }
        >
          <CatchScene
            playing={phase === 'playing'}
            frenzy={frenzy}
            targetXRef={targetXRef}
            comboActive={comboActive}
            magnetActive={magnetActive}
            bounceTriggerRef={bounceTriggerRef}
            shakeRef={shakeRef}
            onCatchItem={handleCatchItem}
          />
        </Scene3DContainer>
      </div>

      {phase === 'playing' && (
        <div className="flex items-center justify-between gap-3 sm:hidden">
          <ActionButton
            variant="secondary"
            fullWidth
            onClick={() => {
              targetXRef.current = Math.max(-2.4, targetXRef.current - 0.65);
            }}
            aria-label="Mover a la izquierda"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </ActionButton>
          <div className="flex items-center gap-1 text-[11px] font-mono text-[#57534E] shrink-0">
            <Zap className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>Mueve</span>
          </div>
          <ActionButton
            variant="secondary"
            fullWidth
            onClick={() => {
              targetXRef.current = Math.min(2.4, targetXRef.current + 0.65);
            }}
            aria-label="Mover a la derecha"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </ActionButton>
        </div>
      )}
    </div>
  );
}
