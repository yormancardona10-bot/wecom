import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { createProceduralPBR, StudioLighting } from './pbrKit';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

interface MysteryBox3DProps {
  taps: number;
  opened: boolean;
  onTapBox: () => void;
}

const _dummy = new THREE.Object3D();
const SPARKLE_COUNT = 24;

function GoldenPrizeParticles({
  opened,
  reducedMotion,
}: {
  opened: boolean;
  reducedMotion: boolean;
}) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const sparkGeo = useMemo(() => new THREE.OctahedronGeometry(0.028, 0), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
        angle: (i / SPARKLE_COUNT) * Math.PI * 2,
        radius: 0.35 + (i % 4) * 0.18,
        speed: 0.55 + (i % 5) * 0.14,
        phase: i * 0.42,
      })),
    []
  );

  useEffect(() => {
    return () => {
      sparkGeo.dispose();
    };
  }, [sparkGeo]);

  useFrame((state) => {
    const inst = instRef.current;
    if (!inst) return;
    if (!opened || reducedMotion) {
      if (inst.visible) inst.visible = false;
      return;
    }
    inst.visible = true;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const s = seeds[i];
      const cycle = (t * s.speed + s.phase) % 1;
      const y = 0.05 + cycle * 1.45;
      const r = s.radius + Math.sin(cycle * Math.PI) * 0.18;
      const sc = Math.sin(cycle * Math.PI) * 1.15;
      _dummy.position.set(
        Math.cos(s.angle + t * 0.7) * r,
        y,
        Math.sin(s.angle + t * 0.7) * r
      );
      _dummy.rotation.set(t * 2.4 + i, t * 3.1, 0);
      _dummy.scale.setScalar(Math.max(0.001, sc));
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instRef}
      args={[sparkGeo, undefined, SPARKLE_COUNT]}
      visible={false}
      frustumCulled={false}
    >
      <meshStandardMaterial
        color="#F5C451"
        emissive="#FFE18A"
        emissiveIntensity={1.6}
        metalness={0.85}
        roughness={0.18}
      />
    </instancedMesh>
  );
}

function BoxScene({ taps, opened, onTapBox }: MysteryBox3DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const { camera } = useThree();
  const lidBodyRef = useRef<RapierRigidBody>(null);
  const baseGroupRef = useRef<THREE.Group>(null);
  const prizeRef = useRef<THREE.Group>(null);
  const prizeHaloRef = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const shakeVelRef = useRef(0);
  const shakeAngleRef = useRef(0);
  const hopVelRef = useRef(0);
  const hopYRef = useRef(0);
  const impulseFiredRef = useRef(false);
  const prevTapsRef = useRef(taps);

  useEffect(() => {
    camera.lookAt(0, 0.15, 0);
  }, [camera]);

  const pbr = useMemo(() => {
    const box = createProceduralPBR({
      kind: 'fabric',
      baseColor: '#1A1816',
      accentColor: '#2B2520',
      size: 512,
      repeat: [2, 2],
      roughnessBase: 0.56,
      roughnessVariance: 0.12,
      normalStrength: 2.0,
      seed: 7101,
    });
    const satin = createProceduralPBR({
      kind: 'satin',
      baseColor: '#C84B28',
      accentColor: '#DF6540',
      size: 512,
      roughnessBase: 0.3,
      roughnessVariance: 0.1,
      normalStrength: 1.5,
      seed: 7102,
    });
    const brass = createProceduralPBR({
      kind: 'brushed_metal',
      baseColor: '#C49A45',
      accentColor: '#E5C675',
      size: 512,
      roughnessBase: 0.22,
      roughnessVariance: 0.1,
      normalStrength: 1.6,
      seed: 7103,
    });
    return { box, satin, brass };
  }, []);

  // Lazo 3D esculpido sobre la tapa (2 orejas simétricas + 2 caídas fluidas)
  const bowGeometries = useMemo(() => {
    const makeLoop = (dir: -1 | 1) => {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(dir * 0.22, 0.22, 0.08),
        new THREE.Vector3(dir * 0.36, 0.12, 0),
        new THREE.Vector3(dir * 0.22, 0.02, -0.08),
        new THREE.Vector3(0, 0, 0),
      ]);
      const g = new THREE.TubeGeometry(c, 28, 0.055, 10, true);
      g.scale(1, 0.85, 0.55);
      g.computeVertexNormals();
      return g;
    };
    const makeTail = (dir: -1 | 1) => {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(dir * 0.14, -0.02, 0.18),
        new THREE.Vector3(dir * 0.26, -0.04, 0.38),
      ]);
      const g = new THREE.TubeGeometry(c, 16, 0.036, 8, false);
      g.scale(1, 0.45, 1);
      g.computeVertexNormals();
      return g;
    };
    return {
      loopL: makeLoop(-1),
      loopR: makeLoop(1),
      tailL: makeTail(-1),
      tailR: makeTail(1),
    };
  }, []);

  const sealTexture = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#1A1816',
        fontSize: 130,
        width: 512,
        height: 256,
      }),
    []
  );

  useEffect(() => {
    return () => {
      pbr.box.dispose();
      pbr.satin.dispose();
      pbr.brass.dispose();
      bowGeometries.loopL.dispose();
      bowGeometries.loopR.dispose();
      bowGeometries.tailL.dispose();
      bowGeometries.tailR.dispose();
      sealTexture.dispose();
    };
  }, [pbr, bowGeometries, sealTexture]);

  useEffect(() => {
    if (taps > prevTapsRef.current) {
      shakeVelRef.current = (taps % 2 === 0 ? -1 : 1) * (10.5 + taps * 2.8);
      hopVelRef.current = 2.4;
    }
    prevTapsRef.current = taps;
  }, [taps]);

  useEffect(() => {
    if (opened && lidBodyRef.current && !impulseFiredRef.current) {
      impulseFiredRef.current = true;
      lidBodyRef.current.applyImpulse({ x: 0.72, y: 5.1, z: -0.95 }, true);
      lidBodyRef.current.applyTorqueImpulse({ x: -1.5, y: 0.85, z: 1.15 }, true);
    }
    if (!opened) {
      impulseFiredRef.current = false;
    }
  }, [opened]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    // Física de resorte amortiguado al tocar la caja
    const k = 210;
    const damp = 11.5;
    const force = -k * shakeAngleRef.current - damp * shakeVelRef.current;
    shakeVelRef.current += force * dt;
    shakeAngleRef.current += shakeVelRef.current * dt;

    const hopForce = -220 * hopYRef.current - 14 * hopVelRef.current;
    hopVelRef.current += hopForce * dt;
    hopYRef.current = Math.max(0, hopYRef.current + hopVelRef.current * dt);

    if (baseGroupRef.current) {
      baseGroupRef.current.rotation.z = reducedMotion ? 0 : shakeAngleRef.current;
      baseGroupRef.current.position.y = reducedMotion ? 0 : hopYRef.current;
      baseGroupRef.current.rotation.y = reducedMotion
        ? 0.08
        : Math.sin(state.clock.elapsedTime * 0.7) * 0.14;
    }

    // Premio 3D flotando con elevación suave
    if (prizeRef.current) {
      const targetY = opened
        ? reducedMotion
          ? 0.92
          : 0.92 + Math.sin(state.clock.elapsedTime * 2.2) * 0.05
        : -0.15;
      const targetScale = opened ? 1 : 0.01;
      if (reducedMotion) {
        prizeRef.current.position.y = targetY;
        prizeRef.current.scale.setScalar(targetScale);
      } else {
        prizeRef.current.position.y = THREE.MathUtils.lerp(
          prizeRef.current.position.y,
          targetY,
          dt * 4.5
        );
        prizeRef.current.rotation.y += dt * 1.45;
        prizeRef.current.scale.setScalar(
          THREE.MathUtils.lerp(prizeRef.current.scale.x, targetScale, dt * 5)
        );
      }
    }

    if (prizeHaloRef.current && !reducedMotion) {
      prizeHaloRef.current.rotation.x += dt * 1.8;
      prizeHaloRef.current.rotation.y -= dt * 1.3;
    }

    if (beamRef.current && opened) {
      const mat = beamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = reducedMotion
        ? 0.22
        : 0.2 + Math.sin(state.clock.elapsedTime * 4) * 0.04;
    }
  });

  return (
    <>
      <StudioLighting contactShadowY={-0.9} contactShadowScale={5.5} />

      <Physics gravity={[0, -9.8, 0]}>
        <group position={[0, -0.35, 0]}>
          {/* Cuerpo rígido texturizado de la caja */}
          <group
            ref={baseGroupRef}
            onClick={(e) => {
              e.stopPropagation();
              if (!opened) onTapBox();
            }}
          >
            <RoundedBox args={[1.4, 1.04, 1.4]} radius={0.04} smoothness={3} castShadow receiveShadow>
              <meshStandardMaterial
                map={pbr.box.map}
                normalMap={pbr.box.normalMap}
                roughnessMap={pbr.box.roughnessMap}
                roughness={1}
                metalness={0.14}
              />
            </RoundedBox>

            {/* Interior oscuro profundo + borde dorado interior al abrir */}
            <mesh position={[0, 0.505, 0]}>
              <boxGeometry args={[1.26, 0.04, 1.26]} />
              <meshStandardMaterial color="#0D0B0A" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.515, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.63, 0.68, 4]} />
              <meshStandardMaterial color="#C49A45" metalness={0.85} roughness={0.22} />
            </mesh>

            {/* Cinta de tela satinada terracota */}
            <mesh castShadow>
              <boxGeometry args={[1.43, 1.05, 0.24]} />
              <meshStandardMaterial
                map={pbr.satin.map}
                normalMap={pbr.satin.normalMap}
                roughnessMap={pbr.satin.roughnessMap}
                roughness={1}
                metalness={0.12}
              />
            </mesh>
            <mesh castShadow>
              <boxGeometry args={[0.24, 1.05, 1.43]} />
              <meshStandardMaterial
                map={pbr.satin.map}
                normalMap={pbr.satin.normalMap}
                roughnessMap={pbr.satin.roughnessMap}
                roughness={1}
                metalness={0.12}
              />
            </mesh>

            {/* Sello dorado cepillado WECOM con anillo de tensión según toques */}
            <mesh position={[0, 0.08, 0.725]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.21, 0.21, 0.042, 28]} />
              <meshStandardMaterial
                map={pbr.brass.map}
                normalMap={pbr.brass.normalMap}
                roughnessMap={pbr.brass.roughnessMap}
                metalness={0.88}
                roughness={1}
                emissive={taps >= 1 && !opened ? '#F5C451' : '#000000'}
                emissiveIntensity={taps >= 2 ? 0.55 : taps === 1 ? 0.22 : 0}
              />
            </mesh>
            {taps > 0 && !opened && (
              <mesh position={[0, 0.08, 0.752]}>
                <ringGeometry args={[0.22, 0.255, 28]} />
                <meshBasicMaterial
                  color={taps >= 2 ? '#FFE29A' : '#C84B28'}
                  transparent
                  opacity={taps >= 2 ? 0.92 : 0.68}
                />
              </mesh>
            )}
            <mesh position={[0, 0.08, 0.754]}>
              <planeGeometry args={[0.31, 0.155]} />
              <meshBasicMaterial map={sealTexture} transparent />
            </mesh>
          </group>

          {/* Destello interior previo al abrir cuando el sello está por ceder (taps >= 2) */}
          {!opened && taps >= 2 && (
            <pointLight
              position={[0, 0.58, 0.25]}
              color="#FFE29A"
              intensity={2.4}
              distance={3.2}
            />
          )}

          {/* Haz de luz cálida interior al abrirse */}
          {opened && (
            <>
              <pointLight
                position={[0, 0.52, 0]}
                color="#FFE29A"
                intensity={6.2}
                distance={5.5}
              />
              <mesh ref={beamRef} position={[0, 0.7, 0]}>
                <coneGeometry args={[0.85, 1.45, 28, 1, true]} />
                <meshBasicMaterial
                  color="#FFE29A"
                  transparent
                  opacity={0.22}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            </>
          )}

          {/* Premio 3D flotante sobre pedestal + partículas doradas */}
          <group ref={prizeRef} position={[0, -0.15, 0]} scale={0.01}>
            <mesh position={[0, -0.45, 0]}>
              <cylinderGeometry args={[0.32, 0.36, 0.08, 28]} />
              <meshStandardMaterial
                map={pbr.brass.map}
                normalMap={pbr.brass.normalMap}
                roughnessMap={pbr.brass.roughnessMap}
                metalness={0.88}
                roughness={1}
              />
            </mesh>
            <mesh castShadow>
              <octahedronGeometry args={[0.36, 0]} />
              <meshStandardMaterial
                color="#E5C675"
                emissive="#F5C451"
                emissiveIntensity={0.55}
                metalness={0.88}
                roughness={0.14}
              />
            </mesh>
            <mesh ref={prizeHaloRef}>
              <torusGeometry args={[0.48, 0.016, 10, 36]} />
              <meshStandardMaterial
                color="#FFF2CC"
                emissive="#F5C451"
                emissiveIntensity={1.1}
                metalness={0.9}
                roughness={0.15}
              />
            </mesh>
          </group>

          <GoldenPrizeParticles opened={opened} reducedMotion={reducedMotion} />

          {/* Tapa con lazo 3D esculpido e impulso físico Rapier */}
          <RigidBody
            ref={lidBodyRef}
            type={opened ? 'dynamic' : 'kinematicPosition'}
            position={[0, 0.62 + (opened ? 0 : taps * 0.025), 0]}
            colliders="cuboid"
          >
            <group
              onClick={(e) => {
                e.stopPropagation();
                if (!opened) onTapBox();
              }}
            >
              <RoundedBox args={[1.52, 0.22, 1.52]} radius={0.035} smoothness={3} castShadow>
                <meshStandardMaterial
                  map={pbr.box.map}
                  normalMap={pbr.box.normalMap}
                  roughnessMap={pbr.box.roughnessMap}
                  roughness={1}
                  metalness={0.16}
                />
              </RoundedBox>
              <mesh castShadow>
                <boxGeometry args={[1.55, 0.24, 0.26]} />
                <meshStandardMaterial
                  map={pbr.satin.map}
                  normalMap={pbr.satin.normalMap}
                  roughnessMap={pbr.satin.roughnessMap}
                  roughness={1}
                  metalness={0.12}
                />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[0.26, 0.24, 1.55]} />
                <meshStandardMaterial
                  map={pbr.satin.map}
                  normalMap={pbr.satin.normalMap}
                  roughnessMap={pbr.satin.roughnessMap}
                  roughness={1}
                  metalness={0.12}
                />
              </mesh>

              {/* Lazo 3D esculpido sobre la tapa */}
              <group position={[0, 0.14, 0]}>
                <mesh geometry={bowGeometries.loopL} castShadow>
                  <meshStandardMaterial
                    map={pbr.satin.map}
                    normalMap={pbr.satin.normalMap}
                    roughnessMap={pbr.satin.roughnessMap}
                    roughness={1}
                    metalness={0.15}
                  />
                </mesh>
                <mesh geometry={bowGeometries.loopR} castShadow>
                  <meshStandardMaterial
                    map={pbr.satin.map}
                    normalMap={pbr.satin.normalMap}
                    roughnessMap={pbr.satin.roughnessMap}
                    roughness={1}
                    metalness={0.15}
                  />
                </mesh>
                <mesh geometry={bowGeometries.tailL} castShadow>
                  <meshStandardMaterial
                    map={pbr.satin.map}
                    normalMap={pbr.satin.normalMap}
                    roughnessMap={pbr.satin.roughnessMap}
                    roughness={1}
                    metalness={0.15}
                  />
                </mesh>
                <mesh geometry={bowGeometries.tailR} castShadow>
                  <meshStandardMaterial
                    map={pbr.satin.map}
                    normalMap={pbr.satin.normalMap}
                    roughnessMap={pbr.satin.roughnessMap}
                    roughness={1}
                    metalness={0.15}
                  />
                </mesh>
                {/* Nudo central del lazo */}
                <mesh castShadow>
                  <sphereGeometry args={[0.085, 16, 16]} />
                  <meshStandardMaterial
                    map={pbr.satin.map}
                    normalMap={pbr.satin.normalMap}
                    roughnessMap={pbr.satin.roughnessMap}
                    roughness={1}
                    metalness={0.15}
                  />
                </mesh>
              </group>
            </group>
          </RigidBody>

          {/* Piso invisible para que la tapa rebote */}
          <RigidBody type="fixed" position={[0, -0.58, 0]}>
            <mesh visible={false}>
              <boxGeometry args={[8, 0.1, 8]} />
            </mesh>
          </RigidBody>
        </group>
      </Physics>
    </>
  );
}

export function MysteryBox3D(props: MysteryBox3DProps) {
  return (
    <Scene3DContainer
      customLighting
      cameraPosition={[0, 1.18, 4.15]}
      fov={38}
      className="h-[260px] sm:h-[300px]"
    >
      <BoxScene {...props} />
    </Scene3DContainer>
  );
}
