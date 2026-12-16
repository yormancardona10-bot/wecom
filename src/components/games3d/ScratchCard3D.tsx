import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Eye, Sparkles, Tag } from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { soundFx } from '../../utils/soundFx';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { Scene3DContainer } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

interface ShavingParticle {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

const TEX_W = 512;
const TEX_H = 320;

interface ScratchSceneProps {
  revealed: boolean;
  prizeCode: string;
  onProgress: (pct: number) => void;
  onReveal: () => void;
}

function ScratchScene({
  revealed,
  prizeCode,
  onProgress,
  onReveal,
}: ScratchSceneProps) {
  const cardGroupRef = useRef<THREE.Group>(null);
  const coinRef = useRef<THREE.Mesh>(null);
  const pointerTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isScratchingRef = useRef(false);
  const coinPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0.25));
  const lastSoundRef = useRef(0);
  const particlesRef = useRef<ShavingParticle[]>([]);
  const particleMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const nextParticleId = useRef(1);
  const lastUvRef = useRef<{ x: number; y: number } | null>(null);
  const spinCelebrationRef = useRef(0);

  // Lámina metálica 100% opaca tipo billete de lotería real
  const { ctx, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = TEX_W;
    c.height = TEX_H;
    const context = c.getContext('2d');
    if (context) {
      context.globalAlpha = 1.0;
      const grad = context.createLinearGradient(0, 0, TEX_W, TEX_H);
      grad.addColorStop(0, '#B59449');
      grad.addColorStop(0.35, '#E3C978');
      grad.addColorStop(0.65, '#C4A04D');
      grad.addColorStop(1, '#9E7B2F');
      context.fillStyle = grad;
      context.fillRect(0, 0, TEX_W, TEX_H);

      // Patrón diagonal de seguridad
      context.save();
      context.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      context.lineWidth = 2;
      for (let i = -TEX_H; i < TEX_W + TEX_H; i += 24) {
        context.beginPath();
        context.moveTo(i, 0);
        context.lineTo(i + TEX_H, TEX_H);
        context.stroke();
      }
      context.restore();

      context.fillStyle = 'rgba(26, 24, 22, 0.58)';
      context.font = '800 20px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('WECOM · EDICIÓN CLUB', TEX_W / 2, TEX_H / 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return { ctx: context, texture: tex };
  }, []);

  const prizeTexture = useMemo(
    () =>
      createLabelTexture(prizeCode, {
        color: '#D4AF37',
        fontSize: 140,
      }),
    [prizeCode]
  );
  const subtitleTexture = useMemo(
    () =>
      createLabelTexture('+40 Puntos WECOM · Miembro Club', {
        color: '#F5F1E8',
        fontSize: 52,
        fontWeight: '600',
      }),
    []
  );

  useEffect(() => {
    return () => {
      texture.dispose();
      prizeTexture.dispose();
      subtitleTexture.dispose();
    };
  }, [texture, prizeTexture, subtitleTexture]);

  useEffect(() => {
    if (revealed) {
      spinCelebrationRef.current = Math.PI * 2;
    }
  }, [revealed]);

  const computeScratchedPct = () => {
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, TEX_W, TEX_H).data;
    let cleared = 0;
    const step = 16;
    for (let i = 3; i < data.length; i += 4 * step) {
      if (data[i] < 128) cleared++;
    }
    const totalSampled = Math.floor(data.length / (4 * step));
    return Math.min(100, Math.round((cleared / Math.max(1, totalSampled)) * 100));
  };

  const scratchAtUv = (uv: THREE.Vector2, worldPoint: THREE.Vector3) => {
    if (revealed || !ctx) return;
    const px = uv.x * TEX_W;
    const py = (1 - uv.y) * TEX_H;

    coinPosRef.current.set(worldPoint.x, worldPoint.y, worldPoint.z + 0.16);

    const prev = lastUvRef.current ?? { x: px, y: py };
    const dx = px - prev.x;
    const dy = py - prev.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 2));

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1.0;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const ix = prev.x + dx * t;
      const iy = prev.y + dy * t;
      const radius = 20 + (Math.random() - 0.5) * 4;
      ctx.beginPath();
      ctx.arc(ix, iy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    lastUvRef.current = { x: px, y: py };
    texture.needsUpdate = true;

    // Virutas metálicas 3D
    for (let i = 0; i < 2; i++) {
      particlesRef.current.push({
        id: nextParticleId.current++,
        x: worldPoint.x + (Math.random() - 0.5) * 0.12,
        y: worldPoint.y + (Math.random() - 0.5) * 0.12,
        z: worldPoint.z + 0.08,
        vx: (Math.random() - 0.5) * 1.5,
        vy: Math.random() * 0.9,
        vz: 0.4 + Math.random() * 0.6,
        life: 1.0,
      });
    }
    if (particlesRef.current.length > 24) {
      particlesRef.current = particlesRef.current.slice(-24);
    }

    const now = performance.now();
    if (now - lastSoundRef.current > 85) {
      lastSoundRef.current = now;
      haptics.tick();
      soundFx.playTick();
    }

    const pct = computeScratchedPct();
    onProgress(pct);
    if (pct >= 55) {
      onReveal();
    }
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const card = cardGroupRef.current;
    if (card) {
      if (spinCelebrationRef.current > 0.01) {
        const step = spinCelebrationRef.current * dt * 6;
        spinCelebrationRef.current -= step;
        card.rotation.y += step;
      } else {
        const targetRotX = isScratchingRef.current ? 0 : pointerTiltRef.current.y * 0.18;
        const targetRotY = isScratchingRef.current ? 0 : pointerTiltRef.current.x * 0.22;
        card.rotation.x = THREE.MathUtils.lerp(card.rotation.x, targetRotX, dt * 6);
        card.rotation.y = THREE.MathUtils.lerp(card.rotation.y, targetRotY, dt * 6);
      }
      const targetY = revealed ? 0.15 : 0;
      card.position.y = THREE.MathUtils.lerp(card.position.y, targetY, dt * 5);
    }

    if (coinRef.current) {
      coinRef.current.visible = isScratchingRef.current && !revealed;
      coinRef.current.position.lerp(coinPosRef.current, dt * 22);
    }

    const active: ShavingParticle[] = [];
    for (let i = 0; i < particlesRef.current.length; i++) {
      const p = particlesRef.current[i];
      p.vy -= 4.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt * 1.4;
      if (p.life > 0) active.push(p);
    }
    particlesRef.current = active;

    for (let i = 0; i < 24; i++) {
      const mesh = particleMeshesRef.current[i];
      if (!mesh) continue;
      const p = active[i];
      if (p) {
        mesh.visible = true;
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.x += dt * 8;
        mesh.rotation.y += dt * 6;
        mesh.scale.setScalar(Math.max(0.1, p.life));
      } else {
        mesh.visible = false;
      }
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    pointerTiltRef.current = {
      x: THREE.MathUtils.clamp(e.pointer.x, -1, 1),
      y: THREE.MathUtils.clamp(e.pointer.y, -1, 1),
    };
    if (isScratchingRef.current && e.uv) {
      e.stopPropagation();
      scratchAtUv(e.uv, e.point);
    }
  };

  return (
    <group>
      <group ref={cardGroupRef}>
        <RoundedBox args={[3.16, 1.98, 0.12]} radius={0.12} smoothness={4} castShadow>
          <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.2} />
        </RoundedBox>

        <RoundedBox
          args={[3.0, 1.82, 0.14]}
          radius={0.09}
          smoothness={4}
          position={[0, 0, 0.01]}
        >
          <meshStandardMaterial color="#1A1816" roughness={0.45} metalness={0.2} />
        </RoundedBox>

        <mesh position={[0, 0.18, 0.09]}>
          <planeGeometry args={[2.1, 0.52]} />
          <meshBasicMaterial map={prizeTexture} transparent />
        </mesh>
        <mesh position={[0, -0.22, 0.09]}>
          <planeGeometry args={[2.2, 0.44]} />
          <meshBasicMaterial map={subtitleTexture} transparent />
        </mesh>

        {!revealed && (
          <mesh
            position={[0, 0, 0.105]}
            onPointerDown={(e) => {
              e.stopPropagation();
              isScratchingRef.current = true;
              if (e.uv) scratchAtUv(e.uv, e.point);
            }}
            onPointerUp={() => {
              isScratchingRef.current = false;
              lastUvRef.current = null;
            }}
            onPointerLeave={() => {
              isScratchingRef.current = false;
              lastUvRef.current = null;
            }}
            onPointerMove={handlePointerMove}
          >
            <planeGeometry args={[2.86, 1.68]} />
            <meshStandardMaterial
              map={texture}
              transparent
              alphaTest={0.02}
              metalness={0.7}
              roughness={0.28}
            />
          </mesh>
        )}
      </group>

      {/* Moneda dorada 3D estriada siguiendo el cursor */}
      <mesh
        ref={coinRef}
        visible={false}
        rotation={[Math.PI / 3, 0.2, 0.4]}
        castShadow
      >
        <cylinderGeometry args={[0.19, 0.19, 0.045, 32]} />
        <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.14} />
      </mesh>

      {Array.from({ length: 24 }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            particleMeshesRef.current[idx] = el;
          }}
          visible={false}
        >
          <boxGeometry args={[0.055, 0.035, 0.012]} />
          <meshStandardMaterial color="#E2C675" metalness={0.85} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

interface ScratchCard3DProps {
  hasScratchedToday: boolean;
  lastScratchPrize: string | null;
  onCompleteScratch: (code: string, bonusPoints: number) => void;
  onApplyCoupon: (code: string) => void;
}

export function ScratchCard3D({
  hasScratchedToday,
  lastScratchPrize,
  onCompleteScratch,
  onApplyCoupon,
}: ScratchCard3DProps) {
  const [revealed, setRevealed] = useState(hasScratchedToday);
  const [scratchPct, setScratchPct] = useState(hasScratchedToday ? 100 : 0);
  const prizeCode =
    lastScratchPrize === 'VELOZA25' ? 'WECOM25' : lastScratchPrize || 'WECOM25';

  const handleReveal = () => {
    if (revealed) return;
    setRevealed(true);
    setScratchPct(100);
    haptics.reward();
    soundFx.playReward();
    fireEditorialConfetti();
    onCompleteScratch(prizeCode, 40);
    trackEvent({
      type: 'game_played',
      meta: JSON.stringify({
        game: 'scratch_3d',
        prizeCode,
        points: 40,
      }),
    });
  };

  return (
    <div className="space-y-4">
      <Scene3DContainer
        cameraPosition={[0, 0.1, 4.2]}
        fov={38}
        overlay={
          !revealed ? (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-white/90 border border-[#1A1816]/15 text-[11px] font-mono text-[#1A1816] pointer-events-none tabular-nums">
              Raspado: {scratchPct}% / 55%
            </div>
          ) : null
        }
      >
        <ScratchScene
          revealed={revealed}
          prizeCode={prizeCode}
          onProgress={setScratchPct}
          onReveal={handleReveal}
        />
      </Scene3DContainer>

      {revealed ? (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFFDF7] to-[#F9F2DF] border border-[#C49A45]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#045743]/10 text-[#045743] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1A1816]">
                ¡Premio revelado: {prizeCode}!
              </p>
              <p className="text-xs text-[#57534E]">
                +40 Puntos WECOM sumados a tu cuenta.
              </p>
            </div>
          </div>
          <KineticRewardButton
            variant="forest"
            readyPulse
            onClick={() => onApplyCoupon(prizeCode)}
          >
            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
            Usar cupón en mi bolsa
          </KineticRewardButton>
        </div>
      ) : (
        <div className="flex justify-center">
          <KineticRewardButton variant="gold" readyPulse onClick={handleReveal}>
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Revelar sin raspar
          </KineticRewardButton>
        </div>
      )}
    </div>
  );
}
