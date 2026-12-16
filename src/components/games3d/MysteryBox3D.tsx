import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { Scene3DContainer } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

interface MysteryBox3DProps {
  taps: number;
  opened: boolean;
  onTapBox: () => void;
}

function BoxScene({ taps, opened, onTapBox }: MysteryBox3DProps) {
  const lidBodyRef = useRef<RapierRigidBody>(null);
  const baseGroupRef = useRef<THREE.Group>(null);
  const prizeRef = useRef<THREE.Group>(null);
  const shakeVelRef = useRef(0);
  const shakeAngleRef = useRef(0);
  const impulseFiredRef = useRef(false);
  const prevTapsRef = useRef(taps);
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
      sealTexture.dispose();
    };
  }, [sealTexture]);

  useEffect(() => {
    if (taps > prevTapsRef.current) {
      shakeVelRef.current = 10 + taps * 2.5;
    }
    prevTapsRef.current = taps;
  }, [taps]);

  useEffect(() => {
    if (opened && lidBodyRef.current && !impulseFiredRef.current) {
      impulseFiredRef.current = true;
      lidBodyRef.current.applyImpulse({ x: 0.65, y: 4.8, z: -0.9 }, true);
      lidBodyRef.current.applyTorqueImpulse({ x: -1.4, y: 0.8, z: 1.1 }, true);
    }
    if (!opened) {
      impulseFiredRef.current = false;
    }
  }, [opened]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    // Resorte de sacudida al tocar la caja
    const k = 180;
    const damp = 12;
    const force = -k * shakeAngleRef.current - damp * shakeVelRef.current;
    shakeVelRef.current += force * dt;
    shakeAngleRef.current += shakeVelRef.current * dt;

    if (baseGroupRef.current) {
      baseGroupRef.current.rotation.z = shakeAngleRef.current;
      baseGroupRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.7) * 0.12;
    }

    // Premio 3D flotando hacia arriba al abrirse
    if (prizeRef.current) {
      const targetY = opened ? 0.85 : -0.15;
      const targetScale = opened ? 1 : 0.01;
      prizeRef.current.position.y = THREE.MathUtils.lerp(
        prizeRef.current.position.y,
        targetY,
        dt * 4.5
      );
      prizeRef.current.rotation.y += dt * 1.4;
      prizeRef.current.scale.setScalar(
        THREE.MathUtils.lerp(prizeRef.current.scale.x, targetScale, dt * 5)
      );
    }
  });

  return (
    <Physics gravity={[0, -9.8, 0]}>
      <group position={[0, -0.35, 0]}>
        {/* Cuerpo de la caja */}
        <group
          ref={baseGroupRef}
          onClick={(e) => {
            e.stopPropagation();
            if (!opened) onTapBox();
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.4, 1.05, 1.4]} />
            <meshStandardMaterial color="#1A1816" roughness={0.42} metalness={0.25} />
          </mesh>
          {/* Cinta terracota */}
          <mesh>
            <boxGeometry args={[1.44, 1.06, 0.24]} />
            <meshStandardMaterial color="#C84B28" roughness={0.35} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.24, 1.06, 1.44]} />
            <meshStandardMaterial color="#C84B28" roughness={0.35} />
          </mesh>
          {/* Sello dorado WECOM */}
          <mesh position={[0, 0.08, 0.73]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.04, 24]} />
            <meshStandardMaterial color="#C49A45" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.08, 0.76]}>
            <planeGeometry args={[0.3, 0.15]} />
            <meshBasicMaterial map={sealTexture} transparent />
          </mesh>
        </group>

        {/* Haz de luz cálida interior al abrir */}
        {opened && (
          <>
            <pointLight
              position={[0, 0.45, 0]}
              color="#FFE29A"
              intensity={5.5}
              distance={5}
            />
            <mesh position={[0, 0.45, 0]}>
              <coneGeometry args={[0.7, 1.3, 24, 1, true]} />
              <meshBasicMaterial
                color="#FFE29A"
                transparent
                opacity={0.18}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </>
        )}

        {/* Premio 3D flotante sobre pedestal */}
        <group ref={prizeRef} position={[0, -0.15, 0]} scale={0.01}>
          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.32, 0.36, 0.08, 24]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.85} roughness={0.18} />
          </mesh>
          <mesh castShadow>
            <octahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial
              color="#D4AF37"
              emissive="#F5C451"
              emissiveIntensity={0.5}
              metalness={0.85}
              roughness={0.18}
            />
          </mesh>
        </group>

        {/* Tapa independiente con físicas Rapier */}
        <RigidBody
          ref={lidBodyRef}
          type={opened ? 'dynamic' : 'kinematicPosition'}
          position={[0, 0.62, 0]}
          colliders="cuboid"
        >
          <group
            onClick={(e) => {
              e.stopPropagation();
              if (!opened) onTapBox();
            }}
          >
            <mesh castShadow>
              <boxGeometry args={[1.52, 0.22, 1.52]} />
              <meshStandardMaterial color="#1A1816" roughness={0.38} metalness={0.3} />
            </mesh>
            <mesh>
              <boxGeometry args={[1.55, 0.24, 0.26]} />
              <meshStandardMaterial color="#C84B28" roughness={0.35} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.26, 0.24, 1.55]} />
              <meshStandardMaterial color="#C84B28" roughness={0.35} />
            </mesh>
          </group>
        </RigidBody>

        {/* Piso invisible para que la tapa rebote */}
        <RigidBody type="fixed" position={[0, -0.6, 0]}>
          <mesh visible={false}>
            <boxGeometry args={[8, 0.1, 8]} />
          </mesh>
        </RigidBody>

        <ContactShadows
          position={[0, -0.55, 0]}
          opacity={0.4}
          scale={5}
          blur={2}
          far={3}
          color="#1A1816"
        />
      </group>
    </Physics>
  );
}

export function MysteryBox3D(props: MysteryBox3DProps) {
  return (
    <Scene3DContainer
      cameraPosition={[0, 1.15, 4.1]}
      fov={38}
      className="h-[260px] sm:h-[300px]"
    >
      <BoxScene {...props} />
    </Scene3DContainer>
  );
}
