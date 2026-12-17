import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { AssetLoader3D } from './AssetLoader3D';
import {
  calibrateSRGBColor,
  createStudioPhysicalMaterial,
  useDispose3D,
} from './studioMaterials';
import { ThreeStageWrapper } from './ThreeStageWrapper';

export type MysteryRarity = 'Clásico' | 'Especial' | 'Edición Dorada';

export interface MysteryBox3DCanvasProps {
  boxState: 'idle' | 'shaking' | 'revealed';
  sealTaps: number;
  rarity: MysteryRarity;
  onTapBox: () => void;
  fallback2d: ReactNode;
  overlay?: ReactNode;
}

interface BurstSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  scale: number;
}

const SPARK_COUNT = 36;
const _dummy = new THREE.Object3D();

const RARITY_PALETTE: Record<
  MysteryRarity,
  { box: string; ribbon: string; seal: string; glow: string }
> = {
  Clásico: {
    box: '#1A1816',
    ribbon: '#EAE3D5',
    seal: '#C84B28',
    glow: '#FDE68A',
  },
  Especial: {
    box: '#1A1816',
    ribbon: '#C84B28',
    seal: '#C49A45',
    glow: '#FCA5A5',
  },
  'Edición Dorada': {
    box: '#1A1816',
    ribbon: '#C84B28',
    seal: '#C49A45',
    glow: '#FCD34D',
  },
};

function buildRoundedBoxExtrude(
  w: number,
  h: number,
  d: number,
  r: number
): THREE.ExtrudeGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function MysteryBoxScene({
  boxState,
  sealTaps,
  rarity,
  onTapBox,
}: Omit<MysteryBox3DCanvasProps, 'fallback2d' | 'overlay'>) {
  const { camera } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);
  const lidPivotRef = useRef<THREE.Group>(null);
  const gemRef = useRef<THREE.Group>(null);
  const sealGroupRef = useRef<THREE.Group>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const lightShaftRef = useRef<THREE.Mesh>(null);
  const instancedBurstRef = useRef<THREE.InstancedMesh>(null);
  const camLookAtRef = useRef(new THREE.Vector3(0, 0.72, 0));

  const prevTapsRef = useRef(sealTaps);
  const prevStateRef = useRef(boxState);
  const tapRecoilRef = useRef(0);
  const shockwaveAnimRef = useRef({ active: false, age: 0 });

  const sparksRef = useRef<BurstSpark[]>(
    Array.from({ length: SPARK_COUNT }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      life: 0,
      maxLife: 1,
      scale: 1,
    }))
  );

  const palette = RARITY_PALETTE[rarity];

  const geometries = useMemo(() => {
    return {
      chestBody: buildRoundedBoxExtrude(1.38, 0.78, 1.38, 0.09),
      chestLid: buildRoundedBoxExtrude(1.46, 0.21, 1.46, 0.1),
      cornerGuard: new THREE.BoxGeometry(0.18, 0.22, 0.18),
      shockRing: new THREE.RingGeometry(0.45, 0.62, 40),
      burstFlake: new THREE.OctahedronGeometry(0.048, 0),
    };
  }, []);

  const materials = useMemo(() => {
    const charcoalBody = createStudioPhysicalMaterial('satinCharcoal', {
      color: calibrateSRGBColor(palette.box),
    });
    const brushedBrass = createStudioPhysicalMaterial('brushedBrass');
    const terracottaRibbon = createStudioPhysicalMaterial('enamelTerracotta', {
      color: calibrateSRGBColor(palette.ribbon),
      roughness: 0.24,
      metalness: 0.18,
    });
    const waxSeal = createStudioPhysicalMaterial('enamelTerracotta', {
      color: calibrateSRGBColor('#C84B28'),
      roughness: 0.28,
      clearcoat: 0.75,
    });
    const energyGlow = new THREE.MeshStandardMaterial({
      color: calibrateSRGBColor('#FDE68A'),
      emissive: calibrateSRGBColor(palette.glow),
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.2,
      toneMapped: false,
    });
    const shockMat = new THREE.MeshBasicMaterial({
      color: calibrateSRGBColor('#FBBF24').multiplyScalar(2.3),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const shaftMat = new THREE.MeshBasicMaterial({
      color: calibrateSRGBColor('#FDE68A').multiplyScalar(1.45),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const burstMat = new THREE.MeshStandardMaterial({
      color: calibrateSRGBColor('#FEF3C7'),
      emissive: calibrateSRGBColor('#F59E0B'),
      emissiveIntensity: 1.7,
      metalness: 0.9,
      roughness: 0.15,
      toneMapped: false,
    });
    return {
      charcoalBody,
      brushedBrass,
      terracottaRibbon,
      waxSeal,
      energyGlow,
      shockMat,
      shaftMat,
      burstMat,
    };
  }, [palette.box, palette.ribbon, palette.glow]);

  useDispose3D([
    ...Object.values(geometries),
    ...Object.values(materials),
  ]);

  // Detectar progreso de toques y apertura para lanzar impulsos y explosión de partículas
  useEffect(() => {
    if (sealTaps > prevTapsRef.current) {
      tapRecoilRef.current = 1;
      shockwaveAnimRef.current = { active: true, age: 0 };
    }
    prevTapsRef.current = sealTaps;
  }, [sealTaps]);

  useEffect(() => {
    if (boxState === 'revealed' && prevStateRef.current !== 'revealed') {
      shockwaveAnimRef.current = { active: true, age: 0 };
      sparksRef.current.forEach((p, idx) => {
        const angle = (idx / SPARK_COUNT) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.2 + Math.random() * 1.9;
        p.active = true;
        p.x = (Math.random() - 0.5) * 0.3;
        p.y = 0.92;
        p.z = (Math.random() - 0.5) * 0.3;
        p.vx = Math.cos(angle) * speed;
        p.vy = 2.4 + Math.random() * 1.9;
        p.vz = Math.sin(angle) * speed;
        p.rx = Math.random() * Math.PI;
        p.ry = Math.random() * Math.PI;
        p.maxLife = 0.95 + Math.random() * 0.45;
        p.life = p.maxLife;
        p.scale = 0.75 + Math.random() * 0.6;
      });
    }
    prevStateRef.current = boxState;
  }, [boxState]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const t = state.clock.elapsedTime;

    if (tapRecoilRef.current > 0.001) {
      tapRecoilRef.current = THREE.MathUtils.damp(tapRecoilRef.current, 0, 12, dt);
    }

    // Energía progresiva del sello "V" (0 -> 1 -> 2 -> shaking/revealed con Selective Bloom)
    const targetEnergy =
      boxState === 'revealed'
        ? 2.4
        : boxState === 'shaking'
          ? 2.95 + Math.sin(t * 28) * 0.45
          : 0.32 + sealTaps * 0.78;
    materials.energyGlow.emissiveIntensity = THREE.MathUtils.damp(
      materials.energyGlow.emissiveIntensity,
      targetEnergy,
      10,
      dt
    );

    if (rootGroupRef.current) {
      if (boxState === 'shaking') {
        rootGroupRef.current.rotation.z = Math.sin(t * 38) * 0.12;
        rootGroupRef.current.rotation.x = Math.cos(t * 30) * 0.08;
        rootGroupRef.current.position.y = 0.22 + Math.abs(Math.sin(t * 24)) * 0.14;
        const squash = 1 + Math.sin(t * 28) * 0.045;
        rootGroupRef.current.scale.set(squash, 1 / squash, squash);
      } else if (boxState === 'revealed') {
        rootGroupRef.current.rotation.z = THREE.MathUtils.damp(
          rootGroupRef.current.rotation.z,
          0,
          10,
          dt
        );
        rootGroupRef.current.rotation.x = THREE.MathUtils.damp(
          rootGroupRef.current.rotation.x,
          0,
          10,
          dt
        );
        rootGroupRef.current.rotation.y += dt * 0.34;
        rootGroupRef.current.position.y = THREE.MathUtils.damp(
          rootGroupRef.current.position.y,
          0.12,
          8,
          dt
        );
        rootGroupRef.current.scale.x = THREE.MathUtils.damp(
          rootGroupRef.current.scale.x,
          1,
          10,
          dt
        );
        rootGroupRef.current.scale.y = THREE.MathUtils.damp(
          rootGroupRef.current.scale.y,
          1,
          10,
          dt
        );
        rootGroupRef.current.scale.z = THREE.MathUtils.damp(
          rootGroupRef.current.scale.z,
          1,
          10,
          dt
        );
      } else {
        const tapKick = sealTaps * 0.032 + tapRecoilRef.current * 0.16;
        rootGroupRef.current.rotation.y = Math.sin(t * 0.85) * 0.22;
        rootGroupRef.current.rotation.z = Math.sin(t * 16) * tapKick * 0.28;
        rootGroupRef.current.position.y = 0.16 + Math.sin(t * 2.1) * 0.055;
        const tapBounce = 1 - tapRecoilRef.current * 0.07;
        rootGroupRef.current.scale.set(
          1 + tapRecoilRef.current * 0.05,
          tapBounce,
          1 + tapRecoilRef.current * 0.05
        );
      }
    }

    // Articulación progresiva de la tapa
    if (lidPivotRef.current) {
      const targetLidRotX =
        boxState === 'revealed'
          ? -Math.PI * 0.68
          : boxState === 'shaking'
            ? -0.22 - Math.abs(Math.sin(t * 24)) * 0.09
            : -sealTaps * 0.065;
      lidPivotRef.current.rotation.x = THREE.MathUtils.damp(
        lidPivotRef.current.rotation.x,
        targetLidRotX,
        8.5,
        dt
      );
    }

    // Medallón "V" (desaparece al romper el sello en apertura)
    if (sealGroupRef.current) {
      const sealScale = boxState === 'revealed' ? 0.01 : 1 + sealTaps * 0.05;
      const nextS = THREE.MathUtils.damp(
        sealGroupRef.current.scale.x,
        sealScale,
        12,
        dt
      );
      sealGroupRef.current.scale.set(nextS, nextS, nextS);
      sealGroupRef.current.visible = nextS > 0.04;
    }

    // Haz de luz dorado interior al abrir
    if (lightShaftRef.current) {
      const targetOpacity = boxState === 'revealed' ? 0.24 : sealTaps * 0.045;
      materials.shaftMat.opacity = THREE.MathUtils.damp(
        materials.shaftMat.opacity,
        targetOpacity,
        7,
        dt
      );
      lightShaftRef.current.visible = materials.shaftMat.opacity > 0.015;
    }

    // Emblema premio flotante al abrir
    if (gemRef.current) {
      const targetGemY =
        boxState === 'revealed' ? 1.24 + Math.sin(t * 2.7) * 0.065 : 0.34;
      const targetGemScale = boxState === 'revealed' ? 1 : 0.01;
      gemRef.current.position.y = THREE.MathUtils.damp(
        gemRef.current.position.y,
        targetGemY,
        7.5,
        dt
      );
      gemRef.current.rotation.y += dt * 1.35;
      const s = THREE.MathUtils.damp(gemRef.current.scale.x, targetGemScale, 8, dt);
      gemRef.current.scale.set(s, s, s);
      gemRef.current.visible = s > 0.04;
    }

    // Onda expansiva radial al tocar sello / abrir
    if (shockwaveRef.current) {
      const sw = shockwaveAnimRef.current;
      if (sw.active) {
        sw.age += dt;
        const duration = boxState === 'revealed' ? 0.65 : 0.36;
        const p = Math.min(1, sw.age / duration);
        const radius = boxState === 'revealed' ? 0.8 + p * 2.2 : 0.6 + p * 1.1;
        shockwaveRef.current.visible = true;
        shockwaveRef.current.scale.set(radius, radius, 1);
        materials.shockMat.opacity = (1 - p) * (boxState === 'revealed' ? 0.92 : 0.65);
        if (p >= 1) {
          sw.active = false;
          shockwaveRef.current.visible = false;
        }
      } else {
        shockwaveRef.current.visible = false;
      }
    }

    // Partículas de celebración InstancedMesh (sin GC por frame)
    const burstMesh = instancedBurstRef.current;
    if (burstMesh) {
      const pool = sparksRef.current;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const p = pool[i];
        if (!p.active) {
          _dummy.position.set(0, -99, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          burstMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 4.1 * dt;
        p.rx += 6.5 * dt;
        p.ry += 5.4 * dt;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          _dummy.position.set(0, -99, 0);
          _dummy.scale.set(0, 0, 0);
        } else {
          const s = p.scale * Math.sin((p.life / p.maxLife) * Math.PI * 0.9);
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.rx, p.ry, 0);
          _dummy.scale.set(s, s * 0.45, s * 1.2);
        }
        _dummy.updateMatrix();
        burstMesh.setMatrixAt(i, _dummy.matrix);
      }
      burstMesh.instanceMatrix.needsUpdate = true;
    }

    // Micro-coreografía de cámara al abrir
    const targetCamY = boxState === 'revealed' ? 2.05 : 1.85;
    const targetCamZ = boxState === 'revealed' ? 3.85 : 4.12;
    const targetLookY = boxState === 'revealed' ? 0.94 : 0.72;
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, dt);
    camLookAtRef.current.y = THREE.MathUtils.damp(
      camLookAtRef.current.y,
      targetLookY,
      5,
      dt
    );
    camera.lookAt(camLookAtRef.current);
  });

  return (
    <group>
      <group
        ref={rootGroupRef}
        position={[0, 0.16, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onTapBox();
        }}
      >
        <AssetLoader3D
          modelName="mystery-box"
          fallback={
            <group>
              {/* Cuerpo rígido en carbón satinado #1A1816 */}
              <mesh
                geometry={geometries.chestBody}
                material={materials.charcoalBody}
                castShadow
                receiveShadow
              />

              {/* 4 cantoneras inferiores en latón cepillado #C49A45 */}
              {[
                [-0.63, 0.13, -0.63],
                [0.63, 0.13, -0.63],
                [-0.63, 0.13, 0.63],
                [0.63, 0.13, 0.63],
              ].map(([cx, cy, cz], idx) => (
                <mesh
                  key={`base-corner-${idx}`}
                  position={[cx, cy, cz]}
                  geometry={geometries.cornerGuard}
                  material={materials.brushedBrass}
                  castShadow
                />
              ))}

              {/* Cintas cruzadas en terracota/oro */}
              <mesh
                position={[0, 0.4, 0]}
                material={materials.terracottaRibbon}
                castShadow
              >
                <boxGeometry args={[0.22, 0.82, 1.43]} />
              </mesh>
              <mesh
                position={[0, 0.4, 0]}
                material={materials.terracottaRibbon}
                castShadow
              >
                <boxGeometry args={[1.43, 0.82, 0.22]} />
              </mesh>

              {/* Ribetes dorados de la cinta */}
              <mesh position={[0, 0.4, 0]} material={materials.brushedBrass}>
                <boxGeometry args={[0.25, 0.81, 1.42]} />
              </mesh>

              {/* Interior forrado con núcleo dorado cálido */}
              <mesh position={[0, 0.78, 0]}>
                <boxGeometry args={[1.22, 0.04, 1.22]} />
                <meshStandardMaterial
                  color="#141210"
                  roughness={0.75}
                  metalness={0.12}
                />
              </mesh>
              <mesh position={[0, 0.805, 0]} material={materials.energyGlow}>
                <cylinderGeometry args={[0.38, 0.44, 0.025, 32]} />
              </mesh>

              {/* Medallón frontal de lacre "V" con anillo de energía progresiva */}
              <group ref={sealGroupRef} position={[0, 0.52, 0.72]}>
                <mesh
                  rotation={[Math.PI / 2, 0, 0]}
                  material={materials.brushedBrass}
                  castShadow
                >
                  <cylinderGeometry args={[0.22, 0.24, 0.06, 32]} />
                </mesh>
                <mesh
                  rotation={[Math.PI / 2, 0, 0]}
                  position={[0, 0, 0.025]}
                  material={materials.waxSeal}
                >
                  <cylinderGeometry args={[0.16, 0.17, 0.05, 28]} />
                </mesh>
                <mesh position={[0, 0, 0.03]} material={materials.energyGlow}>
                  <torusGeometry args={[0.2, 0.02, 12, 36]} />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.058]}
                    fontSize={0.16}
                    fontWeight={800}
                    color="#F5F1E8"
                    anchorX="center"
                    anchorY="middle"
                  >
                    V
                  </Text>
                </Suspense>
              </group>

              {/* Tapa superior articulada con cantoneras de latón y lazo esculpido */}
              <group ref={lidPivotRef} position={[0, 0.81, -0.73]}>
                <group position={[0, 0.01, 0.73]}>
                  <mesh
                    geometry={geometries.chestLid}
                    material={materials.charcoalBody}
                    castShadow
                    receiveShadow
                  />

                  {/* Cantoneras de tapa */}
                  {[
                    [-0.67, 0.12, -0.67],
                    [0.67, 0.12, -0.67],
                    [-0.67, 0.12, 0.67],
                    [0.67, 0.12, 0.67],
                  ].map(([cx, cy, cz], idx) => (
                    <mesh
                      key={`lid-corner-${idx}`}
                      position={[cx, cy, cz]}
                      scale={[0.95, 0.72, 0.95]}
                      geometry={geometries.cornerGuard}
                      material={materials.brushedBrass}
                      castShadow
                    />
                  ))}

                  {/* Cintas de la tapa */}
                  <mesh
                    position={[0, 0.12, 0]}
                    material={materials.terracottaRibbon}
                  >
                    <boxGeometry args={[0.24, 0.23, 1.52]} />
                  </mesh>
                  <mesh
                    position={[0, 0.12, 0]}
                    material={materials.terracottaRibbon}
                  >
                    <boxGeometry args={[1.52, 0.23, 0.24]} />
                  </mesh>

                  {/* Lazo superior esculpido en latón cepillado */}
                  <mesh
                    position={[-0.19, 0.31, 0]}
                    rotation={[0, 0.25, 0.38]}
                    material={materials.brushedBrass}
                    castShadow
                  >
                    <torusGeometry args={[0.16, 0.044, 14, 28]} />
                  </mesh>
                  <mesh
                    position={[0.19, 0.31, 0]}
                    rotation={[0, -0.25, -0.38]}
                    material={materials.brushedBrass}
                    castShadow
                  >
                    <torusGeometry args={[0.16, 0.044, 14, 28]} />
                  </mesh>
                  <mesh
                    position={[0, 0.27, 0]}
                    material={materials.brushedBrass}
                    castShadow
                  >
                    <sphereGeometry args={[0.092, 16, 16]} />
                  </mesh>
                </group>
              </group>
            </group>
          }
        />

        {/* Haz luminoso interior */}
        <mesh
          ref={lightShaftRef}
          position={[0, 1.32, 0]}
          material={materials.shaftMat}
          visible={false}
        >
          <cylinderGeometry args={[0.92, 0.42, 1.15, 24, 1, true]} />
        </mesh>

        {/* Emblema premio VIP que emerge al abrir */}
        <group ref={gemRef} position={[0, 0.34, 0]} scale={[0.01, 0.01, 0.01]}>
          <mesh castShadow material={materials.brushedBrass}>
            <octahedronGeometry args={[0.32, 0]} />
          </mesh>
          <mesh rotation={[Math.PI / 3, 0, 0]} material={materials.energyGlow}>
            <torusGeometry args={[0.46, 0.024, 12, 36]} />
          </mesh>
          <mesh rotation={[-Math.PI / 4, Math.PI / 4, 0]} material={materials.terracottaRibbon}>
            <torusGeometry args={[0.56, 0.016, 10, 36]} />
          </mesh>
        </group>

        {/* Onda expansiva radial del sello */}
        <mesh
          ref={shockwaveRef}
          position={[0, 0.82, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={geometries.shockRing}
          material={materials.shockMat}
          visible={false}
        />
      </group>

      {/* InstancedMesh de destellos dorados al abrir */}
      <instancedMesh
        ref={instancedBurstRef}
        args={[geometries.burstFlake, materials.burstMat, SPARK_COUNT]}
        frustumCulled={false}
      />
    </group>
  );
}

export default function MysteryBox3DCanvas({
  fallback2d,
  overlay,
  ...sceneProps
}: MysteryBox3DCanvasProps) {
  return (
    <ThreeStageWrapper
      ariaLabel="Cofre 3D Caja Misteriosa de WECOM"
      cameraPosition={[0, 1.85, 4.12]}
      fov={38}
      backgroundColor="#1A1816"
      heightClassName="h-[250px] sm:h-[290px]"
      fallback2d={fallback2d}
      overlay={overlay}
    >
      <MysteryBoxScene {...sceneProps} />
    </ThreeStageWrapper>
  );
}
