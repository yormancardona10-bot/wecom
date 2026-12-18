import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { WHEEL_SLICES } from '../../data/wheelSlices';
import { AssetLoader3D } from './AssetLoader3D';
import {
  calibrateSRGBColor,
  createAcrylicSliceMaterial,
  createStudioPhysicalMaterial,
  useDispose3D,
} from './studioMaterials';
import { ThreeStageWrapper } from './ThreeStageWrapper';

export interface SpinWheel3DCanvasProps {
  spinTriggerId: number;
  targetSliceIndex: number;
  isSpinning: boolean;
  wonSliceIndex: number | null;
  hasSpunToday: boolean;
  onPinCross: () => void;
  onCountdownUpdate: (secondsRemaining: number) => void;
  onSpinEnd: () => void;
  onRequestSpin: () => void;
  fallback2d: ReactNode;
  overlay?: ReactNode;
}

const SPIN_DURATION_SEC = 5.0;
const SLICE_COUNT = WHEEL_SLICES.length;
const SLICE_ANGLE = (Math.PI * 2) / SLICE_COUNT;
const LED_COUNT = 24;

function buildWedgeExtrudeGeometry(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, startAngle, endAngle, false);
  shape.absarc(0, 0, innerR, endAngle, startAngle, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 22,
  });
  geo.translate(0, 0, -0.07);
  return geo;
}

function buildPointerGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.4);
  s.lineTo(-0.18, 0.09);
  s.quadraticCurveTo(0, 0.24, 0.18, 0.09);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.06);
  return geo;
}

function buildTurnedBezelGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(1.66, -0.14),
    new THREE.Vector2(1.86, -0.14),
    new THREE.Vector2(1.9, -0.06),
    new THREE.Vector2(1.9, 0.08),
    new THREE.Vector2(1.82, 0.13),
    new THREE.Vector2(1.68, 0.13),
    new THREE.Vector2(1.65, 0.06),
    new THREE.Vector2(1.66, -0.14),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function buildPedestalBaseGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.88, 0),
    new THREE.Vector2(1.88, 0.07),
    new THREE.Vector2(1.74, 0.12),
    new THREE.Vector2(1.66, 0.19),
    new THREE.Vector2(0.55, 0.23),
    new THREE.Vector2(0.32, 0.28),
    new THREE.Vector2(0.01, 0.28),
  ];
  return new THREE.LatheGeometry(pts, 56);
}

function WheelScene({
  spinTriggerId,
  targetSliceIndex,
  isSpinning,
  wonSliceIndex,
  hasSpunToday,
  onPinCross,
  onCountdownUpdate,
  onSpinEnd,
  onRequestSpin,
}: Omit<SpinWheel3DCanvasProps, 'fallback2d' | 'overlay'>) {
  const { camera } = useThree();
  const wheelGroupRef = useRef<THREE.Group>(null);
  const pointerPivotRef = useRef<THREE.Group>(null);
  const sliceMeshRefs = useRef<Array<THREE.Group | null>>([]);
  const ledMeshRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const camLookAtRef = useRef(new THREE.Vector3(0, 0.98, 0));

  const animRef = useRef({
    active: false,
    startRot: 0,
    targetRot: 0,
    currentRot: 0,
    elapsed: 0,
    lastPinBucket: 0,
    lastCountdownTenth: -1,
    springAngle: 0,
    springVel: 0,
    dragStartX: null as number | null,
    dragLastTime: 0,
    dragVelocity: 0,
    dragAccum: 0,
  });

  const callbacksRef = useRef({
    onPinCross,
    onCountdownUpdate,
    onSpinEnd,
    onRequestSpin,
  });
  callbacksRef.current = {
    onPinCross,
    onCountdownUpdate,
    onSpinEnd,
    onRequestSpin,
  };

  // Geometrías procedurales con limpieza segura
  const geometries = useMemo(() => {
    const gap = 0.022;
    const wedges = WHEEL_SLICES.map((_, idx) => {
      const centerAngle = Math.PI / 2 - (idx + 0.5) * SLICE_ANGLE;
      const startAngle = centerAngle - SLICE_ANGLE / 2 + gap;
      const endAngle = centerAngle + SLICE_ANGLE / 2 - gap;
      return buildWedgeExtrudeGeometry(0.4, 1.56, startAngle, endAngle);
    });
    const pointer = buildPointerGeometry();
    const bezel = buildTurnedBezelGeometry();
    const pedestal = buildPedestalBaseGeometry();
    return { wedges, pointer, bezel, pedestal };
  }, []);

  // Materiales PBR calibrados desde studioMaterials.ts
  const materials = useMemo(() => {
    const brushedBrass = createStudioPhysicalMaterial('brushedBrass');
    const satinCharcoal = createStudioPhysicalMaterial('satinCharcoal');
    const enamelTerracotta = createStudioPhysicalMaterial('enamelTerracotta');
    const chromePin = createStudioPhysicalMaterial('brushedBrass', {
      color: calibrateSRGBColor('#EDE9E0'),
      metalness: 0.94,
      roughness: 0.12,
      clearcoat: 0.82,
    });
    const sliceMaterials = WHEEL_SLICES.map((s) =>
      createAcrylicSliceMaterial(s.fill, false)
    );
    return {
      brushedBrass,
      satinCharcoal,
      enamelTerracotta,
      chromePin,
      sliceMaterials,
    };
  }, []);

  useDispose3D([
    ...geometries.wedges,
    geometries.pointer,
    geometries.bezel,
    geometries.pedestal,
    materials.brushedBrass,
    materials.satinCharcoal,
    materials.enamelTerracotta,
    materials.chromePin,
    ...materials.sliceMaterials,
  ]);

  // Actualizar brillo del gajo ganador sin recrear el material
  useEffect(() => {
    materials.sliceMaterials.forEach((mat, idx) => {
      const isWinner = wonSliceIndex === idx;
      const sliceColor = WHEEL_SLICES[idx]?.fill ?? '#F5F1E8';
      mat.emissive.copy(
        calibrateSRGBColor(isWinner ? sliceColor : '#000000')
      );
      mat.emissiveIntensity = isWinner ? 0.28 : 0;
      mat.roughness = isWinner ? 0.14 : sliceColor === '#C49A45' ? 0.22 : 0.18;
    });
  }, [wonSliceIndex, materials]);

  // Inicia un giro físico de ~5.0s cuando cambia spinTriggerId
  useEffect(() => {
    if (spinTriggerId === 0) return;
    const st = animRef.current;
    const startRot = st.currentRot;
    const desiredMod = ((targetSliceIndex + 0.5) * SLICE_ANGLE) % (Math.PI * 2);
    const currentMod =
      ((startRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const deltaMod = (desiredMod - currentMod + Math.PI * 2) % (Math.PI * 2);
    const jitter = (Math.random() - 0.5) * (SLICE_ANGLE * 0.26);
    const extraTurns = 6 * Math.PI * 2;

    st.startRot = startRot;
    st.targetRot = startRot + extraTurns + deltaMod + jitter;
    st.elapsed = 0;
    st.active = true;
    st.lastPinBucket = Math.floor(startRot / SLICE_ANGLE);
    st.lastCountdownTenth = Math.round(SPIN_DURATION_SEC * 10);
  }, [spinTriggerId, targetSliceIndex]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const st = animRef.current;
    const time = state.clock.elapsedTime;

    if (st.active) {
      st.elapsed += dt;
      const progress = Math.min(1, st.elapsed / SPIN_DURATION_SEC);
      const eased = 1 - Math.pow(1 - progress, 5);
      st.currentRot = st.startRot + (st.targetRot - st.startRot) * eased;

      const remainingTenths = Math.max(
        0,
        Math.ceil((SPIN_DURATION_SEC - st.elapsed) * 10)
      );
      if (remainingTenths !== st.lastCountdownTenth) {
        st.lastCountdownTenth = remainingTenths;
        callbacksRef.current.onCountdownUpdate(remainingTenths / 10);
      }

      const pinBucket = Math.floor(st.currentRot / SLICE_ANGLE);
      if (pinBucket !== st.lastPinBucket) {
        st.lastPinBucket = pinBucket;
        st.springVel = Math.max(-15, st.springVel - 12.2);
        callbacksRef.current.onPinCross();
      }

      if (progress >= 1) {
        st.active = false;
        st.currentRot = st.targetRot;
        callbacksRef.current.onCountdownUpdate(0);
        callbacksRef.current.onSpinEnd();
      }
    } else if (!hasSpunToday && !isSpinning && wonSliceIndex === null) {
      st.currentRot += dt * 0.14;
    }

    if (wheelGroupRef.current) {
      wheelGroupRef.current.rotation.z = st.currentRot;
    }

    // Ecuación masa-resorte-amortiguador del puntero (stiffness 220, damping 13)
    const stiffness = 220;
    const damping = 13;
    const springAccel = -stiffness * st.springAngle - damping * st.springVel;
    st.springVel += springAccel * dt;
    st.springAngle += st.springVel * dt;
    if (pointerPivotRef.current) {
      pointerPivotRef.current.rotation.z = THREE.MathUtils.clamp(
        st.springAngle,
        -0.58,
        0.36
      );
    }

    // Z-pop del gajo ganador
    sliceMeshRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const targetZ = wonSliceIndex === idx ? 0.18 : 0;
      grp.position.z = THREE.MathUtils.damp(grp.position.z, targetZ, 10, dt);
    });

    // 24 bombillos LED emisivos (idle onda cálida / giro chase / ganador destello dorado)
    const chaseSpeed = st.active ? 20 : 3.6;
    const activeLead = Math.floor(time * chaseSpeed) % LED_COUNT;
    ledMeshRefs.current.forEach((mat, i) => {
      if (!mat) return;
      if (wonSliceIndex !== null && !st.active) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 8.5 + i * 0.45);
        mat.emissive.copy(calibrateSRGBColor('#F59E0B'));
        mat.emissiveIntensity = 1.25 + pulse * 1.35;
      } else if (st.active) {
        const dist = (i - activeLead + LED_COUNT) % LED_COUNT;
        mat.emissive.copy(
          calibrateSRGBColor(i % 2 === 0 ? '#F59E0B' : '#C84B28')
        );
        mat.emissiveIntensity =
          dist === 0 ? 2.5 : dist === 1 ? 1.65 : dist === 2 ? 0.9 : 0.22;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(time * 2.4 - i * 0.52);
        mat.emissive.copy(calibrateSRGBColor('#F59E0B'));
        mat.emissiveIntensity = 0.45 + wave * 1.28;
      }
    });

    // Micro-coreografía de cámara (respiración / alejamiento en giro / micro-zoom al premio)
    const targetCamX = st.active ? 0 : Math.sin(time * 0.45) * 0.06;
    const targetCamY = st.active
      ? 1.62
      : wonSliceIndex !== null
        ? 1.38
        : 1.48 + Math.sin(time * 0.75) * 0.03;
    const targetCamZ = st.active
      ? 5.58
      : wonSliceIndex !== null
        ? 4.72
        : 5.25;
    const targetLookY = wonSliceIndex !== null ? 1.18 : 0.98;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, dt);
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

  const handleWheelPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (isSpinning || hasSpunToday) return;
    e.stopPropagation();
    const st = animRef.current;
    st.dragStartX = e.clientX;
    st.dragLastTime = performance.now();
    st.dragVelocity = 0;
    st.dragAccum = 0;
  };

  const handleWheelPointerMove = (e: ThreeEvent<PointerEvent>) => {
    const st = animRef.current;
    if (st.dragStartX === null || isSpinning || hasSpunToday) return;
    const now = performance.now();
    const dtMs = Math.max(8, now - st.dragLastTime);
    const dx = e.clientX - st.dragStartX;
    st.dragStartX = e.clientX;
    st.dragLastTime = now;
    st.dragVelocity = (dx * 0.008) / (dtMs / 1000);
    st.dragAccum += Math.abs(dx);
    st.currentRot += dx * 0.0085;
    if (st.dragAccum > 26 || Math.abs(st.dragVelocity) > 1.8) {
      st.dragStartX = null;
      st.dragAccum = 0;
      st.dragVelocity = 0;
      callbacksRef.current.onRequestSpin();
    }
  };

  const handleWheelPointerUp = () => {
    const st = animRef.current;
    if (st.dragStartX !== null && Math.abs(st.dragVelocity) > 0.95) {
      callbacksRef.current.onRequestSpin();
    }
    st.dragStartX = null;
    st.dragVelocity = 0;
    st.dragAccum = 0;
  };

  return (
    <group position={[0, 0.2, 0]}>
      {/* Pedestal arquitectónico (opcional .glb CC0 o geometría Lathe PBR) */}
      <group position={[0, -0.62, -0.08]}>
        <AssetLoader3D
          modelName="wheel-pedestal"
          fallback={
            <group>
              <mesh
                geometry={geometries.pedestal}
                material={materials.satinCharcoal}
                castShadow
                receiveShadow
              />
              {/* Anillo inferior en latón cepillado */}
              <mesh
                position={[0, 0.14, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={materials.brushedBrass}
                castShadow
              >
                <torusGeometry args={[1.72, 0.036, 16, 64]} />
              </mesh>
              {/* Columna soporte inclinada + collar superior */}
              <mesh
                castShadow
                position={[0, 0.68, -0.26]}
                rotation={[0.16, 0, 0]}
                material={materials.satinCharcoal}
              >
                <cylinderGeometry args={[0.19, 0.29, 1.12, 28]} />
              </mesh>
              <mesh
                position={[0, 0.34, -0.21]}
                rotation={[Math.PI / 2 + 0.16, 0, 0]}
                material={materials.brushedBrass}
              >
                <torusGeometry args={[0.29, 0.03, 12, 32]} />
              </mesh>
            </group>
          }
        />
      </group>

      {/* Tambor principal inclinado 3/4 */}
      <group position={[0, 1.05, 0.1]} rotation={[-0.2, 0, 0]}>
        {/* Carcasa trasera en carbón satinado */}
        <mesh
          receiveShadow
          castShadow
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, 0, -0.15]}
          material={materials.satinCharcoal}
        >
          <cylinderGeometry args={[1.82, 1.86, 0.2, 64]} />
        </mesh>

        {/* Aro perimetral torneado en latón cepillado */}
        <mesh
          geometry={geometries.bezel}
          material={materials.brushedBrass}
          castShadow
          receiveShadow
        />

        {/* 24 bombillos LED emisivos compatibles con Selective Bloom */}
        {Array.from({ length: LED_COUNT }).map((_, i) => {
          const a = (i / LED_COUNT) * Math.PI * 2;
          const x = Math.cos(a) * 1.77;
          const y = Math.sin(a) * 1.77;
          const isWarm = i % 2 === 0;
          return (
            <mesh key={`led-${i}`} position={[x, y, 0.135]}>
              <sphereGeometry args={[0.038, 12, 12]} />
              <meshStandardMaterial
                ref={(mat) => {
                  ledMeshRefs.current[i] = mat;
                }}
                toneMapped={false}
                color={isWarm ? '#FEF3C7' : '#FED7AA'}
                emissive={isWarm ? '#F59E0B' : '#C84B28'}
                emissiveIntensity={1.65}
                roughness={0.18}
                metalness={0.1}
              />
            </mesh>
          );
        })}

        {/* Grupo rotatorio: 8 gajos acrílicos + 8 nervaduras metálicas + 8 pines cromados */}
        <group
          ref={wheelGroupRef}
          onPointerDown={handleWheelPointerDown}
          onPointerMove={handleWheelPointerMove}
          onPointerUp={handleWheelPointerUp}
          onPointerLeave={handleWheelPointerUp}
        >
          {WHEEL_SLICES.map((slice, idx) => {
            const midAngle = Math.PI / 2 - (idx + 0.5) * SLICE_ANGLE;
            const textR = 1.03;
            const tx = Math.cos(midAngle) * textR;
            const ty = Math.sin(midAngle) * textR;

            return (
              <group
                key={slice.id}
                ref={(grp) => {
                  sliceMeshRefs.current[idx] = grp;
                }}
              >
                <mesh
                  geometry={geometries.wedges[idx]}
                  material={materials.sliceMaterials[idx]}
                  castShadow
                  receiveShadow
                />

                <Suspense fallback={null}>
                  <Text
                    position={[tx, ty, 0.125]}
                    rotation={[0, 0, midAngle - Math.PI / 2]}
                    fontSize={0.145}
                    fontWeight={800}
                    color={slice.textColor}
                    anchorX="center"
                    anchorY="middle"
                    maxWidth={0.86}
                  >
                    {slice.shortLabel}
                  </Text>
                </Suspense>
              </group>
            );
          })}

          {/* 8 nervaduras metálicas + 8 pines cilíndricos cromados entre gajos */}
          {WHEEL_SLICES.map((_, idx) => {
            const boundaryAngle = Math.PI / 2 - idx * SLICE_ANGLE;
            const ribR = 0.99;
            const rx = Math.cos(boundaryAngle) * ribR;
            const ry = Math.sin(boundaryAngle) * ribR;
            const px = Math.cos(boundaryAngle) * 1.61;
            const py = Math.sin(boundaryAngle) * 1.61;

            return (
              <group key={`divider-${idx}`}>
                <mesh
                  position={[rx, ry, 0.082]}
                  rotation={[0, 0, boundaryAngle]}
                  material={materials.brushedBrass}
                  castShadow
                >
                  <boxGeometry args={[1.18, 0.028, 0.046]} />
                </mesh>

                <mesh
                  position={[px, py, 0.14]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={materials.chromePin}
                  castShadow
                >
                  <cylinderGeometry args={[0.034, 0.034, 0.16, 16]} />
                </mesh>
                <mesh
                  position={[px, py, 0.22]}
                  material={materials.chromePin}
                  castShadow
                >
                  <sphereGeometry args={[0.036, 12, 12]} />
                </mesh>
              </group>
            );
          })}

          {/* Medallón central esculpido con anillo terracota y emblema V / VELOZA */}
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, 0, 0.08]}
            material={materials.brushedBrass}
            castShadow
          >
            <cylinderGeometry args={[0.39, 0.43, 0.18, 40]} />
          </mesh>
          <mesh position={[0, 0, 0.14]} material={materials.enamelTerracotta}>
            <torusGeometry args={[0.34, 0.032, 16, 48]} />
          </mesh>
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, 0, 0.15]}
            material={materials.satinCharcoal}
          >
            <cylinderGeometry args={[0.3, 0.3, 0.08, 36]} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.045, 0.205]}
              fontSize={0.14}
              fontWeight={800}
              color="#C49A45"
              anchorX="center"
              anchorY="middle"
            >
              V
            </Text>
            <Text
              position={[0, -0.095, 0.205]}
              fontSize={0.07}
              fontWeight={800}
              letterSpacing={0.16}
              color="#F5F1E8"
              anchorX="center"
              anchorY="middle"
            >
              VELOZA
            </Text>
          </Suspense>
        </group>

        {/* Puntero superior 3D (#C84B28 + bisel dorado) con resorte amortiguado */}
        <group ref={pointerPivotRef} position={[0, 1.88, 0.17]}>
          <mesh
            geometry={geometries.pointer}
            material={materials.enamelTerracotta}
            castShadow
          />
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, 0.05, 0.06]}
            material={materials.brushedBrass}
          >
            <cylinderGeometry args={[0.095, 0.095, 0.13, 24]} />
          </mesh>
          <mesh position={[0, 0.05, 0.13]} material={materials.chromePin}>
            <sphereGeometry args={[0.04, 14, 14]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function SpinWheel3DCanvas({
  fallback2d,
  overlay,
  ...sceneProps
}: SpinWheel3DCanvasProps) {
  return (
    <ThreeStageWrapper
      ariaLabel="Ruleta 3D Gira y Gana de WECOM Veloza"
      cameraPosition={[0, 1.48, 5.25]}
      fov={38}
      backgroundColor="#1A1816"
      heightClassName="h-[320px] sm:h-[380px]"
      fallback2d={fallback2d}
      overlay={overlay}
    >
      <WheelScene {...sceneProps} />
    </ThreeStageWrapper>
  );
}
