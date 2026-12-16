import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { createEarthTextures, createFurTextures } from './petTextures';

export type PetSpecies = 'caballo' | 'gato' | 'perro' | 'conejo';

interface StreakPet3DProps {
  species: PetSpecies;
  fedToday: boolean;
  pettedToday: boolean;
  feedTrigger: number;
  petTrigger: number;
  onTapPet: () => void;
}

function GrassField() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 90;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const blades = useMemo(() => {
    const arr: Array<{ x: number; z: number; h: number; rotY: number }> = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const r = 1.05 + Math.random() * 0.45;
      arr.push({
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        h: 0.14 + Math.random() * 0.16,
        rotY: Math.random() * Math.PI,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    const inst = meshRef.current;
    if (!inst) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const b = blades[i];
      dummy.position.set(b.x, -0.48 + b.h * 0.5, b.z);
      dummy.rotation.set(Math.sin(t * 1.8 + b.x * 2) * 0.12, b.rotY, 0);
      dummy.scale.set(1, b.h / 0.2, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} castShadow>
      <coneGeometry args={[0.022, 0.2, 4]} />
      <meshStandardMaterial color="#6A8B50" roughness={0.78} />
    </instancedMesh>
  );
}

function PetScene({
  species,
  fedToday,
  pettedToday,
  feedTrigger,
  petTrigger,
  onTapPet,
}: StreakPet3DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const petGroupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const bowlRef = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Mesh>(null);
  const auraRef = useRef<THREE.Mesh>(null);

  const jumpVelRef = useRef(0);
  const jumpYRef = useRef(0);
  const feedAnimRef = useRef(0);
  const playAnimRef = useRef(0);
  const prevFeedRef = useRef(feedTrigger);
  const prevPetRef = useRef(petTrigger);

  const earthTex = useMemo(() => createEarthTextures(), []);
  const furTex = useMemo(() => {
    if (species === 'perro') return createFurTextures('#D8A95B', '#B88234', false);
    if (species === 'caballo') return createFurTextures('#7A4424', '#4E2914', false);
    if (species === 'gato') return createFurTextures('#F2DEC2', '#D4945A', true);
    return createFurTextures('#F7F4EC', '#E6DFD1', false);
  }, [species]);

  const catTailGeom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, 0.04, -0.18),
      new THREE.Vector3(0.36, 0.14, 0.05),
      new THREE.Vector3(0.28, 0.22, 0.24),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.045, 10, false);
  }, []);

  useEffect(() => {
    return () => {
      earthTex.map.dispose();
      earthTex.bumpMap.dispose();
      furTex.map.dispose();
      furTex.bumpMap.dispose();
      catTailGeom.dispose();
    };
  }, [earthTex, furTex, catTailGeom]);

  useEffect(() => {
    if (feedTrigger > prevFeedRef.current) {
      feedAnimRef.current = 1.6;
      jumpVelRef.current = 2.4;
    }
    prevFeedRef.current = feedTrigger;
  }, [feedTrigger]);

  useEffect(() => {
    if (petTrigger > prevPetRef.current) {
      playAnimRef.current = 1.8;
      jumpVelRef.current = 3.6;
    }
    prevPetRef.current = petTrigger;
  }, [petTrigger]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (jumpYRef.current > 0 || jumpVelRef.current > 0) {
      jumpVelRef.current -= 14 * dt;
      jumpYRef.current += jumpVelRef.current * dt;
      if (jumpYRef.current < 0) {
        jumpYRef.current = 0;
        jumpVelRef.current = 0;
      }
    }

    if (petGroupRef.current) {
      const breath = reducedMotion ? 0 : Math.sin(t * 2.4) * 0.018;
      const baseY = species === 'gato' ? -0.34 : -0.22;
      petGroupRef.current.position.y = baseY + jumpYRef.current + breath;
    }

    if (headGroupRef.current && !reducedMotion) {
      const targetRotY = THREE.MathUtils.clamp(state.pointer.x * 0.35, -0.4, 0.4);
      const targetRotX =
        feedAnimRef.current > 0
          ? 0.42
          : THREE.MathUtils.clamp(-state.pointer.y * 0.25, -0.25, 0.25);
      headGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.y,
        targetRotY,
        dt * 6
      );
      headGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.x,
        targetRotX,
        dt * 6
      );
    }

    const blinkCycle = t % 3.6;
    const isBlinking = blinkCycle > 3.45;
    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.visible = isBlinking;
      rightLidRef.current.visible = isBlinking;
    }

    if (tailRef.current && !reducedMotion) {
      const tailSpeed = species === 'perro' ? 10 : 3.2;
      tailRef.current.rotation.z = Math.sin(t * tailSpeed) * 0.32;
    }

    if (feedAnimRef.current > 0) {
      feedAnimRef.current = Math.max(0, feedAnimRef.current - dt);
    }
    if (bowlRef.current) {
      bowlRef.current.visible = feedAnimRef.current > 0 || fedToday;
    }

    if (playAnimRef.current > 0) {
      playAnimRef.current = Math.max(0, playAnimRef.current - dt);
    }
    if (ballRef.current) {
      ballRef.current.visible = playAnimRef.current > 0;
      ballRef.current.position.set(
        0.55,
        -0.38 + Math.abs(Math.sin(t * 7)) * 0.45,
        0.55
      );
    }

    if (auraRef.current) {
      auraRef.current.visible = fedToday && pettedToday;
      auraRef.current.rotation.z += dt * 0.8;
    }
  });

  const eyeColor = species === 'gato' ? '#3B7A57' : '#231710';

  return (
    <group position={[0, -0.35, 0]}>
      {/* Montículo de tierra realista */}
      <mesh position={[0, -0.58, 0]} receiveShadow>
        <cylinderGeometry args={[1.56, 1.66, 0.16, 40]} />
        <meshStandardMaterial
          map={earthTex.map}
          bumpMap={earthTex.bumpMap}
          bumpScale={0.025}
          roughness={0.88}
        />
      </mesh>

      {/* Césped instanciado */}
      <GrassField />

      {/* Margaritas blancas + piedras naturales */}
      {[
        [-0.95, -0.46, 0.55],
        [0.92, -0.46, 0.42],
        [-0.75, -0.46, -0.78],
      ].map(([fx, fy, fz], idx) => (
        <group key={idx} position={[fx, fy, fz]}>
          <mesh>
            <sphereGeometry args={[0.032, 10, 10]} />
            <meshStandardMaterial color="#F5C451" roughness={0.5} />
          </mesh>
          {[0, 1, 2, 3, 4].map((p) => {
            const a = (p / 5) * Math.PI * 2;
            return (
              <mesh
                key={p}
                position={[Math.cos(a) * 0.045, 0, Math.sin(a) * 0.045]}
              >
                <sphereGeometry args={[0.024, 8, 8]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
              </mesh>
            );
          })}
        </group>
      ))}
      <mesh position={[-1.12, -0.48, 0.25]} castShadow>
        <dodecahedronGeometry args={[0.11, 0]} />
        <meshStandardMaterial color="#9A948A" roughness={0.9} />
      </mesh>
      <mesh position={[1.1, -0.49, -0.35]} castShadow>
        <dodecahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color="#8A847A" roughness={0.9} />
      </mesh>

      {/* Arco fino en oro cepillado detrás */}
      <mesh position={[0, 0.2, -0.95]}>
        <torusGeometry args={[1.15, 0.016, 10, 48, Math.PI]} />
        <meshStandardMaterial color="#C49A45" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* Aura dorada al 100% */}
      <mesh
        ref={auraRef}
        position={[0, -0.48, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
      >
        <torusGeometry args={[1.02, 0.025, 12, 36]} />
        <meshStandardMaterial color="#D4AF37" emissive="#F5C451" emissiveIntensity={1.1} />
      </mesh>

      {/* Mascota 3D */}
      <group
        ref={petGroupRef}
        position={[0, -0.22, 0]}
        rotation={[0, species === 'caballo' ? 0.35 : 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          jumpVelRef.current = 3.5;
          onTapPet();
        }}
      >
        {/* Torso con textura de pelaje */}
        <mesh
          position={[0, 0, 0]}
          scale={
            species === 'caballo'
              ? [0.75, 0.72, 1.25]
              : species === 'gato'
                ? [0.85, 0.65, 1.15]
                : [0.82, 0.88, 0.92]
          }
          castShadow
        >
          <sphereGeometry args={[0.36, 24, 24]} />
          <meshStandardMaterial
            map={furTex.map}
            bumpMap={furTex.bumpMap}
            bumpScale={0.015}
            roughness={species === 'caballo' ? 0.45 : 0.72}
          />
        </mesh>

        {/* 4 Patas */}
        {[
          [-0.14, -0.2, 0.2],
          [0.14, -0.2, 0.2],
          [-0.15, -0.22, -0.18],
          [0.15, -0.22, -0.18],
        ].map(([lx, ly, lz], idx) => (
          <group key={idx} position={[lx, ly, lz]}>
            <mesh castShadow>
              <capsuleGeometry args={[0.055, 0.16, 8, 12]} />
              <meshStandardMaterial
                map={furTex.map}
                roughness={species === 'caballo' ? 0.45 : 0.72}
              />
            </mesh>
            {species === 'caballo' && (
              <mesh position={[0, -0.12, 0]}>
                <cylinderGeometry args={[0.058, 0.064, 0.06, 12]} />
                <meshStandardMaterial color="#1A1816" roughness={0.4} />
              </mesh>
            )}
          </group>
        ))}

        {/* Cuello + Crin del Caballo */}
        {species === 'caballo' && (
          <group position={[0, 0.24, 0.26]} rotation={[-0.38, 0, 0]}>
            <mesh castShadow>
              <capsuleGeometry args={[0.13, 0.26, 10, 16]} />
              <meshStandardMaterial map={furTex.map} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.06, -0.13]} castShadow>
              <boxGeometry args={[0.06, 0.34, 0.08]} />
              <meshStandardMaterial color="#1A1816" roughness={0.65} />
            </mesh>
          </group>
        )}

        {/* Collar cuero marrón + medalla dorada del Golden Retriever */}
        {species === 'perro' && (
          <group position={[0, 0.16, 0.2]}>
            <mesh rotation={[Math.PI / 2.3, 0, 0]}>
              <torusGeometry args={[0.2, 0.032, 10, 24]} />
              <meshStandardMaterial color="#5C3A21" roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.05, 0.2]}>
              <cylinderGeometry args={[0.05, 0.05, 0.02, 16]} />
              <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        )}

        {/* Cabeza con LookAt */}
        <group
          ref={headGroupRef}
          position={
            species === 'caballo'
              ? [0, 0.48, 0.4]
              : species === 'gato'
                ? [0, 0.28, 0.28]
                : [0, 0.34, 0.22]
          }
        >
          <mesh
            scale={species === 'caballo' ? [0.75, 0.8, 1.25] : [1.05, 0.96, 1.0]}
            castShadow
          >
            <sphereGeometry args={[0.24, 24, 24]} />
            <meshStandardMaterial
              map={furTex.map}
              bumpMap={furTex.bumpMap}
              bumpScale={0.012}
              roughness={species === 'caballo' ? 0.45 : 0.7}
            />
          </mesh>

          {/* Ojos húmedos con clearcoat: 1.0 */}
          <mesh position={[-0.09, 0.04, 0.2]}>
            <sphereGeometry args={[0.042, 16, 16]} />
            <meshPhysicalMaterial
              color={eyeColor}
              roughness={0.08}
              clearcoat={1.0}
              clearcoatRoughness={0.05}
            />
          </mesh>
          <mesh position={[0.09, 0.04, 0.2]}>
            <sphereGeometry args={[0.042, 16, 16]} />
            <meshPhysicalMaterial
              color={eyeColor}
              roughness={0.08}
              clearcoat={1.0}
              clearcoatRoughness={0.05}
            />
          </mesh>
          <mesh ref={leftLidRef} position={[-0.09, 0.04, 0.21]} visible={false}>
            <boxGeometry args={[0.09, 0.08, 0.04]} />
            <meshStandardMaterial map={furTex.map} />
          </mesh>
          <mesh ref={rightLidRef} position={[0.09, 0.04, 0.21]} visible={false}>
            <boxGeometry args={[0.09, 0.08, 0.04]} />
            <meshStandardMaterial map={furTex.map} />
          </mesh>

          {/* Hocico / Nariz por especie */}
          {species === 'perro' ? (
            <group position={[0, -0.05, 0.22]}>
              <RoundedBox args={[0.17, 0.13, 0.15]} radius={0.06} smoothness={4} castShadow>
                <meshStandardMaterial color="#EED6AF" roughness={0.65} />
              </RoundedBox>
              <mesh position={[0, 0.035, 0.075]}>
                <sphereGeometry args={[0.042, 14, 14]} />
                <meshPhysicalMaterial color="#1A1816" roughness={0.12} clearcoat={1.0} />
              </mesh>
            </group>
          ) : species === 'gato' ? (
            <group position={[0, -0.04, 0.21]}>
              <mesh rotation={[0, 0, Math.PI]}>
                <coneGeometry args={[0.028, 0.028, 3]} />
                <meshStandardMaterial color="#F4A6B8" roughness={0.45} />
              </mesh>
              {[-1, 1].map((side) =>
                [-0.018, 0, 0.018].map((wy, wi) => (
                  <mesh
                    key={`${side}-${wi}`}
                    position={[side * 0.13, wy, -0.01]}
                    rotation={[0, 0, side * wi * 0.12]}
                  >
                    <cylinderGeometry args={[0.0025, 0.0025, 0.15, 6]} />
                    <meshStandardMaterial color="#FFFFFF" />
                  </mesh>
                ))
              )}
            </group>
          ) : (
            <mesh position={[0, -0.04, species === 'caballo' ? 0.25 : 0.21]} castShadow>
              <sphereGeometry args={[species === 'caballo' ? 0.095 : 0.035, 14, 14]} />
              <meshStandardMaterial
                color={species === 'caballo' ? '#EAE3D5' : '#F4A6B8'}
                roughness={0.5}
              />
            </mesh>
          )}

          {/* Orejas */}
          {species === 'conejo' ? (
            <>
              <mesh position={[-0.09, 0.34, -0.02]} rotation={[0, 0, 0.1]} castShadow>
                <capsuleGeometry args={[0.055, 0.34, 8, 14]} />
                <meshStandardMaterial map={furTex.map} roughness={0.7} />
              </mesh>
              <mesh position={[0.09, 0.32, 0.02]} rotation={[0.2, 0, -0.15]} castShadow>
                <capsuleGeometry args={[0.055, 0.34, 8, 14]} />
                <meshStandardMaterial map={furTex.map} roughness={0.7} />
              </mesh>
            </>
          ) : species === 'perro' ? (
            <>
              <mesh position={[-0.22, -0.02, 0]} rotation={[0, 0, 0.35]} castShadow>
                <capsuleGeometry args={[0.06, 0.18, 8, 12]} />
                <meshStandardMaterial color="#B88234" roughness={0.7} />
              </mesh>
              <mesh position={[0.22, -0.02, 0]} rotation={[0, 0, -0.35]} castShadow>
                <capsuleGeometry args={[0.06, 0.18, 8, 12]} />
                <meshStandardMaterial color="#B88234" roughness={0.7} />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[-0.12, 0.22, -0.02]} rotation={[0, 0, 0.2]} castShadow>
                <coneGeometry args={[0.065, 0.16, 12]} />
                <meshStandardMaterial map={furTex.map} roughness={0.65} />
              </mesh>
              <mesh position={[0.12, 0.22, -0.02]} rotation={[0, 0, -0.2]} castShadow>
                <coneGeometry args={[0.065, 0.16, 12]} />
                <meshStandardMaterial map={furTex.map} roughness={0.65} />
              </mesh>
            </>
          )}
        </group>

        {/* Cola */}
        <group ref={tailRef} position={[0, 0, -0.32]}>
          {species === 'conejo' ? (
            <mesh castShadow>
              <sphereGeometry args={[0.09, 14, 14]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.8} />
            </mesh>
          ) : species === 'gato' ? (
            <mesh geometry={catTailGeom} castShadow>
              <meshStandardMaterial map={furTex.map} roughness={0.7} />
            </mesh>
          ) : (
            <mesh position={[0, -0.08, -0.1]} rotation={[0.7, 0, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.28, 8, 12]} />
              <meshStandardMaterial
                color={species === 'caballo' ? '#1A1816' : '#C89848'}
                roughness={0.65}
              />
            </mesh>
          )}
        </group>
      </group>

      {/* Plato de cerámica editorial */}
      <group ref={bowlRef} position={[-0.75, -0.45, 0.45]} visible={false}>
        <mesh castShadow>
          <cylinderGeometry args={[0.2, 0.24, 0.1, 20]} />
          <meshStandardMaterial color="#F5F1E8" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#C84B28" roughness={0.4} />
        </mesh>
      </group>

      {/* Pelota de juguete 3D */}
      <mesh ref={ballRef} visible={false} castShadow>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#045743" roughness={0.3} />
      </mesh>

      <ContactShadows
        position={[0, -0.49, 0]}
        opacity={0.28}
        scale={4}
        blur={2.4}
        far={2}
        color="#1A1816"
      />
    </group>
  );
}

export function StreakPet3D(props: StreakPet3DProps) {
  return (
    <Scene3DContainer
      cameraPosition={[0, 0.75, 3.5]}
      fov={38}
      className="h-[240px] sm:h-[270px]"
    >
      <PetScene {...props} />
    </Scene3DContainer>
  );
}
