import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Check, Copy, Eye, Gift, Sparkles, Tag } from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { sanitizePlainText } from '../../utils/securitySanitizer';
import { soundFx } from '../../utils/soundFx';
import { ModuleErrorBoundary } from '../ModuleErrorBoundary';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { createProceduralPBR, StudioLighting } from './pbrKit';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

interface ShavingParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
}

const TEX_W = 1024;
const TEX_H = 640;
const SHAVING_COUNT = 32;

function createVipCardFaceTexture(prizeCode: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Base carbón satinado con esquina superior marfil cálido
    const bg = ctx.createLinearGradient(0, 0, 1024, 640);
    bg.addColorStop(0, '#1A1816');
    bg.addColorStop(0.55, '#211E1B');
    bg.addColorStop(1, '#141210');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 640);

    // Franja marfil sutil inferior
    ctx.fillStyle = '#F5F1E8';
    ctx.fillRect(42, 474, 940, 124);

    // Doble filete dorado VIP
    ctx.strokeStyle = '#C49A45';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 976, 592);
    ctx.strokeStyle = 'rgba(229, 198, 117, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 952, 568);

    // Encabezado VIP
    ctx.fillStyle = '#E5C675';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CLUB WECOM · TARJETA PRIVILEGIO VIP', 512, 112);

    // Código nítido dorado
    ctx.fillStyle = '#E5C675';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 14;
    ctx.font = '900 112px system-ui, -apple-system, sans-serif';
    ctx.fillText(prizeCode, 512, 286);
    ctx.shadowBlur = 0;

    // Subtítulo sobre banda marfil
    ctx.fillStyle = '#1A1816';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('+40 PUNTOS WECOM · CANJE DIRECTO EN BOLSA', 512, 536);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCoinEngravingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#8F6A1B';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#F7E199';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#6B4D10';
    ctx.font = '900 132px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', 128, 134);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createLightSweepTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0.28, 'rgba(255, 248, 224, 0)');
    grad.addColorStop(0.46, 'rgba(255, 248, 224, 0.22)');
    grad.addColorStop(0.5, 'rgba(255, 252, 240, 0.72)');
    grad.addColorStop(0.54, 'rgba(255, 248, 224, 0.22)');
    grad.addColorStop(0.72, 'rgba(255, 248, 224, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const BOUTIQUE_SCRATCH_BACKDROP = {
  archCount: 3,
  brassHex: '#C49A45',
  wallHex: '#F9F7F3',
  shelfGlowHex: '#FFF1D0',
  bokehCount: 16,
} as const;

function BoutiqueLuminosaBackdrop() {
  const reducedMotion = usePrefersReducedMotion();
  const bokehRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const bokehGeo = useMemo(() => new THREE.CircleGeometry(0.14, 18), []);
  const bokehMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFE9B5',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    []
  );

  const bokehSeeds = useMemo(
    () =>
      Array.from({ length: BOUTIQUE_SCRATCH_BACKDROP.bokehCount }, (_, idx) => ({
        x: ((idx * 67) % 62) / 10 - 3.1,
        y: ((idx * 43) % 30) / 10 - 1.1,
        z: -1.42 - (idx % 3) * 0.08,
        scale: 0.55 + (idx % 4) * 0.28,
        speed: 0.24 + (idx % 5) * 0.07,
      })),
    []
  );

  useEffect(() => {
    return () => {
      bokehGeo.dispose();
      bokehMat.dispose();
    };
  }, [bokehGeo, bokehMat]);

  useFrame((state) => {
    const inst = bokehRef.current;
    if (!inst) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < bokehSeeds.length; i++) {
      const b = bokehSeeds[i];
      const dy = reducedMotion ? 0 : Math.sin(t * b.speed + i) * 0.14;
      dummy.position.set(b.x, b.y + dy, b.z);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[0, 0, -0.35]}>
      {/* Pared clara de galería luminosa */}
      <mesh position={[0, 0.45, -1.85]} receiveShadow>
        <planeGeometry args={[11, 6.2]} />
        <meshStandardMaterial
          color={BOUTIQUE_SCRATCH_BACKDROP.wallHex}
          roughness={0.86}
          metalness={0.02}
        />
      </mesh>

      {/* Tres arcos arquitectónicos con filete de latón #C49A45 */}
      {([-2.35, 0, 2.35] as const).map((ax, idx) => (
        <group key={`arch-${idx}`} position={[ax, 0.35, -1.78]}>
          <mesh>
            <planeGeometry args={[1.68, 2.6]} />
            <meshStandardMaterial color="#EFECE5" roughness={0.82} />
          </mesh>
          <mesh position={[0, 1.3, 0]}>
            <circleGeometry args={[0.84, 28, 0, Math.PI]} />
            <meshStandardMaterial color="#EFECE5" roughness={0.82} />
          </mesh>
          <mesh position={[0, 1.3, 0.015]}>
            <ringGeometry args={[0.82, 0.86, 32, 1, 0, Math.PI]} />
            <meshStandardMaterial
              color={BOUTIQUE_SCRATCH_BACKDROP.brassHex}
              metalness={0.86}
              roughness={0.24}
            />
          </mesh>
        </group>
      ))}

      {/* Repisas laterales retroiluminadas con siluetas de productos */}
      {([-2.35, 2.35] as const).map((sx, sideIdx) => (
        <group key={`shelf-${sideIdx}`} position={[sx, 0.2, -1.62]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.28, 0.055, 0.24]} />
            <meshStandardMaterial color="#E6DEC8" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.04, -0.09]}>
            <boxGeometry args={[1.22, 0.02, 0.02]} />
            <meshStandardMaterial
              color={BOUTIQUE_SCRATCH_BACKDROP.shelfGlowHex}
              emissive={BOUTIQUE_SCRATCH_BACKDROP.shelfGlowHex}
              emissiveIntensity={1.25}
            />
          </mesh>
          {/* Silueta de frasco / bolso boutique */}
          <mesh position={[-0.28, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.14, 0.36, 16]} />
            <meshStandardMaterial color="#D6CFC2" roughness={0.42} metalness={0.18} />
          </mesh>
          <mesh position={[0.24, 0.21, 0]} castShadow>
            <boxGeometry args={[0.28, 0.3, 0.14]} />
            <meshStandardMaterial color="#C8BFB0" roughness={0.48} metalness={0.12} />
          </mesh>
        </group>
      ))}

      {/* Lámparas colgantes de latón #C49A45 con difusor cálido */}
      {([-1.85, 1.85] as const).map((lx, idx) => (
        <group key={`lamp-${idx}`} position={[lx, 1.82, -1.1]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.7, 10]} />
            <meshStandardMaterial
              color={BOUTIQUE_SCRATCH_BACKDROP.brassHex}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
          <mesh>
            <coneGeometry args={[0.22, 0.24, 24, 1, true]} />
            <meshStandardMaterial
              color={BOUTIQUE_SCRATCH_BACKDROP.brassHex}
              metalness={0.88}
              roughness={0.22}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.085, 14, 14]} />
            <meshStandardMaterial
              color="#FFF6DF"
              emissive="#FFE7A8"
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      ))}

      {/* Mostrador de apoyo luminoso con filo de latón */}
      <mesh position={[0, -1.42, -0.3]} receiveShadow>
        <boxGeometry args={[8.5, 0.28, 2.4]} />
        <meshStandardMaterial color="#F1EDE4" roughness={0.48} metalness={0.04} />
      </mesh>
      <mesh position={[0, -1.29, 0.89]}>
        <boxGeometry args={[8.5, 0.025, 0.03]} />
        <meshStandardMaterial
          color={BOUTIQUE_SCRATCH_BACKDROP.brassHex}
          metalness={0.86}
          roughness={0.22}
        />
      </mesh>

      {/* Bokeh suave instanciado */}
      <instancedMesh
        ref={bokehRef}
        args={[bokehGeo, bokehMat, bokehSeeds.length]}
      />
    </group>
  );
}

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
  const reducedMotion = usePrefersReducedMotion();
  const cardGroupRef = useRef<THREE.Group>(null);
  const coinRef = useRef<THREE.Group>(null);
  const sweepMeshRef = useRef<THREE.Mesh>(null);
  const foilMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const pointerTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isScratchingRef = useRef(false);
  const coinPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0.28));
  const lastSoundRef = useRef(0);
  const particlesRef = useRef<ShavingParticle[]>([]);
  const particleMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const lastUvRef = useRef<{ x: number; y: number } | null>(null);
  const lastPctSampleRef = useRef(0);
  const spinCelebrationRef = useRef(0);
  const sweepProgressRef = useRef(-1);

  const pbr = useMemo(() => {
    const brass = createProceduralPBR({
      kind: 'brushed_metal',
      baseColor: '#C49A45',
      accentColor: '#E8CC7A',
      size: 512,
      roughnessBase: 0.22,
      roughnessVariance: 0.1,
      normalStrength: 1.7,
      seed: 6101,
    });
    const foil = createProceduralPBR({
      kind: 'foil',
      baseColor: '#DDD7CC',
      accentColor: '#F3EEE4',
      size: 512,
      roughnessBase: 0.24,
      roughnessVariance: 0.14,
      normalStrength: 2.1,
      seed: 6102,
    });
    return { brass, foil };
  }, []);

  // Lámina raspable plata/champán cepillado 100% opaca (1024×640)
  const { ctx, foilTexture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = TEX_W;
    c.height = TEX_H;
    const context = c.getContext('2d');
    if (context) {
      context.globalAlpha = 1.0;
      const grad = context.createLinearGradient(0, 0, TEX_W, TEX_H);
      grad.addColorStop(0, '#C6C0B4');
      grad.addColorStop(0.32, '#EAE4D7');
      grad.addColorStop(0.64, '#D5CDBA');
      grad.addColorStop(1, '#B8AF9C');
      context.fillStyle = grad;
      context.fillRect(0, 0, TEX_W, TEX_H);

      // Micro-cepillado horizontal sutil
      context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      context.lineWidth = 1.5;
      for (let y = 0; y < TEX_H; y += 6) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(TEX_W, y);
        context.stroke();
      }

      // Patrón de seguridad diagonal grabado
      context.save();
      context.strokeStyle = 'rgba(130, 114, 82, 0.18)';
      context.lineWidth = 3;
      for (let i = -TEX_H; i < TEX_W + TEX_H; i += 42) {
        context.beginPath();
        context.moveTo(i, 0);
        context.lineTo(i + TEX_H, TEX_H);
        context.stroke();
      }
      context.restore();

      // Marco grabado
      context.strokeStyle = 'rgba(26, 24, 22, 0.26)';
      context.lineWidth = 4;
      context.strokeRect(26, 26, TEX_W - 52, TEX_H - 52);

      // Texto repetido sutil de seguridad + sello central nítido
      context.fillStyle = 'rgba(26, 24, 22, 0.16)';
      context.font = '800 22px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      for (let row = 110; row <= 530; row += 140) {
        for (let col = 220; col <= 820; col += 300) {
          context.fillText('WECOM · EDICIÓN CLUB', col, row);
        }
      }

      context.fillStyle = 'rgba(26, 24, 22, 0.78)';
      context.font = '900 44px system-ui, -apple-system, sans-serif';
      context.fillText('WECOM · EDICIÓN CLUB', TEX_W / 2, TEX_H / 2 - 20);
      context.fillStyle = 'rgba(148, 108, 30, 0.9)';
      context.font = '700 26px system-ui, -apple-system, sans-serif';
      context.fillText('RASPA CON TU MONEDA PARA REVELAR', TEX_W / 2, TEX_H / 2 + 34);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return { ctx: context, foilTexture: tex };
  }, []);

  const vipCardTex = useMemo(() => createVipCardFaceTexture(prizeCode), [prizeCode]);
  const coinFaceTex = useMemo(() => createCoinEngravingTexture(), []);
  const sweepTex = useMemo(() => createLightSweepTexture(), []);
  const fallbackStampTex = useMemo(
    () =>
      createLabelTexture(prizeCode, {
        color: '#E5C675',
        fontSize: 120,
      }),
    [prizeCode]
  );

  useEffect(() => {
    return () => {
      pbr.brass.dispose();
      pbr.foil.dispose();
      foilTexture.dispose();
      vipCardTex.dispose();
      coinFaceTex.dispose();
      sweepTex.dispose();
      fallbackStampTex.dispose();
    };
  }, [pbr, foilTexture, vipCardTex, coinFaceTex, sweepTex, fallbackStampTex]);

  useEffect(() => {
    if (revealed) {
      spinCelebrationRef.current = reducedMotion ? 0 : Math.PI * 2;
      sweepProgressRef.current = reducedMotion ? -1 : 0;
    }
  }, [revealed, reducedMotion]);

  const computeScratchedPct = () => {
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, TEX_W, TEX_H).data;
    let cleared = 0;
    const step = 32;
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
    // Interpolación continua cada 2px
    const steps = Math.max(1, Math.ceil(dist / 2));

    // Bisel físico de 1.5px (3px en textura 1024) usando source-atop para no repintar lo ya raspado
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = 'rgba(42, 34, 22, 0.45)';
    ctx.lineWidth = 3;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const ix = prev.x + dx * t;
      const iy = prev.y + dy * t;
      const r = 38 + Math.sin(ix * 0.15 + iy * 0.15) * 4;
      ctx.beginPath();
      ctx.arc(ix, iy, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Raspado orgánico irregular con destination-out
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1.0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const ix = prev.x + dx * t;
      const iy = prev.y + dy * t;
      const r = 38 + (Math.random() - 0.5) * 6;
      ctx.beginPath();
      ctx.arc(ix, iy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    lastUvRef.current = { x: px, y: py };
    foilTexture.needsUpdate = true;

    // Virutas metálicas 3D desprendidas con gravedad y rebote
    for (let i = 0; i < 3; i++) {
      particlesRef.current.push({
        x: worldPoint.x + (Math.random() - 0.5) * 0.14,
        y: worldPoint.y + (Math.random() - 0.5) * 0.14,
        z: worldPoint.z + 0.08,
        vx: (Math.random() - 0.5) * 1.65,
        vy: 0.4 + Math.random() * 0.9,
        vz: 0.45 + Math.random() * 0.65,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        life: 1.35,
      });
    }
    if (particlesRef.current.length > SHAVING_COUNT) {
      particlesRef.current = particlesRef.current.slice(-SHAVING_COUNT);
    }

    const now = performance.now();
    if (now - lastSoundRef.current > 85) {
      lastSoundRef.current = now;
      haptics.tick();
      soundFx.playTick();
    }

    if (now - lastPctSampleRef.current >= 55) {
      lastPctSampleRef.current = now;
      const pct = computeScratchedPct();
      onProgress(pct);
      if (pct >= 55) {
        isScratchingRef.current = false;
        onReveal();
      }
    }
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const card = cardGroupRef.current;

    if (card) {
      if (spinCelebrationRef.current > 0.01 && !reducedMotion) {
        const step = spinCelebrationRef.current * dt * 6;
        spinCelebrationRef.current -= step;
        card.rotation.y += step;
      } else {
        const targetRotX =
          isScratchingRef.current || reducedMotion ? 0 : pointerTiltRef.current.y * 0.2;
        const targetRotY =
          isScratchingRef.current || reducedMotion ? 0 : pointerTiltRef.current.x * 0.24;
        card.rotation.x = THREE.MathUtils.lerp(card.rotation.x, targetRotX, dt * 6);
        card.rotation.y = THREE.MathUtils.lerp(card.rotation.y, targetRotY, dt * 6);
      }
      const targetY = revealed ? 0.14 : 0;
      card.position.y = THREE.MathUtils.lerp(card.position.y, targetY, dt * 5);
    }

    // Reflejo iridiscente dinámico según inclinación del puntero
    if (foilMatRef.current) {
      const tiltMag = Math.hypot(pointerTiltRef.current.x, pointerTiltRef.current.y);
      foilMatRef.current.iridescence = 0.65 + Math.min(0.35, tiltMag * 0.45);
    }

    // Barrido de luz especular al revelar
    if (sweepMeshRef.current) {
      if (revealed && sweepProgressRef.current >= 0 && sweepProgressRef.current < 1.2) {
        sweepProgressRef.current += dt * 1.1;
        sweepMeshRef.current.visible = true;
        sweepMeshRef.current.position.x = THREE.MathUtils.lerp(
          -1.8,
          1.8,
          Math.min(1, sweepProgressRef.current)
        );
        const mat = sweepMeshRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(Math.min(1, sweepProgressRef.current) * Math.PI) * 0.85;
      } else {
        sweepMeshRef.current.visible = false;
      }
    }

    if (coinRef.current) {
      coinRef.current.visible = isScratchingRef.current && !revealed;
      coinRef.current.position.lerp(coinPosRef.current, dt * 24);
      coinRef.current.rotation.z += dt * 1.6;
    }

    // Simulación física de virutas metálicas con rebote sobre suelo
    const active: ShavingParticle[] = [];
    for (let i = 0; i < particlesRef.current.length; i++) {
      const p = particlesRef.current[i];
      p.vy -= 5.2 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < -1.15) {
        p.y = -1.15;
        p.vy = Math.abs(p.vy) * 0.42;
        p.vx *= 0.72;
        p.vz *= 0.72;
      }
      p.rx += dt * 9;
      p.ry += dt * 7;
      p.life -= dt * 1.15;
      if (p.life > 0) active.push(p);
    }
    particlesRef.current = active;

    for (let i = 0; i < SHAVING_COUNT; i++) {
      const mesh = particleMeshesRef.current[i];
      if (!mesh) continue;
      const p = active[i];
      if (p) {
        mesh.visible = true;
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.set(p.rx, p.ry, 0);
        mesh.scale.setScalar(Math.max(0.12, Math.min(1, p.life)));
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
    <>
      <color attach="background" args={['#F7F5F0']} />
      <fog attach="fog" args={['#F7F5F0', 6.5, 13.5]} />
      <StudioLighting contactShadowY={-1.26} contactShadowScale={5.4} />
      <BoutiqueLuminosaBackdrop />

      <group>
        <group ref={cardGroupRef}>
          {/* Canto exterior grueso dorado cepillado */}
          <RoundedBox args={[3.16, 1.98, 0.12]} radius={0.12} smoothness={4} castShadow>
            <meshStandardMaterial
              map={pbr.brass.map}
              normalMap={pbr.brass.normalMap}
              roughnessMap={pbr.brass.roughnessMap}
              metalness={0.85}
              roughness={1}
            />
          </RoundedBox>

          {/* Cuerpo interior VIP en carbón/marfil */}
          <RoundedBox
            args={[3.02, 1.84, 0.135]}
            radius={0.09}
            smoothness={4}
            position={[0, 0, 0.01]}
          >
            <meshStandardMaterial color="#1A1816" roughness={0.42} metalness={0.22} />
          </RoundedBox>

          {/* Tarjeta VIP nítida revelada debajo */}
          <mesh position={[0, 0, 0.082]}>
            <planeGeometry args={[2.86, 1.72]} />
            <meshBasicMaterial map={vipCardTex} />
          </mesh>

          {/* Respaldo reverso elegante */}
          <mesh position={[0, 0, -0.068]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.2, 0.8]} />
            <meshBasicMaterial map={fallbackStampTex} transparent />
          </mesh>

          {/* Barrido especular al completar 55% */}
          <mesh ref={sweepMeshRef} position={[-1.8, 0, 0.092]} visible={false}>
            <planeGeometry args={[1.4, 1.7]} />
            <meshBasicMaterial
              map={sweepTex}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>

          {/* Lámina metálica raspable iridiscente 100% opaca al inicio */}
          {!revealed && (
            <mesh
              position={[0, 0, 0.105]}
              onPointerDown={(e) => {
                e.stopPropagation();
                isScratchingRef.current = true;
                try {
                  (e.nativeEvent?.target as Element | undefined)?.setPointerCapture?.(
                    e.pointerId
                  );
                } catch {
                  // Ignorar si el navegador no soporta captura de puntero en canvas
                }
                if (e.uv) scratchAtUv(e.uv, e.point);
              }}
              onPointerUp={(e) => {
                isScratchingRef.current = false;
                lastUvRef.current = null;
                if (!revealed) {
                  const pct = computeScratchedPct();
                  onProgress(pct);
                  if (pct >= 55) onReveal();
                }
                try {
                  (e.nativeEvent?.target as Element | undefined)?.releasePointerCapture?.(
                    e.pointerId
                  );
                } catch {
                  // Ignorar
                }
              }}
              onPointerCancel={() => {
                isScratchingRef.current = false;
                lastUvRef.current = null;
              }}
              onPointerLeave={() => {
                isScratchingRef.current = false;
                lastUvRef.current = null;
              }}
              onPointerMove={handlePointerMove}
            >
              <planeGeometry args={[2.86, 1.72]} />
              <meshPhysicalMaterial
                ref={foilMatRef}
                map={foilTexture}
                normalMap={pbr.foil.normalMap}
                roughnessMap={pbr.foil.roughnessMap}
                transparent
                alphaTest={0.02}
                metalness={0.78}
                roughness={0.32}
                iridescence={0.85}
                iridescenceIOR={1.45}
                iridescenceThicknessRange={[140, 480]}
                clearcoat={0.25}
              />
            </mesh>
          )}
        </group>

        {/* Moneda dorada 3D con canto estriado y grabado W */}
        <group ref={coinRef} visible={false} rotation={[Math.PI / 3.2, 0.2, 0.4]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.19, 0.19, 0.045, 32]} />
            <meshStandardMaterial
              map={pbr.brass.map}
              normalMap={pbr.brass.normalMap}
              roughnessMap={pbr.brass.roughnessMap}
              metalness={0.92}
              roughness={1}
            />
          </mesh>
          {/* Estrías del canto de la moneda */}
          <mesh>
            <cylinderGeometry args={[0.194, 0.194, 0.036, 18, 1, true]} />
            <meshStandardMaterial
              color="#9E7B2F"
              metalness={0.9}
              roughness={0.35}
              wireframe
            />
          </mesh>
          <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.18, 28]} />
            <meshStandardMaterial map={coinFaceTex} metalness={0.88} roughness={0.18} />
          </mesh>
          <mesh position={[0, -0.024, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.18, 28]} />
            <meshStandardMaterial map={coinFaceTex} metalness={0.88} roughness={0.18} />
          </mesh>
        </group>

        {/* Pool de 32 virutas metálicas 3D */}
        {Array.from({ length: SHAVING_COUNT }).map((_, idx) => (
          <mesh
            key={`shaving-${idx}`}
            ref={(el) => {
              particleMeshesRef.current[idx] = el;
            }}
            visible={false}
          >
            <boxGeometry args={[0.055, 0.03, 0.01]} />
            <meshStandardMaterial color="#E5C675" metalness={0.88} roughness={0.18} />
          </mesh>
        ))}
      </group>
    </>
  );
}

interface ScratchCard3DProps {
  hasScratchedToday: boolean;
  lastScratchPrize: string | null;
  onCompleteScratch: (code: string, bonusPoints: number) => void;
  onApplyCoupon: (code: string) => void;
  onOpenMyPrizes?: () => void;
}

export function ScratchCard3D({
  hasScratchedToday,
  lastScratchPrize,
  onCompleteScratch,
  onApplyCoupon,
  onOpenMyPrizes,
}: ScratchCard3DProps) {
  const [revealed, setRevealed] = useState(hasScratchedToday);
  const [scratchPct, setScratchPct] = useState(hasScratchedToday ? 100 : 0);
  const [practiceKey, setPracticeKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const rewardedOnceRef = useRef(hasScratchedToday);
  const copiedTimerRef = useRef<number | null>(null);
  const safeLast = sanitizePlainText(lastScratchPrize ?? '', 24).toUpperCase();

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);
  const prizeCode =
    safeLast && safeLast.includes('VELOZA')
      ? 'WECOM25'
      : safeLast || 'WECOM25';

  const handleProgress = (pct: number) => {
    setScratchPct((prev) => (prev === pct ? prev : pct));
  };

  const handleReveal = () => {
    if (revealed) return;
    setRevealed(true);
    setScratchPct(100);
    haptics.reward();
    soundFx.playReward();
    fireEditorialConfetti();
    if (!rewardedOnceRef.current) {
      rewardedOnceRef.current = true;
      onCompleteScratch(prizeCode, 40);
      trackEvent({
        type: 'game_played',
        meta: JSON.stringify({
          game: 'scratch_3d',
          prizeCode,
          points: 40,
        }),
      });
    }
  };

  const handlePracticeAgain = () => {
    haptics.tick();
    setRevealed(false);
    setScratchPct(0);
    setPracticeKey((k) => k + 1);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prizeCode);
    } catch {
      // ignore clipboard errors
    }
    haptics.tick();
    setCopied(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const progressRatio = Math.min(100, Math.round((scratchPct / 55) * 100));

  return (
    <div className="space-y-4">
      <ModuleErrorBoundary moduleName="Raspa y Gana 3D">
        <Scene3DContainer
          key={practiceKey}
          customLighting
          cameraPosition={[0, 0.1, 4.2]}
          fov={38}
          className="touch-none select-none"
          overlay={
            !revealed ? (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] shadow-xs pointer-events-none flex items-center gap-2.5">
                <span className="text-[11px] font-mono font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                  Raspado: {scratchPct}% / 55%
                </span>
                <span className="w-16 h-1.5 rounded-full bg-[#F3F4F6] overflow-hidden shrink-0">
                  <span
                    className="block h-full bg-[#C49A45] transition-all duration-150"
                    style={{ width: `${progressRatio}%` }}
                  />
                </span>
              </div>
            ) : null
          }
        >
          <ScratchScene
            revealed={revealed}
            prizeCode={prizeCode}
            onProgress={handleProgress}
            onReveal={handleReveal}
          />
        </Scene3DContainer>
      </ModuleErrorBoundary>

      {revealed ? (
        <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#C49A45] shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#045743]/10 text-[#045743] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#111827]">
                  ¡Premio revelado: {prizeCode}!
                </p>
                <p className="text-xs text-[#525252]">
                  +40 Puntos WECOM sumados a tu cuenta · 25% OFF desde $60.000 COP.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#C84B28] px-2.5 py-1 rounded-lg bg-[#F7F7F7] border border-dashed border-[#C84B28]/40 shrink-0">
              {prizeCode}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-dashed border-[#E5E7EB]">
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="min-h-[44px] border border-[#E5E7EB]"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {copied ? 'Copiado' : 'Copiar código'}
            </ActionButton>
            {onOpenMyPrizes && (
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={onOpenMyPrizes}
                className="min-h-[44px]"
              >
                <Gift className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                Ver en Mis Premios
              </ActionButton>
            )}
            <button
              type="button"
              onClick={handlePracticeAgain}
              className="min-h-[44px] px-3 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:bg-[#F7F7F7] text-xs font-medium text-[#111827] transition-colors cursor-pointer"
            >
              Raspar de nuevo
            </button>
            <KineticRewardButton
              variant="forest"
              readyPulse
              onClick={() => onApplyCoupon(prizeCode)}
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              Usar cupón en mi bolsa
            </KineticRewardButton>
          </div>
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
