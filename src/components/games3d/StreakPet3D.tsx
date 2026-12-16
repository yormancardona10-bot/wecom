import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './pbrKit';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import {
  createEquineHoofGeometry,
  createGrassBladeGeometry,
  createHeartGeometry,
  createOrganicEar,
  createSculptedLathe,
  createSculptedStoneGeometry,
  createTaperedLimb,
  type OrganicEarPair,
} from './petGeometry';
import {
  createCollarTextures,
  createEarthTextures,
  createEyeIrisTexture,
  createFurTextures,
  createMedallionWTexture,
  createNoseTextures,
  type MedallionTextureSet,
  type PBRTextureSet,
} from './petTextures';

export type PetSpecies = 'caballo' | 'gato' | 'perro' | 'conejo';

export type PetAnimationState = 'idle' | 'eating' | 'happy' | 'sleeping';

interface StreakPet3DProps {
  species: PetSpecies;
  fedToday: boolean;
  pettedToday: boolean;
  hasCheckedInToday?: boolean;
  feedTrigger: number;
  petTrigger: number;
  onTapPet: () => void;
}

// Auxiliares reutilizables fuera del loop para cero asignaciones GC en useFrame
const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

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

function createBowlGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.148, 0.0],
      [0.188, 0.038],
      [0.215, 0.105],
      [0.195, 0.112],
      [0.172, 0.044],
      [0.12, 0.02],
      [0.0, 0.02],
    ],
    36
  );
}

// Campo de césped natural instanciado (220 briznas curvadas con variación oliva/salvia)
function GrassField({ reducedMotion }: { reducedMotion: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 220;

  const bladeGeometry = useMemo(() => createGrassBladeGeometry(), []);

  const blades = useMemo(() => {
    const arr: Array<{
      x: number;
      y: number;
      z: number;
      h: number;
      rotY: number;
      phase: number;
      lean: number;
      tint: string;
    }> = [];
    const palette = ['#5B7844', '#66854B', '#759458', '#6B8A50'];
    for (let i = 0; i < count; i++) {
      const seedA = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = seedA - Math.floor(seedA);
      const seedB = Math.sin(i * 78.233) * 43758.5453;
      const r2 = seedB - Math.floor(seedB);

      const angle = (i / count) * Math.PI * 2 + (r1 - 0.5) * 0.34;
      const radius = 0.72 + r2 * 0.78;
      arr.push({
        x: Math.cos(angle) * radius,
        y: moundHeightAt(radius),
        z: Math.sin(angle) * radius,
        h: 0.13 + r1 * 0.18,
        rotY: r2 * Math.PI * 2,
        phase: r1 * Math.PI * 2,
        lean: 0.06 + r2 * 0.18,
        tint: palette[i % palette.length],
      });
    }
    return arr;
  }, []);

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
        -0.62 + Math.cos(angle) * rad,
        arcY,
        0.44 + Math.sin(angle) * rad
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
  chest: React.RefObject<THREE.Group | null>;
  neck: React.RefObject<THREE.Group | null>;
  head: React.RefObject<THREE.Group | null>;
  earL: React.RefObject<THREE.Group | null>;
  earR: React.RefObject<THREE.Group | null>;
  muzzle: React.RefObject<THREE.Group | null>;
  upperLidL: React.RefObject<THREE.Mesh | null>;
  lowerLidL: React.RefObject<THREE.Mesh | null>;
  upperLidR: React.RefObject<THREE.Mesh | null>;
  lowerLidR: React.RefObject<THREE.Mesh | null>;
  tongue: React.RefObject<THREE.Mesh | null>;
  tailBase: React.RefObject<THREE.Group | null>;
  tailMid: React.RefObject<THREE.Group | null>;
  tailTip: React.RefObject<THREE.Group | null>;
}

/**
 * Ojos anatómicos realistas: iris radial texturizado + pupila de especie +
 * córnea física brillante (clearcoat: 1.0) + párpados superior e inferior animados.
 */
function RealisticEyePair({
  irisTex,
  furTex,
  offsetX,
  offsetY,
  offsetZ,
  radius,
  yawAngle = 0.08,
  tiltZ = 0,
  upperLidL,
  lowerLidL,
  upperLidR,
  lowerLidR,
}: {
  irisTex: THREE.CanvasTexture;
  furTex: PBRTextureSet;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  radius: number;
  yawAngle?: number;
  tiltZ?: number;
  upperLidL: React.RefObject<THREE.Mesh | null>;
  lowerLidL: React.RefObject<THREE.Mesh | null>;
  upperLidR: React.RefObject<THREE.Mesh | null>;
  lowerLidR: React.RefObject<THREE.Mesh | null>;
}) {
  return (
    <>
      {([-1, 1] as const).map((side) => {
        const uLid = side < 0 ? upperLidL : upperLidR;
        const lLid = side < 0 ? lowerLidL : lowerLidR;
        return (
          <group
            key={side}
            position={[side * offsetX, offsetY, offsetZ]}
            rotation={[0, side * yawAngle, side * tiltZ]}
          >
            {/* Globo ocular con textura de iris radial, pupila y esclerótica */}
            <mesh rotation={[0, -Math.PI / 2, 0]} scale={[1.0, 1.0, 0.92]}>
              <sphereGeometry args={[radius, 24, 24]} />
              <meshStandardMaterial
                map={irisTex}
                roughness={0.18}
                metalness={0.02}
              />
            </mesh>

            {/* Córnea transparente brillante con clearcoat físico */}
            <mesh scale={[1.04, 1.04, 0.98]}>
              <sphereGeometry args={[radius, 22, 22]} />
              <meshPhysicalMaterial
                color="#FFFFFF"
                roughness={0.05}
                clearcoat={1.0}
                clearcoatRoughness={0.03}
                ior={1.45}
                transparent
                opacity={0.18}
                depthWrite={false}
              />
            </mesh>

            {/* Párpado superior curvo animado */}
            <mesh
              ref={uLid}
              rotation={[-0.75, 0, 0]}
              scale={[1.14, 1.14, 1.12]}
            >
              <sphereGeometry
                args={[radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54]}
              />
              <meshStandardMaterial
                map={furTex.map}
                normalMap={furTex.normalMap}
                roughnessMap={furTex.roughnessMap}
                roughness={0.82}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Párpado inferior sutil */}
            <mesh
              ref={lLid}
              rotation={[0.85, 0, 0]}
              scale={[1.13, 1.13, 1.1]}
            >
              <sphereGeometry
                args={[radius, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]}
              />
              <meshStandardMaterial
                map={furTex.map}
                normalMap={furTex.normalMap}
                roughnessMap={furTex.roughnessMap}
                roughness={0.84}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

// ============================================================================
// 1. CABALLO CASTAÑO / BAYO REALISTA (pose 3/4 noble)
// ============================================================================
function CaballoRig({
  rig,
  furTex,
  irisTex,
  noseTex,
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
  onTapPet: () => void;
}) {
  const geo = useMemo(() => {
    const bayMid = new THREE.Color('#864B2C');
    const bayDark = new THREE.Color('#5A2E19');
    const bayBelly = new THREE.Color('#A66A46');
    const blackPoint = new THREE.Color('#1B1817');
    const tmp = new THREE.Color();

    // Torso equino: cruz marcada, lomo ligeramente cóncavo, grupa redondeada y pecho profundo
    const torso = createSculptedLathe(
      [
        [0.0, -0.45],
        [0.2, -0.39],
        [0.255, -0.24],
        [0.245, -0.02],
        [0.268, 0.2],
        [0.215, 0.37],
        [0.0, 0.44],
      ],
      48,
      (p) => {
        const z = p.y; // tras rotar quedará en eje Z
        p.x *= 0.78;
        // Cruz marcada y ligera concavidad en el lomo
        if (p.z > 0) {
          const saddle = Math.exp(-Math.pow((z + 0.03) / 0.14, 2)) * 0.035;
          const withers = Math.exp(-Math.pow((z - 0.19) / 0.09, 2)) * 0.055;
          const croup = Math.exp(-Math.pow((z + 0.26) / 0.13, 2)) * 0.035;
          p.z += withers + croup - saddle;
        } else {
          // Quilla pectoral y vientre recogido
          const chestDrop = Math.exp(-Math.pow((z - 0.22) / 0.15, 2)) * 0.04;
          p.z -= chestDrop;
        }
      },
      (p) => {
        if (p.z < -0.1) return bayBelly.clone();
        if (p.z > 0.15) return bayDark.clone();
        return bayMid.clone();
      }
    );
    torso.rotateX(Math.PI / 2);
    torso.computeVertexNormals();
    if (torso.index && torso.attributes.uv) torso.computeTangents();

    // Cuello musculoso arqueado con cresta dorsal definida
    const neck = createTaperedLimb(
      [
        new THREE.Vector3(0, -0.04, -0.03),
        new THREE.Vector3(0, 0.14, 0.07),
        new THREE.Vector3(0, 0.3, 0.16),
        new THREE.Vector3(0, 0.42, 0.21),
      ],
      [0.185, 0.15, 0.115, 0.092],
      26,
      24,
      {
        aspectFn: (t) => [0.68, 1.18 - t * 0.15],
        colorFn: (t) => tmp.copy(bayMid).lerp(bayDark, t * 0.3),
      }
    );

    // Cráneo equino alargado con planos de mandíbula y frente amplia
    const skull = createSculptedLathe(
      [
        [0.0, -0.17],
        [0.105, -0.12],
        [0.128, -0.02],
        [0.112, 0.09],
        [0.078, 0.17],
        [0.0, 0.21],
      ],
      48,
      (p) => {
        // Estrecha sienes y acentúa carrillos / planos de quijada
        p.x *= 0.72;
        if (p.y < -0.02 && p.z < 0) {
          p.x *= 1.14;
        }
        // Frente ligeramente plana en la cara anterior
        if (p.z > 0.06) {
          p.z *= 0.88;
        }
      }
    );

    // Puente nasal y mandíbula esculpidos (transición continua hacia el hocico)
    const nasalBridge = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.02, 0.06),
        new THREE.Vector3(0, -0.06, 0.18),
        new THREE.Vector3(0, -0.13, 0.29),
      ],
      [0.096, 0.072, 0.056],
      24,
      20,
      {
        aspectFn: (t) => [0.74 - t * 0.08, 1.05 - t * 0.12],
        colorFn: (t) => tmp.copy(bayMid).lerp(new THREE.Color('#533B33'), Math.pow(t, 2.2) * 0.85),
      }
    );

    const jaw = createTaperedLimb(
      [
        new THREE.Vector3(0, -0.06, -0.01),
        new THREE.Vector3(0, -0.1, 0.11),
        new THREE.Vector3(0, -0.16, 0.24),
      ],
      [0.088, 0.062, 0.044],
      20,
      16,
      {
        aspectFn: () => [0.8, 0.78],
        colorFn: (t) => tmp.copy(bayDark).lerp(new THREE.Color('#4B3832'), Math.pow(t, 1.8) * 0.8),
      }
    );

    // 4 patas anatómicas (muslo/antebrazo → rodilla/corvejón → caña → menudillo → cuartilla) con cabos negros
    const legColor = (t: number): THREE.Color => {
      // Degradado natural a negro carbón en la mitad inferior (cabos negros)
      const darkT = THREE.MathUtils.smoothstep(t, 0.36, 0.68);
      return tmp.copy(bayMid).lerp(blackPoint, darkT);
    };

    const frontLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.56, 0.01),
        new THREE.Vector3(0, 0.42, 0.025),
        new THREE.Vector3(0, 0.31, 0.022), // rodilla/carpo
        new THREE.Vector3(0, 0.17, 0.014), // caña fina
        new THREE.Vector3(0, 0.095, 0.01), // menudillo
        new THREE.Vector3(0, 0.052, 0.022), // cuartilla
      ],
      [0.072, 0.054, 0.043, 0.028, 0.036, 0.032],
      20,
      28,
      { aspectFn: () => [0.88, 1.04], colorFn: legColor }
    );

    const hindLeg = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.58, 0.02),
        new THREE.Vector3(0, 0.43, 0.045), // babilla
        new THREE.Vector3(0, 0.31, -0.045), // corvejón marcado hacia atrás
        new THREE.Vector3(0, 0.16, -0.012), // caña trasera
        new THREE.Vector3(0, 0.095, 0.0), // menudillo
        new THREE.Vector3(0, 0.052, 0.018), // cuartilla
      ],
      [0.105, 0.074, 0.048, 0.03, 0.036, 0.032],
      20,
      30,
      { aspectFn: (t) => [0.85, 1.12 - t * 0.12], colorFn: legColor }
    );

    const hoof = createEquineHoofGeometry();

    // Orejas equinas móviles cóncavas
    const ear: OrganicEarPair = createOrganicEar({
      length: 0.14,
      width: 0.058,
      thickness: 0.016,
      curveBack: 0.012,
      cupDepth: 0.018,
      tipSharpness: 0.45,
    });

    // Crin en negro carbón: 9 mechones curvos independientes a lo largo de la cresta
    const maneStrands = Array.from({ length: 9 }, (_, idx) => {
      const u = idx / 8;
      const startY = 0.43 - u * 0.42;
      const startZ = 0.14 - u * 0.2;
      const wave = Math.sin(idx * 1.4) * 0.018;
      return createTaperedLimb(
        [
          new THREE.Vector3(0.01, startY, startZ),
          new THREE.Vector3(0.065 + wave, startY - 0.07, startZ - 0.035),
          new THREE.Vector3(0.082 - wave, startY - 0.16, startZ - 0.065),
          new THREE.Vector3(0.062, startY - 0.23, startZ - 0.08),
        ],
        [0.026, 0.022, 0.014, 0.003],
        10,
        16,
        { aspectFn: () => [0.65, 1.2] }
      );
    });

    // Copete frontal sobre la frente
    const forelock = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.14, 0.02),
        new THREE.Vector3(0.015, 0.11, 0.11),
        new THREE.Vector3(0.02, 0.04, 0.155),
      ],
      [0.024, 0.018, 0.004],
      10,
      12
    );

    // Cola larga en negro carbón compuesta por 8 mechones independientes
    const tailStrands = Array.from({ length: 8 }, (_, idx) => {
      const a = (idx / 8) * Math.PI * 2;
      const spreadX = Math.cos(a) * 0.028;
      const spreadZ = Math.sin(a) * 0.024;
      const len = 0.48 + (idx % 3) * 0.05;
      return createTaperedLimb(
        [
          new THREE.Vector3(spreadX * 0.25, 0.0, 0.0),
          new THREE.Vector3(spreadX * 0.85, -0.1, -0.11 + spreadZ * 0.4),
          new THREE.Vector3(spreadX * 1.35, -0.28, -0.15 + spreadZ),
          new THREE.Vector3(spreadX * 1.15, -len, -0.1 + spreadZ * 1.2),
        ],
        [0.028, 0.026, 0.018, 0.003],
        10,
        18
      );
    });

    // Lucero blanco orgánico en la frente
    const foreheadStar = createSculptedLathe(
      [
        [0.0, -0.034],
        [0.018, -0.016],
        [0.022, 0.008],
        [0.012, 0.028],
        [0.0, 0.036],
      ],
      24,
      (p) => {
        p.z *= 0.28;
      }
    );

    return {
      torso,
      neck,
      skull,
      nasalBridge,
      jaw,
      frontLeg,
      hindLeg,
      hoof,
      ear,
      maneStrands,
      forelock,
      tailStrands,
      foreheadStar,
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.torso.dispose();
      geo.neck.dispose();
      geo.skull.dispose();
      geo.nasalBridge.dispose();
      geo.jaw.dispose();
      geo.frontLeg.dispose();
      geo.hindLeg.dispose();
      geo.hoof.dispose();
      geo.ear.outer.dispose();
      geo.ear.inner.dispose();
      geo.maneStrands.forEach((g) => g.dispose());
      geo.forelock.dispose();
      geo.tailStrands.forEach((g) => g.dispose());
      geo.foreheadStar.dispose();
    };
  }, [geo]);

  return (
    <group
      ref={rig.root}
      position={[0, 0, 0]}
      rotation={[0, 0.48, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTapPet();
      }}
    >
      {/* 4 patas estilizadas con articulaciones y cascos oscuros asentados en y = 0 */}
      {[
        { x: -0.115, z: 0.24, front: true },
        { x: 0.115, z: 0.24, front: true },
        { x: -0.125, z: -0.27, front: false },
        { x: 0.125, z: -0.27, front: false },
      ].map((leg, idx) => (
        <group key={`hleg-${idx}`} position={[leg.x, 0, leg.z]}>
          <mesh geometry={leg.front ? geo.frontLeg : geo.hindLeg} castShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              normalScale={new THREE.Vector2(0.55, 0.55)}
              roughnessMap={furTex.roughnessMap}
              roughness={0.48}
            />
          </mesh>
          <mesh
            geometry={geo.hoof}
            position={[0, 0, leg.front ? 0.022 : 0.018]}
            castShadow
          >
            <meshPhysicalMaterial
              color="#1A1716"
              roughness={0.28}
              clearcoat={0.45}
              clearcoatRoughness={0.25}
            />
          </mesh>
        </group>
      ))}

      {/* Pelvis -> Espina -> Pecho -> Cuello -> Cabeza */}
      <group ref={rig.pelvis} position={[0, 0.56, 0]}>
        <group ref={rig.spine}>
          <mesh geometry={geo.torso} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={furTex.map}
              normalMap={furTex.normalMap}
              normalScale={new THREE.Vector2(0.5, 0.5)}
              roughnessMap={furTex.roughnessMap}
              roughness={0.44}
            />
          </mesh>

          <group ref={rig.chest} position={[0, 0.06, 0.26]}>
            <group ref={rig.neck} position={[0, 0.02, 0.02]}>
              <mesh geometry={geo.neck} castShadow>
                <meshStandardMaterial
                  vertexColors
                  map={furTex.map}
                  normalMap={furTex.normalMap}
                  normalScale={new THREE.Vector2(0.5, 0.5)}
                  roughnessMap={furTex.roughnessMap}
                  roughness={0.44}
                />
              </mesh>

              {/* Crin negra carbón en mechones curvos independientes */}
              {geo.maneStrands.map((strand, i) => (
                <mesh key={`mane-${i}`} geometry={strand} castShadow>
                  <meshStandardMaterial color="#181615" roughness={0.62} />
                </mesh>
              ))}

              {/* Cabeza equina alargada */}
              <group
                ref={rig.head}
                position={[0, 0.42, 0.21]}
                rotation={[0.42, 0, 0]}
              >
                <mesh geometry={geo.skull} castShadow>
                  <meshStandardMaterial
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    normalScale={new THREE.Vector2(0.45, 0.45)}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.42}
                  />
                </mesh>

                {/* Copete frontal */}
                <mesh geometry={geo.forelock} castShadow>
                  <meshStandardMaterial color="#181615" roughness={0.6} />
                </mesh>

                {/* Lucero blanco en la frente */}
                <mesh
                  geometry={geo.foreheadStar}
                  position={[0, 0.055, 0.115]}
                  rotation={[-0.28, 0, 0]}
                >
                  <meshStandardMaterial color="#F6F1E9" roughness={0.62} />
                </mesh>

                <RealisticEyePair
                  irisTex={irisTex}
                  furTex={furTex}
                  offsetX={0.078}
                  offsetY={0.042}
                  offsetZ={0.088}
                  radius={0.032}
                  yawAngle={0.44}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                />

                {/* Puente nasal, mandíbula y hocico aterciopelado con ollares */}
                <group ref={rig.muzzle}>
                  <mesh geometry={geo.nasalBridge} castShadow>
                    <meshStandardMaterial
                      vertexColors
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughnessMap={furTex.roughnessMap}
                      roughness={0.46}
                    />
                  </mesh>
                  <mesh geometry={geo.jaw} castShadow>
                    <meshStandardMaterial
                      vertexColors
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.48}
                    />
                  </mesh>

                  {/* Punta aterciopelada del hocico gris-parduzco + labios */}
                  <mesh
                    position={[0, -0.145, 0.3]}
                    scale={[0.88, 0.85, 0.92]}
                    castShadow
                  >
                    <sphereGeometry args={[0.054, 18, 18]} />
                    <meshPhysicalMaterial
                      map={noseTex.map}
                      normalMap={noseTex.normalMap}
                      roughnessMap={noseTex.roughnessMap}
                      roughness={0.48}
                      clearcoat={0.22}
                    />
                  </mesh>

                  {/* Ollares esculpidos */}
                  {([-1, 1] as const).map((side) => (
                    <mesh
                      key={`nostril-${side}`}
                      position={[side * 0.028, -0.125, 0.335]}
                      rotation={[0.3, side * 0.45, 0]}
                      scale={[0.65, 1.15, 0.5]}
                    >
                      <sphereGeometry args={[0.014, 10, 10]} />
                      <meshStandardMaterial color="#161110" roughness={0.35} />
                    </mesh>
                  ))}
                </group>

                {/* Orejas equinas móviles dirigidas hacia adelante */}
                <group
                  ref={rig.earL}
                  position={[-0.068, 0.14, -0.025]}
                  rotation={[0.24, 0.25, 0.16]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.46}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#3B2B25" roughness={0.72} />
                  </mesh>
                </group>
                <group
                  ref={rig.earR}
                  position={[0.068, 0.14, -0.025]}
                  rotation={[0.24, -0.25, -0.16]}
                >
                  <mesh geometry={geo.ear.outer} castShadow>
                    <meshStandardMaterial
                      map={furTex.map}
                      normalMap={furTex.normalMap}
                      roughness={0.46}
                    />
                  </mesh>
                  <mesh geometry={geo.ear.inner}>
                    <meshStandardMaterial color="#3B2B25" roughness={0.72} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>

        {/* Cola larga en mechones independientes */}
        <group ref={rig.tailBase} position={[0, 0.11, -0.4]}>
          <group ref={rig.tailMid}>
            <group ref={rig.tailTip}>
              {geo.tailStrands.map((strand, i) => (
                <mesh key={`htail-${i}`} geometry={strand} castShadow>
                  <meshStandardMaterial color="#181615" roughness={0.58} />
                </mesh>
              ))}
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
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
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
        colorFn: (t) => {
          const ring = Math.sin(t * Math.PI * 10) > 0.25 ? 0.85 : 0.1;
          return tmp.copy(tabby).lerp(tabbyDeep, ring);
        },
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
            {/* Pecho esponjoso blanco-crema */}
            <mesh position={[0, -0.04, 0.11]} scale={[0.88, 1.05, 0.72]} castShadow>
              <sphereGeometry args={[0.145, 22, 22]} />
              <meshStandardMaterial
                color="#F7F1E8"
                normalMap={furTex.normalMap}
                roughness={0.8}
              />
            </mesh>

            <group ref={rig.neck} position={[0, 0.11, 0.01]}>
              <group ref={rig.head} position={[0, 0.11, 0.03]}>
                <mesh geometry={geo.skull} castShadow>
                  <meshStandardMaterial
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.7}
                  />
                </mesh>

                {/* Ojos almendrados verde-ámbar con pupila elíptica vertical */}
                <RealisticEyePair
                  irisTex={irisTex}
                  furTex={furTex}
                  offsetX={0.084}
                  offsetY={0.025}
                  offsetZ={0.145}
                  radius={0.045}
                  yawAngle={0.14}
                  tiltZ={-0.08}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                />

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
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
  collarTex: PBRTextureSet;
  medallionTex: MedallionTextureSet;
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
            <mesh position={[0, -0.03, 0.125]} scale={[0.92, 1.12, 0.72]} castShadow>
              <sphereGeometry args={[0.17, 24, 24]} />
              <meshStandardMaterial
                color="#EFE0C2"
                normalMap={furTex.normalMap}
                roughness={0.82}
              />
            </mesh>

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
                    position={[side * 0.082, 0.095, 0.165]}
                    rotation={[0.2, side * 0.15, side * -0.18]}
                  >
                    <meshStandardMaterial color="#B8833D" roughness={0.74} />
                  </mesh>
                ))}

                <RealisticEyePair
                  irisTex={irisTex}
                  furTex={furTex}
                  offsetX={0.082}
                  offsetY={0.042}
                  offsetZ={0.168}
                  radius={0.04}
                  yawAngle={0.1}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                />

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
  onTapPet,
}: {
  rig: PetRigRefs;
  furTex: PBRTextureSet;
  irisTex: THREE.CanvasTexture;
  noseTex: PBRTextureSet;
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
              <group ref={rig.head} position={[0, 0.11, 0.04]}>
                <mesh geometry={geo.skull} castShadow>
                  <meshStandardMaterial
                    map={furTex.map}
                    normalMap={furTex.normalMap}
                    roughnessMap={furTex.roughnessMap}
                    roughness={0.8}
                  />
                </mesh>

                {/* Papada suave bajo el mentón */}
                <mesh
                  geometry={geo.dewlap}
                  position={[0, -0.11, 0.06]}
                  rotation={[0.25, 0, 0]}
                  castShadow
                >
                  <meshStandardMaterial
                    color="#FAF6EF"
                    normalMap={furTex.normalMap}
                    roughness={0.85}
                  />
                </mesh>

                {/* Ojos oscuros grandes y brillantes ubicados lateralmente */}
                <RealisticEyePair
                  irisTex={irisTex}
                  furTex={furTex}
                  offsetX={0.112}
                  offsetY={0.032}
                  offsetZ={0.108}
                  radius={0.042}
                  yawAngle={0.62}
                  upperLidL={rig.upperLidL}
                  lowerLidL={rig.lowerLidL}
                  upperLidR={rig.upperLidR}
                  lowerLidR={rig.lowerLidR}
                />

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
function PetScene({
  species,
  fedToday,
  pettedToday,
  hasCheckedInToday = false,
  feedTrigger,
  petTrigger,
  onTapPet,
}: StreakPet3DProps) {
  const reducedMotion = usePrefersReducedMotion();

  const rootRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const spineRef = useRef<THREE.Group>(null);
  const chestRef = useRef<THREE.Group>(null);
  const neckRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const earLRef = useRef<THREE.Group>(null);
  const earRRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Group>(null);
  const upperLidLRef = useRef<THREE.Mesh>(null);
  const lowerLidLRef = useRef<THREE.Mesh>(null);
  const upperLidRRef = useRef<THREE.Mesh>(null);
  const lowerLidRRef = useRef<THREE.Mesh>(null);
  const tongueRef = useRef<THREE.Mesh>(null);
  const tailBaseRef = useRef<THREE.Group>(null);
  const tailMidRef = useRef<THREE.Group>(null);
  const tailTipRef = useRef<THREE.Group>(null);

  const bowlRef = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Mesh>(null);
  const auraRef = useRef<THREE.Mesh>(null);

  const simRef = useRef({
    state: (hasCheckedInToday ? 'sleeping' : 'idle') as PetAnimationState,
    eatTimer: 0,
    happyTimer: 0,
    jumpY: 0,
    jumpVel: 0,
    squash: 0,
    squashVel: 0,
    blinkTimer: 3.4,
    isBlinking: false,
    blinkAmount: 0,
  });

  const happyBurstRef = useRef(0);
  const eatCrumbsRef = useRef(0);
  const sleepingFlagRef = useRef(hasCheckedInToday);
  const prevFeedRef = useRef(feedTrigger);
  const prevPetRef = useRef(petTrigger);

  // Geometrías del diorama natural
  const dioramaGeo = useMemo(() => {
    const mound = createMoundGeometry();
    const bowl = createBowlGeometry();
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
    return { mound, bowl, stoneA, stoneB, stoneC, daisyPetal };
  }, []);

  // Texturas PBR procedurales
  const earthTex = useMemo(() => createEarthTextures(), []);
  const furTex = useMemo(() => createFurTextures(species), [species]);
  const irisTex = useMemo(() => createEyeIrisTexture(species), [species]);
  const noseTex = useMemo(() => createNoseTextures(species), [species]);
  const collarTex = useMemo(() => createCollarTextures(), []);
  const medallionTex = useMemo(() => createMedallionWTexture(), []);

  useEffect(() => {
    return () => {
      dioramaGeo.mound.dispose();
      dioramaGeo.bowl.dispose();
      dioramaGeo.stoneA.dispose();
      dioramaGeo.stoneB.dispose();
      dioramaGeo.stoneC.dispose();
      dioramaGeo.daisyPetal.dispose();
      earthTex.dispose();
      collarTex.dispose();
      medallionTex.dispose();
    };
  }, [dioramaGeo, earthTex, collarTex, medallionTex]);

  useEffect(() => {
    return () => {
      furTex.dispose();
      irisTex.dispose();
      noseTex.dispose();
    };
  }, [furTex, irisTex, noseTex]);

  useEffect(() => {
    if (feedTrigger > prevFeedRef.current) {
      simRef.current.eatTimer = 2.4;
      simRef.current.jumpVel = 2.0;
      eatCrumbsRef.current = 2.4;
    }
    prevFeedRef.current = feedTrigger;
  }, [feedTrigger]);

  useEffect(() => {
    if (petTrigger > prevPetRef.current) {
      simRef.current.happyTimer = 2.3;
      simRef.current.jumpVel = 3.5;
      happyBurstRef.current = 2.3;
    }
    prevPetRef.current = petTrigger;
  }, [petTrigger]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const sim = simRef.current;

    if (sim.eatTimer > 0) sim.eatTimer = Math.max(0, sim.eatTimer - dt);
    if (sim.happyTimer > 0) sim.happyTimer = Math.max(0, sim.happyTimer - dt);
    happyBurstRef.current = sim.happyTimer;
    eatCrumbsRef.current = sim.eatTimer;

    if (sim.eatTimer > 0) {
      sim.state = 'eating';
    } else if (sim.happyTimer > 0) {
      sim.state = 'happy';
    } else if (hasCheckedInToday) {
      sim.state = 'sleeping';
    } else {
      sim.state = 'idle';
    }
    sleepingFlagRef.current = sim.state === 'sleeping';

    // Salto vertical + resorte squash & stretch
    if (sim.jumpY > 0 || sim.jumpVel > 0) {
      sim.jumpVel -= 15.0 * dt;
      sim.jumpY += sim.jumpVel * dt;
      if (sim.jumpY <= 0) {
        sim.jumpY = 0;
        sim.squashVel = -Math.min(0.42, Math.abs(sim.jumpVel) * 0.1);
        sim.jumpVel = 0;
      }
    }

    const targetSquash = sim.jumpVel > 0.6 ? 0.1 : 0;
    const squashForce = (targetSquash - sim.squash) * 140 - sim.squashVel * 14;
    sim.squashVel += squashForce * dt;
    sim.squash = THREE.MathUtils.clamp(sim.squash + sim.squashVel * dt, -0.2, 0.2);

    if (rootRef.current) {
      const s = reducedMotion ? 0 : sim.squash;
      const scaleY = 1 + s;
      const scaleXZ = 1 / Math.sqrt(Math.max(0.55, scaleY));
      rootRef.current.position.y = sim.jumpY;
      rootRef.current.scale.set(scaleXZ, scaleY, scaleXZ);

      const targetYaw =
        species === 'caballo' ? 0.48 : species === 'gato' ? -0.22 : species === 'conejo' ? 0.08 : 0;
      const joySpin =
        sim.state === 'happy' && !reducedMotion
          ? Math.sin(t * 8.5) * 0.14
          : 0;
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        targetYaw + joySpin,
        9,
        dt
      );
    }

    // Respiración torácica suave
    if (chestRef.current && !reducedMotion) {
      const breathRate = sim.state === 'sleeping' ? 1.5 : 2.3;
      const breathAmp = sim.state === 'sleeping' ? 0.028 : 0.016;
      const b = Math.sin(t * breathRate) * breathAmp;
      chestRef.current.scale.set(1 + b, 1 + b * 0.6, 1 + b);
    }

    // Inclinación del torso al comer / dormir
    if (spineRef.current) {
      const targetSpineX =
        sim.state === 'eating'
          ? 0.22
          : sim.state === 'sleeping'
            ? 0.12
            : 0;
      spineRef.current.rotation.x = THREE.MathUtils.damp(
        spineRef.current.rotation.x,
        targetSpineX,
        7,
        dt
      );
    }

    // Seguimiento suave de la cabeza al cursor
    if (headRef.current) {
      let targetHeadY = 0;
      let targetHeadX = species === 'caballo' ? 0.42 : 0;
      let targetHeadZ = 0;

      if (sim.state === 'eating') {
        targetHeadY = -0.48;
        targetHeadX = (species === 'caballo' ? 0.84 : 0.44) + (reducedMotion ? 0 : Math.sin(t * 14) * 0.1);
      } else if (sim.state === 'sleeping') {
        targetHeadX = (species === 'caballo' ? 0.65 : 0.26);
        targetHeadZ = 0.1;
      } else if (!reducedMotion) {
        targetHeadY = THREE.MathUtils.clamp(state.pointer.x * 0.36, -0.4, 0.4);
        targetHeadX += THREE.MathUtils.clamp(-state.pointer.y * 0.22, -0.2, 0.22);
        if (sim.state === 'happy') {
          targetHeadZ = Math.sin(t * 7) * 0.1;
        }
      }

      headRef.current.rotation.y = THREE.MathUtils.damp(headRef.current.rotation.y, targetHeadY, 7, dt);
      headRef.current.rotation.x = THREE.MathUtils.damp(headRef.current.rotation.x, targetHeadX, 7, dt);
      headRef.current.rotation.z = THREE.MathUtils.damp(headRef.current.rotation.z, targetHeadZ, 7, dt);
    }

    // Parpadeo natural orgánico cada 3 - 5 segundos mediante rotación de párpados
    sim.blinkTimer -= dt;
    if (sim.blinkTimer <= 0) {
      sim.isBlinking = !sim.isBlinking;
      sim.blinkTimer = sim.isBlinking ? 0.14 : 3.0 + ((Math.sin(t * 5.7) + 1) * 1.0);
    }
    const targetBlink = sim.state === 'sleeping' || sim.isBlinking ? 1 : 0;
    sim.blinkAmount = THREE.MathUtils.damp(sim.blinkAmount, targetBlink, 24, dt);

    const upperRot = THREE.MathUtils.lerp(-0.78, 0.08, sim.blinkAmount);
    const lowerRot = THREE.MathUtils.lerp(0.85, 0.04, sim.blinkAmount);
    if (upperLidLRef.current) upperLidLRef.current.rotation.x = upperRot;
    if (upperLidRRef.current) upperLidRRef.current.rotation.x = upperRot;
    if (lowerLidLRef.current) lowerLidLRef.current.rotation.x = lowerRot;
    if (lowerLidRRef.current) lowerLidRRef.current.rotation.x = lowerRot;

    // Lengüita feliz del cachorro
    if (tongueRef.current) {
      tongueRef.current.visible = sim.state === 'happy' || fedToday;
      if (tongueRef.current.visible && !reducedMotion) {
        tongueRef.current.rotation.x = 0.35 + Math.sin(t * 12) * 0.12;
      }
    }

    // Temblor suave de nariz del conejo al olfatear / masticación al comer
    if (muzzleRef.current && !reducedMotion) {
      if (species === 'conejo' && sim.state !== 'sleeping') {
        muzzleRef.current.position.y = -0.02 + Math.sin(t * 17) * 0.005;
      } else if (sim.state === 'eating') {
        muzzleRef.current.scale.y = 1 + Math.sin(t * 16) * 0.06;
      } else {
        muzzleRef.current.scale.y = THREE.MathUtils.damp(muzzleRef.current.scale.y, 1, 8, dt);
      }
    }

    // Movimiento natural secundario de orejas
    if (earLRef.current && earRRef.current && !reducedMotion) {
      const jumpImpulse = sim.jumpVel * 0.05;
      const earWave =
        sim.state === 'happy'
          ? Math.sin(t * 10) * 0.12
          : Math.sin(t * 2.1) * 0.035;
      const baseZ =
        species === 'perro' ? 0.28 : species === 'conejo' ? 0.11 : species === 'gato' ? 0.24 : 0.16;
      earLRef.current.rotation.z = THREE.MathUtils.damp(
        earLRef.current.rotation.z,
        baseZ + earWave + jumpImpulse,
        10,
        dt
      );
      earRRef.current.rotation.z = THREE.MathUtils.damp(
        earRRef.current.rotation.z,
        -baseZ - earWave - jumpImpulse,
        10,
        dt
      );
    }

    // Cola con onda sinusoidal
    if (tailBaseRef.current && tailMidRef.current && tailTipRef.current && !reducedMotion) {
      const speed =
        sim.state === 'happy'
          ? 11
          : sim.state === 'sleeping'
            ? 1.2
            : species === 'perro'
              ? 7.2
              : 2.5;
      const amp = sim.state === 'sleeping' ? 0.08 : sim.state === 'happy' ? 0.38 : 0.2;
      tailBaseRef.current.rotation.y = Math.sin(t * speed) * amp;
      tailMidRef.current.rotation.y = Math.sin(t * speed - 0.6) * amp * 0.7;
      tailTipRef.current.rotation.y = Math.sin(t * speed - 1.2) * amp * 0.5;
    }

    if (bowlRef.current) {
      bowlRef.current.visible = sim.eatTimer > 0 || fedToday;
    }

    if (ballRef.current) {
      ballRef.current.visible = sim.happyTimer > 0;
      if (ballRef.current.visible) {
        ballRef.current.position.set(
          0.62,
          0.1 + Math.abs(Math.sin(t * 7.5)) * 0.42,
          0.46
        );
        ballRef.current.rotation.x += dt * 4;
      }
    }

    if (auraRef.current) {
      auraRef.current.visible = fedToday && pettedToday;
      auraRef.current.rotation.z += dt * 0.7;
    }
  });

  const rigRefs: PetRigRefs = {
    root: rootRef,
    pelvis: pelvisRef,
    spine: spineRef,
    chest: chestRef,
    neck: neckRef,
    head: headRef,
    earL: earLRef,
    earR: earRRef,
    muzzle: muzzleRef,
    upperLidL: upperLidLRef,
    lowerLidL: lowerLidLRef,
    upperLidR: upperLidRRef,
    lowerLidR: lowerLidRRef,
    tongue: tongueRef,
    tailBase: tailBaseRef,
    tailMid: tailMidRef,
    tailTip: tailTipRef,
  };

  const handleTap = () => {
    simRef.current.jumpVel = 3.5;
    simRef.current.happyTimer = 2.0;
    happyBurstRef.current = 2.0;
    onTapPet();
  };

  return (
    <>
      <StudioLighting fogNear={7} fogFar={16} showContactShadow={false} />
      {/* Luz de contra adicional para realzar el borde del pelaje (rim light) */}
      <directionalLight position={[-2.6, 2.8, -4.0]} color="#FFF2D6" intensity={1.15} />

      <group position={[0, -0.45, 0]}>
        {/* Montículo orgánico de tierra fértil #7D634B con normalMap granuloso */}
        <mesh geometry={dioramaGeo.mound} receiveShadow>
          <meshStandardMaterial
            map={earthTex.map}
            normalMap={earthTex.normalMap}
            roughnessMap={earthTex.roughnessMap}
            roughness={0.92}
          />
        </mesh>

        {/* Briznas de césped verde natural mecidas por el viento */}
        <GrassField reducedMotion={reducedMotion} />

        {/* Pequeñas margaritas silvestres */}
        {[
          [-0.95, 0.015, 0.52],
          [0.92, 0.015, 0.42],
          [-0.78, 0.015, -0.74],
          [0.68, 0.012, -0.82],
        ].map(([fx, fy, fz], idx) => (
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

        {/* Piedras naturales grises erosionadas */}
        <mesh geometry={dioramaGeo.stoneA} position={[-1.12, 0.015, 0.22]} castShadow>
          <meshStandardMaterial color="#969087" roughness={0.9} />
        </mesh>
        <mesh geometry={dioramaGeo.stoneB} position={[1.08, 0.01, -0.34]} castShadow>
          <meshStandardMaterial color="#837E76" roughness={0.92} />
        </mesh>
        <mesh geometry={dioramaGeo.stoneC} position={[0.95, 0.008, 0.65]} castShadow>
          <meshStandardMaterial color="#A39D93" roughness={0.88} />
        </mesh>

        {/* Arco metálico fino en oro satinado detrás */}
        <mesh position={[0, 0.22, -0.98]}>
          <torusGeometry args={[1.22, 0.017, 14, 72, Math.PI]} />
          <meshStandardMaterial color="#C49A45" metalness={0.88} roughness={0.22} />
        </mesh>

        {/* Aura dorada al completar Energía y Felicidad al 100% */}
        <mesh
          ref={auraRef}
          position={[0, 0.015, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          visible={false}
        >
          <torusGeometry args={[0.98, 0.02, 12, 56]} />
          <meshStandardMaterial
            color="#D4AF37"
            emissive="#F5C451"
            emissiveIntensity={0.95}
          />
        </mesh>

        {/* Mascota 100% procedural y offline según especie */}
        {species === 'caballo' && (
          <CaballoRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
            onTapPet={handleTap}
          />
        )}
        {species === 'gato' && (
          <GatoRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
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
            onTapPet={handleTap}
          />
        )}
        {species === 'conejo' && (
          <ConejoRig
            rig={rigRefs}
            furTex={furTex}
            irisTex={irisTex}
            noseTex={noseTex}
            onTapPet={handleTap}
          />
        )}

        {/* Partículas y estados */}
        <HappinessParticles burstRef={happyBurstRef} />
        <EatingCrumbs eatRef={eatCrumbsRef} />
        <SleepZzz activeRef={sleepingFlagRef} />

        {/* Plato de cerámica editorial 3D al Alimentar */}
        <group ref={bowlRef} position={[-0.64, 0, 0.45]} visible={false}>
          <mesh geometry={dioramaGeo.bowl} castShadow receiveShadow>
            <meshStandardMaterial color="#FAF6EE" roughness={0.22} />
          </mesh>
          {species === 'caballo' ? (
            <group position={[0, 0.078, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.072, 16, 16]} />
                <meshPhysicalMaterial color="#C84B28" roughness={0.25} clearcoat={0.65} />
              </mesh>
              <mesh position={[0.018, 0.072, 0]} rotation={[0, 0, -0.4]}>
                <sphereGeometry args={[0.022, 10, 10]} />
                <meshStandardMaterial color="#4D7A3C" roughness={0.5} />
              </mesh>
            </group>
          ) : species === 'conejo' ? (
            <group position={[0, 0.068, 0]} rotation={[0.45, 0.5, 0.85]}>
              <mesh geometry={dioramaGeo.daisyPetal} scale={[3.4, 3.8, 3.6]} castShadow>
                <meshStandardMaterial color="#E66924" roughness={0.45} />
              </mesh>
              <mesh position={[0, -0.025, 0]}>
                <sphereGeometry args={[0.028, 10, 10]} />
                <meshStandardMaterial color="#4D7A3C" roughness={0.6} />
              </mesh>
            </group>
          ) : species === 'gato' ? (
            <mesh position={[0, 0.056, 0]} rotation={[0.18, 0.4, 0]} scale={[1.3, 0.45, 0.85]}>
              <sphereGeometry args={[0.062, 14, 14]} />
              <meshStandardMaterial color="#F28C6A" roughness={0.36} />
            </mesh>
          ) : (
            <group position={[0, 0.045, 0]}>
              {[
                [-0.04, 0.01, 0.02],
                [0.04, 0.015, -0.02],
                [0, 0.03, 0],
                [-0.02, 0.012, -0.04],
                [0.03, 0.01, 0.04],
              ].map(([kx, ky, kz], i) => (
                <mesh key={i} position={[kx, ky, kz]}>
                  <sphereGeometry args={[0.026, 10, 10]} />
                  <meshStandardMaterial color="#6B3F21" roughness={0.75} />
                </mesh>
              ))}
            </group>
          )}
        </group>

        {/* Pelota de juguete 3D al Acariciar / Jugar */}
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
