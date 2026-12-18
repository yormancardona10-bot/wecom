import { Suspense, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import {
  CuboidCollider,
  Physics,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';
import { AssetLoader3D } from './AssetLoader3D';
import {
  calibrateSRGBColor,
  createStudioPhysicalMaterial,
  useDispose3D,
} from './studioMaterials';
import { ThreeStageWrapper } from './ThreeStageWrapper';

export type CatchItemKind = 'ticket' | 'bolt' | 'crate';

export interface Catch3DItem {
  id: number;
  xPct: number;
  kind: CatchItemKind;
  spinSeed: number;
}

export interface CouponCatch3DCanvasProps {
  items: Catch3DItem[];
  basketXPct: number;
  multiplier: 1 | 2;
  basketPulse: boolean;
  onMoveBasketPct: (pct: number) => void;
  onItemHitBasket: (item: Catch3DItem) => void;
  onItemOutOfBounds: (id: number) => void;
  fallback2d: ReactNode;
  overlay?: ReactNode;
}

interface CatchWaveState {
  active: boolean;
  age: number;
  kind: CatchItemKind;
  recoil: number;
}

interface SharedCatchResources {
  geometries: {
    basketBody: THREE.ExtrudeGeometry;
    basketRim: THREE.ExtrudeGeometry;
    basketHandle: THREE.TubeGeometry;
    ticketCoin: THREE.ExtrudeGeometry;
    boltShape: THREE.ExtrudeGeometry;
    crateBody: THREE.BoxGeometry;
    crateStripe: THREE.BoxGeometry;
    waveRing: THREE.RingGeometry;
  };
  materials: {
    linenBody: THREE.MeshPhysicalMaterial;
    charcoalRim: THREE.MeshPhysicalMaterial;
    brushedBrass: THREE.MeshPhysicalMaterial;
    boostBrass: THREE.MeshPhysicalMaterial;
    enamelCream: THREE.MeshPhysicalMaterial;
    boltCore: THREE.MeshPhysicalMaterial;
    dangerRed: THREE.MeshPhysicalMaterial;
    arenaBack: THREE.MeshPhysicalMaterial;
    waveMat: THREE.MeshBasicMaterial;
  };
}

const MAX_BANK_RAD = THREE.MathUtils.degToRad(14);
const WAVE_DURATION_SEC = 0.46;

function pctToWorldX(pct: number): number {
  return ((pct - 50) / 40) * 2.55;
}

function buildBasketBodyGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.56, -0.26);
  s.lineTo(0.56, -0.26);
  s.quadraticCurveTo(0.66, -0.25, 0.72, 0.24);
  s.lineTo(-0.72, 0.24);
  s.quadraticCurveTo(-0.66, -0.25, -0.56, -0.26);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.27);
  return geo;
}

function buildBasketRimGeometry(): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-0.76, -0.32);
  outer.lineTo(0.76, -0.32);
  outer.lineTo(0.76, 0.32);
  outer.lineTo(-0.76, 0.32);
  outer.closePath();

  const inner = new THREE.Path();
  inner.moveTo(-0.64, -0.22);
  inner.lineTo(0.64, -0.22);
  inner.lineTo(0.64, 0.22);
  inner.lineTo(-0.64, 0.22);
  inner.closePath();
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.038, 0);
  return geo;
}

function buildBasketHandleGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, 0, 0),
    new THREE.Vector3(-0.22, 0.22, 0),
    new THREE.Vector3(0, 0.29, 0),
    new THREE.Vector3(0.22, 0.22, 0),
    new THREE.Vector3(0.28, 0, 0),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.024, 10, false);
}

function buildOctagonTicketGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const sides = 8;
  const radius = 0.28;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.0325);
  return geo;
}

function buildLightningBoltGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.06, 0.34);
  s.lineTo(-0.18, 0.02);
  s.lineTo(-0.02, 0.02);
  s.lineTo(-0.12, -0.34);
  s.lineTo(0.2, 0.04);
  s.lineTo(0.03, 0.04);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.04);
  return geo;
}

function FallingCollectibleBody({
  item,
  shared,
  onCollect,
  onOut,
}: {
  item: Catch3DItem;
  shared: SharedCatchResources;
  onCollect: (item: Catch3DItem) => void;
  onOut: (id: number) => void;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const resolvedRef = useRef(false);
  const startX = useMemo(() => pctToWorldX(item.xPct), [item.xPct]);

  useFrame((state, rawDelta) => {
    const rb = bodyRef.current;
    if (!rb || resolvedRef.current) return;
    const pos = rb.translation();
    if (pos.y < -2.45) {
      resolvedRef.current = true;
      onOut(item.id);
      return;
    }

    // Bamboleo errático en cajas averiadas para lectura inmediata
    if (visualRef.current && item.kind === 'crate') {
      const t = state.clock.elapsedTime + item.spinSeed;
      visualRef.current.rotation.z = Math.sin(t * 9.5) * 0.16;
      visualRef.current.position.x = Math.sin(t * 7.2) * 0.045;
    }
    void rawDelta;
  });

  const handleIntersection = (payload: {
    other: { rigidBodyObject?: THREE.Object3D };
  }) => {
    if (resolvedRef.current) return;
    const otherName = payload.other.rigidBodyObject?.name ?? '';
    if (otherName === 'collector-basket') {
      resolvedRef.current = true;
      onCollect(item);
    }
  };

  return (
    <RigidBody
      ref={bodyRef}
      position={[startX, 2.55, 0]}
      rotation={[item.spinSeed * 0.35, item.spinSeed, 0]}
      angularVelocity={[
        item.kind === 'crate' ? 1.9 : 0.75,
        item.kind === 'bolt' ? 3.4 : 2.1,
        item.kind === 'crate' ? 1.4 : 0.35,
      ]}
      linearVelocity={[0, item.kind === 'bolt' ? -1.45 : -0.82, 0]}
      linearDamping={0.45}
      gravityScale={item.kind === 'bolt' ? 0.56 : item.kind === 'crate' ? 0.5 : 0.42}
      colliders={false}
      onIntersectionEnter={handleIntersection}
    >
      <CuboidCollider args={[0.29, 0.25, 0.24]} />

      <group ref={visualRef}>
        {item.kind === 'ticket' && (
          <AssetLoader3D
            modelName="collectible-ticket"
            fallback={
              <group>
                <mesh
                  geometry={shared.geometries.ticketCoin}
                  material={shared.materials.brushedBrass}
                  castShadow
                />
                <mesh
                  position={[0, 0, 0.056]}
                  material={shared.materials.enamelCream}
                >
                  <cylinderGeometry args={[0.17, 0.17, 0.012, 24]} />
                </mesh>
                <mesh
                  position={[0, 0, -0.056]}
                  material={shared.materials.enamelCream}
                >
                  <cylinderGeometry args={[0.17, 0.17, 0.012, 24]} />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.068]}
                    fontSize={0.18}
                    fontWeight={800}
                    color="#1A1816"
                    anchorX="center"
                    anchorY="middle"
                  >
                    %
                  </Text>
                  <Text
                    position={[0, 0, -0.068]}
                    rotation={[0, Math.PI, 0]}
                    fontSize={0.18}
                    fontWeight={800}
                    color="#1A1816"
                    anchorX="center"
                    anchorY="middle"
                  >
                    %
                  </Text>
                </Suspense>
              </group>
            }
          />
        )}

        {item.kind === 'bolt' && (
          <AssetLoader3D
            modelName="collectible-bolt"
            fallback={
              <group>
                <mesh
                  geometry={shared.geometries.boltShape}
                  material={shared.materials.boltCore}
                  castShadow
                />
                <mesh
                  rotation={[Math.PI / 2, 0, 0]}
                  material={shared.materials.brushedBrass}
                >
                  <torusGeometry args={[0.31, 0.022, 10, 32]} />
                </mesh>
              </group>
            }
          />
        )}

        {item.kind === 'crate' && (
          <AssetLoader3D
            modelName="collectible-crate"
            fallback={
              <group>
                <mesh
                  geometry={shared.geometries.crateBody}
                  material={shared.materials.dangerRed}
                  castShadow
                />
                <mesh
                  rotation={[0, 0, Math.PI / 4]}
                  geometry={shared.geometries.crateStripe}
                  material={shared.materials.charcoalRim}
                />
                <mesh
                  rotation={[0, 0, -Math.PI / 4]}
                  geometry={shared.geometries.crateStripe}
                  material={shared.materials.charcoalRim}
                />
              </group>
            }
          />
        )}
      </group>
    </RigidBody>
  );
}

function CollectorBasketBody({
  basketXPct,
  multiplier,
  basketPulse,
  shared,
  waveRef,
}: {
  basketXPct: number;
  multiplier: 1 | 2;
  basketPulse: boolean;
  shared: SharedCatchResources;
  waveRef: React.MutableRefObject<CatchWaveState>;
}) {
  const rbRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const waveRingRef = useRef<THREE.Mesh>(null);
  const smoothedXRef = useRef(pctToWorldX(basketXPct));
  const bankAngleRef = useRef(0);
  const elasticScaleRef = useRef(1);
  const targetVec = useMemo(() => new THREE.Vector3(0, -1.38, 0), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    const targetX = pctToWorldX(basketXPct);
    const prevX = smoothedXRef.current;
    smoothedXRef.current = THREE.MathUtils.damp(prevX, targetX, 18, dt);
    const vx = (smoothedXRef.current - prevX) / dt;

    targetVec.set(smoothedXRef.current, -1.38, 0);
    rbRef.current?.setNextKinematicTranslation(targetVec);

    // Física secundaria de inclinación (banking ±14°) sólo sobre el grupo visual
    const targetBank = THREE.MathUtils.clamp(-vx * 0.042, -MAX_BANK_RAD, MAX_BANK_RAD);
    bankAngleRef.current = THREE.MathUtils.damp(bankAngleRef.current, targetBank, 14, dt);

    const wave = waveRef.current;
    if (wave.recoil > 0.001) {
      wave.recoil = THREE.MathUtils.damp(wave.recoil, 0, 14, dt);
    }

    if (visualGroupRef.current) {
      const targetScale = basketPulse ? 1.13 : 1;
      elasticScaleRef.current = THREE.MathUtils.damp(
        elasticScaleRef.current,
        targetScale,
        15,
        dt
      );
      const s = elasticScaleRef.current;
      visualGroupRef.current.scale.set(s, s, s);
      visualGroupRef.current.rotation.z =
        bankAngleRef.current + (wave.kind === 'crate' ? Math.sin(wave.age * 45) * wave.recoil * 0.14 : 0);
      visualGroupRef.current.position.y = -wave.recoil * 0.08;
    }

    // Onda expansiva circular en el borde del colector al atrapar ítems
    if (waveRingRef.current) {
      if (wave.active) {
        wave.age += dt;
        const progress = Math.min(1, wave.age / WAVE_DURATION_SEC);
        const radiusScale = 0.72 + progress * 1.15;
        waveRingRef.current.visible = true;
        waveRingRef.current.scale.set(radiusScale, radiusScale, 1);

        const colorHex =
          wave.kind === 'bolt'
            ? '#C84B28'
            : wave.kind === 'crate'
              ? '#D9381E'
              : '#C49A45';
        const intensity = wave.kind === 'bolt' ? 2.2 : 1.55;
        shared.materials.waveMat.color
          .copy(calibrateSRGBColor(colorHex))
          .multiplyScalar(intensity);
        shared.materials.waveMat.opacity = (1 - progress) * 0.9;

        if (progress >= 1) {
          wave.active = false;
          waveRingRef.current.visible = false;
        }
      } else {
        waveRingRef.current.visible = false;
      }
    }
  });

  const rimMaterial =
    multiplier === 2 ? shared.materials.boostBrass : shared.materials.charcoalRim;

  return (
    <RigidBody
      ref={rbRef}
      name="collector-basket"
      type="kinematicPosition"
      position={[0, -1.38, 0]}
      colliders={false}
    >
      <CuboidCollider args={[0.74, 0.34, 0.44]} sensor />

      <group ref={visualGroupRef}>
        <AssetLoader3D
          modelName="collector-basket"
          fallback={
            <group>
              {/* Cuerpo estructural en lino/arena #EAE3D5 */}
              <mesh
                geometry={shared.geometries.basketBody}
                material={shared.materials.linenBody}
                castShadow
                receiveShadow
              />

              {/* Marco superior en carbón satinado #1A1816 (o dorado en Combo x2) */}
              <mesh
                position={[0, 0.25, 0]}
                geometry={shared.geometries.basketRim}
                material={rimMaterial}
                castShadow
              />

              {/* Placa frontal editorial en carbón con sello V */}
              <mesh
                position={[0, -0.02, 0.305]}
                material={shared.materials.charcoalRim}
              >
                <boxGeometry args={[0.42, 0.16, 0.025]} />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, -0.02, 0.322]}
                  fontSize={0.075}
                  fontWeight={800}
                  letterSpacing={0.14}
                  color="#C49A45"
                  anchorX="center"
                  anchorY="middle"
                >
                  WECOM
                </Text>
              </Suspense>

              {/* Asas curvas metálicas en latón cepillado #C49A45 */}
              <mesh
                position={[0, 0.28, 0.24]}
                geometry={shared.geometries.basketHandle}
                material={shared.materials.brushedBrass}
                castShadow
              />
              <mesh
                position={[0, 0.28, -0.24]}
                geometry={shared.geometries.basketHandle}
                material={shared.materials.brushedBrass}
                castShadow
              />
            </group>
          }
        />

        {/* Onda expansiva circular diegética al borde del colector */}
        <mesh
          ref={waveRingRef}
          position={[0, 0.29, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={shared.geometries.waveRing}
          material={shared.materials.waveMat}
          visible={false}
        />
      </group>
    </RigidBody>
  );
}

function CatchArenaScene({
  items,
  basketXPct,
  multiplier,
  basketPulse,
  onMoveBasketPct,
  onItemHitBasket,
  onItemOutOfBounds,
}: Omit<CouponCatch3DCanvasProps, 'fallback2d' | 'overlay'>) {
  const waveRef = useRef<CatchWaveState>({
    active: false,
    age: 0,
    kind: 'ticket',
    recoil: 0,
  });

  const shared = useMemo<SharedCatchResources>(() => {
    const boltCore = createStudioPhysicalMaterial('enamelTerracotta', {
      emissive: calibrateSRGBColor('#FF6B3D'),
      emissiveIntensity: 1.65,
      toneMapped: false,
      roughness: 0.22,
    });

    const boostBrass = createStudioPhysicalMaterial('brushedBrass', {
      emissive: calibrateSRGBColor('#C84B28'),
      emissiveIntensity: 0.72,
    });

    const dangerRed = createStudioPhysicalMaterial('enamelTerracotta', {
      color: calibrateSRGBColor('#D9381E'),
      roughness: 0.44,
      metalness: 0.14,
      clearcoat: 0.35,
    });

    const waveMat = new THREE.MeshBasicMaterial({
      color: calibrateSRGBColor('#C49A45'),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });

    return {
      geometries: {
        basketBody: buildBasketBodyGeometry(),
        basketRim: buildBasketRimGeometry(),
        basketHandle: buildBasketHandleGeometry(),
        ticketCoin: buildOctagonTicketGeometry(),
        boltShape: buildLightningBoltGeometry(),
        crateBody: new THREE.BoxGeometry(0.4, 0.4, 0.4),
        crateStripe: new THREE.BoxGeometry(0.45, 0.08, 0.44),
        waveRing: new THREE.RingGeometry(0.56, 0.74, 40),
      },
      materials: {
        linenBody: createStudioPhysicalMaterial('enamelCream', {
          color: calibrateSRGBColor('#EAE3D5'),
          roughness: 0.68,
          metalness: 0.04,
          clearcoat: 0.12,
        }),
        charcoalRim: createStudioPhysicalMaterial('satinCharcoal'),
        brushedBrass: createStudioPhysicalMaterial('brushedBrass'),
        boostBrass,
        enamelCream: createStudioPhysicalMaterial('enamelCream'),
        boltCore,
        dangerRed,
        arenaBack: createStudioPhysicalMaterial('satinCharcoal', {
          color: calibrateSRGBColor('#221F1C'),
          roughness: 0.76,
          metalness: 0.08,
        }),
        waveMat,
      },
    };
  }, []);

  useDispose3D([
    ...Object.values(shared.geometries),
    ...Object.values(shared.materials),
  ]);

  const handlePlanePointer = (e: ThreeEvent<PointerEvent>) => {
    const worldX = THREE.MathUtils.clamp(e.point.x, -2.55, 2.55);
    const pct = 50 + (worldX / 2.55) * 40;
    onMoveBasketPct(pct);
  };

  const handleCollect = useCallback(
    (item: Catch3DItem) => {
      waveRef.current = {
        active: true,
        age: 0,
        kind: item.kind,
        recoil: item.kind === 'crate' ? 1 : 0.35,
      };
      onItemHitBasket(item);
    },
    [onItemHitBasket]
  );

  return (
    <group>
      {/* Arena inclinada editorial (fondo y rieles de carril en latón) */}
      <group position={[0, 0.1, -0.55]} rotation={[-0.08, 0, 0]}>
        <mesh
          receiveShadow
          onPointerDown={handlePlanePointer}
          onPointerMove={handlePlanePointer}
          material={shared.materials.arenaBack}
        >
          <planeGeometry args={[7.4, 5.8]} />
        </mesh>

        {[-2.2, -1.1, 0, 1.1, 2.2].map((lx) => (
          <mesh key={`lane-${lx}`} position={[lx, 0, 0.01]}>
            <boxGeometry args={[0.018, 5.2, 0.01]} />
            <meshStandardMaterial
              color="#C49A45"
              transparent
              opacity={0.28}
              roughness={0.35}
              metalness={0.7}
            />
          </mesh>
        ))}
      </group>

      {/* Piso receptor editorial con filete dorado */}
      <mesh
        position={[0, -1.78, -0.15]}
        receiveShadow
        material={shared.materials.charcoalRim}
      >
        <boxGeometry args={[6.8, 0.14, 1.4]} />
      </mesh>
      <mesh
        position={[0, -1.7, 0.54]}
        material={shared.materials.brushedBrass}
      >
        <boxGeometry args={[6.8, 0.025, 0.03]} />
      </mesh>

      <Physics gravity={[0, -5.8, 0]}>
        <CollectorBasketBody
          basketXPct={basketXPct}
          multiplier={multiplier}
          basketPulse={basketPulse}
          shared={shared}
          waveRef={waveRef}
        />

        {items.map((item) => (
          <FallingCollectibleBody
            key={item.id}
            item={item}
            shared={shared}
            onCollect={handleCollect}
            onOut={onItemOutOfBounds}
          />
        ))}
      </Physics>
    </group>
  );
}

export default function CouponCatch3DCanvas({
  fallback2d,
  overlay,
  ...sceneProps
}: CouponCatch3DCanvasProps) {
  return (
    <ThreeStageWrapper
      ariaLabel="Arena 3D física Atrapa Cupones de WECOM"
      cameraPosition={[0, 0.55, 6.2]}
      fov={42}
      backgroundColor="#1A1816"
      heightClassName="h-[320px] sm:h-[380px]"
      fallback2d={fallback2d}
      overlay={overlay}
    >
      <CatchArenaScene {...sceneProps} />
    </ThreeStageWrapper>
  );
}
