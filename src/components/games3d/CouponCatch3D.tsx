import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, Sparkles } from '@react-three/drei';
import { Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Play,
  RotateCcw,
  Sparkles as SparklesIcon,
  Tag,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { formatCOP } from '../../data/catalog';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import {
  isSfxEnabled,
  soundFx,
  subscribeSfx,
  toggleSfxEnabled,
} from '../../utils/soundFx';
import { ModuleErrorBoundary } from '../ModuleErrorBoundary';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { createProceduralPBR, StudioLighting } from './pbrKit';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { clampAnisotropy, createLabelTexture } from './textTexture';

/**
 * Balance explícito y táctico del poder de Imán en Atrapa Cupones 3D.
 */
export const MAGNET_CONFIG = {
  durationSec: 4.2,            // antes excesivo; ahora breve y táctico
  cooldownSec: 12.0,           // tiempo mínimo antes de poder reaparecer otro imán
  maxPerRound: 2,              // límite máximo de imanes por partida
  radiusFractionOfWidth: 0.19, // ~19% del ancho jugable (no barre toda la pantalla)
  minPullAccel: 1.8,           // fuerza suave en el borde exterior
  maxPullAccel: 5.2,           // fuerza moderada cerca de la cesta (requiere moverse)
  maxPullSpeed: 4.4,           // tope para que los cupones veloces sí puedan escaparse
  stackExtendMaxSec: 1.5,      // si hubiera extensión, no reinicia eternamente
  verticalAllowanceBelow: 0.1, // no rescata cupones que ya pasaron debajo de la boca
} as const;

export const PLAYABLE_HALF_WIDTH = 2.4;
export const PLAYABLE_WIDTH = PLAYABLE_HALF_WIDTH * 2;
export const BASKET_MOUTH_Y = -1.35;
export const MAGNET_RADIUS = PLAYABLE_WIDTH * MAGNET_CONFIG.radiusFractionOfWidth;
export const GOLD_TICKET_PULL_MULTIPLIER = 0.65;

export function computeMagnetPullVelocity(params: {
  itemX: number;
  itemY: number;
  bagX: number;
  bagY?: number;
  curVx: number;
  curVy: number;
  dt: number;
  pullMultiplier?: number;
}): { attracted: boolean; vx: number; vy: number } {
  const bagY = params.bagY ?? BASKET_MOUTH_Y;
  const minRescueY = bagY - MAGNET_CONFIG.verticalAllowanceBelow;
  if (params.itemY < minRescueY) {
    return { attracted: false, vx: params.curVx, vy: params.curVy };
  }

  const dx = params.bagX - params.itemX;
  const dy = bagY - params.itemY;
  const dist = Math.hypot(dx, dy);
  if (dist >= MAGNET_RADIUS || dist <= 0.05) {
    return { attracted: false, vx: params.curVx, vy: params.curVy };
  }

  const mult = Math.max(0, Math.min(1.5, params.pullMultiplier ?? 1));
  const linearProximity = Math.max(0, Math.min(1, 1 - dist / MAGNET_RADIUS));
  const quadraticProximity = linearProximity * linearProximity;
  const accel =
    (MAGNET_CONFIG.minPullAccel +
      (MAGNET_CONFIG.maxPullAccel - MAGNET_CONFIG.minPullAccel) *
        quadraticProximity) *
    mult;
  const effectiveMaxPullSpeed = MAGNET_CONFIG.maxPullSpeed * Math.min(1, mult);
  const dirX = dx / dist;
  const dirY = dy / dist;

  let nextVx = params.curVx + dirX * accel * params.dt;
  let nextVy = params.curVy + dirY * accel * params.dt;

  // Tope estricto sobre la componente hacia la canasta para que cupones veloces puedan escapar
  const pullSpeedAlongDir = nextVx * dirX + nextVy * dirY;
  if (pullSpeedAlongDir > effectiveMaxPullSpeed) {
    const excess = pullSpeedAlongDir - effectiveMaxPullSpeed;
    nextVx -= dirX * excess;
    nextVy -= dirY * excess;
  }

  nextVx = Math.max(
    -MAGNET_CONFIG.maxPullSpeed,
    Math.min(MAGNET_CONFIG.maxPullSpeed, nextVx)
  );

  return { attracted: true, vx: nextVx, vy: nextVy };
}

export function computeNextMagnetState(params: {
  nowMs: number;
  currentUntilMs: number;
  extendedSoFarMs: number;
}): { nextUntilMs: number; nextExtendedMs: number; addedMs: number; wasExtension: boolean } {
  const { nowMs, currentUntilMs, extendedSoFarMs } = params;
  if (currentUntilMs <= nowMs) {
    const baseMs = Math.round(MAGNET_CONFIG.durationSec * 1000);
    return {
      nextUntilMs: nowMs + baseMs,
      nextExtendedMs: 0,
      addedMs: baseMs,
      wasExtension: false,
    };
  }
  const maxExtMs = Math.round(MAGNET_CONFIG.stackExtendMaxSec * 1000);
  const budgetMs = Math.max(0, maxExtMs - extendedSoFarMs);
  return {
    nextUntilMs: currentUntilMs + budgetMs,
    nextExtendedMs: extendedSoFarMs + budgetMs,
    addedMs: budgetMs,
    wasExtension: true,
  };
}

type ItemKind = 'ticket' | 'escrow' | 'gold' | 'prism' | 'magnet' | 'damaged';

interface FallingItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  rotSpeed: number;
  swayPhase: number;
}

interface FloatingFeedback {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  large?: boolean;
}

const _bagVec = new THREE.Vector3();
const _itemVec = new THREE.Vector3();
const _deltaVec = new THREE.Vector3();
const MAX_ENERGY_ARCS = 12;
const ARC_SEGMENTS = 10;

function createDieCutCouponTexture(options: {
  topBg: string;
  bottomBg: string;
  borderColor: string;
  title: string;
  subtitle: string;
  textColor: string;
  badgeText: string;
  maxAnisotropy?: number;
}): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, options.topBg);
    grad.addColorStop(1, options.bottomBg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = options.borderColor;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(18, 18, 476, 220);
    ctx.setLineDash([]);

    ctx.fillStyle = options.textColor;
    ctx.font = '900 50px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.title, 256, 86);

    ctx.font = '800 34px system-ui, -apple-system, sans-serif';
    ctx.fillText(options.subtitle, 256, 146);

    ctx.font = '700 22px monospace';
    ctx.globalAlpha = 0.88;
    ctx.fillText(options.badgeText, 256, 200);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = clampAnisotropy(options.maxAnisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createBraidedHandleGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = Math.PI * t;
    const x = -Math.cos(angle) * 0.21;
    const y = Math.sin(angle) * 0.23;
    const z = Math.sin(t * Math.PI * 10) * 0.012;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 32, 0.024, 10, false);
}

function BoutiqueAwningAndAtmosphere({
  comboMultiplier,
  feverActive,
  reducedMotion,
}: {
  comboMultiplier: number;
  feverActive: boolean;
  reducedMotion: boolean;
}) {
  const speedLinesRef = useRef<THREE.Group>(null);
  const bokehRef = useRef<THREE.InstancedMesh>(null);

  const bokehGeo = useMemo(() => new THREE.CircleGeometry(0.16, 18), []);
  const bokehMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFE6A8',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    []
  );

  const bokehSeeds = useMemo(() => {
    return Array.from({ length: 18 }).map((_, i) => ({
      x: ((i * 73) % 70) / 10 - 3.5,
      y: ((i * 41) % 36) / 10 - 1.5,
      z: -1.45 - (i % 3) * 0.06,
      scale: 0.65 + (i % 4) * 0.35,
      speed: 0.16 + (i % 5) * 0.05,
    }));
  }, []);

  const bokehDummy = useMemo(() => new THREE.Object3D(), []);
  const bokehColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    return () => {
      bokehGeo.dispose();
      bokehMat.dispose();
    };
  }, [bokehGeo, bokehMat]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (bokehRef.current) {
      const dummy = bokehDummy;
      const color = bokehColor;
      bokehSeeds.forEach((b, idx) => {
        const dy = reducedMotion ? 0 : Math.sin(t * b.speed + idx) * 0.22;
        dummy.position.set(b.x, b.y + dy, b.z);
        dummy.scale.setScalar(b.scale * (feverActive ? 1.25 : 1));
        dummy.updateMatrix();
        bokehRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(
          feverActive
            ? idx % 2 === 0
              ? '#F5C451'
              : '#C84B28'
            : idx % 3 === 0
              ? '#E5C675'
              : idx % 3 === 1
                ? '#F3D2B3'
                : '#B8DEC9'
        );
        bokehRef.current!.setColorAt(idx, color);
      });
      bokehRef.current.instanceMatrix.needsUpdate = true;
      if (bokehRef.current.instanceColor) {
        bokehRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (speedLinesRef.current) {
      const active = (comboMultiplier >= 2 || feverActive) && !reducedMotion;
      speedLinesRef.current.visible = active;
      if (active) {
        speedLinesRef.current.children.forEach((child, idx) => {
          child.position.y -= dt * (feverActive ? 7.5 : 5.2);
          if (child.position.y < -2.3) {
            child.position.y = 2.4 + (idx % 3) * 0.35;
          }
        });
      }
    }
  });

  const awningColors = ['#C84B28', '#F5F1E8', '#045743', '#F5F1E8'];
  const stripeCount = 12;

  return (
    <group>
      {/* Toldo arco boutique colorido (crema / terracota / bosque) */}
      <group position={[0, 2.02, -0.58]}>
        <mesh position={[0, 0.22, -0.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 6.8, 12]} />
          <meshStandardMaterial color="#C49A45" metalness={0.86} roughness={0.22} />
        </mesh>
        {Array.from({ length: stripeCount }).map((_, idx) => {
          const width = 6.6 / stripeCount;
          const x = -3.3 + width * 0.5 + idx * width;
          const color = awningColors[idx % awningColors.length];
          return (
            <group key={`awning-${idx}`} position={[x, 0.08, 0.12]}>
              <mesh rotation={[0.42, 0, 0]} castShadow>
                <boxGeometry args={[width + 0.005, 0.04, 0.85]} />
                <meshStandardMaterial color={color} roughness={0.62} />
              </mesh>
              <mesh position={[0, -0.22, 0.36]} castShadow>
                <cylinderGeometry args={[width * 0.48, width * 0.48, 0.04, 14]} />
                <meshStandardMaterial color={color} roughness={0.6} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Bokeh dinámico de vitrina trasera */}
      <instancedMesh
        ref={bokehRef}
        args={[bokehGeo, bokehMat, bokehSeeds.length]}
      />

      {/* Líneas de velocidad cuando Combo >= x2 o Modo Fiebre */}
      <group ref={speedLinesRef} visible={false}>
        {[-2.9, -2.55, 2.55, 2.9, -2.72, 2.72].map((lx, idx) => (
          <mesh key={`speedline-${idx}`} position={[lx, 2.0 - idx * 0.7, -0.2]}>
            <boxGeometry args={[0.025, 0.65, 0.02]} />
            <meshBasicMaterial
              color={feverActive ? '#F5C451' : '#045743'}
              transparent
              opacity={0.45}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MagnetEnergyArcs({
  magnetActive,
  bagXRef,
  attractedMapRef,
}: {
  magnetActive: boolean;
  bagXRef: React.MutableRefObject<number>;
  attractedMapRef: React.MutableRefObject<Map<number, { x: number; y: number }>>;
}) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const positions = new Float32Array(MAX_ENERGY_ARCS * ARC_SEGMENTS * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  const mat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#F5C451',
        transparent: true,
        opacity: 0.9,
      }),
    []
  );

  useEffect(() => {
    return () => {
      geom.dispose();
      mat.dispose();
    };
  }, [geom, mat]);

  useFrame((state) => {
    if (!magnetActive || attractedMapRef.current.size === 0) {
      geom.setDrawRange(0, 0);
      return;
    }

    const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const t = state.clock.elapsedTime;
    const bx = bagXRef.current;
    const by = -1.12;
    let vertexIdx = 0;
    let arcCount = 0;

    for (const [id, target] of attractedMapRef.current) {
      if (arcCount >= MAX_ENERGY_ARCS) break;
      const midX = (bx + target.x) * 0.5 + Math.sin(t * 14 + id) * 0.14;
      const midY = (by + target.y) * 0.5 + Math.cos(t * 12 + id) * 0.12;

      for (let s = 0; s < ARC_SEGMENTS; s++) {
        const t0 = s / ARC_SEGMENTS;
        const t1 = (s + 1) / ARC_SEGMENTS;

        const x0 =
          (1 - t0) * (1 - t0) * bx +
          2 * (1 - t0) * t0 * midX +
          t0 * t0 * target.x;
        const y0 =
          (1 - t0) * (1 - t0) * by +
          2 * (1 - t0) * t0 * midY +
          t0 * t0 * target.y;

        const x1 =
          (1 - t1) * (1 - t1) * bx +
          2 * (1 - t1) * t1 * midX +
          t1 * t1 * target.x;
        const y1 =
          (1 - t1) * (1 - t1) * by +
          2 * (1 - t1) * t1 * midY +
          t1 * t1 * target.y;

        arr[vertexIdx++] = x0;
        arr[vertexIdx++] = y0;
        arr[vertexIdx++] = 0.12;

        arr[vertexIdx++] = x1;
        arr[vertexIdx++] = y1;
        arr[vertexIdx++] = 0.12;
      }
      arcCount++;
    }

    posAttr.needsUpdate = true;
    geom.setDrawRange(0, arcCount * ARC_SEGMENTS * 2);
  });

  return <lineSegments geometry={geom} material={mat} frustumCulled={false} />;
}

function CatchCollector({
  targetXRef,
  comboActive,
  feverActive,
  magnetActive,
  magnetRemainingSec,
  bounceTriggerRef,
  bagXRef,
  fabricPBR,
  brassPBR,
  handleGeom,
}: {
  targetXRef: React.MutableRefObject<number>;
  comboActive: boolean;
  feverActive: boolean;
  magnetActive: boolean;
  magnetRemainingSec: number;
  bounceTriggerRef: React.MutableRefObject<number>;
  bagXRef: React.MutableRefObject<number>;
  fabricPBR: ReturnType<typeof createProceduralPBR>;
  brassPBR: ReturnType<typeof createProceduralPBR>;
  handleGeom: THREE.TubeGeometry;
}) {
  const { gl } = useThree();
  const maxAnisotropy = clampAnisotropy(gl.capabilities.getMaxAnisotropy());
  const bodyRef = useRef<RapierRigidBody>(null);
  const meshGroupRef = useRef<THREE.Group>(null);
  const waveOneRef = useRef<THREE.Mesh>(null);
  const waveTwoRef = useRef<THREE.Mesh>(null);
  const magnetZoneRingRef = useRef<THREE.Mesh>(null);
  const currentXRef = useRef(0);

  const bagLogoTex = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#1A1816',
        fontSize: 120,
        width: 512,
        height: 256,
        maxAnisotropy,
      }),
    [maxAnisotropy]
  );

  useEffect(() => {
    return () => bagLogoTex.dispose();
  }, [bagLogoTex]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const prevX = currentXRef.current;
    const clampedTarget = THREE.MathUtils.clamp(
      targetXRef.current,
      -PLAYABLE_HALF_WIDTH,
      PLAYABLE_HALF_WIDTH
    );
    const speedMult = feverActive ? 20 : comboActive ? 18 : 15;
    currentXRef.current = THREE.MathUtils.lerp(prevX, clampedTarget, dt * speedMult);
    bagXRef.current = currentXRef.current;
    const vx = (currentXRef.current - prevX) / Math.max(dt, 0.001);

    if (bodyRef.current) {
      bodyRef.current.setNextKinematicTranslation({
        x: currentXRef.current,
        y: BASKET_MOUTH_Y,
        z: 0,
      });
    }

    if (meshGroupRef.current) {
      meshGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        meshGroupRef.current.rotation.z,
        THREE.MathUtils.clamp(-vx * 0.028, -0.28, 0.28),
        dt * 11
      );
      if (bounceTriggerRef.current > 0) {
        bounceTriggerRef.current = Math.max(0, bounceTriggerRef.current - dt * 4.5);
      }
      const b = Math.sin(bounceTriggerRef.current * Math.PI) * 0.19;
      meshGroupRef.current.scale.set(1 + b, 1 - b * 0.72, 1 + b);
    }

    const t = state.clock.elapsedTime;
    const updateWave = (mesh: THREE.Mesh | null, phaseOffset: number) => {
      if (!mesh) return;
      mesh.visible = magnetActive || comboActive || feverActive;
      if (!mesh.visible) return;
      const p = (t * 1.45 + phaseOffset) % 1;
      const scale = magnetActive ? 0.55 + p * 0.45 : 0.65 + p * 0.95;
      mesh.scale.setScalar(scale);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - p) * (magnetActive ? 0.55 : 0.72);
    };
    updateWave(waveOneRef.current, 0);
    updateWave(waveTwoRef.current, 0.5);

    if (magnetZoneRingRef.current) {
      magnetZoneRingRef.current.visible = magnetActive;
      if (magnetActive) {
        const fadeOut =
          magnetRemainingSec > 0 && magnetRemainingSec <= 1.2
            ? THREE.MathUtils.clamp(magnetRemainingSec / 1.2, 0.05, 1)
            : 1;
        const pulse = (0.24 + (Math.sin(t * 7.5) * 0.5 + 0.5) * 0.2) * fadeOut;
        const radialPulse = 1 + Math.sin(t * 7.5) * 0.025;
        magnetZoneRingRef.current.scale.setScalar(radialPulse);
        (magnetZoneRingRef.current.material as THREE.MeshBasicMaterial).opacity = pulse;
      }
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      position={[0, BASKET_MOUTH_Y, 0]}
      colliders="cuboid"
      name="collector"
    >
      <group ref={meshGroupRef}>
        <RoundedBox args={[1.22, 0.64, 0.58]} radius={0.055} smoothness={4} castShadow>
          <meshStandardMaterial
            map={fabricPBR.map}
            normalMap={fabricPBR.normalMap}
            roughnessMap={fabricPBR.roughnessMap}
            metalness={0.06}
            roughness={1}
            emissive={
              feverActive
                ? '#C49A45'
                : comboActive
                  ? '#045743'
                  : magnetActive
                    ? '#C84B28'
                    : '#000000'
            }
            emissiveIntensity={
              feverActive ? 0.22 : comboActive ? 0.16 : magnetActive ? 0.12 : 0
            }
          />
        </RoundedBox>

        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[1.08, 0.08, 0.44]} />
          <meshStandardMaterial color="#141210" roughness={0.92} metalness={0.05} />
        </mesh>

        <mesh position={[0, 0.305, 0.26]} castShadow>
          <boxGeometry args={[1.24, 0.055, 0.07]} />
          <meshStandardMaterial
            map={brassPBR.map}
            normalMap={brassPBR.normalMap}
            roughnessMap={brassPBR.roughnessMap}
            color={feverActive ? '#F5C451' : comboActive ? '#00C896' : '#E5C675'}
            metalness={0.85}
            roughness={1}
          />
        </mesh>
        <mesh position={[0, 0.305, -0.26]} castShadow>
          <boxGeometry args={[1.24, 0.055, 0.07]} />
          <meshStandardMaterial
            map={brassPBR.map}
            normalMap={brassPBR.normalMap}
            roughnessMap={brassPBR.roughnessMap}
            color={feverActive ? '#F5C451' : comboActive ? '#00C896' : '#E5C675'}
            metalness={0.85}
            roughness={1}
          />
        </mesh>

        <mesh position={[0, 0.01, 0.295]}>
          <planeGeometry args={[0.74, 0.36]} />
          <meshBasicMaterial map={bagLogoTex} transparent />
        </mesh>

        <mesh geometry={handleGeom} position={[0, 0.32, 0.17]} castShadow>
          <meshStandardMaterial color="#C84B28" roughness={0.42} metalness={0.18} />
        </mesh>
        <mesh geometry={handleGeom} position={[0, 0.32, -0.17]} castShadow>
          <meshStandardMaterial color="#C84B28" roughness={0.42} metalness={0.18} />
        </mesh>

        <mesh ref={waveOneRef} position={[0, 0.1, 0]} visible={false}>
          <torusGeometry args={[0.85, 0.022, 10, 40]} />
          <meshStandardMaterial
            color={feverActive ? '#F5C451' : comboActive ? '#00C896' : '#C84B28'}
            emissive={feverActive ? '#F5C451' : comboActive ? '#00C896' : '#C84B28'}
            emissiveIntensity={1.5}
            transparent
            opacity={0.7}
          />
        </mesh>
        <mesh ref={waveTwoRef} position={[0, 0.1, 0]} visible={false}>
          <torusGeometry args={[0.85, 0.018, 10, 40]} />
          <meshStandardMaterial
            color="#F5C451"
            emissive="#F5C451"
            emissiveIntensity={1.4}
            transparent
            opacity={0.6}
          />
        </mesh>

        {/* Indicador visual exacto del radio de atracción del imán (~19% del ancho jugable) */}
        <mesh ref={magnetZoneRingRef} position={[0, 0.16, -0.02]} visible={false}>
          <ringGeometry args={[MAGNET_RADIUS - 0.028, MAGNET_RADIUS, 48]} />
          <meshBasicMaterial
            color="#C84B28"
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </RigidBody>
  );
}

function FallingRigidItem({
  item,
  ticketGeom,
  terracottaTex,
  escrowTex,
  goldTex,
  boltGeom,
  brassPBR,
  magnetActive,
  hitStopUntilRef,
  bagXRef,
  attractedMapRef,
  onResolve,
}: {
  item: FallingItem;
  ticketGeom: THREE.ExtrudeGeometry;
  terracottaTex: THREE.CanvasTexture;
  escrowTex: THREE.CanvasTexture;
  goldTex: THREE.CanvasTexture;
  boltGeom: THREE.ExtrudeGeometry;
  brassPBR: ReturnType<typeof createProceduralPBR>;
  magnetActive: boolean;
  hitStopUntilRef: React.MutableRefObject<number>;
  bagXRef: React.MutableRefObject<number>;
  attractedMapRef: React.MutableRefObject<Map<number, { x: number; y: number }>>;
  onResolve: (id: number, caught: boolean, kind: ItemKind) => void;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const meshRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const sparkRef = useRef<THREE.Mesh>(null);
  const resolvedRef = useRef(false);

  useEffect(() => {
    const map = attractedMapRef.current;
    return () => {
      map.delete(item.id);
    };
  }, [attractedMapRef, item.id]);

  useFrame((state, delta) => {
    if (resolvedRef.current) return;
    if (performance.now() < hitStopUntilRef.current) return;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const isCoupon =
      item.kind === 'ticket' || item.kind === 'escrow' || item.kind === 'gold';

    if (meshRef.current) {
      if (isCoupon) {
        meshRef.current.rotation.z = Math.sin(t * 4.5 + item.swayPhase) * 0.24;
        meshRef.current.rotation.y += dt * item.rotSpeed * 0.78;
      } else {
        meshRef.current.rotation.y += dt * item.rotSpeed;
      }
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 3.6;
      ringRef.current.rotation.x += dt * 2.1;
    }
    if (sparkRef.current) {
      const flicker = 0.8 + Math.sin(t * 28 + item.id) * 0.35;
      sparkRef.current.scale.setScalar(flicker);
    }

    if (bodyRef.current) {
      const pos = bodyRef.current.translation();
      _itemVec.set(pos.x, pos.y, 0);
      _bagVec.set(bagXRef.current, BASKET_MOUTH_Y, 0);
      _deltaVec.copy(_bagVec).sub(_itemVec);
      const dist = _deltaVec.length();

      const isAttractable = isCoupon || item.kind === 'prism';

      if (magnetActive && isAttractable) {
        const curVel = bodyRef.current.linvel();
        const pullRes = computeMagnetPullVelocity({
          itemX: pos.x,
          itemY: pos.y,
          bagX: bagXRef.current,
          bagY: BASKET_MOUTH_Y,
          curVx: curVel.x,
          curVy: curVel.y,
          dt,
          pullMultiplier:
            item.kind === 'gold' ? GOLD_TICKET_PULL_MULTIPLIER : 1,
        });
        if (pullRes.attracted) {
          bodyRef.current.setLinvel(
            {
              x: pullRes.vx,
              y: pullRes.vy,
              z: 0,
            },
            true
          );
          attractedMapRef.current.set(item.id, { x: pos.x, y: pos.y });
        } else {
          attractedMapRef.current.delete(item.id);
        }
      } else {
        attractedMapRef.current.delete(item.id);
        if (
          magnetActive &&
          item.kind === 'damaged' &&
          dist < MAGNET_RADIUS &&
          dist > 0.05 &&
          pos.y >= BASKET_MOUTH_Y - MAGNET_CONFIG.verticalAllowanceBelow
        ) {
          const curVel = bodyRef.current.linvel();
          const awayX = pos.x >= bagXRef.current ? 1 : -1;
          bodyRef.current.setLinvel(
            {
              x: THREE.MathUtils.damp(
                curVel.x,
                awayX * MAGNET_CONFIG.minPullAccel,
                8,
                dt
              ),
              y: curVel.y,
              z: 0,
            },
            true
          );
        }
      }

      if (pos.y < -2.35) {
        resolvedRef.current = true;
        attractedMapRef.current.delete(item.id);
        onResolve(item.id, false, item.kind);
      }
    }
  });

  const activeCouponTex =
    item.kind === 'escrow'
      ? escrowTex
      : item.kind === 'gold'
        ? goldTex
        : terracottaTex;
  const activeRimColor =
    item.kind === 'escrow'
      ? '#045743'
      : item.kind === 'gold'
        ? '#E5C675'
        : '#C84B28';

  return (
    <RigidBody
      ref={bodyRef}
      position={[item.x, item.y, 0]}
      gravityScale={item.kind === 'gold' ? 0.62 : 0.5}
      restitution={item.kind === 'damaged' ? 0.65 : 0.2}
      onCollisionEnter={({ other }) => {
        if (resolvedRef.current) return;
        if (other.rigidBodyObject?.name === 'collector') {
          resolvedRef.current = true;
          attractedMapRef.current.delete(item.id);
          onResolve(item.id, true, item.kind);
        }
      }}
    >
      <group ref={meshRef}>
        {(item.kind === 'ticket' ||
          item.kind === 'escrow' ||
          item.kind === 'gold') && (
          <group>
            <mesh geometry={ticketGeom} castShadow>
              <meshStandardMaterial
                color={activeRimColor}
                map={item.kind === 'gold' ? brassPBR.map : undefined}
                normalMap={item.kind === 'gold' ? brassPBR.normalMap : undefined}
                roughnessMap={item.kind === 'gold' ? brassPBR.roughnessMap : undefined}
                metalness={item.kind === 'gold' ? 0.85 : 0.25}
                roughness={item.kind === 'gold' ? 1 : 0.36}
                emissive={item.kind === 'gold' ? '#C49A45' : '#000000'}
                emissiveIntensity={item.kind === 'gold' ? 0.22 : 0}
              />
            </mesh>
            <mesh position={[0, 0, 0.048]}>
              <planeGeometry args={[0.52, 0.26]} />
              <meshBasicMaterial map={activeCouponTex} />
            </mesh>
            <mesh position={[0, 0, -0.048]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.52, 0.26]} />
              <meshBasicMaterial map={activeCouponTex} />
            </mesh>
            {item.kind === 'gold' && (
              <mesh ref={ringRef}>
                <torusGeometry args={[0.38, 0.018, 10, 32]} />
                <meshStandardMaterial
                  color="#FFF2B8"
                  emissive="#F5C451"
                  emissiveIntensity={1.2}
                />
              </mesh>
            )}
          </group>
        )}

        {item.kind === 'prism' && (
          <group>
            <mesh geometry={boltGeom} castShadow>
              <meshPhysicalMaterial
                color="#C49A45"
                emissive="#F5C451"
                emissiveIntensity={0.68}
                metalness={0.55}
                roughness={0.14}
                clearcoat={0.9}
              />
            </mesh>
            <mesh ref={ringRef}>
              <torusGeometry args={[0.34, 0.022, 10, 32]} />
              <meshStandardMaterial
                color="#045743"
                emissive="#00C896"
                emissiveIntensity={0.75}
              />
            </mesh>
          </group>
        )}

        {item.kind === 'magnet' && (
          <group>
            <mesh castShadow>
              <torusGeometry args={[0.2, 0.066, 14, 28, Math.PI]} />
              <meshStandardMaterial color="#C84B28" metalness={0.45} roughness={0.28} />
            </mesh>
            <mesh position={[-0.2, -0.06, 0]} castShadow>
              <boxGeometry args={[0.135, 0.12, 0.135]} />
              <meshStandardMaterial color="#E5C675" metalness={0.9} roughness={0.14} />
            </mesh>
            <mesh position={[0.2, -0.06, 0]} castShadow>
              <boxGeometry args={[0.135, 0.12, 0.135]} />
              <meshStandardMaterial color="#E5C675" metalness={0.9} roughness={0.14} />
            </mesh>
          </group>
        )}

        {item.kind === 'damaged' && (
          <group>
            {/* Reloj roto / cupón expirado oscuro inconfundible con marco rojo de alerta */}
            <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.1, 20]} />
              <meshStandardMaterial color="#1A1816" roughness={0.65} metalness={0.28} />
            </mesh>
            <mesh>
              <torusGeometry args={[0.25, 0.032, 12, 24]} />
              <meshStandardMaterial
                color="#991B1B"
                emissive="#DC2626"
                emissiveIntensity={0.45}
                roughness={0.35}
              />
            </mesh>
            <mesh ref={sparkRef} position={[0, 0.29, 0]}>
              <sphereGeometry args={[0.048, 10, 10]} />
              <meshStandardMaterial
                color="#FEE2E2"
                emissive="#EF4444"
                emissiveIntensity={2.4}
              />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 4]} position={[0, 0, 0.045]}>
              <boxGeometry args={[0.38, 0.065, 0.04]} />
              <meshStandardMaterial
                color="#EF4444"
                emissive="#DC2626"
                emissiveIntensity={0.65}
              />
            </mesh>
            <mesh rotation={[0, 0, -Math.PI / 4]} position={[0, 0, 0.045]}>
              <boxGeometry args={[0.38, 0.065, 0.04]} />
              <meshStandardMaterial
                color="#EF4444"
                emissive="#DC2626"
                emissiveIntensity={0.65}
              />
            </mesh>
          </group>
        )}
      </group>
    </RigidBody>
  );
}

function CatchScene({
  playing,
  feverActive,
  comboMultiplier,
  targetXRef,
  comboActive,
  magnetActive,
  magnetRemainingSec,
  bounceTriggerRef,
  shakeRef,
  hitStopUntilRef,
  onCatchItem,
}: {
  playing: boolean;
  feverActive: boolean;
  comboMultiplier: number;
  targetXRef: React.MutableRefObject<number>;
  comboActive: boolean;
  magnetActive: boolean;
  magnetRemainingSec: number;
  bounceTriggerRef: React.MutableRefObject<number>;
  shakeRef: React.MutableRefObject<number>;
  hitStopUntilRef: React.MutableRefObject<number>;
  onCatchItem: (kind: ItemKind) => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const { camera, gl } = useThree();
  const maxAnisotropy = clampAnisotropy(gl.capabilities.getMaxAnisotropy());
  const [items, setItems] = useState<FallingItem[]>([]);
  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const magnetSpawnCountRef = useRef(0);
  const lastMagnetSpawnAtRef = useRef(-Infinity);
  const bagXRef = useRef(0);
  const attractedMapRef = useRef<Map<number, { x: number; y: number }>>(new Map());

  const pbr = useMemo(() => {
    const stone = createProceduralPBR({
      kind: 'stone',
      baseColor: '#EAE2D0',
      accentColor: '#DDD3BF',
      size: 512,
      repeat: [8, 3],
      roughnessBase: 0.65,
      roughnessVariance: 0.16,
      normalStrength: 1.5,
      seed: 5101,
    });
    const wall = createProceduralPBR({
      kind: 'fabric',
      baseColor: '#F5F1E8',
      accentColor: '#EEE7D8',
      size: 512,
      repeat: [6, 4],
      roughnessBase: 0.88,
      roughnessVariance: 0.08,
      normalStrength: 0.8,
      seed: 5102,
    });
    const fabric = createProceduralPBR({
      kind: 'fabric',
      baseColor: '#EFE9DC',
      accentColor: '#DFD6C3',
      size: 512,
      repeat: [3, 2],
      roughnessBase: 0.66,
      roughnessVariance: 0.12,
      normalStrength: 1.6,
      seed: 5103,
    });
    const brass = createProceduralPBR({
      kind: 'brushed_metal',
      baseColor: '#D4AF37',
      accentColor: '#F0D77B',
      size: 512,
      roughnessBase: 0.24,
      roughnessVariance: 0.1,
      normalStrength: 1.6,
      seed: 5104,
    });
    return { stone, wall, fabric, brass };
  }, []);

  const couponTextures = useMemo(
    () => ({
      terracotta: createDieCutCouponTexture({
        topBg: '#C84B28',
        bottomBg: '#A63A1D',
        borderColor: 'rgba(245, 241, 232, 0.9)',
        title: 'CUPÓN COP',
        subtitle: '+15 PTS',
        textColor: '#F5F1E8',
        badgeText: 'TERRACOTA WECOM',
        maxAnisotropy,
      }),
      escrow: createDieCutCouponTexture({
        topBg: '#045743',
        bottomBg: '#033F30',
        borderColor: 'rgba(229, 198, 117, 0.92)',
        title: 'ESCROW $0',
        subtitle: '+25 PTS',
        textColor: '#F5F1E8',
        badgeText: 'ENVÍO PROTEGIDO',
        maxAnisotropy,
      }),
      gold: createDieCutCouponTexture({
        topBg: '#E5C675',
        bottomBg: '#C49A45',
        borderColor: 'rgba(26, 24, 22, 0.85)',
        title: 'VIP DORADO',
        subtitle: '+50 PTS',
        textColor: '#1A1816',
        badgeText: 'EDICIÓN RARA',
        maxAnisotropy,
      }),
    }),
    [maxAnisotropy]
  );

  const handleGeom = useMemo(() => createBraidedHandleGeometry(), []);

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
      pbr.stone.dispose();
      pbr.wall.dispose();
      pbr.fabric.dispose();
      pbr.brass.dispose();
      couponTextures.terracotta.dispose();
      couponTextures.escrow.dispose();
      couponTextures.gold.dispose();
      handleGeom.dispose();
      ticketGeom.dispose();
      boltGeom.dispose();
    };
  }, [pbr, couponTextures, handleGeom, ticketGeom, boltGeom]);

  useEffect(() => {
    if (!playing) {
      setItems([]);
      attractedMapRef.current.clear();
      spawnTimerRef.current = 0;
      magnetSpawnCountRef.current = 0;
      lastMagnetSpawnAtRef.current = -Infinity;
    }
  }, [playing]);

  useFrame((state, delta) => {
    if (performance.now() < hitStopUntilRef.current) return;
    const dt = Math.min(delta, 0.05);

    if (shakeRef.current > 0.01 && !reducedMotion) {
      shakeRef.current *= Math.exp(-dt * 8.0);
      const t = state.clock.elapsedTime * 52;
      camera.position.x = Math.sin(t) * shakeRef.current * 0.22;
      camera.position.y = 0.2 + Math.cos(t * 1.15) * shakeRef.current * 0.18;
    } else {
      shakeRef.current = 0;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, dt * 10);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.2, dt * 10);
    }

    if (!playing) return;
    spawnTimerRef.current += dt;
    const interval = feverActive ? 0.32 : 0.48;
    if (spawnTimerRef.current >= interval) {
      spawnTimerRef.current = 0;
      const roll = Math.random();
      const nowMs = performance.now();
      const magnetCooldownElapsed =
        nowMs - lastMagnetSpawnAtRef.current >= MAGNET_CONFIG.cooldownSec * 1000;
      const canSpawnMagnet =
        !feverActive &&
        magnetSpawnCountRef.current < MAGNET_CONFIG.maxPerRound &&
        magnetCooldownElapsed;

      const kind: ItemKind = feverActive
        ? roll < 0.38
          ? 'ticket'
          : roll < 0.68
            ? 'escrow'
            : roll < 0.9
              ? 'gold'
              : 'prism'
        : roll < 0.34
          ? 'ticket'
          : roll < 0.56
            ? 'escrow'
            : roll < 0.66
              ? 'gold'
              : roll < 0.77
                ? 'prism'
                : roll < 0.85 && canSpawnMagnet
                  ? 'magnet'
                  : roll < 0.85
                    ? 'ticket'
                    : 'damaged';

      if (kind === 'magnet') {
        magnetSpawnCountRef.current += 1;
        lastMagnetSpawnAtRef.current = nowMs;
      }

      setItems((prev) => [
        ...prev.slice(-16),
        {
          id: nextIdRef.current++,
          kind,
          x: (Math.random() - 0.5) * 4.2,
          y: 2.35,
          rotSpeed: 1.5 + Math.random() * 1.8,
          swayPhase: Math.random() * Math.PI * 2,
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
    <>
      <StudioLighting contactShadowY={-1.76} contactShadowScale={8} />

      <Physics gravity={[0, -5.8, 0]}>
        <mesh position={[0, 0, -1.65]} receiveShadow>
          <planeGeometry args={[28, 16]} />
          <meshStandardMaterial
            map={pbr.wall.map}
            normalMap={pbr.wall.normalMap}
            roughnessMap={pbr.wall.roughnessMap}
            roughness={1}
          />
        </mesh>

        <mesh position={[0, -1.8, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[28, 12]} />
          <meshStandardMaterial
            map={pbr.stone.map}
            normalMap={pbr.stone.normalMap}
            roughnessMap={pbr.stone.roughnessMap}
            roughness={1}
          />
        </mesh>

        <BoutiqueAwningAndAtmosphere
          comboMultiplier={comboMultiplier}
          feverActive={feverActive}
          reducedMotion={reducedMotion}
        />

        <group position={[-2.25, 0.85, -1.35]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.5, 0.06, 0.35]} />
            <meshStandardMaterial color="#D5CCB8" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.04, 0.08]}>
            <boxGeometry args={[1.38, 0.015, 0.04]} />
            <meshStandardMaterial
              color="#FFF2CC"
              emissive="#FFE19C"
              emissiveIntensity={1.1}
            />
          </mesh>
          <mesh position={[-0.35, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 0.24, 16]} />
            <meshStandardMaterial color="#C84B28" roughness={0.45} />
          </mesh>
        </group>

        <group position={[2.25, 0.32, -1.35]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.5, 0.06, 0.35]} />
            <meshStandardMaterial color="#D5CCB8" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.04, 0.08]}>
            <boxGeometry args={[1.38, 0.015, 0.04]} />
            <meshStandardMaterial
              color="#FFF2CC"
              emissive="#FFE19C"
              emissiveIntensity={1.1}
            />
          </mesh>
          <mesh position={[0.3, 0.14, 0]} castShadow>
            <boxGeometry args={[0.24, 0.2, 0.2]} />
            <meshStandardMaterial color="#1A1816" roughness={0.35} />
          </mesh>
        </group>

        <mesh position={[-3.3, 0, -0.45]} castShadow>
          <boxGeometry args={[0.22, 5.6, 0.32]} />
          <meshStandardMaterial color="#1A1816" metalness={0.35} roughness={0.38} />
        </mesh>
        <mesh position={[3.3, 0, -0.45]} castShadow>
          <boxGeometry args={[0.22, 5.6, 0.32]} />
          <meshStandardMaterial color="#1A1816" metalness={0.35} roughness={0.38} />
        </mesh>

        <Sparkles
          count={feverActive ? 48 : 28}
          scale={[8, 4.5, 2.5]}
          size={feverActive ? 2.6 : 1.9}
          speed={reducedMotion ? 0 : feverActive ? 0.55 : 0.28}
          color="#D4AF37"
        />

        <CatchCollector
          targetXRef={targetXRef}
          comboActive={comboActive}
          feverActive={feverActive}
          magnetActive={magnetActive}
          magnetRemainingSec={magnetRemainingSec}
          bounceTriggerRef={bounceTriggerRef}
          bagXRef={bagXRef}
          fabricPBR={pbr.fabric}
          brassPBR={pbr.brass}
          handleGeom={handleGeom}
        />

        <MagnetEnergyArcs
          magnetActive={magnetActive}
          bagXRef={bagXRef}
          attractedMapRef={attractedMapRef}
        />

        {items.map((item) => (
          <FallingRigidItem
            key={item.id}
            item={item}
            ticketGeom={ticketGeom}
            terracottaTex={couponTextures.terracotta}
            escrowTex={couponTextures.escrow}
            goldTex={couponTextures.gold}
            boltGeom={boltGeom}
            brassPBR={pbr.brass}
            magnetActive={magnetActive}
            hitStopUntilRef={hitStopUntilRef}
            bagXRef={bagXRef}
            attractedMapRef={attractedMapRef}
            onResolve={handleResolve}
          />
        ))}
      </Physics>
    </>
  );
}

interface CouponCatch3DProps {
  hasPlayedToday: boolean;
  bestScore: number;
  onFinish: (score: number, prizeCode: string | null) => void;
  onApplyCoupon: (code: string) => void;
  onOpenPrizes?: () => void;
}

export function CouponCatch3D({
  hasPlayedToday,
  bestScore,
  onFinish,
  onApplyCoupon,
  onOpenPrizes,
}: CouponCatch3DProps) {
  const [phase, setPhase] = useState<'intro' | 'countdown' | 'playing' | 'summary'>('intro');
  const [sceneReady, setSceneReady] = useState(false);
  const [countdownNum, setCountdownNum] = useState(3);
  const [timeLeft, setTimeLeft] = useState(25);
  const [score, setScore] = useState(0);
  const [streakCount, setStreakCount] = useState(0);
  const [comboUntil, setComboUntil] = useState(0);
  const [magnetUntil, setMagnetUntil] = useState(0);
  const [magnetRemainingSec, setMagnetRemainingSec] = useState(0);
  const [redFlash, setRedFlash] = useState(false);
  const [localBest, setLocalBest] = useState(bestScore);
  const [feedback, setFeedback] = useState<FloatingFeedback | null>(null);
  const [sfxEnabled, setSfxEnabledState] = useState<boolean>(() => isSfxEnabled());

  const targetXRef = useRef(0);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const comboUntilRef = useRef(0);
  const magnetUntilRef = useRef(0);
  const magnetExtendedMsRef = useRef(0);
  const bounceTriggerRef = useRef(0);
  const shakeRef = useRef(0);
  const hitStopUntilRef = useRef(0);
  const feedbackIdRef = useRef(1);
  const redFlashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeSfx(setSfxEnabledState);
  }, []);

  useEffect(() => {
    return () => {
      if (redFlashTimerRef.current !== null) {
        window.clearTimeout(redFlashTimerRef.current);
      }
    };
  }, []);

  const comboActive = Date.now() < comboUntil;
  const magnetActive = Date.now() < magnetUntil;
  const feverActive =
    phase === 'playing' && (timeLeft <= 6 || streakCount >= 6);
  const comboMultiplier = feverActive
    ? 3
    : comboActive
      ? streakCount >= 8
        ? 5
        : 2
      : streakCount >= 5
        ? 3
        : streakCount >= 2
          ? 2
          : 1;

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
    if (magnetUntil <= 0) {
      setMagnetRemainingSec(0);
      return;
    }
    const updateRemaining = () => {
      const ms = magnetUntil - Date.now();
      if (ms <= 0) {
        setMagnetUntil(0);
        setMagnetRemainingSec(0);
        magnetUntilRef.current = 0;
        magnetExtendedMsRef.current = 0;
        return false;
      }
      setMagnetRemainingSec(ms / 1000);
      return true;
    };
    if (!updateRemaining()) return;
    const id = window.setInterval(() => {
      if (!updateRemaining()) {
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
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
    }, 600);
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
        e.preventDefault();
        targetXRef.current = Math.max(-2.4, targetXRef.current - 0.55);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        targetXRef.current = Math.min(2.4, targetXRef.current + 0.55);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  const startMatch = () => {
    scoreRef.current = 0;
    streakRef.current = 0;
    comboUntilRef.current = 0;
    magnetUntilRef.current = 0;
    magnetExtendedMsRef.current = 0;
    hitStopUntilRef.current = 0;
    targetXRef.current = 0;
    setScore(0);
    setStreakCount(0);
    setComboUntil(0);
    setMagnetUntil(0);
    setMagnetRemainingSec(0);
    setTimeLeft(25);
    setCountdownNum(3);
    setFeedback(null);
    setPhase('countdown');
    haptics.tap();
  };

  const handleCatchItem = useCallback((kind: ItemKind) => {
    const now = Date.now();
    const isBoosted = now < comboUntilRef.current;
    bounceTriggerRef.current = 1;

    if (kind === 'ticket' || kind === 'escrow' || kind === 'gold') {
      streakRef.current += 1;
      setStreakCount(streakRef.current);
      const mult = isBoosted
        ? streakRef.current >= 8
          ? 5
          : 2
        : streakRef.current >= 6
          ? 3
          : streakRef.current >= 3
            ? 2
            : 1;
      const basePts = kind === 'gold' ? 50 : kind === 'escrow' ? 25 : 15;
      const pts = basePts * mult;
      scoreRef.current += pts;
      setScore(scoreRef.current);

      if (kind === 'gold') {
        hitStopUntilRef.current = performance.now() + 36;
        fireEditorialConfetti();
        soundFx.playReward();
        haptics.reward();
      } else {
        soundFx.playCatchCombo(streakRef.current);
        haptics.tap();
      }

      setFeedback({
        id: feedbackIdRef.current++,
        text: `+${formatCOP(pts * 400)}${mult > 1 ? ` ×${mult}` : ''}`,
        subtext: `+${pts} pts`,
        color:
          kind === 'gold'
            ? '#9A7422'
            : kind === 'escrow'
              ? '#045743'
              : '#C84B28',
        large: kind === 'gold' || mult >= 2,
      });
    } else if (kind === 'prism') {
      streakRef.current += 1;
      setStreakCount(streakRef.current);
      const until = now + 5000;
      comboUntilRef.current = until;
      setComboUntil(until);
      scoreRef.current += 20;
      setScore(scoreRef.current);
      setFeedback({
        id: feedbackIdRef.current++,
        text: '¡COMBO ×2!',
        subtext: '+20 pts',
        color: '#045743',
        large: true,
      });
      haptics.reward();
      soundFx.playReward();
    } else if (kind === 'magnet') {
      const nextMagnet = computeNextMagnetState({
        nowMs: now,
        currentUntilMs: magnetUntilRef.current,
        extendedSoFarMs: magnetExtendedMsRef.current,
      });
      magnetUntilRef.current = nextMagnet.nextUntilMs;
      magnetExtendedMsRef.current = nextMagnet.nextExtendedMs;
      setMagnetUntil(nextMagnet.nextUntilMs);
      setMagnetRemainingSec(Math.max(0, (nextMagnet.nextUntilMs - now) / 1000));
      scoreRef.current += 10;
      setScore(scoreRef.current);
      setFeedback({
        id: feedbackIdRef.current++,
        text: nextMagnet.wasExtension
          ? nextMagnet.addedMs > 0
            ? `¡IMÁN +${(nextMagnet.addedMs / 1000).toFixed(1)}s!`
            : '¡IMÁN AL MÁXIMO!'
          : `¡IMÁN ${MAGNET_CONFIG.durationSec.toFixed(1)}s!`,
        subtext: 'Radio corto',
        color: '#C84B28',
        large: true,
      });
      haptics.reward();
      soundFx.playReward();
    } else {
      comboUntilRef.current = 0;
      streakRef.current = 0;
      setComboUntil(0);
      setStreakCount(0);
      scoreRef.current = Math.max(0, scoreRef.current - 15);
      setScore(scoreRef.current);
      shakeRef.current = 1.15;
      setRedFlash(true);
      if (redFlashTimerRef.current !== null) {
        window.clearTimeout(redFlashTimerRef.current);
      }
      redFlashTimerRef.current = window.setTimeout(() => setRedFlash(false), 260);
      setFeedback({
        id: feedbackIdRef.current++,
        text: 'EXPIRADO · -15',
        color: '#DC2626',
      });
      soundFx.playPenalty();
      haptics.tick();
    }
  }, []);

  const updatePointerX = (clientX: number, el: HTMLDivElement) => {
    if (phase !== 'playing') return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((clientX - rect.left) / rect.width) * 2 - 1;
    targetXRef.current = THREE.MathUtils.clamp(norm * 2.4, -2.4, 2.4);
  };

  const prizeToApply = score >= 60 ? 'FLASH25' : hasPlayedToday ? 'FLASH25' : 'WECOM25';

  return (
    <div className="space-y-3">
      <div
        className="touch-none select-none"
        onPointerDown={(e) => updatePointerX(e.clientX, e.currentTarget)}
        onPointerMove={(e) => updatePointerX(e.clientX, e.currentTarget)}
      >
        <ModuleErrorBoundary moduleName="Atrapa Cupones 3D">
          <Scene3DContainer
            customLighting
            cameraPosition={[0, 0.2, 5.2]}
            fov={42}
            className={
              redFlash
                ? 'ring-4 ring-[#DC2626]/70'
                : feverActive
                  ? 'ring-2 ring-[#D4AF37]/90'
                  : ''
            }
            onSceneReady={() => setSceneReady(true)}
            overlay={
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSfxEnabled();
                  }}
                  aria-label={
                    sfxEnabled
                      ? 'Silenciar sonidos del juego'
                      : 'Activar sonidos del juego'
                  }
                  className="absolute bottom-3 right-3 z-10 w-11 h-11 rounded-full bg-[#FFFFFF]/95 border border-[#E5E7EB] text-[#111827] flex items-center justify-center shadow-sm hover:border-[#C49A45] transition-colors cursor-pointer"
                >
                  {sfxEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#525252]" aria-hidden="true" />
                  )}
                </button>

                {(phase === 'playing' || phase === 'countdown') && (
                  <div className="absolute top-2.5 sm:top-3 inset-x-2.5 sm:inset-x-3 z-10 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pointer-events-none">
                    <div className="px-2.5 sm:px-3 py-1 rounded-full bg-[#FFFFFF]/95 border border-[#E5E7EB] text-[#111827] text-[11px] sm:text-xs font-mono font-bold tabular-nums flex items-center gap-1.5 sm:gap-2 shadow-2xs">
                      <span>{score} pts</span>
                      {comboMultiplier > 1 && (
                        <span className="text-[#045743]">×{comboMultiplier}</span>
                      )}
                      {magnetActive && (
                        <span className="inline-flex items-center gap-1.5 text-[#C84B28]">
                          <span>IMÁN {magnetRemainingSec.toFixed(1)}s</span>
                          <span
                            role="progressbar"
                            aria-label="Tiempo restante del imán"
                            aria-valuemin={0}
                            aria-valuemax={MAGNET_CONFIG.durationSec}
                            aria-valuenow={Number(magnetRemainingSec.toFixed(1))}
                            className="w-10 sm:w-12 h-1.5 rounded-full bg-[#F3F4F6] overflow-hidden"
                          >
                            <span
                              className="block h-full rounded-full bg-[#C84B28] transition-[width] duration-75"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    (magnetRemainingSec / MAGNET_CONFIG.durationSec) * 100
                                  )
                                )}%`,
                              }}
                            />
                          </span>
                        </span>
                      )}
                    </div>
                    <div
                      className={`px-2.5 sm:px-3 py-1 rounded-full border text-[11px] sm:text-xs font-mono font-bold tabular-nums shadow-2xs ${
                        feverActive
                          ? 'bg-[#C49A45] border-[#111827]/20 text-[#111827]'
                          : 'bg-[#FFFFFF]/95 border-[#E5E7EB] text-[#111827]'
                      }`}
                    >
                      {feverActive
                        ? `FIEBRE ×3 · ${timeLeft}s`
                        : `${timeLeft}s`}
                    </div>
                  </div>
                )}

                {phase === 'playing' && feedback && (
                  <div
                    key={feedback.id}
                    className={`absolute top-14 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-[#FFFFFF]/95 border border-[#E5E7EB] font-black pointer-events-none shadow-sm text-center ${
                      feedback.large ? 'text-sm' : 'text-xs'
                    }`}
                    style={{ color: feedback.color }}
                  >
                    <span>{feedback.text}</span>
                    {feedback.subtext && (
                      <span className="ml-1.5 font-mono text-[10px] opacity-80">
                        {feedback.subtext}
                      </span>
                    )}
                  </div>
                )}

                {phase === 'intro' && (
                  <div className="absolute inset-0 z-10 bg-[#FFFFFF]/96 flex flex-col items-center justify-center p-4 sm:p-5 text-center gap-3.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-lg text-left">
                      <div className="p-2.5 rounded-xl bg-[#F7F7F7] border border-[#C84B28]/40">
                        <p className="text-[11px] font-bold text-[#C84B28]">
                          Cupón Terracota
                        </p>
                        <p className="text-[11px] text-[#525252]">+15 pts · COP</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F7F7F7] border border-[#045743]/40">
                        <p className="text-[11px] font-bold text-[#045743]">
                          Escrow Verde
                        </p>
                        <p className="text-[11px] text-[#525252]">+25 pts · Envío</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F7F7F7] border border-[#C49A45]/50">
                        <p className="text-[11px] font-bold text-[#9A7422]">
                          Dorado VIP
                        </p>
                        <p className="text-[11px] text-[#525252]">+50 pts · Raro</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F7F7F7] border border-[#DC2626]/40">
                        <p className="text-[11px] font-bold text-[#DC2626]">
                          Expirado ✕
                        </p>
                        <p className="text-[11px] text-[#525252]">Evítalo (-15)</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#525252]">
                      Desliza con el dedo, mueve el ratón o usa ← / → · Consigue 60+ pts para FLASH25
                    </p>
                    <KineticRewardButton variant="terracotta" readyPulse onClick={startMatch}>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      Comenzar partida (25s)
                    </KineticRewardButton>
                  </div>
                )}

                {phase === 'countdown' && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#FFFFFF]/75 pointer-events-none">
                    <span className="text-5xl font-black text-[#C84B28] tabular-nums">
                      {countdownNum > 0 ? countdownNum : '¡YA!'}
                    </span>
                  </div>
                )}

                {phase === 'summary' && (
                  <div className="absolute inset-0 z-10 bg-[#FFFFFF]/96 flex flex-col items-center justify-center p-5 text-center gap-3">
                    <SparklesIcon className="w-7 h-7 text-[#C49A45]" aria-hidden="true" />
                    <div>
                      <p className="text-lg font-extrabold text-[#111827] tabular-nums">
                        ¡{score} puntos atrapados!
                      </p>
                      <p className="text-xs text-[#525252] tabular-nums">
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
                        className="min-h-[44px]"
                      >
                        <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                        Usar premio en mi bolsa
                      </ActionButton>
                      {onOpenPrizes && (
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={onOpenPrizes}
                          className="min-h-[44px]"
                        >
                          <Gift className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                          Ver en Mis Premios
                        </ActionButton>
                      )}
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={startMatch}
                        className="min-h-[44px]"
                      >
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
              feverActive={feverActive}
              comboMultiplier={comboMultiplier}
              targetXRef={targetXRef}
              comboActive={comboActive}
              magnetActive={magnetActive}
              magnetRemainingSec={magnetRemainingSec}
              bounceTriggerRef={bounceTriggerRef}
              shakeRef={shakeRef}
              hitStopUntilRef={hitStopUntilRef}
              onCatchItem={handleCatchItem}
            />
          </Scene3DContainer>
        </ModuleErrorBoundary>
      </div>

      {phase === 'playing' && (
        <div className="flex items-center justify-between gap-3 sm:hidden">
          <ActionButton
            variant="secondary"
            fullWidth
            className="min-h-[44px]"
            onClick={() => {
              targetXRef.current = Math.max(-2.4, targetXRef.current - 0.65);
            }}
            aria-label="Mover a la izquierda"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </ActionButton>
          <div className="flex items-center gap-1 text-[11px] font-mono text-[#525252] shrink-0">
            <Zap className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>Mueve</span>
          </div>
          <ActionButton
            variant="secondary"
            fullWidth
            className="min-h-[44px]"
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
