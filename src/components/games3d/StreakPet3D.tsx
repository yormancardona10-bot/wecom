import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './pbrKit';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { soundFx } from '../../utils/soundFx';
import {
  BOWL_INNER_FLOOR_Y,
  PET_EYE_ANCHORS,
  computeFrontEyePosition,
  createEquineHoofGeometry,
  createGoldenArchGeometry,
  createGrassBladeGeometry,
  createHeartGeometry,
  createManeRibbonGeometry,
  createOrganicEar,
  createPetFoodBowlGeometry,
  createSculptedLathe,
  createSculptedStoneGeometry,
  createTaperedLimb,
  getSpeciesDietLayout,
  type OrganicEarPair,
} from './petGeometry';
import {
  createCollarTextures,
  createEarthTextures,
  createHorseHoofTextures,
  createHorseManeTextures,
  createMedallionWTexture,
  getCachedEyeIrisTexture,
  getCachedFurTextures,
  getCachedNoseTextures,
  type MedallionTextureSet,
  type PBRTextureSet,
} from './petTextures';

export type PetSpecies = 'caballo' | 'gato' | 'perro' | 'conejo';

export type PetAnimationState = 'idle' | 'eating' | 'happy' | 'playing' | 'trick' | 'sleeping';

export type PetActionType = 'pet' | 'feed' | 'play' | 'trick' | 'rest';

export interface PetActionCommand {
  type: PetActionType;
  seq: number;
}

interface StreakPet3DProps {
  species: PetSpecies;
  fedToday: boolean;
  pettedToday: boolean;
  hasCheckedInToday?: boolean;
  feedTrigger: number;
  petTrigger: number;
  actionCommand?: PetActionCommand;
  resting?: boolean;
  streakCount?: number;
  onTapPet: () => void;
}

// Auxiliares reutilizables fuera del loop para cero asignaciones GC en useFrame
const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();
const _normalScaleCoat = new THREE.Vector2(0.15, 0.15);
const _normalScaleSkull = new THREE.Vector2(0.15, 0.15);
const _normalScaleMane = new THREE.Vector2(0.32, 0.32);
const _normalScaleHoof = new THREE.Vector2(0.45, 0.45);

function moundHeightAt(r: number): number {
  if (r <= 1.08) return -0.008;
  const t = THREE.MathUtils.clamp((r - 1.08) / 0.48, 0, 1);
  return THREE.MathUtils.lerp(-0.008, -0.125, t * t);
}

function createMoundGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.65, -0.004],
      [1.08, -0.015],
      [1.36, -0.055],
      [1.56, -0.13],
      [1.66, -0.22],
      [0.0, -0.22],
    ],
    48,
    (pos) => {
      // Micro-ondulación orgánica en la superficie del montículo
      if (pos.y > -0.18) {
        const ripple =
          Math.sin(pos.x * 4.2 + pos.z * 3.1) * 0.006 +
          Math.cos(pos.z * 5.4 - pos.x * 2.7) * 0.004;
        pos.y += ripple;
      }
    }
  );
}

// Constantes espaciales y físicas del plato y diorama
export const FLOOR_Y = 0.0;
export const MAT_HEIGHT = 0.022;
export const BOWL_OUTER_RADIUS = 0.236;
export const BOWL_CLEAR_RADIUS = BOWL_OUTER_RADIUS * 1.55;
export const BOWL_HOME_POS: [number, number] = [0.24, 0.95];
export const PET_BASE_POS: [number, number] = [0, 0];
export const PET_COLLISION_RADIUS = 0.44;

export interface BowlPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tiltX: number;
  tiltZ: number;
  velTiltX: number;
  velTiltZ: number;
  restY: number;
}

export function createInitialBowlPhysicsState(): BowlPhysicsState {
  const restY = FLOOR_Y + MAT_HEIGHT;
  return {
    x: BOWL_HOME_POS[0],
    y: restY,
    z: BOWL_HOME_POS[1],
    vx: 0,
    vy: 0,
    vz: 0,
    tiltX: 0,
    tiltZ: 0,
    velTiltX: 0,
    velTiltZ: 0,
    restY,
  };
}

export function stepBowlPhysics(
  state: BowlPhysicsState,
  rawDt: number,
  options?: {
    isEating?: boolean;
    eatingPhase?: number;
    maxRadius?: number;
    petPos?: [number, number];
    petRadius?: number;
  }
): BowlPhysicsState {
  const dt = Math.max(0.001, Math.min(rawDt, 0.05));
  const restY = FLOOR_Y + MAT_HEIGHT;
  const maxRadius = options?.maxRadius ?? 1.24;
  const petPos = options?.petPos ?? PET_BASE_POS;
  const petRadius = options?.petRadius ?? PET_COLLISION_RADIUS;

  let { x, y, z, vx, vy, vz, tiltX, tiltZ, velTiltX, velTiltZ } = state;

  // Gravedad + rebote con restitución ~0.24 sobre losa/tapete biselado
  vy -= 9.8 * dt;
  y += vy * dt;
  if (y <= restY) {
    y = restY;
    if (vy < -0.14) {
      vy = Math.abs(vy) * 0.24;
    } else {
      vy = 0;
    }
  }

  // Fricción en plano XZ e integración horizontal
  const damping = Math.exp(-6.5 * dt);
  vx *= damping;
  vz *= damping;
  x += vx * dt;
  z += vz * dt;

  // Separación circular mascota-plato
  const dxPet = x - petPos[0];
  const dzPet = z - petPos[1];
  const distPet = Math.hypot(dxPet, dzPet);
  const minSep = petRadius + BOWL_OUTER_RADIUS;
  if (distPet < minSep) {
    const nx = distPet > 1e-5 ? dxPet / distPet : 0.24;
    const nz = distPet > 1e-5 ? dzPet / distPet : 0.97;
    const len = Math.hypot(nx, nz) || 1;
    const ux = nx / len;
    const uz = nz / len;
    x = petPos[0] + ux * minSep;
    z = petPos[1] + uz * minSep;
    const vn = vx * ux + vz * uz;
    if (vn < 0) {
      vx -= 1.24 * vn * ux;
      vz -= 1.24 * vn * uz;
    }
  }

  // Límite radial del montículo
  const radialDist = Math.hypot(x, z);
  if (radialDist > maxRadius) {
    const ux = x / radialDist;
    const uz = z / radialDist;
    x = ux * maxRadius;
    z = uz * maxRadius;
    const vn = vx * ux + vz * uz;
    if (vn > 0) {
      vx -= 1.24 * vn * ux;
      vz -= 1.24 * vn * uz;
    }
  }

  // Inclinación spring-damper al comer
  const phase = options?.eatingPhase ?? 0;
  const targetTiltX = options?.isEating ? -0.11 * Math.abs(Math.sin(phase * 6.5)) : 0;
  const targetTiltZ = options?.isEating ? 0.08 * Math.sin(phase * 4.2) : 0;
  const stiffness = 110;
  const dampTilt = 14;
  velTiltX += ((targetTiltX - tiltX) * stiffness - velTiltX * dampTilt) * dt;
  velTiltZ += ((targetTiltZ - tiltZ) * stiffness - velTiltZ * dampTilt) * dt;
  tiltX = THREE.MathUtils.clamp(tiltX + velTiltX * dt, -0.22, 0.22);
  tiltZ = THREE.MathUtils.clamp(tiltZ + velTiltZ * dt, -0.22, 0.22);

  return {
    x,
    y,
    z,
    vx,
    vy,
    vz,
    tiltX,
    tiltZ,
    velTiltX,
    velTiltZ,
    restY,
  };
}

export interface GrassBladePlacement {
  x: number;
  y: number;
  z: number;
  h: number;
  rotY: number;
  phase: number;
  lean: number;
  tint: string;
}

export function generateGrassBlades(count = 220): GrassBladePlacement[] {
  const arr: GrassBladePlacement[] = [];
  const palette = ['#5B7844', '#66854B', '#759458', '#6B8A50'];
  let idx = 0;
  let attempts = 0;

  while (arr.length < count && attempts < count * 6) {
    const i = attempts++;
    const seedA = Math.sin(i * 12.9898 + 1.13) * 43758.5453;
    const r1 = seedA - Math.floor(seedA);
    const seedB = Math.sin(i * 78.233 + 2.71) * 43758.5453;
    const r2 = seedB - Math.floor(seedB);

    const angle = (i / count) * Math.PI * 2 + (r1 - 0.5) * 0.42;
    const radius = 0.62 + r2 * 0.86;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // Exclusión estricta de la zona de la mascota y de BOWL_CLEAR_RADIUS alrededor del plato
    const distPet = Math.hypot(x - PET_BASE_POS[0], z - PET_BASE_POS[1]);
    const distBowl = Math.hypot(x - BOWL_HOME_POS[0], z - BOWL_HOME_POS[1]);
    if (distPet < 0.56 || distBowl < BOWL_CLEAR_RADIUS) {
      continue;
    }

    arr.push({
      x,
      y: moundHeightAt(radius),
      z,
      h: 0.13 + r1 * 0.18,
      rotY: r2 * Math.PI * 2,
      phase: r1 * Math.PI * 2,
      lean: 0.06 + r2 * 0.18,
      tint: palette[idx % palette.length],
    });
    idx++;
  }
  return arr;
}

function createBowlMatGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [BOWL_CLEAR_RADIUS * 0.96, 0.0],
      [BOWL_CLEAR_RADIUS * 0.96, MAT_HEIGHT * 0.72],
      [BOWL_CLEAR_RADIUS * 0.88, MAT_HEIGHT],
      [0.0, MAT_HEIGHT],
    ],
    40
  );
}

// Paisaje de fondo vivo: cúpula GLSL ligera, sol suave, nubes lentas, colinas en capas y vegetación instanciada
function LivingBackdropLandscape({ reducedMotion }: { reducedMotion: boolean }) {
  const cloudsRef = useRef<THREE.Group>(null);
  const shrubsRef = useRef<THREE.InstancedMesh>(null);

  const skyGeo = useMemo(() => new THREE.SphereGeometry(18, 24, 16), []);
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: new THREE.Color('#B9D6EC') },
          uHorizonColor: { value: new THREE.Color('#F8F2E7') },
          uGroundColor: { value: new THREE.Color('#ECE2D1') },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uGroundColor;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos).y;
            vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.0, 0.55, max(h, 0.0)));
            col = mix(col, uGroundColor, smoothstep(0.0, -0.25, min(h, 0.0)));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    []
  );

  const shrubGeo = useMemo(() => new THREE.DodecahedronGeometry(0.14, 1), []);
  const shrubMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02 }),
    []
  );
  const cloudGeo = useMemo(() => new THREE.SphereGeometry(0.45, 12, 10), []);
  const cloudMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    []
  );
  const hillBackGeo = useMemo(() => new THREE.SphereGeometry(6.8, 28, 16), []);
  const hillFrontGeo = useMemo(() => new THREE.SphereGeometry(5.2, 24, 14), []);

  const shrubPlacements = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; s: number; color: string }> = [];
    const palette = ['#74925A', '#83A167', '#67824E'];
    for (let i = 0; i < 24; i++) {
      const a = Math.PI + (i / 23) * Math.PI * 1.15 - 0.18;
      const r = 2.35 + (i % 4) * 0.48;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 1.2;
      if (Math.hypot(x - BOWL_HOME_POS[0], z - BOWL_HOME_POS[1]) < BOWL_CLEAR_RADIUS + 0.8) {
        continue;
      }
      items.push({
        x,
        y: -0.52 + (i % 3) * 0.03,
        z,
        s: 0.75 + (i % 4) * 0.28,
        color: palette[i % palette.length],
      });
    }
    return items;
  }, []);

  useEffect(() => {
    const inst = shrubsRef.current;
    if (inst) {
      shrubPlacements.forEach((p, idx) => {
        _tempColor.set(p.color);
        inst.setColorAt(idx, _tempColor);
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(0, idx * 0.7, 0);
        _dummy.scale.set(p.s * 1.2, p.s * 0.75, p.s);
        _dummy.updateMatrix();
        inst.setMatrixAt(idx, _dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
    return () => {
      skyGeo.dispose();
      skyMat.dispose();
      shrubGeo.dispose();
      shrubMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      hillBackGeo.dispose();
      hillFrontGeo.dispose();
    };
  }, [
    shrubPlacements,
    skyGeo,
    skyMat,
    shrubGeo,
    shrubMat,
    cloudGeo,
    cloudMat,
    hillBackGeo,
    hillFrontGeo,
  ]);

  useFrame((state) => {
    if (reducedMotion || !cloudsRef.current) return;
    const t = state.clock.elapsedTime;
    cloudsRef.current.children.forEach((cloud, idx) => {
      const baseX = -5.5 + idx * 2.75;
      const drift = ((t * (0.09 + idx * 0.015) + idx * 2.1) % 13) - 6.5;
      cloud.position.x = baseX * 0.2 + drift;
    });
  });

  return (
    <group>
      {/* Cúpula de cielo GLSL */}
      <mesh geometry={skyGeo} material={skyMat} />

      {/* Sol suave con halo cálido */}
      <group position={[3.8, 3.3, -8.5]}>
        <mesh>
          <circleGeometry args={[0.52, 24]} />
          <meshBasicMaterial color="#FFF6DA" />
        </mesh>
        <mesh position={[0, 0, -0.05]}>
          <circleGeometry args={[1.05, 24]} />
          <meshBasicMaterial color="#FFE9B3" transparent opacity={0.32} />
        </mesh>
      </group>

      {/* Nubes lentas */}
      <group ref={cloudsRef}>
        {[-3.2, -1.1, 1.4, 3.6].map((cx, idx) => (
          <group key={`cloud-${idx}`} position={[cx, 2.35 + (idx % 2) * 0.42, -7.8 - (idx % 2) * 1.1]}>
            <mesh geometry={cloudGeo} material={cloudMat} scale={[1.4, 0.72, 0.7]} />
            <mesh geometry={cloudGeo} material={cloudMat} position={[0.42, -0.06, 0]} scale={[0.95, 0.56, 0.6]} />
            <mesh geometry={cloudGeo} material={cloudMat} position={[-0.4, -0.08, 0]} scale={[0.9, 0.52, 0.6]} />
          </group>
        ))}
      </group>

      {/* Colinas en capas */}
      <mesh
        geometry={hillBackGeo}
        position={[-3.2, -5.9, -7.2]}
        scale={[1.55, 0.85, 0.7]}
        receiveShadow
      >
        <meshStandardMaterial color="#BACDB2" roughness={0.95} />
      </mesh>
      <mesh
        geometry={hillFrontGeo}
        position={[3.0, -4.65, -5.8]}
        scale={[1.6, 0.78, 0.7]}
        receiveShadow
      >
        <meshStandardMaterial color="#A4BC98" roughness={0.94} />
      </mesh>

      {/* Sendero suave de lajas claras */}
      {[0, 1, 2].map((s) => (
        <mesh
          key={`path-${s}`}
          position={[0.62 + s * 0.42, -0.495 - s * 0.015, 1.38 + s * 0.34]}
          rotation={[-Math.PI / 2, 0, s * 0.3]}
          receiveShadow
        >
          <circleGeometry args={[0.14 - s * 0.015, 14]} />
          <meshStandardMaterial color="#D8CFC1" roughness={0.9} />
        </mesh>
      ))}

      {/* Vegetación perimetral instanciada fuera de los radios de exclusión */}
      <instancedMesh
        ref={shrubsRef}
        args={[shrubGeo, shrubMat, shrubPlacements.length]}
        frustumCulled={false}
      />
    </group>
  );
}

// Campo de césped natural instanciado (220 briznas curvadas con variación oliva/salvia)
function GrassField({ reducedMotion }: { reducedMotion: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const bladeGeometry = useMemo(() => createGrassBladeGeometry(), []);
  const blades = useMemo(() => generateGrassBlades(220), []);
  const count = blades.length;

  useEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    for (let i = 0; i < count; i++) {
      _tempColor.set(blades[i].tint);
      inst.setColorAt(i, _tempColor);
      const b = blades[i];
      _dummy.position.set(b.x, b.y, b.z);
      _dummy.rotation.set(b.lean, b.rotY, 0);
      _dummy.scale.set(1, b.h / 0.23, 1);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();

    return () => {
      bladeGeometry.dispose();
    };
  }, [blades, bladeGeometry]);

  useFrame((state) => {
    const inst = meshRef.current;
    if (!inst || reducedMotion) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const b = blades[i];
      const swayX = Math.sin(t * 2.0 + b.phase + b.x * 1.9) * 0.14;
      const swayZ = Math.cos(t * 1.5 + b.phase + b.z * 1.7) * 0.08;
      _dummy.position.set(b.x, b.y, b.z);
      _dummy.rotation.set(b.lean + swayX, b.rotY, swayZ);
      _dummy.scale.set(1, b.h / 0.23, 1);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[bladeGeometry, undefined, count]}
      castShadow
      frustumCulled={false}
    >
      <meshStandardMaterial
        side={THREE.DoubleSide}
        roughness={0.76}
        metalness={0.02}
      />
    </instancedMesh>
  );
}

// Partículas 3D cálidas al acariciar/jugar
function HappinessParticles({
  burstRef,
}: {
  burstRef: React.MutableRefObject<number>;
}) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const count = 16;
  const heartGeo = useMemo(() => createHeartGeometry(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i / count) * Math.PI * 2,
        radius: 0.28 + (i % 4) * 0.14,
        speed: 0.75 + (i % 3) * 0.25,
        phase: (i / count) * 1.4,
      })),
    []
  );

  useEffect(() => {
    const inst = instRef.current;
    if (inst) {
      for (let i = 0; i < count; i++) {
        _tempColor.set(i % 2 === 0 ? '#D4AF37' : '#C84B28');
        inst.setColorAt(i, _tempColor);
      }
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
    return () => {
      heartGeo.dispose();
    };
  }, [heartGeo]);

  useFrame((state) => {
    const inst = instRef.current;
    if (!inst) return;
    const active = burstRef.current;
    if (active <= 0.001) {
      if (inst.visible) inst.visible = false;
      return;
    }
    inst.visible = true;
    const t = state.clock.elapsedTime;
    const life = THREE.MathUtils.clamp(active / 2.0, 0, 1);
    const rise = 1 - life;

    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const y = 0.28 + rise * 1.15 * s.speed + Math.sin(t * 4 + s.phase) * 0.05;
      const r = s.radius + rise * 0.25;
      const scale = Math.sin(life * Math.PI) * 1.15;
      _dummy.position.set(
        Math.cos(s.angle + t * 0.8) * r,
        y,
        Math.sin(s.angle + t * 0.8) * r
      );
      _dummy.rotation.set(0, t * 2.2 + s.phase, Math.sin(t * 3 + s.phase) * 0.2);
      _dummy.scale.setScalar(Math.max(0.001, scale));
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instRef}
      args={[heartGeo, undefined, count]}
      visible={false}
      frustumCulled={false}
    >
      <meshStandardMaterial
        roughness={0.25}
        metalness={0.45}
        emissive="#C49A45"
        emissiveIntensity={0.35}
      />
    </instancedMesh>
  );
}

// Destellos dorados sutiles al acariciar/jugar (especialmente luminosos para el caballo)
function GoldenSparkles({
  burstRef,
  activeSpecies,
}: {
  burstRef: React.MutableRefObject<number>;
  activeSpecies: PetSpecies;
}) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const count = 22;

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i / count) * Math.PI * 2 + (i % 3) * 0.25,
        radius: 0.34 + (i % 5) * 0.13,
        baseY: 0.35 + (i % 4) * 0.18,
        speed: 0.55 + (i % 4) * 0.2,
        phase: (i / count) * Math.PI * 2,
      })),
    []
  );

  useFrame((state) => {
    const inst = instRef.current;
    if (!inst) return;
    const active = burstRef.current;
    if (active <= 0.001 || activeSpecies !== 'caballo') {
      if (inst.visible) inst.visible = false;
      return;
    }
    inst.visible = true;
    const t = state.clock.elapsedTime;
    const life = THREE.MathUtils.clamp(active / 2.3, 0, 1);
    const rise = 1 - life;

    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const y = s.baseY + rise * 0.85 * s.speed + Math.sin(t * 3.5 + s.phase) * 0.04;
      const r = s.radius + rise * 0.22;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 9 + s.phase * 2.3);
      const scale = Math.sin(life * Math.PI) * twinkle * 1.15;
      _dummy.position.set(
        Math.cos(s.angle + t * 0.6) * r,
        y,
        Math.sin(s.angle + t * 0.6) * r
      );
      _dummy.rotation.set(t * 1.8 + s.phase, t * 2.4, Math.PI / 4);
      _dummy.scale.setScalar(Math.max(0.001, scale));
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instRef}
      args={[undefined, undefined, count]}
      visible={false}
      frustumCulled={false}
    >
      <octahedronGeometry args={[0.022, 0]} />
      <meshStandardMaterial
        color="#F6D57A"
        emissive="#E5B94C"
        emissiveIntensity={1.1}
        roughness={0.2}
        metalness={0.65}
      />
    </instancedMesh>
  );
}

// Partículas de comida al alimentar
function EatingCrumbs({
  eatRef,
}: {
  eatRef: React.MutableRefObject<number>;
}) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const count = 10;

  useFrame((state) => {
    const inst = instRef.current;
    if (!inst) return;
    const active = eatRef.current;
    if (active <= 0.001) {
      if (inst.visible) inst.visible = false;
      return;
    }
    inst.visible = true;
    const t = state.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      const phase = (t * 2.6 + i * 0.37) % 1;
      const angle = i * 1.9;
      const rad = 0.04 + phase * 0.14;
      const arcY = 0.12 + Math.sin(phase * Math.PI) * 0.18;
      _dummy.position.set(
        0.24 + Math.cos(angle) * rad,
        arcY + BOWL_INNER_FLOOR_Y * 0.5,
        0.95 + Math.sin(angle) * rad
      );
      _dummy.rotation.set(t * 4 + i, t * 3, 0);
      _dummy.scale.setScalar(1 - phase * 0.65);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instRef}
      args={[undefined, undefined, count]}
      visible={false}
      frustumCulled={false}
    >
      <dodecahedronGeometry args={[0.016, 1]} />
      <meshStandardMaterial color="#D4945A" roughness={0.65} />
    </instancedMesh>
  );
}

// Halo de polvo suave al aterrizar un salto o truco
function LandingDustPuff({
  dustRef,
}: {
  dustRef: React.MutableRefObject<number>;
}) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const count = 12;

  useFrame((_state, delta) => {
    const inst = instRef.current;
    if (!inst) return;
    if (dustRef.current <= 0.001) {
      if (inst.visible) inst.visible = false;
      return;
    }
    dustRef.current = Math.max(0, dustRef.current - Math.min(delta, 0.05) * 1.45);
    const p = 1 - dustRef.current;
    inst.visible = true;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.25;
      const r = 0.18 + p * 0.42;
      const y = 0.03 + Math.sin(p * Math.PI) * 0.09;
      const sc = Math.max(0.001, Math.sin(p * Math.PI) * 1.1);
      _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      _dummy.rotation.set(p * 2, a, p);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instRef}
      args={[undefined, undefined, count]}
      visible={false}
      frustumCulled={false}
    >
      <icosahedronGeometry args={[0.042, 1]} />
      <meshStandardMaterial color="#DFD6C7" roughness={0.95} transparent opacity={0.62} />
    </instancedMesh>
  );
}

// Indicador 3D sutil "Zzz" cuando la mascota descansa
function SleepZzz({ activeRef }: { activeRef: React.MutableRefObject<boolean> }) {
  const groupRef = useRef<THREE.Group>(null);
  const itemRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((state) => {
    const root = groupRef.current;
    if (!root) return;
    const shouldShow = activeRef.current;
    if (root.visible !== shouldShow) {
      root.visible = shouldShow;
    }
    if (!shouldShow) return;

    const t = state.clock.elapsedTime;
    for (let i = 0; i < 3; i++) {
      const g = itemRefs.current[i];
      if (!g) continue;
      const phase = (t * 0.45 + i * 0.33) % 1;
      g.position.set(
        0.18 + Math.sin(phase * Math.PI * 2 + i) * 0.06,
        0.84 + phase * 0.48,
        0.22
      );
      const s = Math.sin(phase * Math.PI) * (0.65 + i * 0.14);
      g.scale.setScalar(Math.max(0.001, s));
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {[0, 1, 2].map((idx) => (
        <group
          key={idx}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
        >
          <mesh position={[0, 0.032, 0]}>
            <boxGeometry args={[0.06, 0.012, 0.012]} />
            <meshStandardMaterial color="#57534E" roughness={0.4} />
          </mesh>
          <mesh rotation={[0, 0, 0.78]}>
            <boxGeometry args={[0.075, 0.012, 0.012]} />
            <meshStandardMaterial color="#57534E" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.032, 0]}>
            <boxGeometry args={[0.06, 0.012, 0.012]} />
            <meshStandardMaterial color="#57534E" roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

interface PetRigRefs {
  root: React.RefObject<THREE.Group | null>;
  pelvis: React.RefObject<THREE.Group | null>;
  spine: React.RefObject<THREE.Group | null>;
  ribcage: React.RefObject<THREE.Group | null>;
  chest: React.RefObject<THREE.Group | null>;
  neck: React.RefObject<THREE.Group | null>;
  mane: React.RefObject<THREE.Group | null>;
  head: React.RefObject<THREE.Group | null>;
  earL: React.RefObject<THREE.Group | null>;
  earR: React.RefObject<THREE.Group | null>;
  muzzle: React.RefObject<THREE.Group | null>;
  upperLidL: React.RefObject<THREE.Mesh | null>;
  lowerLidL: React.RefObject<THREE.Mesh | null>;
  upperLidR: React.RefObject<THREE.Mesh | null>;
  lowerLidR: React.RefObject<THREE.Mesh | null>;
  pupilLookL: React.RefObject<THREE.Group | null>;
  pupilLookR: React.RefObject<THREE.Group | null>;
  tongue: React.RefObject<THREE.Mesh | null>;
  tailBase: React.RefObject<THREE.Group | null>;
  tailMid: React.RefObject<THREE.Group | null>;
  tailTip: React.RefObject<THREE.Group | null>;
  frontLegL?: React.RefObject<THREE.Group | null>;
  frontLegR?: React.RefObject<THREE.Group | null>;
  frontKneeL?: React.RefObject<THREE.Group | null>;
  frontKneeR?: React.RefObject<THREE.Group | null>;
  hindLegL?: React.RefObject<THREE.Group | null>;
  hindLegR?: React.RefObject<THREE.Group | null>;
  hindHockL?: React.RefObject<THREE.Group | null>;
  hindHockR?: React.RefObject<THREE.Group | null>;
}

/**
 * Ojos frontales expresivos unificados para todas las especies:
 * esclerótica cálida + iris radial + pupila + doble brillo especular en córnea +
 * seguimiento de cursor + párpados FrontSide sin invertir normales + chapitas rosadas.
 */
function AttachPetEyes({
  species,
  irisTex,
  furTex,
  coatRoughness = 0.72,
  upperLidL,
  lowerLidL,
  upperLidR,
  lowerLidR,
  pupilLookL,
  pupilLookR,
}: {
  species: PetSpecies;
  irisTex: THREE.CanvasTexture;
  furTex: PBRTextureSet;
  coatRoughness?: number;
  upperLidL: React.RefObject<THREE.Mesh | null>;
  lowerLidL: React.RefObject<THREE.Mesh | null>;
  upperLidR: React.RefObject<THREE.Mesh | null>;
  lowerLidR: React.RefObject<THREE.Mesh | null>;
  pupilLookL: React.RefObject<THREE.Group | null>;
  pupilLookR: React.RefObject<THREE.Group | null>;
}) {
  const anchor = PET_EYE_ANCHORS[species];
  const placement = computeFrontEyePosition(anchor);
  const r = anchor.eyeRadius;

  return (
    <>
      {(['left', 'right'] as const).map((eyeSide) => {
        const isLeft = eyeSide === 'left';
        const pos = isLeft ? placement.left : placement.right;
        const sideSign = isLeft ? -1 : 1;
        const uLid = isLeft ? upperLidL : upperLidR;
        const lLid = isLeft ? lowerLidL : lowerLidR;
        const lookRef = isLeft ? pupilLookL : pupilLookR;

        return (
          <group
            key={eyeSide}
            position={[pos.x, pos.y, pos.z]}
            rotation={[0, pos.yaw, pos.tiltZ]}
          >
            {/* Grupo orientable hacia el cursor/dedo */}
            <group ref={lookRef}>
              {/* Globo ocular con iris radial texturizado y esclerótica cálida */}
              <mesh rotation={[0, -Math.PI / 2, 0]} scale={[1.0, 1.0, 0.94]}>
                <sphereGeometry args={[r, 24, 24]} />
                <meshStandardMaterial
                  map={irisTex}
                  roughness={0.14}
                  metalness={0.0}
                  side={THREE.FrontSide}
                />
              </mesh>

              {/* Córnea húmeda con clearcoat físico */}
              <mesh scale={[1.04, 1.04, 0.98]}>
                <sphereGeometry args={[r, 20, 20]} />
                <meshPhysicalMaterial
                  color="#FFFFFF"
                  roughness={0.04}
                  clearcoat={1.0}
                  clearcoatRoughness={0.02}
                  ior={1.48}
                  transparent
                  opacity={0.16}
                  depthWrite={false}
                  side={THREE.FrontSide}
                />
              </mesh>

              {/* Doble punto especular luminoso para mirada viva */}
              <mesh position={[r * 0.28, r * 0.30, r * 0.94]}>
                <sphereGeometry args={[r * 0.16, 10, 10]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
              <mesh position={[-r * 0.22, -r * 0.24, r * 0.92]}>
                <sphereGeometry args={[r * 0.08, 8, 8]} />
                <meshBasicMaterial color="#FFFDF8" />
              </mesh>
            </group>

            {/* Ceja expresiva sutil y pestañas en especies que corresponden */}
            <mesh
              position={[0, r * 1.18, r * 0.32]}
              rotation={[0.12, 0, sideSign * -0.14]}
              scale={[1.25, 0.42, 0.45]}
            >
              <capsuleGeometry args={[r * 0.18, r * 0.48, 4, 8]} />
              <meshStandardMaterial color={anchor.browHex} roughness={0.76} />
            </mesh>

            {anchor.showEyelashes && (
              <mesh
                position={[sideSign * r * 0.1, r * 0.68, r * 0.52]}
                rotation={[0.35, sideSign * 0.16, sideSign * -0.14]}
                scale={[1.08, 0.22, 0.42]}
              >
                <torusGeometry args={[r * 0.68, r * 0.058, 6, 14, Math.PI]} />
                <meshStandardMaterial color="#171514" roughness={0.68} />
              </mesh>
            )}

            {/* Chapita rosada tierna bajo el ojo */}
            <mesh
              position={[sideSign * r * 0.48, -r * 1.05, -r * 0.12]}
              scale={[1.3, 0.65, 0.4]}
            >
              <sphereGeometry args={[r * 0.42, 10, 10]} />
              <meshStandardMaterial color={anchor.cheekHex} roughness={0.85} />
            </mesh>

            {/* Párpado superior FrontSide con normales salientes (sin DoubleSide) */}
            <mesh
              ref={uLid}
              rotation={[-0.78, 0, 0]}
              scale={[anchor.lidScale, anchor.lidScale, anchor.lidScale * 0.98]}
            >
              <sphereGeometry args={[r, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
              <meshStandardMaterial
                color={anchor.lidColor}
                map={furTex.map}
                normalMap={furTex.normalMap}
                normalScale={_normalScaleCoat}
                roughnessMap={furTex.roughnessMap}
                roughness={coatRoughness}
                metalness={0.0}
                side={THREE.FrontSide}
              />
            </mesh>

            {/* Párpado inferior FrontSide */}
            <mesh
              ref={lLid}
              rotation={[0.85, 0, 0]}
              scale={[anchor.lidScale * 0.99, anchor.lidScale * 0.99, anchor.lidScale * 0.97]}
            >
              <sphereGeometry
                args={[r, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]}
              />
              <meshStandardMaterial
                color={anchor.lidColor}
                map={furTex.map}
                normalMap={furTex.normalMap}
                normalScale={_normalScaleCoat}
                roughnessMap={furTex.roughnessMap}
                roughness={coatRoughness}
                metalness={0.0}
                side={THREE.FrontSide}
              />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/** Accesorio 3D progresivo desbloqueado por la racha del usuario */
function StreakAccessory({
  species,
  streakCount = 1,
}: {
  species: PetSpecies;
  streakCount?: number;
}) {
  if (streakCount < 2) return null;

  const bandPos: [number, number, number] =
    species === 'caballo'
      ? [0, 0.22, 0.08]
      : species === 'gato'
        ? [0, 0.09, 0.015]
        : species === 'perro'
          ? [0, 0.145, 0.015]
          : [0, 0.08, 0.02];

  const bandRadius = species === 'caballo' ? 0.118 : species === 'perro' ? 0.168 : 0.125;

  const crownPos: [number, number, number] =
    species === 'caballo'
      ? [0, 0.115, 0.02]
      : species === 'conejo'
        ? [0, 0.165, 0.02]
        : [0, 0.185, 0.02];

  return (
    <group>
      {/* Día 2+: Pañoleta/cinta editorial Terracota + dije de latón */}
      {species !== 'perro' && (
        <group position={bandPos}>
          <mesh rotation={[Math.PI / 2.2, 0, 0]} castShadow>
            <torusGeometry args={[bandRadius, 0.018, 10, 28]} />
            <meshStandardMaterial color="#C84B28" roughness={0.55} />
          </mesh>
          {streakCount >= 4 && (
            <mesh position={[0, -0.025, bandRadius + 0.012]} castShadow>
              <octahedronGeometry args={[0.024, 0]} />
              <meshStandardMaterial color="#C49A45" metalness={0.85} roughness={0.22} />
            </mesh>
          )}
        </group>
      )}

      {/* Día 6+: Corona dorada WECOM sobre la coronilla cuando streakCount >= 6 */}
      {streakCount >= 6 && (
        <group position={crownPos} rotation={[0.1, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.048, 0.04, 0.032, 6]} />
            <meshStandardMaterial color="#C49A45" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.024, 0]}>
            <sphereGeometry args={[0.016, 10, 10]} />
            <meshStandardMaterial color="#045743" roughness={0.2} metalness={0.4} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ============================================================================
// 1. CABALLO BAYO DORADO ESCULTURAL (lucero blanco, patas calzadas y patas articuladas)
// ============================================================================
function CaballoRig({
  rig,
  furTex,
  irisTex,
  noseTex,
  maneTex,
  hoofTex,
  streakCount = 1,
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
  maneTex: PBRTextureSet;
  hoofTex: PBRTextureSet;
  streakCount?: number;
  onTapPet: () => void;
}) {
  const geo = useMemo(() => {
    // Paleta Bayo Dorado editorial sobre textura luminosa neutra de pelaje fino
    const coatBayo = new THREE.Color('#CE8D4B');
    const coatGold = new THREE.Color('#E8B474'); // reflejo dorado en lomo, grupa, cruz y frente
    const coatShade = new THREE.Color('#AD6F39'); // sombra cálida bajo vientre e ingle
    const dorsalStripe = new THREE.Color('#965B29'); // raya de mulo sutil
    const blackPoint = new THREE.Color('#1E1A18'); // cabos negros en rodillas, corvejones y puntas de oreja
    const ivoryWhite = new THREE.Color('#FAF7F0'); // lucero blanco y patas calzadas
    const muzzleCharcoal = new THREE.Color('#2B2625'); // hocico gris carbón aterciopelado
    const tmp = new THREE.Color();

    // 1. Torso equino escultural unificado (cruz marcada, lomo flexible, grupa redonda, pecho profundo y flanco recogido)
    const torso = createSculptedLathe(
      [
        [0.0, -0.45],
        [0.165, -0.40],
        [0.218, -0.27],
        [0.212, -0.06],
        [0.236, 0.15],
        [0.205, 0.34],
        [0.125, 0.41],
        [0.0, 0.44],
      ],
      56,
      (p) => {
        const longitudinal = p.y;
        const dorsal = -p.z;
        const ribCurve = Math.exp(-Math.pow((longitudinal - 0.08) / 0.21, 2));
        const hipCurve = Math.exp(-Math.pow((longitudinal + 0.27) / 0.16, 2));
        const shoulderCurve = Math.exp(-Math.pow((longitudinal - 0.24) / 0.12, 2));

        // Compresión lateral elegante de costillar con volumen anatómico en hombros y grupa
        p.x *= 0.72 + ribCurve * 0.09 + hipCurve * 0.10 + shoulderCurve * 0.06;

        if (dorsal > 0) {
          const withers = Math.exp(-Math.pow((longitudinal - 0.20) / 0.09, 2)) * 0.068;
          const saddle = Math.exp(-Math.pow((longitudinal + 0.03) / 0.14, 2)) * 0.028;
          const croup = Math.exp(-Math.pow((longitudinal + 0.27) / 0.14, 2)) * 0.048;
          p.z -= withers + croup - saddle;
        } else {
          // Quilla pectoral profunda y vientre recogido hacia el ijar
          const chestKeel = Math.exp(-Math.pow((longitudinal - 0.22) / 0.15, 2)) * 0.052;
          const flankTuck = Math.exp(-Math.pow((longitudinal + 0.17) / 0.13, 2)) * 0.034;
          p.z += chestKeel - flankTuck;
        }
      },
      (p) => {
        const dorsal = -p.z;
        const longitudinal = p.y;
        const spineDist = Math.abs(p.x);
        if (dorsal > 0.13 && spineDist < 0.04 && longitudinal > -0.34 && longitudinal < 0.24) {
          const stripeMix = (1 - spineDist / 0.04) * 0.55;
          return tmp.copy(coatGold).lerp(dorsalStripe, stripeMix);
        }
        if (dorsal > 0.08 || (longitudinal < -0.2 && dorsal > 0.01)) {
          return tmp.copy(coatBayo).lerp(coatGold, 0.72);
        }
        if (dorsal < -0.11) {
          const t = THREE.MathUtils.clamp((-dorsal - 0.11) / 0.16, 0, 1);
          return tmp.copy(coatBayo).lerp(coatShade, t * 0.72);
        }
        return coatBayo.clone();
      }
    );
    torso.rotateX(Math.PI / 2);
    torso.computeVertexNormals();
    if (torso.index && torso.attributes.uv) torso.computeTangents();

    // Pectoral suave en quilla frontal (sin esferas abultadas separadas)
    const pectoral = createSculptedLathe(
      [
        [0.0, -0.14],
        [0.072, -0.09],
        [0.088, 0.0],
        [0.068, 0.09],
        [0.0, 0.13],
      ],
      32,
      (p) => {
        p.x *= 0.85;
        p.z *= 0.78;
      },
      (p) =>
        p.y > 0
          ? tmp.copy(coatBayo).lerp(coatGold, 0.52)
          : tmp.copy(coatBayo).lerp(coatShade, 0.36)
    );

    // 2. Cuello noble en arco S (esbelto y comprimido lateralmente: N = X lateral, B = profundidad YZ)
    const neck = createTaperedLimb(
      [
        new THREE.Vector3(0, -0.07, -0.05),
        new THREE.Vector3(0, 0.11, 0.04),
        new THREE.Vector3(0, 0.28, 0.12),
        new THREE.Vector3(0, 0.43, 0.16),
      ],
      [0.165, 0.128, 0.096, 0.070],
      36,
      36,
      {
        aspectFn: (t) => [0.58 - t * 0.08, 1.32 - t * 0.18],
        deformVertex: (p, t, angle) => {
          // Cresta dorsal arqueada (-B, sin < 0) y garganta refinada hacia la nuca (+B, sin > 0)
          const crest = Math.max(0, -Math.sin(angle));
          if (crest > 0.2) {
            const arch = Math.sin(t * Math.PI) * 0.026;
            p.z -= crest * arch;
            p.y += crest * arch * 0.48;
          }
          const throat = Math.max(0, Math.sin(angle));
          if (throat > 0.3 && t > 0.65) {
            const gullet = THREE.MathUtils.smoothstep(t, 0.65, 0.96);
            p.z -= throat * gullet * 0.012;
          }
        },
        colorFn: (t, angle) => {
          const crest = Math.max(0, -Math.sin(angle));
          const under = Math.max(0, Math.sin(angle));
          return tmp
            .copy(coatBayo)
            .lerp(coatGold, crest * 0.68)
            .lerp(coatShade, under * (0.42 - t * 0.14));
        },
      }
    );

    // 3. Cabeza equina escultural (N = ancho lateral X estrecho, B = perfil vertical YZ alto)
    const headSpine = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.055, -0.075),
        new THREE.Vector3(0, 0.038, 0.015),
        new THREE.Vector3(0, 0.002, 0.105),
        new THREE.Vector3(0, -0.056, 0.205),
        new THREE.Vector3(0, -0.116, 0.295),
        new THREE.Vector3(0, -0.142, 0.332),
      ],
      false,
      'centripetal',
      0.5
    );
    const headCenterPt = new THREE.Vector3();

    const headMesh = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.055, -0.075),
        new THREE.Vector3(0, 0.038, 0.015),
        new THREE.Vector3(0, 0.002, 0.105),
        new THREE.Vector3(0, -0.056, 0.205),
        new THREE.Vector3(0, -0.116, 0.295),
        new THREE.Vector3(0, -0.142, 0.332),
      ],
      [0.068, 0.088, 0.073, 0.052, 0.044, 0.037],
      44,
      52,
      {
        aspectFn: (t) => [0.65 - t * 0.07, 1.08 - t * 0.08],
        deformVertex: (p, t) => {
          // Quijada (ganache) definida y elegante bajo los carrillos
          if (t > 0.10 && t < 0.42) {
            const jowlEnv = Math.exp(-Math.pow((t - 0.24) / 0.12, 2));
            if (p.y < 0.014) {
              const lowerFactor = THREE.MathUtils.clamp((0.014 - p.y) / 0.075, 0, 1);
              p.x *= 1 + jowlEnv * lowerFactor * 0.14;
              p.y -= jowlEnv * lowerFactor * 0.018;
            }
          }

          // Cuencas oculares hundidas + arco superciliar limpio alrededor de (±0.041, 0.022, 0.068)
          const absX = Math.abs(p.x);
          if (absX > 0.016 && t > 0.18 && t < 0.48) {
            const sgnX = Math.sign(p.x);
            const dyEye = p.y - 0.022;
            const dzEye = p.z - 0.068;
            const dEye = Math.hypot(dyEye * 1.15, dzEye);
            const socket = Math.exp(-Math.pow(dEye / 0.021, 2));
            p.x -= sgnX * socket * 0.012;

            const dyBrow = p.y - 0.048;
            const dzBrow = p.z - 0.071;
            const dBrow = Math.hypot(dyBrow * 1.45, dzBrow * 0.92);
            const brow = Math.exp(-Math.pow(dBrow / 0.020, 2));
            p.x += sgnX * brow * 0.013;
            p.y += brow * 0.008;
          }

          // Puente nasal estilizado (estrecho hacia la caña de la cara)
          if (t > 0.22 && t < 0.78 && p.y > -0.02) {
            p.x *= 0.92;
          }

          // Suave ensanchamiento en ollares
          if (t > 0.80) {
            const muz = THREE.MathUtils.smoothstep(t, 0.80, 0.95);
            p.x *= 1 + muz * 0.14;
          }
        },
        colorFn: (t, _angle, pos) => {
          headSpine.getPointAt(t, headCenterPt);
          const isDorsal = pos.y > headCenterPt.y + 0.010;
          const darkMuzzle = THREE.MathUtils.smoothstep(t, 0.66, 0.90);
          const dorsalLight =
            t < 0.62 && isDorsal
              ? THREE.MathUtils.clamp((pos.y - headCenterPt.y) / 0.06, 0, 1) * 0.5
              : 0;

          tmp.copy(coatBayo).lerp(coatGold, dorsalLight);

          // Lucero blanco (estrella en la frente + cordón fino sobre el puente nasal)
          if (isDorsal && t > 0.14 && t < 0.66) {
            const starBell = Math.exp(-Math.pow((t - 0.26) / 0.085, 2));
            const stripeBell = t > 0.26 ? Math.exp(-Math.pow((t - 0.45) / 0.16, 2)) : 0;
            const blazeHalfW = Math.max(starBell * 0.019, stripeBell * 0.0075);
            if (blazeHalfW > 0.002 && Math.abs(pos.x) < blazeHalfW * 1.35) {
              const feather = 1 - THREE.MathUtils.smoothstep(Math.abs(pos.x), blazeHalfW * 0.55, blazeHalfW * 1.35);
              const tEdge =
                THREE.MathUtils.smoothstep(t, 0.14, 0.21) *
                (1 - THREE.MathUtils.smoothstep(t, 0.56, 0.66));
              tmp.lerp(ivoryWhite, feather * tEdge);
            }
          }

          return tmp.lerp(muzzleCharcoal, darkMuzzle);
        },
      }
    );

    const lowerLip = createSculptedLathe(
      [
        [0.0, -0.020],
        [0.021, -0.012],
        [0.026, 0.003],
        [0.018, 0.014],
        [0.0, 0.018],
      ],
      24,
      (p) => {
        p.x *= 0.84;
        p.z *= 1.04;
      }
    );

    const nostrilRim = createTaperedLimb(
      [
        new THREE.Vector3(0.011, 0.011, 0.0),
        new THREE.Vector3(0.018, 0.002, 0.006),
        new THREE.Vector3(0.012, -0.008, 0.002),
      ],
      [0.0044, 0.0056, 0.0038],
      10,
      10
    );

    // 4. Patas articuladas en 2 segmentos (Muslo/Antebrazo + Caña/Menudillo Calzado) + Casco en y = 0
    const frontUpperLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.045, -0.005),
        new THREE.Vector3(0, -0.11, 0.006),
        new THREE.Vector3(0, -0.24, 0.016),
        new THREE.Vector3(0, -0.37, 0.018), // rodilla (carpo)
      ],
      [0.096, 0.072, 0.052, 0.036],
      24,
      24,
      {
        aspectFn: () => [0.82, 1.08],
        colorFn: (t) => tmp.copy(coatBayo).lerp(blackPoint, THREE.MathUtils.smoothstep(t, 0.70, 0.96)),
      }
    );

    const frontLowerLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.018, 0.0),   // nace dentro del carpo para cero grietas al flexionar
        new THREE.Vector3(0, -0.14, 0.002), // caña esbelta
        new THREE.Vector3(0, -0.245, 0.004),// menudillo
        new THREE.Vector3(0, -0.295, 0.022),// cuartilla inclinada hacia el casco
      ],
      [0.034, 0.022, 0.029, 0.024],
      22,
      26,
      {
        aspectFn: () => [0.80, 1.06],
        colorFn: (t) => {
          // Cabo negro bajo la rodilla -> Pata calzada blanco marfil sobre caña, menudillo y cuartilla
          const sockT = THREE.MathUtils.smoothstep(t, 0.18, 0.29);
          return tmp.copy(blackPoint).lerp(ivoryWhite, sockT);
        },
      }
    );

    const hindUpperLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.045, 0.0),
        new THREE.Vector3(0, -0.12, 0.036), // muslo ancho
        new THREE.Vector3(0, -0.24, 0.046), // babilla
        new THREE.Vector3(0, -0.37, -0.052),// corvejón angular
      ],
      [0.124, 0.098, 0.068, 0.042],
      24,
      26,
      {
        aspectFn: (t) => [0.84, 1.16 - t * 0.12],
        colorFn: (t) => tmp.copy(coatBayo).lerp(blackPoint, THREE.MathUtils.smoothstep(t, 0.72, 0.96)),
      }
    );

    const hindLowerLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.018, 0.0),    // nace dentro del corvejón
        new THREE.Vector3(0, -0.14, 0.032),  // caña trasera esbelta
        new THREE.Vector3(0, -0.245, 0.040), // menudillo
        new THREE.Vector3(0, -0.295, 0.056), // cuartilla
      ],
      [0.038, 0.023, 0.029, 0.024],
      22,
      26,
      {
        aspectFn: () => [0.80, 1.06],
        colorFn: (t) => {
          const sockT = THREE.MathUtils.smoothstep(t, 0.20, 0.31);
          return tmp.copy(blackPoint).lerp(ivoryWhite, sockT);
        },
      }
    );

    const fetlockTuft = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.01, 0.0),
        new THREE.Vector3(0, -0.022, -0.015),
        new THREE.Vector3(0, -0.048, -0.022),
      ],
      [0.012, 0.009, 0.002],
      8,
      8,
      { endBulge: 0.12 }
    );

    const hoof = createEquineHoofGeometry();

    // Orejas equinas atentas con puntas carbón
    const ear: OrganicEarPair = createOrganicEar({
      length: 0.140,
      width: 0.056,
      thickness: 0.015,
      curveBack: 0.012,
      cupDepth: 0.018,
      tipSharpness: 0.52,
      colorFn: (v) =>
        tmp
          .copy(coatBayo)
          .lerp(coatGold, (1 - v) * 0.25)
          .lerp(blackPoint, THREE.MathUtils.smoothstep(v, 0.62, 0.95)),
    });

    // 5. Crin fluida multi-capa (cresta base + 14 mechones de cinta orgánica en negro carbón)
    const maneCrest = createManeRibbonGeometry(
      [
        new THREE.Vector3(-0.008, 0.435, 0.10),
        new THREE.Vector3(-0.016, 0.30, 0.035),
        new THREE.Vector3(-0.018, 0.16, -0.045),
        new THREE.Vector3(-0.014, 0.04, -0.125),
      ],
      [0.026, 0.034, 0.032, 0.014],
      [0.014, 0.016, 0.014, 0.007],
      22,
      new THREE.Vector3(-1, 0.2, -0.1)
    );

    const maneStrands = Array.from({ length: 14 }, (_, idx) => {
      const u = idx / 13;
      const layer = idx % 2;
      const startY = 0.435 - u * 0.34;
      const startZ = 0.105 - u * 0.23;
      const neckHalfW = 0.036 + u * 0.046;
      const outBias = layer * 0.014;
      const wave = Math.sin(idx * 1.45) * 0.012;
      const drop = 0.20 + Math.sin(u * Math.PI) * 0.12;
      const backSweep = -0.025 - u * 0.045;

      return createManeRibbonGeometry(
        [
          new THREE.Vector3(-0.004, startY, startZ),
          new THREE.Vector3(
            -(neckHalfW + 0.016 + outBias) + wave * 0.35,
            startY - drop * 0.32,
            startZ + backSweep * 0.32
          ),
          new THREE.Vector3(
            -(neckHalfW + 0.028 + outBias) - wave * 0.45,
            startY - drop * 0.68,
            startZ + backSweep * 0.68
          ),
          new THREE.Vector3(
            -(neckHalfW + 0.020 + outBias * 0.5) + wave * 0.35,
            startY - drop,
            startZ + backSweep
          ),
        ],
        [0.026, 0.034, 0.024, 0.0025],
        [0.009, 0.010, 0.007, 0.0018],
        20,
        new THREE.Vector3(-1, 0.15, -0.15)
      );
    });

    // Flequillo (tupé) peinado suavemente sobre la frente sin hundirse ni tapar el lucero blanco
    const forelockStrands = [
      createManeRibbonGeometry(
        [
          new THREE.Vector3(-0.004, 0.116, -0.030),
          new THREE.Vector3(-0.026, 0.122, 0.032),
          new THREE.Vector3(-0.042, 0.072, 0.088),
          new THREE.Vector3(-0.046, 0.018, 0.118),
        ],
        [0.018, 0.022, 0.015, 0.002],
        [0.007, 0.007, 0.005, 0.0015],
        16,
        new THREE.Vector3(-0.45, 0.72, 0.52)
      ),
      createManeRibbonGeometry(
        [
          new THREE.Vector3(-0.012, 0.112, -0.026),
          new THREE.Vector3(-0.038, 0.106, 0.026),
          new THREE.Vector3(-0.052, 0.042, 0.074),
        ],
        [0.016, 0.018, 0.002],
        [0.006, 0.006, 0.0015],
        14,
        new THREE.Vector3(-0.68, 0.55, 0.48)
      ),
      createManeRibbonGeometry(
        [
          new THREE.Vector3(0.008, 0.114, -0.028),
          new THREE.Vector3(0.024, 0.114, 0.032),
          new THREE.Vector3(0.034, 0.064, 0.082),
        ],
        [0.014, 0.015, 0.002],
        [0.006, 0.005, 0.0015],
        14,
        new THREE.Vector3(0.52, 0.68, 0.50)
      ),
    ];

    // 6. Cola fluida de crin larga (maslo esculpido + mechones en cinta orgánica, nunca tubos rígidos)
    const tailUpperStrands = Array.from({ length: 8 }, (_, idx) => {
      const a = (idx / 8) * Math.PI * 2;
      const sx = Math.cos(a) * 0.018;
      const sz = Math.sin(a) * 0.015;
      return createManeRibbonGeometry(
        [
          new THREE.Vector3(sx * 0.35, 0.01, 0.0),
          new THREE.Vector3(sx * 0.95, -0.055, -0.07 + sz * 0.45),
          new THREE.Vector3(sx * 1.15, -0.15, -0.11 + sz * 0.8),
        ],
        [0.026, 0.032, 0.028],
        [0.010, 0.011, 0.009],
        14,
        new THREE.Vector3(Math.cos(a) * 0.7, 0.25, -0.65)
      );
    });

    const tailMidStrands = Array.from({ length: 10 }, (_, idx) => {
      const a = (idx / 10) * Math.PI * 2 + 0.18;
      const sx = Math.cos(a) * 0.028;
      const sz = Math.sin(a) * 0.022;
      return createManeRibbonGeometry(
        [
          new THREE.Vector3(sx * 0.72, 0.02, 0.0),
          new THREE.Vector3(sx * 1.18, -0.11, -0.022 + sz * 0.6),
          new THREE.Vector3(sx * 1.05, -0.24, -0.025 + sz * 0.9),
        ],
        [0.026, 0.030, 0.022],
        [0.009, 0.010, 0.007],
        14,
        new THREE.Vector3(Math.cos(a), 0.15, Math.sin(a))
      );
    });

    const tailTipStrands = Array.from({ length: 10 }, (_, idx) => {
      const a = (idx / 10) * Math.PI * 2 + 0.38;
      const sx = Math.cos(a) * 0.026;
      const sz = Math.sin(a) * 0.022;
      const len = 0.24 + (idx % 3) * 0.035;
      return createManeRibbonGeometry(
        [
          new THREE.Vector3(sx * 0.85, 0.02, 0.0),
          new THREE.Vector3(sx * 1.05, -len * 0.5, 0.012 + sz * 0.75),
          new THREE.Vector3(sx * 0.55, -len, 0.028 + sz),
        ],
        [0.022, 0.018, 0.0025],
        [0.007, 0.005, 0.0018],
        14,
        new THREE.Vector3(Math.cos(a), 0.1, Math.sin(a))
      );
    });

    return {
      torso,
      pectoral,
      neck,
      headMesh,
      lowerLip,
      nostrilRim,
      frontUpperLeg,
      frontLowerLeg,
      hindUpperLeg,
      hindLowerLeg,
      fetlockTuft,
      hoof,
      ear,
      maneCrest,
      maneStrands,
      forelockStrands,
      tailUpperStrands,
      tailMidStrands,
      tailTipStrands,
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.torso.dispose();
      geo.pectoral.dispose();
      geo.neck.dispose();
      geo.headMesh.dispose();
      geo.lowerLip.dispose();
      geo.nostrilRim.dispose();
      geo.frontUpperLeg.dispose();
      geo.frontLowerLeg.dispose();
      geo.hindUpperLeg.dispose();
      geo.hindLowerLeg.dispose();
      geo.fetlockTuft.dispose();
      geo.hoof.dispose();
      geo.ear.outer.dispose();
      geo.ear.inner.dispose();
      geo.maneCrest.dispose();
      geo.maneStrands.forEach((g) => g.dispose());
      geo.forelockStrands.forEach((g) => g.dispose());
      geo.tailUpperStrands.forEach((g) => g.dispose());
      geo.tailMidStrands.forEach((g) => g.dispose());
      geo.tailTipStrands.forEach((g) => g.dispose());
    };
  }, [geo]);

  const hindLegs = [
    { side: -1 as const, refLeg: rig.hindLegR, refHock: rig.hindHockR, x: -0.100, z: -0.245 },
    { side: 1 as const, refLeg: rig.hindLegL, refHock: rig.hindHockL, x: 0.100, z: -0.245 },
  ];

  const frontLegs = [
    { side: -1 as const, refLeg: rig.frontLegR, refKnee: rig.frontKneeR, x: -0.094 },
    { side: 1 as const, refLeg: rig.frontLegL, refKnee: rig.frontKneeL, x: 0.094 },
  ];

  return (
    <group
      ref={rig.root}
      position={[0, 0, 0]}
      rotation={[0, 0.56, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTapPet();
      }}
    >
      {/* Patas traseras articuladas (muslo -> corvejón -> caña calzada -> casco en y = 0) */}
      {hindLegs.map((leg, idx) => (
        <group
          key={`hhind-${idx}`}
          ref={leg.refLeg}
          position={[leg.x, 0.72, leg.z]}
        >
          <mesh geometry={geo.hindUpperLeg} castShadow>
            <meshPhysicalMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              normalScale={_normalScaleCoat}
              roughnessMap={furTex.roughnessMap}
              roughness={0.68}
              metalness={0.0}
              sheen={0.42}
              sheenRoughness={0.6}
              sheenColor="#F3C88B"
            />
          </mesh>
          <group ref={leg.refHock} position={[0, -0.37, -0.052]}>
            <mesh geometry={geo.hindLowerLeg} castShadow>
              <meshPhysicalMaterial
                vertexColors
                map={furTex.map}
                normalMap={furTex.normalMap}
                normalScale={_normalScaleCoat}
                roughnessMap={furTex.roughnessMap}
                roughness={0.68}
                metalness={0.0}
                sheen={0.40}
                sheenRoughness={0.62}
                sheenColor="#F6EFE2"
              />
            </mesh>
            <mesh
              geometry={geo.fetlockTuft}
              position={[0, -0.245, 0.038]}
              castShadow
            >
              <meshStandardMaterial
                color="#ECE6DA"
                map={furTex.map}
                normalMap={furTex.normalMap}
                normalScale={_normalScaleCoat}
                roughness={0.78}
                metalness={0.0}
              />
            </mesh>
            <mesh geometry={geo.hoof} position={[0, -0.35, 0.058]} castShadow>
              <meshPhysicalMaterial
                map={hoofTex.map}
                normalMap={hoofTex.normalMap}
                normalScale={_normalScaleHoof}
                roughnessMap={hoofTex.roughnessMap}
                roughness={0.48}
                metalness={0.0}
                clearcoat={0.30}
                clearcoatRoughness={0.34}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Pivote de grupa/pelvis: eleva torso, cuello, cabeza y patas delanteras al encabritarse sin hundir las traseras */}
      <group ref={rig.pelvis} position={[0, 0.72, -0.245]}>
        {/* Cola fluida de crin en 3 eslabones articulados */}
        <group ref={rig.tailBase} position={[0, 0.07, -0.165]}>
          {geo.tailUpperStrands.map((strand, i) => (
            <mesh key={`htail-up-${i}`} geometry={strand} castShadow>
              <meshPhysicalMaterial
                map={maneTex.map}
                normalMap={maneTex.normalMap}
                normalScale={_normalScaleMane}
                roughnessMap={maneTex.roughnessMap}
                roughness={0.66}
                metalness={0.0}
                sheen={0.32}
                sheenRoughness={0.55}
                sheenColor="#4A423D"
              />
            </mesh>
          ))}
          <group ref={rig.tailMid} position={[0, -0.145, -0.11]}>
            {geo.tailMidStrands.map((strand, i) => (
              <mesh key={`htail-mid-${i}`} geometry={strand} castShadow>
                <meshPhysicalMaterial
                  map={maneTex.map}
                  normalMap={maneTex.normalMap}
                  normalScale={_normalScaleMane}
                  roughnessMap={maneTex.roughnessMap}
                  roughness={0.66}
                  metalness={0.0}
                  sheen={0.32}
                  sheenRoughness={0.55}
                  sheenColor="#4A423D"
                />
              </mesh>
            ))}
            <group ref={rig.tailTip} position={[0, -0.22, -0.015]}>
              {geo.tailTipStrands.map((strand, i) => (
                <mesh key={`htail-tip-${i}`} geometry={strand} castShadow>
                  <meshPhysicalMaterial
                    map={maneTex.map}
                    normalMap={maneTex.normalMap}
                    normalScale={_normalScaleMane}
                    roughnessMap={maneTex.roughnessMap}
                    roughness={0.68}
                    metalness={0.0}
                    sheen={0.28}
                    sheenRoughness={0.58}
                    sheenColor="#4A423D"
                  />
                </mesh>
              ))}
            </group>
          </group>
        </group>

        <group ref={rig.spine}>
          <group ref={rig.ribcage} position={[0, -0.04, 0.245]}>
            <mesh geometry={geo.torso} castShadow receiveShadow>
              <meshPhysicalMaterial
                vertexColors
                map={furTex.map}
                normalMap={furTex.normalMap}
                normalScale={_normalScaleCoat}
                roughnessMap={furTex.roughnessMap}
                roughness={0.68}
                metalness={0.0}
                sheen={0.42}
                sheenRoughness={0.6}
                sheenColor="#F3C88B"
              />
            </mesh>
          </group>

          {/* Patas delanteras articuladas (hombro -> rodilla/carpo -> caña calzada -> casco en y = 0) */}
          {frontLegs.map((leg, idx) => (
            <group
              key={`hfront-${idx}`}
              ref={leg.refLeg}
              position={[leg.x, 0.0, 0.505]}
            >
              <mesh geometry={geo.frontUpperLeg} castShadow>
                <meshPhysicalMaterial
                  vertexColors
                  map={furTex.map}
                  normalMap={furTex.normalMap}
                  normalScale={_normalScaleCoat}
                  roughnessMap={furTex.roughnessMap}
                  roughness={0.68}
                  metalness={0.0}
                  sheen={0.42}
                  sheenRoughness={0.6}
                  sheenColor="#F3C88B"
                />
              </mesh>
              <group ref={leg.refKnee} position={[0, -0.37, 0.018]}>
                <mesh geometry={geo.frontLowerLeg} castShadow>
                  <meshPhysicalMaterial
                    vertexColors
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    normalScale={_normalScaleCoat}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.68}
                    metalness={0.0}
                    sheen={0.40}
                    sheenRoughness={0.62}
                    sheenColor="#F6EFE2"
                  />
                </mesh>
                <mesh
                  geometry={geo.fetlockTuft}
                  position={[0, -0.245, 0.002]}
                  castShadow
                >
                  <meshStandardMaterial
                    color="#ECE6DA"
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    normalScale={_normalScaleCoat}
                    roughness={0.78}
                    metalness={0.0}
                  />
                </mesh>
                <mesh geometry={geo.hoof} position={[0, -0.35, 0.024]} castShadow>
                  <meshPhysicalMaterial
                    map={hoofTex.map}
                    normalMap={hoofTex.normalMap}
                    normalScale={_normalScaleHoof}
                    roughnessMap={hoofTex.roughnessMap}
                    roughness={0.48}
                    metalness={0.0}
                    clearcoat={0.30}
                    clearcoatRoughness={0.34}
                  />
                </mesh>
              </group>
            </group>
          ))}

          <group ref={rig.chest} position={[0, 0.01, 0.505]}>
            {/* Pectorales integrados al frente del pecho */}
            {([-1, 1] as const).map((side) => (
              <mesh
                key={`pec-${side}`}
                geometry={geo.pectoral}
                position={[side * 0.056, -0.068, 0.072]}
                rotation={[0.32, side * -0.18, side * 0.14]}
                castShadow
              >
                <meshPhysicalMaterial
                  vertexColors
                  map={furTex.map}
                  normalMap={furTex.normalMap}
                  normalScale={_normalScaleCoat}
                  roughnessMap={furTex.roughnessMap}
                  roughness={0.68}
                  metalness={0.0}
                  sheen={0.42}
                  sheenRoughness={0.6}
                  sheenColor="#F3C88B"
                />
              </mesh>
            ))}

            <group ref={rig.neck} position={[0, 0.01, 0.02]}>
              <mesh geometry={geo.neck} castShadow>
                <meshPhysicalMaterial
                  vertexColors
                  map={furTex.map}
                  normalMap={furTex.normalMap}
                  normalScale={_normalScaleCoat}
                  roughnessMap={furTex.roughnessMap}
                  roughness={0.68}
                  metalness={0.0}
                  sheen={0.42}
                  sheenRoughness={0.6}
                  sheenColor="#F3C88B"
                />
              </mesh>
              {streakCount >= 2 && streakCount < 6 && (
                <StreakAccessory species="caballo" streakCount={streakCount} />
              )}

              {/* Crin multi-capa con cresta dorsal continua y mechones en cinta orgánica */}
              <group ref={rig.mane}>
                <mesh geometry={geo.maneCrest} castShadow>
                  <meshPhysicalMaterial
                    map={maneTex.map}
                    normalMap={maneTex.normalMap}
                    normalScale={_normalScaleMane}
                    roughnessMap={maneTex.roughnessMap}
                    roughness={0.66}
                    metalness={0.0}
                    sheen={0.32}
                    sheenRoughness={0.55}
                    sheenColor="#4A423D"
                  />
                </mesh>
                {geo.maneStrands.map((strand, i) => (
                  <mesh key={`mane-${i}`} geometry={strand} castShadow>
                    <meshPhysicalMaterial
                      map={maneTex.map}
                      normalMap={maneTex.normalMap}
                      normalScale={_normalScaleMane}
                      roughnessMap={maneTex.roughnessMap}
                      roughness={0.66}
                      metalness={0.0}
                      sheen={0.32}
                      sheenRoughness={0.55}
                      sheenColor="#4A423D"
                    />
                  </mesh>
                ))}
              </group>

              {/* Cabeza equina escultural erguida con lucero blanco y hocico aterciopelado */}
              <group
                ref={rig.head}
                position={[0, 0.43, 0.16]}
                rotation={[0.08, -0.14, 0]}
              >
                <mesh geometry={geo.headMesh} castShadow>
                  <meshPhysicalMaterial
                    vertexColors
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    normalScale={_normalScaleSkull}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.66}
                    metalness={0.0}
                    sheen={0.40}
                    sheenRoughness={0.60}
                    sheenColor="#F3C88B"
                  />
                </mesh>

                {/* Flequillo partido enmarcando el lucero blanco */}
                {geo.forelockStrands.map((strand, i) => (
                  <mesh key={`forelock-${i}`} geometry={strand} castShadow>
                    <meshPhysicalMaterial
                      map={maneTex.map}
                      normalMap={maneTex.normalMap}
                      normalScale={_normalScaleMane}
                      roughnessMap={maneTex.roughnessMap}
                      roughness={0.66}
                      metalness={0.0}
                      sheen={0.32}
                      sheenRoughness={0.55}
                      sheenColor="#4A423D"
                    />
                  </mesh>
                ))}

                {/* Ojos frontales expresivos con doble brillo especular */}
                <AttachPetEyes
                  species="caballo"
                  irisTex={irisTex}
                  furTex={furTex}
                  coatRoughness={0.68}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                  pupilLookL={rig.pupilLookL}
                  pupilLookR={rig.pupilLookR}
                />

                {streakCount >= 6 && <StreakAccessory species="caballo" streakCount={streakCount} />}

                {/* Labios y ollares móviles integrados al hocico */}
                <group ref={rig.muzzle}>
                  <mesh
                    geometry={geo.lowerLip}
                    position={[0, -0.152, 0.292]}
                    rotation={[0.38, 0, 0]}
                    castShadow
                  >
                    <meshPhysicalMaterial
                      map={noseTex.map}
                      normalMap={noseTex.normalMap}
                      normalScale={_normalScaleCoat}
                      roughnessMap={noseTex.roughnessMap}
                      roughness={0.76}
                      metalness={0.0}
                      sheen={0.48}
                      sheenRoughness={0.72}
                      sheenColor="#4A423E"
                    />
                  </mesh>

                  {([-1, 1] as const).map((side) => (
                    <group
                      key={`nostril-${side}`}
                      position={[side * 0.020, -0.114, 0.316]}
                      rotation={[0.14, side * 0.44, 0]}
                    >
                      <mesh geometry={geo.nostrilRim} scale={[side, 1, 1]}>
                        <meshPhysicalMaterial
                          map={noseTex.map}
                          normalMap={noseTex.normalMap}
                          normalScale={_normalScaleCoat}
                          roughness={0.72}
                          metalness={0.0}
                          sheen={0.38}
                          sheenColor="#3D3633"
                        />
                      </mesh>
                      <mesh
                        position={[side * 0.006, 0.002, 0.003]}
                        scale={[0.50, 1.08, 0.40]}
                      >
                        <sphereGeometry args={[0.010, 10, 10]} />
                        <meshStandardMaterial color="#0D0A09" roughness={0.50} />
                      </mesh>
                    </group>
                  ))}
                </group>

                {/* Orejas equinas atentas hacia adelante con puntas oscuras */}
                <group
                  ref={rig.earL}
                  position={[-0.036, 0.102, -0.022]}
                  rotation={[0.24, 0.20, 0.16]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshPhysicalMaterial
                      vertexColors
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      normalScale={_normalScaleCoat}
                      roughnessMap={furTex.roughnessMap}
                      roughness={0.70}
                      metalness={0.0}
                      sheen={0.35}
                      sheenColor="#F3C88B"
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#4D352B" roughness={0.76} />
                  </mesh>
                </group>
                <group
                  ref={rig.earR}
                  position={[0.036, 0.102, -0.022]}
                  rotation={[0.24, -0.20, -0.16]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshPhysicalMaterial
                      vertexColors
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      normalScale={_normalScaleCoat}
                      roughnessMap={furTex.roughnessMap}
                      roughness={0.70}
                      metalness={0.0}
                      sheen={0.35}
                      sheenColor="#F3C88B"
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#4D352B" roughness={0.76} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

// ============================================================================
// 2. GATO ATIGRADO CREMA / NARANJA Y BLANCO REALISTA
// ============================================================================
function GatoRig({
  rig,
  furTex,
  irisTex,
  noseTex,
  streakCount = 1,
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
  streakCount?: number;
  onTapPet: () => void;
}) {
  const geo = useMemo(() => {
    const tabby = new THREE.Color('#D4A67C');
    const tabbyDeep = new THREE.Color('#B57E52');
    const creamWhite = new THREE.Color('#F7F1E8');
    const tmp = new THREE.Color();

    // Cuerpo felino sentado flexible con pecho esponjoso y ancas redondeadas
    const torso = createSculptedLathe(
      [
        [0.0, 0.0],
        [0.195, 0.03],
        [0.225, 0.13],
        [0.19, 0.26],
        [0.155, 0.37],
        [0.125, 0.45],
        [0.0, 0.48],
      ],
      48,
      (p) => {
        // Silueta sentada ligeramente inclinada hacia adelante
        const v = p.y / 0.48;
        p.z += Math.sin(v * Math.PI) * 0.035;
        p.x *= 0.88;
      },
      (p) => {
        if (p.z > 0.08) return creamWhite.clone();
        if (p.z < -0.1) return tabbyDeep.clone();
        return tabby.clone();
      }
    );

    // Cráneo felino ancho en pómulos
    const skull = createSculptedLathe(
      [
        [0.0, -0.16],
        [0.155, -0.11],
        [0.188, -0.02],
        [0.172, 0.08],
        [0.125, 0.15],
        [0.0, 0.175],
      ],
      48,
      (p) => {
        // Pómulos anchos felinos y frente suave
        p.x *= 1.14;
        p.z *= 0.94;
        if (p.y < -0.02 && p.z > 0.04) {
          p.x *= 1.06;
        }
      }
    );

    // Almohadillas de bigotes (whisker pads) esculpidas
    const whiskerPad = createSculptedLathe(
      [
        [0.0, -0.042],
        [0.048, -0.028],
        [0.056, 0.0],
        [0.042, 0.028],
        [0.0, 0.038],
      ],
      28,
      (p) => {
        p.z *= 0.85;
      }
    );

    // Nariz triangular terracota rosada real (nunca un cono básico)
    const nose = createSculptedLathe(
      [
        [0.0, -0.022],
        [0.015, -0.01],
        [0.025, 0.008],
        [0.018, 0.016],
        [0.0, 0.018],
      ],
      28,
      (p) => {
        p.z *= 0.65;
        if (p.y > 0) {
          p.x *= 1.2;
        } else {
          p.x *= 0.65;
        }
      }
    );

    // Patas delanteras sentadas con transición suave a deditos blancos
    const frontLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.34, -0.02),
        new THREE.Vector3(0, 0.21, 0.008),
        new THREE.Vector3(0, 0.09, 0.016),
        new THREE.Vector3(0, 0.032, 0.038),
      ],
      [0.058, 0.044, 0.035, 0.044],
      20,
      22,
      {
        aspectFn: (t) => [0.95, 1.0 + t * 0.15],
        colorFn: (t) => tmp.copy(tabby).lerp(creamWhite, THREE.MathUtils.smoothstep(t, 0.55, 0.85)),
      }
    );

    // Patas traseras plegadas
    const hindLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.17, -0.05),
        new THREE.Vector3(0.015, 0.11, 0.03),
        new THREE.Vector3(0.01, 0.04, 0.11),
      ],
      [0.092, 0.062, 0.044],
      20,
      20,
      {
        aspectFn: () => [0.88, 1.05],
        colorFn: (t) => tmp.copy(tabby).lerp(creamWhite, THREE.MathUtils.smoothstep(t, 0.62, 0.9)),
      }
    );

    // Deditos esculpidos (3 por pata)
    const toe = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.018, -0.01),
        new THREE.Vector3(0, 0.014, 0.028),
      ],
      [0.016, 0.013],
      12,
      8
    );

    // 6 bigotes blancos finísimos por lado
    const whiskers = [-1, 0, 1].flatMap((rowIdx) =>
      [0, 1].map((layerIdx) => {
        const yOff = rowIdx * 0.011 + (layerIdx - 0.5) * 0.005;
        const zOff = layerIdx * 0.01 - 0.005;
        const spreadY = rowIdx * 0.022 - 0.012;
        return createTaperedLimb(
          [
            new THREE.Vector3(0.032, yOff, zOff),
            new THREE.Vector3(0.11, yOff + spreadY * 0.45, zOff - 0.015),
            new THREE.Vector3(0.195, yOff + spreadY - 0.015, zOff - 0.04),
          ],
          [0.0019, 0.0012, 0.0004],
          6,
          10
        );
      })
    );

    // Orejas triangulares puntiagudas con interior cóncavo
    const ear = createOrganicEar({
      length: 0.145,
      width: 0.115,
      thickness: 0.02,
      curveBack: 0.01,
      cupDepth: 0.024,
      tipSharpness: 0.55,
    });

    // Cola larga y esbelta en curva S con anillos atigrados
    const tail = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.0, 0.0),
        new THREE.Vector3(0.11, 0.02, -0.14),
        new THREE.Vector3(0.24, 0.11, -0.08),
        new THREE.Vector3(0.29, 0.24, 0.08),
        new THREE.Vector3(0.23, 0.35, 0.18),
      ],
      [0.044, 0.04, 0.035, 0.03, 0.022],
      18,
      30,
      {
        colorFn: (t) => tmp.copy(tabby).lerp(tabbyDeep, t * 0.4),
      }
    );

    return {
      torso,
      skull,
      whiskerPad,
      nose,
      frontLeg,
      hindLeg,
      toe,
      whiskers,
      ear,
      tail,
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.torso.dispose();
      geo.skull.dispose();
      geo.whiskerPad.dispose();
      geo.nose.dispose();
      geo.frontLeg.dispose();
      geo.hindLeg.dispose();
      geo.toe.dispose();
      geo.whiskers.forEach((g) => g.dispose());
      geo.ear.outer.dispose();
      geo.ear.inner.dispose();
      geo.tail.dispose();
    };
  }, [geo]);

  return (
    <group
      ref={rig.root}
      position={[0, 0, 0]}
      rotation={[0, -0.22, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTapPet();
      }}
    >
      {/* Patas delanteras con deditos blancos apoyados en y = 0 */}
      {([-1, 1] as const).map((side) => (
        <group key={`cfl-${side}`} position={[side * 0.088, 0, 0.155]}>
          <mesh geometry={geo.frontLeg} castShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.74}
            />
          </mesh>
          {[-0.015, 0, 0.015].map((tx, ti) => (
            <mesh
              key={ti}
              geometry={geo.toe}
              position={[tx, 0.005, 0.042]}
              castShadow
            >
              <meshStandardMaterial color="#FAF4EC" roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Patas traseras plegadas con deditos blancos */}
      {([-1, 1] as const).map((side) => (
        <group key={`cbl-${side}`} position={[side * 0.145, 0, -0.02]}>
          <mesh geometry={geo.hindLeg} castShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.74}
            />
          </mesh>
          {[-0.014, 0, 0.014].map((tx, ti) => (
            <mesh
              key={ti}
              geometry={geo.toe}
              position={[side * 0.01 + tx, 0.005, 0.115]}
              castShadow
            >
              <meshStandardMaterial color="#FAF4EC" roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Pelvis -> Espina -> Pecho -> Cuello -> Cabeza */}
      <group ref={rig.pelvis} position={[0, 0.01, -0.01]}>
        <group ref={rig.spine}>
          <mesh geometry={geo.torso} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.74}
            />
          </mesh>

          <group ref={rig.chest} position={[0, 0.34, 0.05]}>
            <group ref={rig.neck} position={[0, 0.11, 0.01]}>
              {streakCount >= 2 && streakCount < 6 && (
                <StreakAccessory species="gato" streakCount={streakCount} />
              )}
              <group ref={rig.head} position={[0, 0.11, 0.03]}>
                <mesh geometry={geo.skull} castShadow>
                  <meshStandardMaterial
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.7}
                  />
                </mesh>

                {/* Ojos almendrados frontales con doble brillo especular */}
                <AttachPetEyes
                  species="gato"
                  irisTex={irisTex}
                  furTex={furTex}
                  coatRoughness={0.7}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                  pupilLookL={rig.pupilLookL}
                  pupilLookR={rig.pupilLookR}
                />
                {streakCount >= 6 && <StreakAccessory species="gato" streakCount={streakCount} />}

                {/* Hocico corto, almohadillas de bigotes, nariz terracota y 6 bigotes/lado */}
                <group ref={rig.muzzle} position={[0, -0.04, 0.15]}>
                  {([-1, 1] as const).map((side) => (
                    <mesh
                      key={`wpad-${side}`}
                      geometry={geo.whiskerPad}
                      position={[side * 0.036, -0.01, 0.01]}
                    >
                      <meshStandardMaterial
                        color="#F7EFE5"
                        normalMap={furTex.normalMap}
                        roughness={0.76}
                      />
                    </mesh>
                  ))}

                  {/* Mentón delicado */}
                  <mesh position={[0, -0.04, 0.01]} scale={[0.9, 0.72, 0.8]}>
                    <sphereGeometry args={[0.04, 14, 14]} />
                    <meshStandardMaterial color="#FAF4EC" roughness={0.78} />
                  </mesh>

                  {/* Nariz triangular rosada terracota húmeda */}
                  <mesh geometry={geo.nose} position={[0, 0.012, 0.042]}>
                    <meshPhysicalMaterial
                      map={noseTex.map}
                      normalMap={noseTex.normalMap}
                      roughnessMap={noseTex.roughnessMap}
                      roughness={0.18}
                      clearcoat={0.85}
                      clearcoatRoughness={0.08}
                    />
                  </mesh>

                  {/* 6 bigotes blancos finísimos por lado */}
                  {([-1, 1] as const).map((side) => (
                    <group key={`wside-${side}`} scale={[side, 1, 1]}>
                      {geo.whiskers.map((wGeo, wi) => (
                        <mesh key={`wh-${wi}`} geometry={wGeo}>
                          <meshStandardMaterial color="#FDFCF9" roughness={0.32} />
                        </mesh>
                      ))}
                    </group>
                  ))}
                </group>

                {/* Orejas triangulares puntiagudas */}
                <group
                  ref={rig.earL}
                  position={[-0.125, 0.125, -0.005]}
                  rotation={[0.08, 0.22, 0.24]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.72}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#F2B9BE" roughness={0.62} />
                  </mesh>
                </group>
                <group
                  ref={rig.earR}
                  position={[0.125, 0.125, -0.005]}
                  rotation={[0.08, -0.22, -0.24]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.72}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#F2B9BE" roughness={0.62} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>

        {/* Cola larga en curva S */}
        <group ref={rig.tailBase} position={[0, 0.06, -0.17]}>
          <group ref={rig.tailMid}>
            <group ref={rig.tailTip}>
              <mesh geometry={geo.tail} castShadow>
                <meshStandardMaterial
                  vertexColors
                  map={furTex.map}
                  normalMap={furTex.normalMap}
                  roughnessMap={furTex.roughnessMap}
                  roughness={0.72}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

// ============================================================================
// 3. PERRO CACHORRO GOLDEN RETRIEVER REALISTA SENTADO
// ============================================================================
function PerroRig({
  rig,
  furTex,
  irisTex,
  noseTex,
  collarTex,
  medallionTex,
  streakCount = 1,
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
  collarTex: PBRTextureSet;
  medallionTex: MedallionTextureSet;
  streakCount?: number;
  onTapPet: () => void;
}) {
  const geo = useMemo(() => {
    const honey = new THREE.Color('#D5AA6B');
    const honeyDeep = new THREE.Color('#BA8848');
    const cream = new THREE.Color('#EFE0C2');
    const tmp = new THREE.Color();

    // Torso sentado erguido con pecho ancho y transición a pelaje crema
    const torso = createSculptedLathe(
      [
        [0.0, 0.0],
        [0.235, 0.04],
        [0.275, 0.16],
        [0.245, 0.3],
        [0.205, 0.42],
        [0.155, 0.5],
        [0.0, 0.53],
      ],
      48,
      (p) => {
        const v = p.y / 0.53;
        p.x *= 0.92;
        if (p.z > 0) {
          p.z += Math.exp(-Math.pow((v - 0.62) / 0.28, 2)) * 0.045;
        }
      },
      (p) => {
        if (p.z > 0.09) return cream.clone();
        if (p.z < -0.1) return honeyDeep.clone();
        return honey.clone();
      }
    );

    // Cráneo canino amable con stop frontal marcado
    const skull = createSculptedLathe(
      [
        [0.0, -0.18],
        [0.165, -0.13],
        [0.2, -0.02],
        [0.185, 0.09],
        [0.135, 0.17],
        [0.0, 0.2],
      ],
      48,
      (p) => {
        p.x *= 1.04;
        if (p.y > 0.03 && p.z > 0.04) {
          // Ligera depresión frontal / cejas suaves
          p.z += 0.015;
        }
      }
    );

    // Hocico canino proporcionado con puente suave
    const muzzleMesh = createTaperedLimb(
      [
        new THREE.Vector3(0, -0.025, 0.0),
        new THREE.Vector3(0, -0.038, 0.085),
        new THREE.Vector3(0, -0.048, 0.155),
      ],
      [0.096, 0.078, 0.058],
      24,
      18,
      {
        aspectFn: () => [1.14, 0.88],
        colorFn: (t) => tmp.copy(honey).lerp(cream, 0.4 + t * 0.45),
      }
    );

    // Cejas expresivas suaves
    const brow = createTaperedLimb(
      [
        new THREE.Vector3(-0.026, 0.0, 0.0),
        new THREE.Vector3(0.0, 0.008, 0.012),
        new THREE.Vector3(0.026, -0.004, 0.0),
      ],
      [0.013, 0.018, 0.012],
      10,
      10
    );

    // Trufa negra húmeda esculpida
    const nose = createSculptedLathe(
      [
        [0.0, -0.026],
        [0.028, -0.018],
        [0.038, 0.004],
        [0.028, 0.022],
        [0.0, 0.026],
      ],
      32,
      (p) => {
        p.x *= 1.24;
        p.z *= 0.82;
        if (p.y < 0) p.x *= 0.8;
      }
    );

    // Lengüita anatómica
    const tongue = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.02, 0.0),
        new THREE.Vector3(0, -0.012, 0.025),
        new THREE.Vector3(0, -0.042, 0.034),
      ],
      [0.026, 0.028, 0.018],
      14,
      14,
      { aspectFn: () => [1.1, 0.42] }
    );

    // Patas delanteras robustas
    const frontLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.36, -0.02),
        new THREE.Vector3(0, 0.22, 0.005),
        new THREE.Vector3(0, 0.1, 0.012),
        new THREE.Vector3(0, 0.035, 0.036),
      ],
      [0.072, 0.056, 0.046, 0.056],
      22,
      24,
      {
        colorFn: (t) => tmp.copy(honey).lerp(cream, THREE.MathUtils.smoothstep(t, 0.5, 0.9) * 0.7),
      }
    );

    // Patas traseras sentadas
    const hindLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.21, -0.06),
        new THREE.Vector3(0.02, 0.13, 0.04),
        new THREE.Vector3(0.015, 0.04, 0.14),
      ],
      [0.115, 0.078, 0.054],
      22,
      22,
      {
        aspectFn: () => [0.85, 1.05],
        colorFn: (t) => tmp.copy(honey).lerp(cream, THREE.MathUtils.smoothstep(t, 0.6, 0.95) * 0.65),
      }
    );

    const toe = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.02, -0.012),
        new THREE.Vector3(0, 0.016, 0.032),
      ],
      [0.02, 0.016],
      12,
      8
    );

    // Orejas triangulares caídas y suaves
    const ear = createOrganicEar({
      length: 0.21,
      width: 0.145,
      thickness: 0.024,
      curveBack: 0.015,
      cupDepth: 0.02,
      tipSharpness: 0.4,
      droop: 0.022,
    });

    // Cola peluda alegre
    const tail = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.0, 0.0),
        new THREE.Vector3(0, 0.06, -0.14),
        new THREE.Vector3(0, 0.21, -0.23),
        new THREE.Vector3(0, 0.35, -0.17),
      ],
      [0.052, 0.05, 0.042, 0.022],
      18,
      22,
      {
        colorFn: (t) => tmp.copy(honey).lerp(cream, t * 0.45),
      }
    );

    return {
      torso,
      skull,
      muzzleMesh,
      brow,
      nose,
      tongue,
      frontLeg,
      hindLeg,
      toe,
      ear,
      tail,
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.torso.dispose();
      geo.skull.dispose();
      geo.muzzleMesh.dispose();
      geo.brow.dispose();
      geo.nose.dispose();
      geo.tongue.dispose();
      geo.frontLeg.dispose();
      geo.hindLeg.dispose();
      geo.toe.dispose();
      geo.ear.outer.dispose();
      geo.ear.inner.dispose();
      geo.tail.dispose();
    };
  }, [geo]);

  return (
    <group
      ref={rig.root}
      position={[0, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTapPet();
      }}
    >
      {/* Patas delanteras robustas con deditos marcados sobre y = 0 */}
      {([-1, 1] as const).map((side) => (
        <group key={`dfl-${side}`} position={[side * 0.125, 0, 0.175]}>
          <mesh geometry={geo.frontLeg} castShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.76}
            />
          </mesh>
          {[-0.019, 0, 0.019].map((tx, ti) => (
            <mesh
              key={ti}
              geometry={geo.toe}
              position={[tx, 0.006, 0.044]}
              castShadow
            >
              <meshStandardMaterial color="#EBDCB8" roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Patas traseras sentadas con dedos marcados */}
      {([-1, 1] as const).map((side) => (
        <group key={`dbl-${side}`} position={[side * 0.2, 0, -0.02]}>
          <mesh geometry={geo.hindLeg} castShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.76}
            />
          </mesh>
          {[-0.018, 0, 0.018].map((tx, ti) => (
            <mesh
              key={ti}
              geometry={geo.toe}
              position={[side * 0.015 + tx, 0.006, 0.145]}
              castShadow
            >
              <meshStandardMaterial color="#EBDCB8" roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Pelvis -> Espina -> Pecho -> Cuello -> Cabeza */}
      <group ref={rig.pelvis} position={[0, 0.01, -0.02]}>
        <group ref={rig.spine}>
          <mesh geometry={geo.torso} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.76}
            />
          </mesh>

          <group ref={rig.chest} position={[0, 0.34, 0.05]}>
            {/* Pecho ancho con pelaje largo y claro (#EFE0C2) */}
            {/* Collar de cuero marrón texturizado con hebilla y medalla dorada W */}
            <group position={[0, 0.145, 0.015]}>
              <mesh rotation={[Math.PI / 2.15, 0, 0]} castShadow>
                <torusGeometry args={[0.165, 0.028, 14, 36]} />
                <meshStandardMaterial
                  map={collarTex.map}
                  normalMap={collarTex.normalMap}
                  roughnessMap={collarTex.roughnessMap}
                  roughness={0.5}
                />
              </mesh>
              {/* Hebilla dorada */}
              <mesh position={[0.115, 0.0, 0.12]} rotation={[0, 0.7, 0]}>
                <boxGeometry args={[0.044, 0.042, 0.022]} />
                <meshStandardMaterial
                  color="#C49A45"
                  metalness={0.88}
                  roughness={0.22}
                />
              </mesh>
              {/* Medalla W en relieve */}
              <mesh
                position={[0, -0.055, 0.175]}
                rotation={[Math.PI / 2.05, 0, 0]}
                castShadow
              >
                <cylinderGeometry args={[0.048, 0.048, 0.014, 28]} />
                <meshStandardMaterial
                  map={medallionTex.map}
                  normalMap={medallionTex.normalMap}
                  metalness={0.86}
                  roughness={0.22}
                />
              </mesh>
            </group>

            <group ref={rig.neck} position={[0, 0.14, 0.02]}>
              <group ref={rig.head} position={[0, 0.12, 0.03]}>
                <mesh geometry={geo.skull} castShadow>
                  <meshStandardMaterial
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.74}
                  />
                </mesh>

                {/* Cejas expresivas */}
                {([-1, 1] as const).map((side) => (
                  <mesh
                    key={`dbrow-${side}`}
                    geometry={geo.brow}
                    position={[side * 0.072, 0.082, 0.155]}
                    rotation={[0.2, side * 0.15, side * -0.18]}
                  >
                    <meshStandardMaterial color="#B8833D" roughness={0.74} />
                  </mesh>
                ))}

                {/* Ojos expresivos frontales con doble brillo especular */}
                <AttachPetEyes
                  species="perro"
                  irisTex={irisTex}
                  furTex={furTex}
                  coatRoughness={0.74}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                  pupilLookL={rig.pupilLookL}
                  pupilLookR={rig.pupilLookR}
                />
                {streakCount >= 6 && <StreakAccessory species="perro" streakCount={streakCount} />}

                {/* Hocico con trufa negra húmeda, fosas nasales y lengüita */}
                <group ref={rig.muzzle} position={[0, -0.028, 0.14]}>
                  <mesh geometry={geo.muzzleMesh} castShadow>
                    <meshStandardMaterial
                      vertexColors
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.72}
                    />
                  </mesh>

                  {/* Trufa negra húmeda granulada */}
                  <mesh geometry={geo.nose} position={[0, -0.015, 0.172]}>
                    <meshPhysicalMaterial
                      map={noseTex.map}
                      normalMap={noseTex.normalMap}
                      roughnessMap={noseTex.roughnessMap}
                      roughness={0.18}
                      clearcoat={0.85}
                      clearcoatRoughness={0.08}
                    />
                  </mesh>

                  {/* Fosas nasales esculpidas */}
                  {([-1, 1] as const).map((side) => (
                    <mesh
                      key={`dnos-${side}`}
                      position={[side * 0.018, -0.018, 0.192]}
                      rotation={[0.2, side * 0.35, 0]}
                    >
                      <sphereGeometry args={[0.0085, 8, 8]} />
                      <meshStandardMaterial color="#0A0908" roughness={0.3} />
                    </mesh>
                  ))}

                  {/* Lengüita feliz */}
                  <mesh
                    ref={rig.tongue}
                    geometry={geo.tongue}
                    position={[0.008, -0.072, 0.118]}
                    rotation={[0.35, 0, 0]}
                    visible={false}
                  >
                    <meshPhysicalMaterial
                      color="#E67990"
                      roughness={0.28}
                      clearcoat={0.65}
                    />
                  </mesh>
                </group>

                {/* Orejas triangulares caídas suaves */}
                <group
                  ref={rig.earL}
                  position={[-0.175, 0.055, -0.01]}
                  rotation={[0.08, -0.18, 0.28]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      color="#BD8744"
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.78}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#DFBA86" roughness={0.82} />
                  </mesh>
                </group>
                <group
                  ref={rig.earR}
                  position={[0.175, 0.055, -0.01]}
                  rotation={[0.08, 0.18, -0.28]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      color="#BD8744"
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.78}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#DFBA86" roughness={0.82} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>

        {/* Cola peluda detrás */}
        <group ref={rig.tailBase} position={[0, 0.09, -0.18]}>
          <group ref={rig.tailMid}>
            <group ref={rig.tailTip}>
              <mesh geometry={geo.tail} castShadow>
                <meshStandardMaterial
                  vertexColors
                  map={furTex.map}
                  normalMap={furTex.normalMap}
                  roughness={0.76}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

// ============================================================================
// 4. CONEJO EUROPEO BLANCO / CREMA REALISTA
// ============================================================================
function ConejoRig({
  rig,
  furTex,
  irisTex,
  noseTex,
  streakCount = 1,
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
  streakCount?: number;
  onTapPet: () => void;
}) {
  const geo = useMemo(() => {
    const ivory = new THREE.Color('#F6F2EA');
    const softCream = new THREE.Color('#E5DAC8');
    const tmp = new THREE.Color();

    // Cuerpo compacto de lagomorfo con espalda arqueada
    const torso = createSculptedLathe(
      [
        [0.0, 0.0],
        [0.23, 0.04],
        [0.265, 0.16],
        [0.215, 0.29],
        [0.155, 0.39],
        [0.0, 0.43],
      ],
      48,
      (p) => {
        const v = p.y / 0.43;
        p.x *= 0.88;
        // Espalda arqueada hacia atrás en zona lumbar
        if (p.z < 0) {
          p.z -= Math.sin(v * Math.PI) * 0.055;
        }
      },
      (p) => {
        const backTint = THREE.MathUtils.clamp(-p.z * 2.2, 0, 1);
        return tmp.copy(ivory).lerp(softCream, backTint * 0.65);
      }
    );

    // Cráneo lagomorfo con mejillas esponjosas y perfil nasal curvado
    const skull = createSculptedLathe(
      [
        [0.0, -0.15],
        [0.155, -0.1],
        [0.185, -0.01],
        [0.165, 0.08],
        [0.115, 0.14],
        [0.0, 0.165],
      ],
      48,
      (p) => {
        p.x *= 0.96;
        p.z *= 1.12;
        if (p.y < -0.01 && p.z > 0.02) {
          p.x *= 1.12;
        }
      }
    );

    // Papada suave bajo el mentón
    const dewlap = createSculptedLathe(
      [
        [0.0, -0.055],
        [0.095, -0.035],
        [0.115, 0.0],
        [0.085, 0.03],
        [0.0, 0.045],
      ],
      28,
      (p) => {
        p.z *= 0.75;
      }
    );

    // Nariz rosada con surco labial en Y
    const nose = createSculptedLathe(
      [
        [0.0, -0.022],
        [0.022, -0.012],
        [0.028, 0.006],
        [0.018, 0.018],
        [0.0, 0.022],
      ],
      24,
      (p) => {
        p.x *= 1.15;
        p.z *= 0.72;
      }
    );

    // Surco labial en Y (tallo + dos ramas)
    const philtrumStem = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.0, 0.0),
        new THREE.Vector3(0, -0.022, 0.004),
      ],
      [0.0032, 0.0028],
      8,
      6
    );
    const philtrumBranch = createTaperedLimb(
      [
        new THREE.Vector3(0, -0.022, 0.004),
        new THREE.Vector3(0.018, -0.034, -0.006),
      ],
      [0.0028, 0.002],
      8,
      6
    );

    // Patas delanteras cortas juntas
    const frontLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.24, -0.01),
        new THREE.Vector3(0, 0.13, 0.018),
        new THREE.Vector3(0, 0.03, 0.035),
      ],
      [0.045, 0.034, 0.032],
      18,
      16
    );

    // Patas traseras musculosas plegadas al costado
    const hindThigh = createSculptedLathe(
      [
        [0.0, -0.11],
        [0.085, -0.07],
        [0.105, 0.02],
        [0.078, 0.1],
        [0.0, 0.13],
      ],
      28,
      (p) => {
        p.x *= 0.74;
        p.z *= 1.18;
      }
    );

    const hindFoot = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.032, -0.04),
        new THREE.Vector3(0, 0.026, 0.055),
        new THREE.Vector3(0, 0.022, 0.14),
      ],
      [0.038, 0.042, 0.034],
      18,
      16,
      { aspectFn: () => [1.0, 0.65] }
    );

    // Orejas largas erguidas con curvatura orgánica e interior rosado translúcido
    const ear = createOrganicEar({
      length: 0.34,
      width: 0.105,
      thickness: 0.018,
      curveBack: 0.032,
      cupDepth: 0.024,
      tipSharpness: 0.28,
    });

    // Colita redonda muy esponjosa
    const fluffyTail = createSculptedLathe(
      [
        [0.0, -0.08],
        [0.068, -0.055],
        [0.092, 0.0],
        [0.074, 0.055],
        [0.0, 0.082],
      ],
      32,
      (p) => {
        const puff = Math.sin(p.x * 48) * Math.cos(p.y * 48) * 0.008;
        p.addScaledVector(p.clone().normalize(), puff);
      }
    );

    return {
      torso,
      skull,
      dewlap,
      nose,
      philtrumStem,
      philtrumBranch,
      frontLeg,
      hindThigh,
      hindFoot,
      ear,
      fluffyTail,
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.torso.dispose();
      geo.skull.dispose();
      geo.dewlap.dispose();
      geo.nose.dispose();
      geo.philtrumStem.dispose();
      geo.philtrumBranch.dispose();
      geo.frontLeg.dispose();
      geo.hindThigh.dispose();
      geo.hindFoot.dispose();
      geo.ear.outer.dispose();
      geo.ear.inner.dispose();
      geo.fluffyTail.dispose();
    };
  }, [geo]);

  return (
    <group
      ref={rig.root}
      position={[0, 0, 0]}
      rotation={[0, 0.08, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTapPet();
      }}
    >
      {/* Patas traseras musculosas plegadas */}
      {([-1, 1] as const).map((side) => (
        <group key={`rbl-${side}`} position={[side * 0.155, 0, 0.02]}>
          <mesh
            geometry={geo.hindThigh}
            position={[0, 0.105, -0.05]}
            rotation={[0.45, 0, side * -0.14]}
            castShadow
          >
            <meshStandardMaterial
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.82}
            />
          </mesh>
          <mesh geometry={geo.hindFoot} position={[side * 0.01, 0, 0.06]} castShadow>
            <meshStandardMaterial
              color="#FBF8F2"
              normalMap={furTex.normalMap}
              roughness={0.84}
            />
          </mesh>
        </group>
      ))}

      {/* Patitas delanteras cortas juntas */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`rfl-${side}`}
          geometry={geo.frontLeg}
          position={[side * 0.068, 0, 0.195]}
          castShadow
        >
          <meshStandardMaterial
            color="#FCFBF8"
            normalMap={furTex.normalMap}
            roughness={0.84}
          />
        </mesh>
      ))}

      <group ref={rig.pelvis} position={[0, 0.01, -0.02]}>
        <group ref={rig.spine}>
          <mesh geometry={geo.torso} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              roughnessMap={furTex.roughnessMap}
              roughness={0.82}
            />
          </mesh>

          <group ref={rig.chest} position={[0, 0.27, 0.05]}>
            <group ref={rig.neck} position={[0, 0.09, 0.02]}>
              {streakCount >= 2 && streakCount < 6 && (
                <StreakAccessory species="conejo" streakCount={streakCount} />
              )}
              <group ref={rig.head} position={[0, 0.11, 0.04]}>
                <mesh geometry={geo.skull} castShadow>
                  <meshStandardMaterial
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.8}
                  />
                </mesh>

                {/* Ojos frontales expresivos bien adelantados en el cráneo */}
                <AttachPetEyes
                  species="conejo"
                  irisTex={irisTex}
                  furTex={furTex}
                  coatRoughness={0.8}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                  pupilLookL={rig.pupilLookL}
                  pupilLookR={rig.pupilLookR}
                />
                {streakCount >= 6 && <StreakAccessory species="conejo" streakCount={streakCount} />}

                {/* Naricita rosada con surco labial en Y */}
                <group ref={rig.muzzle} position={[0, -0.02, 0.195]}>
                  <mesh geometry={geo.nose}>
                    <meshPhysicalMaterial
                      map={noseTex.map}
                      normalMap={noseTex.normalMap}
                      roughnessMap={noseTex.roughnessMap}
                      roughness={0.22}
                      clearcoat={0.78}
                    />
                  </mesh>
                  <mesh geometry={geo.philtrumStem} position={[0, -0.015, 0.005]}>
                    <meshStandardMaterial color="#B57582" roughness={0.6} />
                  </mesh>
                  {([-1, 1] as const).map((side) => (
                    <mesh
                      key={`ybranch-${side}`}
                      geometry={geo.philtrumBranch}
                      position={[0, -0.015, 0.005]}
                      scale={[side, 1, 1]}
                    >
                      <meshStandardMaterial color="#B57582" roughness={0.6} />
                    </mesh>
                  ))}
                </group>

                {/* Dos orejas largas erguidas con curvatura orgánica y rosado translúcido */}
                <group
                  ref={rig.earL}
                  position={[-0.072, 0.125, -0.025]}
                  rotation={[0.08, 0.25, 0.11]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.8}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshPhysicalMaterial
                      color="#F4B6C2"
                      roughness={0.55}
                      sheen={0.5}
                      sheenColor="#FFDDE4"
                    />
                  </mesh>
                </group>
                <group
                  ref={rig.earR}
                  position={[0.072, 0.125, 0.005]}
                  rotation={[0.16, -0.22, -0.14]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.8}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshPhysicalMaterial
                      color="#F4B6C2"
                      roughness={0.55}
                      sheen={0.5}
                      sheenColor="#FFDDE4"
                    />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>

        {/* Colita redonda esponjosa */}
        <group ref={rig.tailBase} position={[0, 0.1, -0.25]}>
          <group ref={rig.tailMid}>
            <group ref={rig.tailTip}>
              <mesh geometry={geo.fluffyTail} castShadow>
                <meshStandardMaterial
                  color="#FFFFFF"
                  normalMap={furTex.normalMap}
                  roughness={0.88}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

// ============================================================================
// ESCENA PRINCIPAL Y MÁQUINA DE ESTADOS DE ANIMACIÓN
// ============================================================================
/** Plato editorial 3D con dieta elevada por especie basada en getSpeciesDietLayout */
function PetBowlWithDiet({
  species,
  bowlGeometry,
  matGeometry,
  bowlRef,
  foodClusterRef,
  foodPieceRefs,
}: {
  species: PetSpecies;
  bowlGeometry: THREE.BufferGeometry;
  matGeometry: THREE.BufferGeometry;
  bowlRef: React.RefObject<THREE.Group | null>;
  foodClusterRef: React.RefObject<THREE.Group | null>;
  foodPieceRefs: React.MutableRefObject<Array<THREE.Object3D | null>>;
}) {
  const pieces = useMemo(() => getSpeciesDietLayout(species), [species]);

  return (
    <group>
      {/* Losa / tapete biselado bajo el plato (FLOOR_Y -> FLOOR_Y + MAT_HEIGHT) */}
      <mesh
        geometry={matGeometry}
        position={[BOWL_HOME_POS[0], FLOOR_Y, BOWL_HOME_POS[1]]}
        receiveShadow
      >
        <meshStandardMaterial color="#E6DDD0" roughness={0.84} />
      </mesh>

      <group
        ref={bowlRef}
        position={[BOWL_HOME_POS[0], FLOOR_Y + MAT_HEIGHT, BOWL_HOME_POS[1]]}
        visible
      >
        {/* Plato cerámico crema con borde dorado sutil */}
        <mesh geometry={bowlGeometry} castShadow receiveShadow>
          <meshStandardMaterial color="#FAF6EE" roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.142, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.222, 0.008, 8, 32]} />
          <meshStandardMaterial color="#C49A45" metalness={0.82} roughness={0.26} />
        </mesh>

        {/* Alimentos ricos claramente elevados sobre BOWL_INNER_FLOOR_Y (0.08) */}
        <group ref={foodClusterRef}>
          {pieces.map((p, pieceIdx) => {
            const setPieceRef = (el: THREE.Object3D | null) => {
              foodPieceRefs.current[pieceIdx] = el;
            };
            if (p.kind === 'hay') {
            const isBed = p.id === 'hay-bed';
            return (
              <mesh
                key={p.id}
                ref={setPieceRef}
                position={p.position}
                scale={isBed ? [1.18, 0.42, 1.18] : [1.35, 0.72, 0.88]}
                castShadow
              >
                <sphereGeometry args={[p.radius, 14, 10]} />
                <meshStandardMaterial color={p.color} roughness={0.84} />
              </mesh>
            );
          }

          if (p.kind === 'apple') {
            return (
              <mesh key={p.id} ref={setPieceRef} position={p.position} castShadow>
                <sphereGeometry args={[p.radius, 16, 14]} />
                <meshPhysicalMaterial
                  color={p.color}
                  roughness={0.22}
                  clearcoat={0.72}
                />
              </mesh>
            );
          }

          if (p.kind === 'bone') {
            return (
              <group key={p.id} ref={setPieceRef} position={p.position} rotation={[0.12, 0.55, 0.14]}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.015, 0.015, 0.12, 10]} />
                  <meshStandardMaterial color={p.color} roughness={0.55} />
                </mesh>
                {([-0.06, 0.06] as const).map((bx) =>
                  ([-0.013, 0.013] as const).map((bz, idx) => (
                    <mesh key={`${bx}-${idx}`} position={[bx, 0, bz]} castShadow>
                      <sphereGeometry args={[0.019, 10, 10]} />
                      <meshStandardMaterial color={p.color} roughness={0.55} />
                    </mesh>
                  ))
                )}
              </group>
            );
          }

          if (p.kind === 'fish') {
            return (
              <group key={p.id} ref={setPieceRef} position={p.position} rotation={[0.14, 0.38, 0]}>
                <mesh scale={[1.38, 0.48, 0.86]} castShadow>
                  <sphereGeometry args={[p.radius, 16, 12]} />
                  <meshPhysicalMaterial color={p.color} roughness={0.32} clearcoat={0.35} />
                </mesh>
                <mesh position={[0, p.radius * 0.28, 0]} scale={[1.1, 0.14, 0.38]}>
                  <boxGeometry args={[p.radius * 1.3, 0.02, 0.04]} />
                  <meshStandardMaterial color="#FBEAE3" roughness={0.45} />
                </mesh>
              </group>
            );
          }

          if (p.kind === 'carrot') {
            return (
              <mesh
                key={p.id}
                ref={setPieceRef}
                position={p.position}
                rotation={[0.28, 0.4, -1.18]}
                castShadow
              >
                <coneGeometry args={[p.radius * 0.72, 0.19, 14]} />
                <meshStandardMaterial color={p.color} roughness={0.46} />
              </mesh>
            );
          }

          if (p.kind === 'leaf') {
            return (
              <mesh
                key={p.id}
                ref={setPieceRef}
                position={p.position}
                rotation={[0.25, 0.5, 0.2]}
                scale={[1.25, 0.55, 0.9]}
                castShadow
              >
                <sphereGeometry args={[p.radius, 10, 10]} />
                <meshStandardMaterial color={p.color} roughness={0.56} />
              </mesh>
            );
          }

          // Croquetas crujientes de perro
          return (
            <mesh key={p.id} ref={setPieceRef} position={p.position} scale={[1.08, 0.85, 1.08]} castShadow>
              <sphereGeometry args={[p.radius, 12, 10]} />
              <meshStandardMaterial color={p.color} roughness={0.72} />
            </mesh>
          );
        })}
        </group>
      </group>
    </group>
  );
}

function PetScene({
  species,
  fedToday,
  pettedToday,
  hasCheckedInToday = false,
  feedTrigger,
  petTrigger,
  actionCommand,
  resting = false,
  streakCount = 1,
  onTapPet,
}: StreakPet3DProps) {
  const reducedMotion = usePrefersReducedMotion();

  const rootRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const spineRef = useRef<THREE.Group>(null);
  const ribcageRef = useRef<THREE.Group>(null);
  const chestRef = useRef<THREE.Group>(null);
  const neckRef = useRef<THREE.Group>(null);
  const maneRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const earLRef = useRef<THREE.Group>(null);
  const earRRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Group>(null);
  const upperLidLRef = useRef<THREE.Mesh>(null);
  const lowerLidLRef = useRef<THREE.Mesh>(null);
  const upperLidRRef = useRef<THREE.Mesh>(null);
  const lowerLidRRef = useRef<THREE.Mesh>(null);
  const pupilLookLRef = useRef<THREE.Group>(null);
  const pupilLookRRef = useRef<THREE.Group>(null);
  const tongueRef = useRef<THREE.Mesh>(null);
  const tailBaseRef = useRef<THREE.Group>(null);
  const tailMidRef = useRef<THREE.Group>(null);
  const tailTipRef = useRef<THREE.Group>(null);
  const frontLegLRef = useRef<THREE.Group>(null);
  const frontLegRRef = useRef<THREE.Group>(null);
  const frontKneeLRef = useRef<THREE.Group>(null);
  const frontKneeRRef = useRef<THREE.Group>(null);
  const hindLegLRef = useRef<THREE.Group>(null);
  const hindLegRRef = useRef<THREE.Group>(null);
  const hindHockLRef = useRef<THREE.Group>(null);
  const hindHockRRef = useRef<THREE.Group>(null);

  const bowlRef = useRef<THREE.Group>(null);
  const foodClusterRef = useRef<THREE.Group>(null);
  const foodPieceRefs = useRef<Array<THREE.Object3D | null>>([]);
  const bowlPhysicsRef = useRef<BowlPhysicsState>(createInitialBowlPhysicsState());
  const ballRef = useRef<THREE.Mesh>(null);
  const auraRef = useRef<THREE.Mesh>(null);

  const simRef = useRef({
    state: (hasCheckedInToday || resting ? 'sleeping' : 'idle') as PetAnimationState,
    eatTimer: 0,
    happyTimer: 0,
    playTimer: 0,
    trickTimer: 0,
    anticipationTimer: 0,
    jumpY: 0,
    jumpVel: 0,
    squash: 0,
    squashVel: 0,
    rearAngle: 0,
    earSpringL: 0,
    earSpringR: 0,
    earVelL: 0,
    earVelR: 0,
    blinkTimer: 3.4,
    isBlinking: false,
    blinkAmount: 0,
    ballX: 0.65,
    ballY: 0.65,
    ballZ: 0.55,
    ballVx: -0.9,
    ballVy: 1.6,
  });

  const happyBurstRef = useRef(0);
  const eatCrumbsRef = useRef(0);
  const dustBurstRef = useRef(0);
  const sleepingFlagRef = useRef(hasCheckedInToday || resting);
  const prevFeedRef = useRef(feedTrigger);
  const prevPetRef = useRef(petTrigger);
  const prevCmdSeqRef = useRef(actionCommand?.seq ?? 0);

  // Geometrías del diorama natural
  const dioramaGeo = useMemo(() => {
    const mound = createMoundGeometry();
    const bowl = createPetFoodBowlGeometry();
    const bowlMat = createBowlMatGeometry();
    const arch = createGoldenArchGeometry();
    const stoneA = createSculptedStoneGeometry(1.3, 0.11);
    const stoneB = createSculptedStoneGeometry(4.7, 0.09);
    const stoneC = createSculptedStoneGeometry(8.1, 0.07);
    const daisyPetal = createTaperedLimb(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.004, 0.032),
      ],
      [0.011, 0.014],
      8,
      6,
      { aspectFn: () => [1.0, 0.35] }
    );
    return { mound, bowl, bowlMat, arch, stoneA, stoneB, stoneC, daisyPetal };
  }, []);

  // Texturas PBR procedurales memoizadas en caché por especie
  const earthTex = useMemo(() => createEarthTextures(), []);
  const furTex = useMemo(() => getCachedFurTextures(species), [species]);
  const irisTex = useMemo(() => getCachedEyeIrisTexture(species), [species]);
  const noseTex = useMemo(() => getCachedNoseTextures(species), [species]);
  const horseManeTex = useMemo(() => createHorseManeTextures(), []);
  const horseHoofTex = useMemo(() => createHorseHoofTextures(), []);
  const collarTex = useMemo(() => createCollarTextures(), []);
  const medallionTex = useMemo(() => createMedallionWTexture(), []);

  useEffect(() => {
    return () => {
      dioramaGeo.mound.dispose();
      dioramaGeo.bowl.dispose();
      dioramaGeo.bowlMat.dispose();
      dioramaGeo.arch.dispose();
      dioramaGeo.stoneA.dispose();
      dioramaGeo.stoneB.dispose();
      dioramaGeo.stoneC.dispose();
      dioramaGeo.daisyPetal.dispose();
      earthTex.dispose();
      horseManeTex.dispose();
      horseHoofTex.dispose();
      collarTex.dispose();
      medallionTex.dispose();
    };
  }, [dioramaGeo, earthTex, horseManeTex, horseHoofTex, collarTex, medallionTex]);

  useEffect(() => {
    return () => {
      furTex.dispose();
      irisTex.dispose();
      noseTex.dispose();
    };
  }, [furTex, irisTex, noseTex]);

  useEffect(() => {
    if (feedTrigger > prevFeedRef.current) {
      simRef.current.eatTimer = 3.2;
      simRef.current.playTimer = 0;
      simRef.current.trickTimer = 0;
      simRef.current.anticipationTimer = 0;
      simRef.current.jumpY = 0;
      simRef.current.jumpVel = 0;
      eatCrumbsRef.current = 3.2;
      bowlPhysicsRef.current.y = FLOOR_Y + MAT_HEIGHT + 0.045;
      bowlPhysicsRef.current.vy = -0.22;
    }
    prevFeedRef.current = feedTrigger;
  }, [feedTrigger, species]);

  useEffect(() => {
    if (petTrigger > prevPetRef.current) {
      simRef.current.happyTimer = 2.8;
      simRef.current.anticipationTimer = 0.16;
      happyBurstRef.current = 2.8;
      if (species === 'caballo') {
        soundFx.playHorseWhinny();
      }
    }
    prevPetRef.current = petTrigger;
  }, [petTrigger, species]);

  useEffect(() => {
    if (!actionCommand || actionCommand.seq <= prevCmdSeqRef.current) return;
    prevCmdSeqRef.current = actionCommand.seq;
    const sim = simRef.current;

    if (actionCommand.type === 'pet') {
      sim.happyTimer = 2.8;
      sim.playTimer = 0;
      sim.anticipationTimer = 0.15;
      happyBurstRef.current = 2.8;
      if (species === 'caballo') soundFx.playHorseWhinny();
    } else if (actionCommand.type === 'feed') {
      sim.eatTimer = 3.2;
      sim.playTimer = 0;
      sim.trickTimer = 0;
      sim.anticipationTimer = 0;
      sim.jumpY = 0;
      sim.jumpVel = 0;
      eatCrumbsRef.current = 3.2;
    } else if (actionCommand.type === 'play') {
      sim.playTimer = 3.4;
      sim.eatTimer = 0;
      sim.happyTimer = 1.6;
      sim.ballX = -0.82;
      sim.ballY = 0.52;
      sim.ballZ = 0.58;
      sim.ballVx = 1.18;
      sim.ballVy = 2.15;
      happyBurstRef.current = 1.8;
    } else if (actionCommand.type === 'trick') {
      sim.trickTimer = 2.4;
      sim.eatTimer = 0;
      sim.happyTimer = 2.2;
      sim.anticipationTimer = 0.22;
      happyBurstRef.current = 2.2;
      if (species === 'caballo') soundFx.playHorseWhinny();
    } else if (actionCommand.type === 'rest') {
      sim.eatTimer = 0;
      sim.playTimer = 0;
      sim.trickTimer = 0;
      sim.happyTimer = 0;
    }
  }, [actionCommand, species]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const sim = simRef.current;

    if (sim.eatTimer > 0) sim.eatTimer = Math.max(0, sim.eatTimer - dt);
    if (sim.happyTimer > 0) sim.happyTimer = Math.max(0, sim.happyTimer - dt);
    if (sim.playTimer > 0) sim.playTimer = Math.max(0, sim.playTimer - dt);
    if (sim.trickTimer > 0) sim.trickTimer = Math.max(0, sim.trickTimer - dt);
    happyBurstRef.current = Math.max(sim.happyTimer, sim.trickTimer * 0.8);
    eatCrumbsRef.current = sim.eatTimer;

    if (sim.eatTimer > 0) {
      sim.state = 'eating';
    } else if (sim.trickTimer > 0) {
      sim.state = 'trick';
    } else if (sim.playTimer > 0) {
      sim.state = 'playing';
    } else if (sim.happyTimer > 0) {
      sim.state = 'happy';
    } else if (resting || hasCheckedInToday) {
      sim.state = 'sleeping';
    } else {
      sim.state = 'idle';
    }
    sleepingFlagRef.current = sim.state === 'sleeping';

    // Salto vertical con anticipación física, gravedad real y polvo al aterrizar
    if (sim.anticipationTimer > 0) {
      sim.anticipationTimer -= dt;
      sim.squash = THREE.MathUtils.damp(sim.squash, -0.18, 18, dt);
      if (sim.anticipationTimer <= 0) {
        if (species === 'caballo') {
          sim.jumpVel = sim.trickTimer > 0 ? 1.35 : 0.95;
          sim.squashVel = 0.28;
        } else {
          sim.jumpVel = sim.trickTimer > 0 ? 2.85 : 2.25;
          sim.squashVel = 0.42;
        }
      }
    } else if (sim.jumpY > 0 || sim.jumpVel > 0) {
      sim.jumpVel -= 17.5 * dt;
      sim.jumpY += sim.jumpVel * dt;
      if (sim.jumpY <= 0) {
        sim.jumpY = 0;
        sim.squashVel = -0.34;
        sim.jumpVel = 0;
        dustBurstRef.current = 1.0;
      }
    }

    const targetSquash = sim.anticipationTimer > 0 ? -0.16 : sim.jumpVel > 0.4 ? 0.14 : 0;
    const squashForce = (targetSquash - sim.squash) * 165 - sim.squashVel * 15;
    sim.squashVel += squashForce * dt;
    sim.squash = THREE.MathUtils.clamp(sim.squash + sim.squashVel * dt, -0.24, 0.24);

    if (rootRef.current) {
      const s = reducedMotion ? 0 : sim.squash;
      const scaleY = 1 + s;
      const scaleXZ = 1 / Math.sqrt(Math.max(0.55, scaleY));
      rootRef.current.position.y = sim.jumpY;
      rootRef.current.scale.set(scaleXZ, scaleY, scaleXZ);

      if (species === 'caballo') {
        rootRef.current.rotation.x = THREE.MathUtils.damp(rootRef.current.rotation.x, 0, 10, dt);
        const isRearing =
          (sim.state === 'happy' || sim.state === 'trick') &&
          (sim.happyTimer > 1.35 || sim.trickTimer > 1.0) &&
          !reducedMotion;
        const isCantering =
          (sim.state === 'happy' || sim.state === 'playing' || sim.state === 'trick') &&
          !isRearing &&
          !reducedMotion;
        const targetPelvisRear =
          sim.anticipationTimer > 0
            ? 0.08
            : isRearing
              ? -0.42 + Math.sin(t * 7.5) * 0.025
              : isCantering
                ? Math.sin(t * 9.0) * 0.06
                : sim.state === 'eating'
                  ? 0.14
                  : sim.state === 'sleeping'
                    ? 0.04
                    : 0;
        sim.rearAngle = THREE.MathUtils.damp(sim.rearAngle, targetPelvisRear, 8, dt);
        if (pelvisRef.current) {
          pelvisRef.current.rotation.x = sim.rearAngle;
          const canterBounce = isCantering ? Math.abs(Math.sin(t * 9.0)) * 0.028 : 0;
          const weightShiftY =
            sim.anticipationTimer > 0
              ? -0.028
              : isRearing
                ? -0.015
                : canterBounce;
          pelvisRef.current.position.y = THREE.MathUtils.damp(
            pelvisRef.current.position.y,
            0.72 + weightShiftY,
            10,
            dt
          );
          pelvisRef.current.rotation.z = THREE.MathUtils.damp(
            pelvisRef.current.rotation.z,
            reducedMotion ? 0 : Math.cos(t * 1.25) * 0.012,
            6,
            dt
          );
        }

        const stride = t * 9.0;
        const fL = frontLegLRef.current;
        const fR = frontLegRRef.current;
        const fKL = frontKneeLRef.current;
        const fKR = frontKneeRRef.current;
        const hL = hindLegLRef.current;
        const hR = hindLegRRef.current;
        const hKL = hindHockLRef.current;
        const hKR = hindHockRRef.current;

        let tFL = -0.03;
        let tFR = 0.02;
        let tFKL = 0.02;
        let tFKR = 0.0;
        let tHL = 0.02;
        let tHR = -0.02;
        let tHKL = 0.0;
        let tHKR = 0.0;

        if (sim.anticipationTimer > 0) {
          tFL = 0.08;
          tFR = 0.08;
          tFKL = 0.22;
          tFKR = 0.22;
          tHL = 0.12;
          tHR = 0.12;
          tHKL = -0.18;
          tHKR = -0.18;
        } else if (isRearing) {
          tFL = -0.64 + Math.sin(t * 14.0) * 0.18;
          tFR = -0.82 + Math.cos(t * 14.0) * 0.18;
          tFKL = 1.04 + Math.sin(t * 14.0 + 0.6) * 0.24;
          tFKR = 1.18 + Math.cos(t * 14.0 + 0.6) * 0.24;
          tHL = 0.11;
          tHR = 0.08;
          tHKL = -0.14;
          tHKR = -0.10;
        } else if (isCantering) {
          const sA = Math.sin(stride);
          const sB = Math.sin(stride + Math.PI * 0.85);
          tFL = sA * 0.26 - 0.06;
          tFR = sB * 0.26 - 0.06;
          tFKL = Math.max(0, sA) * 0.48 + 0.05;
          tFKR = Math.max(0, sB) * 0.48 + 0.05;
          tHL = sB * 0.22;
          tHR = sA * 0.22;
          tHKL = -Math.max(0, -sB) * 0.30;
          tHKR = -Math.max(0, -sA) * 0.30;
        } else if (sim.state === 'eating') {
          tFL = -0.14;
          tFR = 0.08;
          tFKL = 0.06;
        } else if (sim.state === 'sleeping') {
          tHR = 0.10;
          tHKR = -0.16;
        } else if (!reducedMotion) {
          tFL = -0.03 + Math.sin(t * 0.9) * 0.014;
          tFR = 0.02 - Math.sin(t * 0.9) * 0.014;
        }

        if (fL) fL.rotation.x = THREE.MathUtils.damp(fL.rotation.x, tFL, 11, dt);
        if (fR) fR.rotation.x = THREE.MathUtils.damp(fR.rotation.x, tFR, 11, dt);
        if (fKL) fKL.rotation.x = THREE.MathUtils.damp(fKL.rotation.x, tFKL, 12, dt);
        if (fKR) fKR.rotation.x = THREE.MathUtils.damp(fKR.rotation.x, tFKR, 12, dt);
        if (hL) hL.rotation.x = THREE.MathUtils.damp(hL.rotation.x, tHL, 10, dt);
        if (hR) hR.rotation.x = THREE.MathUtils.damp(hR.rotation.x, tHR, 10, dt);
        if (hKL) hKL.rotation.x = THREE.MathUtils.damp(hKL.rotation.x, tHKL, 11, dt);
        if (hKR) hKR.rotation.x = THREE.MathUtils.damp(hKR.rotation.x, tHKR, 11, dt);
      } else {
        rootRef.current.rotation.x = THREE.MathUtils.damp(
          rootRef.current.rotation.x,
          sim.jumpVel > 0.5 ? -0.12 : sim.jumpY > 0 ? 0.08 : 0,
          10,
          dt
        );
      }

      const baseYaw =
        species === 'caballo' ? 0.56 : species === 'gato' ? -0.22 : species === 'conejo' ? 0.08 : 0;
      const trickSpin =
        sim.state === 'trick' && !reducedMotion && species !== 'caballo'
          ? Math.sin((1 - sim.trickTimer / 2.4) * Math.PI * 2) * 0.65
          : 0;
      const eatTurnYaw = sim.state === 'eating' ? 0.16 : 0;
      const playFollowYaw = sim.state === 'playing' ? THREE.MathUtils.clamp(sim.ballX * 0.35, -0.35, 0.35) : 0;
      const joySpin =
        sim.state === 'happy' && !reducedMotion
          ? species === 'caballo'
            ? Math.sin(t * 4.5) * 0.045
            : Math.sin(t * 8.5) * 0.14
          : reducedMotion
            ? 0
            : Math.sin(t * 1.35) * 0.02;
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        baseYaw + joySpin + eatTurnYaw + playFollowYaw + trickSpin,
        9,
        dt
      );
    }

    // Respiración torácica suave
    if (!reducedMotion) {
      const breathRate = sim.state === 'sleeping' ? 1.3 : species === 'caballo' ? 1.85 : 2.4;
      const breathAmp = sim.state === 'sleeping' ? 0.032 : 0.02;
      const b = Math.sin(t * breathRate) * breathAmp;
      if (ribcageRef.current) {
        ribcageRef.current.scale.set(1 + b * 1.3, 1 + b * 0.75, 1 + b * 0.4);
      }
      if (chestRef.current) {
        chestRef.current.scale.set(1 + b, 1 + b * 0.6, 1 + b);
      }
    }

    // Inclinación del torso y cuello al comer / relinchar / dormir
    if (spineRef.current) {
      let targetSpineX = 0;
      let targetSpineZ = 0;
      if (sim.state === 'eating') {
        targetSpineX = species === 'caballo' ? 0.08 : 0.36;
      } else if ((sim.state === 'happy' || sim.state === 'trick') && species === 'caballo' && !reducedMotion) {
        targetSpineX = Math.sin(t * 9.0) * 0.035;
      } else if (sim.state === 'sleeping') {
        targetSpineX = species === 'caballo' ? 0.05 : 0.14;
      } else if (!reducedMotion) {
        targetSpineX = Math.sin(t * 1.5) * 0.012;
        targetSpineZ = Math.cos(t * 1.1) * 0.008;
      }
      spineRef.current.rotation.x = THREE.MathUtils.damp(spineRef.current.rotation.x, targetSpineX, 7, dt);
      spineRef.current.rotation.z = THREE.MathUtils.damp(spineRef.current.rotation.z, targetSpineZ, 7, dt);
    }

    if (neckRef.current && species === 'caballo') {
      let targetNeckX = 0.02;
      let targetNeckY = 0;
      let targetNeckZ = 0;
      if (sim.state === 'eating') {
        targetNeckX = 0.74;
        targetNeckY = -0.1;
        targetNeckZ = 0.04;
      } else if ((sim.state === 'happy' || sim.state === 'trick') && !reducedMotion) {
        if (sim.happyTimer > 1.55 || sim.trickTimer > 1.0) {
          targetNeckX = -0.18 + Math.sin(t * 10) * 0.06;
          targetNeckZ = Math.sin(t * 6.5) * 0.05;
        } else {
          targetNeckX = 0.06 + Math.sin(t * 9.0) * 0.09;
        }
      } else if (sim.state === 'sleeping') {
        targetNeckX = 0.28;
      } else if (!reducedMotion) {
        targetNeckX = 0.02 + Math.sin(t * 1.35) * 0.022;
      }
      neckRef.current.rotation.x = THREE.MathUtils.damp(neckRef.current.rotation.x, targetNeckX, 7, dt);
      neckRef.current.rotation.y = THREE.MathUtils.damp(neckRef.current.rotation.y, targetNeckY, 7, dt);
      neckRef.current.rotation.z = THREE.MathUtils.damp(neckRef.current.rotation.z, targetNeckZ, 7, dt);
    } else if (neckRef.current) {
      const targetNeck = sim.state === 'eating' ? 0.34 : sim.state === 'sleeping' ? 0.14 : 0;
      neckRef.current.rotation.x = THREE.MathUtils.damp(neckRef.current.rotation.x, targetNeck, 7, dt);
    }

    // Balanceo de crin
    if (maneRef.current && species === 'caballo') {
      if (reducedMotion) {
        maneRef.current.rotation.set(0, 0, 0);
      } else {
        const excited = sim.state === 'happy' || sim.state === 'trick';
        const targetZ = excited
          ? Math.sin(t * 13) * 0.14 + 0.06
          : Math.sin(t * 1.9) * 0.032 + Math.cos(t * 3.1) * 0.012;
        const targetX = excited ? Math.cos(t * 11) * 0.08 : Math.cos(t * 1.5) * 0.02;
        maneRef.current.rotation.z = THREE.MathUtils.damp(maneRef.current.rotation.z, targetZ, 10, dt);
        maneRef.current.rotation.x = THREE.MathUtils.damp(maneRef.current.rotation.x, targetX, 10, dt);
      }
    }

    // Seguimiento de cabeza y mirada al cursor / pelota
    const lookX =
      sim.state === 'playing'
        ? THREE.MathUtils.clamp(sim.ballX * 0.45, -0.35, 0.35)
        : THREE.MathUtils.clamp(state.pointer.x * 0.25, -0.25, 0.25);
    const lookY =
      sim.state === 'playing'
        ? THREE.MathUtils.clamp((sim.ballY - 0.35) * 0.4, -0.22, 0.28)
        : THREE.MathUtils.clamp(state.pointer.y * 0.18, -0.18, 0.18);

    if (pupilLookLRef.current && pupilLookRRef.current) {
      const targetLookYaw = reducedMotion || sim.state === 'sleeping' ? 0 : lookX;
      const targetLookPitch = reducedMotion || sim.state === 'sleeping' ? 0 : -lookY;
      pupilLookLRef.current.rotation.y = THREE.MathUtils.damp(pupilLookLRef.current.rotation.y, targetLookYaw, 10, dt);
      pupilLookLRef.current.rotation.x = THREE.MathUtils.damp(pupilLookLRef.current.rotation.x, targetLookPitch, 10, dt);
      pupilLookRRef.current.rotation.y = THREE.MathUtils.damp(pupilLookRRef.current.rotation.y, targetLookYaw, 10, dt);
      pupilLookRRef.current.rotation.x = THREE.MathUtils.damp(pupilLookRRef.current.rotation.x, targetLookPitch, 10, dt);
    }

    if (headRef.current) {
      let targetHeadY = species === 'caballo' ? -0.14 : 0;
      let targetHeadX = species === 'caballo' ? 0.08 : 0;
      let targetHeadZ = 0;

      if (sim.state === 'eating') {
        targetHeadY = species === 'caballo' ? -0.06 : 0.08;
        targetHeadX = (species === 'caballo' ? 0.24 : 0.46) + (reducedMotion ? 0 : Math.sin(t * 13) * 0.06);
      } else if (sim.state === 'sleeping') {
        targetHeadX = 0.28;
        targetHeadZ = 0.08;
      } else if (sim.state === 'playing' && !reducedMotion) {
        targetHeadY = THREE.MathUtils.clamp(sim.ballX * 0.38, -0.35, 0.35);
        targetHeadX = THREE.MathUtils.clamp(-(sim.ballY - 0.35) * 0.28, -0.25, 0.2);
      } else if (!reducedMotion) {
        if (species === 'caballo') {
          targetHeadY = -0.14 + THREE.MathUtils.clamp(state.pointer.x * 0.26, -0.26, 0.26);
          targetHeadX += THREE.MathUtils.clamp(-state.pointer.y * 0.16, -0.15, 0.16);
          if (sim.state === 'happy' || sim.state === 'trick') {
            targetHeadX = -0.12 + Math.sin(t * 11) * 0.07;
            targetHeadZ = Math.sin(t * 7.5) * 0.07;
          }
        } else {
          targetHeadY = THREE.MathUtils.clamp(state.pointer.x * 0.36, -0.4, 0.4);
          targetHeadX += THREE.MathUtils.clamp(-state.pointer.y * 0.22, -0.2, 0.22);
          if (sim.state === 'happy') {
            targetHeadZ = Math.sin(t * 7) * 0.1;
          }
        }
      }

      headRef.current.rotation.y = THREE.MathUtils.damp(headRef.current.rotation.y, targetHeadY, 7, dt);
      headRef.current.rotation.x = THREE.MathUtils.damp(headRef.current.rotation.x, targetHeadX, 7, dt);
      headRef.current.rotation.z = THREE.MathUtils.damp(headRef.current.rotation.z, targetHeadZ, 7, dt);
    }

    // Parpadeo natural cada 2.5 - 5.5s y ojo entrecerrado feliz al acariciar
    sim.blinkTimer -= dt;
    if (sim.blinkTimer <= 0) {
      sim.isBlinking = !sim.isBlinking;
      sim.blinkTimer = sim.isBlinking ? 0.13 : 2.6 + ((Math.sin(t * 5.7) + 1) * 1.4);
    }
    const targetBlink = sim.state === 'sleeping' || sim.isBlinking ? 1 : sim.state === 'happy' ? 0.22 : 0;
    sim.blinkAmount = THREE.MathUtils.damp(sim.blinkAmount, targetBlink, 24, dt);

    const upperRot = THREE.MathUtils.lerp(-0.82, 0.08, sim.blinkAmount);
    const lowerRot = THREE.MathUtils.lerp(0.86, 0.04, sim.blinkAmount);
    if (upperLidLRef.current) upperLidLRef.current.rotation.x = upperRot;
    if (upperLidRRef.current) upperLidRRef.current.rotation.x = upperRot;
    if (lowerLidLRef.current) lowerLidLRef.current.rotation.x = lowerRot;
    if (lowerLidRRef.current) lowerLidRRef.current.rotation.x = lowerRot;

    if (tongueRef.current) {
      tongueRef.current.visible = sim.state === 'happy' || sim.state === 'playing' || fedToday;
      if (tongueRef.current.visible && !reducedMotion) {
        tongueRef.current.rotation.x = 0.35 + Math.sin(t * 12) * 0.12;
      }
    }

    if (muzzleRef.current && !reducedMotion) {
      if (species === 'conejo' && sim.state !== 'sleeping') {
        muzzleRef.current.position.y = -0.02 + Math.sin(t * 17) * 0.005;
      } else if (sim.state === 'eating') {
        muzzleRef.current.scale.y = 1 + Math.sin(t * 15) * 0.075;
        muzzleRef.current.scale.z = 1 + Math.cos(t * 15) * 0.03;
      } else if ((sim.state === 'happy' || sim.state === 'trick') && species === 'caballo') {
        muzzleRef.current.scale.y = 1 + Math.sin(t * 16) * 0.04;
      } else {
        muzzleRef.current.scale.y = THREE.MathUtils.damp(muzzleRef.current.scale.y, 1, 8, dt);
        muzzleRef.current.scale.z = THREE.MathUtils.damp(muzzleRef.current.scale.z, 1, 8, dt);
      }
    }

    // Orejas con inercia de resorte secundario
    if (earLRef.current && earRRef.current && !reducedMotion) {
      const excited = sim.state === 'happy' || sim.state === 'playing' || sim.state === 'trick';
      const earSpeed = excited ? 9.5 : 2.2;
      const targetWaveL = Math.sin(t * earSpeed) * (excited ? 0.17 : 0.045);
      const targetWaveR = Math.sin(t * earSpeed + 0.7) * (excited ? 0.17 : 0.045);

      const fL = (targetWaveL - sim.earSpringL) * 95 - sim.earVelL * 11;
      const fR = (targetWaveR - sim.earSpringR) * 95 - sim.earVelR * 11;
      sim.earVelL += fL * dt;
      sim.earVelR += fR * dt;
      sim.earSpringL += sim.earVelL * dt;
      sim.earSpringR += sim.earVelR * dt;

      const baseZ =
        species === 'perro' ? 0.32 : species === 'conejo' ? 0.12 : species === 'gato' ? 0.22 : 0.15;
      const jumpImpulse = sim.jumpVel * 0.045;
      earLRef.current.rotation.z = baseZ + sim.earSpringL + jumpImpulse;
      earRRef.current.rotation.z = -baseZ - sim.earSpringR - jumpImpulse;
    }

    // Cola multieslabón con inercia
    if (tailBaseRef.current && tailMidRef.current && tailTipRef.current && !reducedMotion) {
      const excited = sim.state === 'happy' || sim.state === 'playing' || sim.state === 'trick';
      const tailSpeed = excited
        ? species === 'perro'
          ? 14
          : species === 'gato'
            ? 6.5
            : 8.5
        : species === 'perro'
          ? 4
          : species === 'caballo'
            ? 2
            : 2.5;
      const tailAmp = excited
        ? species === 'perro'
          ? 0.48
          : 0.32
        : species === 'perro'
          ? 0.18
          : 0.12;
      const baseWave = Math.sin(t * tailSpeed);
      tailBaseRef.current.rotation.y = baseWave * tailAmp;
      tailMidRef.current.rotation.y = Math.sin(t * tailSpeed - 0.5) * tailAmp * 0.9;
      tailTipRef.current.rotation.y = Math.sin(t * tailSpeed - 1.0) * tailAmp * 0.8;
      tailBaseRef.current.rotation.x = 0.08 + (excited ? -0.15 : 0) + Math.sin(t * 1.5) * 0.03;
    }

    // Físicas del plato (gravedad, restitución, fricción XZ, separación mascota-plato y spring-damper) y consumo bocado a bocado
    const isEatingNow = sim.eatTimer > 0;
    const eatProgress = isEatingNow ? THREE.MathUtils.clamp(1 - sim.eatTimer / 3.2, 0, 1) : 0;
    bowlPhysicsRef.current = stepBowlPhysics(bowlPhysicsRef.current, dt, {
      isEating: isEatingNow,
      eatingPhase: eatProgress * Math.PI,
    });
    if (bowlRef.current && foodClusterRef.current) {
      bowlRef.current.visible = true;
      bowlRef.current.position.set(
        bowlPhysicsRef.current.x,
        bowlPhysicsRef.current.y,
        bowlPhysicsRef.current.z
      );
      bowlRef.current.rotation.x = bowlPhysicsRef.current.tiltX;
      bowlRef.current.rotation.z = bowlPhysicsRef.current.tiltZ;

      const pieces = foodPieceRefs.current;
      const totalPieces = pieces.filter(Boolean).length;
      if (isEatingNow && totalPieces > 0) {
        const consumedCount = eatProgress * totalPieces;
        pieces.forEach((piece, idx) => {
          if (!piece) return;
          const remainingRatio = THREE.MathUtils.clamp(
            totalPieces - idx - consumedCount,
            0.18,
            1
          );
          piece.scale.setScalar(remainingRatio);
        });
        foodClusterRef.current.position.y = -eatProgress * 0.018;
      } else {
        pieces.forEach((piece) => {
          if (!piece) return;
          piece.scale.setScalar(1);
        });
        foodClusterRef.current.scale.set(1, 1, 1);
        foodClusterRef.current.position.y = THREE.MathUtils.damp(
          foodClusterRef.current.position.y,
          0,
          8,
          dt
        );
      }
    }

    // Pelota física parabólica al presionar Jugar (o al acariciar especies pequeñas)
    if (ballRef.current) {
      const ballActive = sim.playTimer > 0 || (sim.happyTimer > 0 && species !== 'caballo');
      ballRef.current.visible = ballActive;
      if (ballActive) {
        if (sim.playTimer > 0 && !reducedMotion) {
          sim.ballVy -= 9.8 * dt;
          sim.ballX += sim.ballVx * dt;
          sim.ballY += sim.ballVy * dt;
          if (sim.ballY <= 0.095) {
            sim.ballY = 0.095;
            sim.ballVy = Math.abs(sim.ballVy) * 0.72;
          }
          if (sim.ballX > 0.92 || sim.ballX < -0.92) {
            sim.ballVx *= -0.88;
            sim.ballX = THREE.MathUtils.clamp(sim.ballX, -0.92, 0.92);
          }
          ballRef.current.position.set(sim.ballX, sim.ballY, sim.ballZ);
          ballRef.current.rotation.z -= sim.ballVx * dt * 4.2;
        } else {
          ballRef.current.position.set(
            0.66,
            reducedMotion ? 0.095 : 0.1 + Math.abs(Math.sin(t * 7.5)) * 0.36,
            0.52
          );
          if (!reducedMotion) {
            ballRef.current.rotation.x += dt * 4;
          }
        }
      }
    }

    if (auraRef.current) {
      auraRef.current.visible = fedToday && pettedToday;
      if (!reducedMotion) {
        auraRef.current.rotation.z += dt * 0.7;
      }
    }
  });

  const rigRefs: PetRigRefs = {
    root: rootRef,
    pelvis: pelvisRef,
    spine: spineRef,
    ribcage: ribcageRef,
    chest: chestRef,
    neck: neckRef,
    mane: maneRef,
    head: headRef,
    earL: earLRef,
    earR: earRRef,
    muzzle: muzzleRef,
    upperLidL: upperLidLRef,
    lowerLidL: lowerLidLRef,
    upperLidR: upperLidRRef,
    lowerLidR: lowerLidRRef,
    pupilLookL: pupilLookLRef,
    pupilLookR: pupilLookRRef,
    tongue: tongueRef,
    tailBase: tailBaseRef,
    tailMid: tailMidRef,
    tailTip: tailTipRef,
    frontLegL: frontLegLRef,
    frontLegR: frontLegRRef,
    frontKneeL: frontKneeLRef,
    frontKneeR: frontKneeRRef,
    hindLegL: hindLegLRef,
    hindLegR: hindLegRRef,
    hindHockL: hindHockLRef,
    hindHockR: hindHockRRef,
  };

  const handleTap = () => {
    simRef.current.happyTimer = 2.8;
    simRef.current.anticipationTimer = 0.16;
    happyBurstRef.current = 2.8;
    if (species === 'caballo') {
      soundFx.playHorseWhinny();
    }
    onTapPet();
  };

  return (
    <>
      <StudioLighting fogNear={8} fogFar={20} showContactShadow={false} />
      <fogExp2 attach="fog" args={['#F3ECE0', 0.052]} />
      {/* Rim light dedicado para recorte editorial de pelaje */}
      <directionalLight position={[-2.6, 2.8, -4.0]} color="#FFF2D6" intensity={1.25} />
      <LivingBackdropLandscape reducedMotion={reducedMotion} />

      <group position={[0, -0.45, 0]}>
        <mesh geometry={dioramaGeo.mound} receiveShadow>
          <meshStandardMaterial
            map={earthTex.map}
            normalMap={earthTex.normalMap}
            roughnessMap={earthTex.roughnessMap}
            roughness={0.92}
          />
        </mesh>

        <GrassField reducedMotion={reducedMotion} />

        {[
          [-0.95, 0.015, 0.52],
          [0.92, 0.015, 0.42],
          [-0.78, 0.015, -0.74],
          [0.68, 0.012, -0.82],
        ]
          .filter(
            ([fx, , fz]) =>
              Math.hypot(fx - BOWL_HOME_POS[0], fz - BOWL_HOME_POS[1]) >=
              BOWL_CLEAR_RADIUS
          )
          .map(([fx, fy, fz], idx) => (
          <group key={idx} position={[fx, fy, fz]}>
            <mesh>
              <sphereGeometry args={[0.022, 10, 10]} />
              <meshStandardMaterial color="#F2BF49" roughness={0.52} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((p) => {
              const a = (p / 6) * Math.PI * 2;
              return (
                <mesh
                  key={p}
                  geometry={dioramaGeo.daisyPetal}
                  position={[Math.cos(a) * 0.016, 0, Math.sin(a) * 0.016]}
                  rotation={[0, -a + Math.PI / 2, 0]}
                >
                  <meshStandardMaterial color="#FCFBF7" roughness={0.62} />
                </mesh>
              );
            })}
          </group>
        ))}

        <mesh geometry={dioramaGeo.stoneA} position={[-1.12, 0.015, 0.22]} castShadow>
          <meshStandardMaterial color="#969087" roughness={0.9} />
        </mesh>
        <mesh geometry={dioramaGeo.stoneB} position={[1.08, 0.01, -0.34]} castShadow>
          <meshStandardMaterial color="#837E76" roughness={0.92} />
        </mesh>
        <mesh geometry={dioramaGeo.stoneC} position={[0.95, 0.008, 0.65]} castShadow>
          <meshStandardMaterial color="#A39D93" roughness={0.88} />
        </mesh>

        <mesh geometry={dioramaGeo.arch} castShadow>
          <meshStandardMaterial color="#C49A45" metalness={0.86} roughness={0.24} />
        </mesh>

        {species === 'caballo' && (
          <CaballoRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
            maneTex={horseManeTex}
            hoofTex={horseHoofTex}
            streakCount={streakCount}
            onTapPet={handleTap}
          />
        )}
        {species === 'gato' && (
          <GatoRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
            streakCount={streakCount}
            onTapPet={handleTap}
          />
        )}
        {species === 'perro' && (
          <PerroRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
            collarTex={collarTex}
            medallionTex={medallionTex}
            streakCount={streakCount}
            onTapPet={handleTap}
          />
        )}
        {species === 'conejo' && (
          <ConejoRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
            streakCount={streakCount}
            onTapPet={handleTap}
          />
        )}

        <HappinessParticles burstRef={happyBurstRef} />
        <GoldenSparkles burstRef={happyBurstRef} activeSpecies={species} />
        <EatingCrumbs eatRef={eatCrumbsRef} />
        <LandingDustPuff dustRef={dustBurstRef} />
        <SleepZzz activeRef={sleepingFlagRef} />

        {/* Plato editorial elevado sobre losa biselada con dieta por especie */}
        <PetBowlWithDiet
          species={species}
          bowlGeometry={dioramaGeo.bowl}
          matGeometry={dioramaGeo.bowlMat}
          bowlRef={bowlRef}
          foodClusterRef={foodClusterRef}
          foodPieceRefs={foodPieceRefs}
        />

        {/* Pelota física de juguete 3D */}
        <mesh ref={ballRef} visible={false} castShadow>
          <sphereGeometry args={[0.095, 18, 18]} />
          <meshPhysicalMaterial color="#045743" roughness={0.28} clearcoat={0.4} />
        </mesh>

        <ContactShadows
          position={[0, 0.004, 0]}
          opacity={0.34}
          scale={3.6}
          blur={2.2}
          far={2.2}
          color="#1A1816"
        />
      </group>
    </>
  );
}

export function StreakPet3D(props: StreakPet3DProps) {
  return (
    <Scene3DContainer
      customLighting
      cameraPosition={[0, 0.56, 3.25]}
      fov={38}
      className="h-[245px] sm:h-[280px]"
    >
      <PetScene {...props} />
    </Scene3DContainer>
  );
}
