import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, Sparkles } from '@react-three/drei';
import { Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Sparkles as SparklesIcon,
  Tag,
  Zap,
} from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { soundFx } from '../../utils/soundFx';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { createProceduralPBR, StudioLighting } from './pbrKit';
import { Scene3DContainer } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

type ItemKind = 'ticket' | 'prism' | 'magnet' | 'damaged';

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
  color: string;
  large?: boolean;
}

const _bagVec = new THREE.Vector3();
const _itemVec = new THREE.Vector3();
const _deltaVec = new THREE.Vector3();
const MAX_ENERGY_ARCS = 12;
const ARC_SEGMENTS = 10;

function createCouponTicketTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#C49A45');
    grad.addColorStop(0.5, '#F2D06B');
    grad.addColorStop(1, '#A67C28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(18, 18, 476, 220);
    ctx.setLineDash([]);

    ctx.fillStyle = '#1A1816';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CUPÓN %', 256, 96);

    ctx.fillStyle = '#045743';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('+15 PTS', 256, 170);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
  magnetActive,
  bounceTriggerRef,
  bagXRef,
  fabricPBR,
  brassPBR,
  handleGeom,
}: {
  targetXRef: React.MutableRefObject<number>;
  comboActive: boolean;
  magnetActive: boolean;
  bounceTriggerRef: React.MutableRefObject<number>;
  bagXRef: React.MutableRefObject<number>;
  fabricPBR: ReturnType<typeof createProceduralPBR>;
  brassPBR: ReturnType<typeof createProceduralPBR>;
  handleGeom: THREE.TubeGeometry;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const meshGroupRef = useRef<THREE.Group>(null);
  const waveOneRef = useRef<THREE.Mesh>(null);
  const waveTwoRef = useRef<THREE.Mesh>(null);
  const currentXRef = useRef(0);

  const bagLogoTex = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#1A1816',
        fontSize: 120,
        width: 512,
        height: 256,
      }),
    []
  );

  useEffect(() => {
    return () => bagLogoTex.dispose();
  }, [bagLogoTex]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const prevX = currentXRef.current;
    const clampedTarget = THREE.MathUtils.clamp(targetXRef.current, -2.4, 2.4);
    const speedMult = comboActive ? 18 : 14;
    currentXRef.current = THREE.MathUtils.lerp(prevX, clampedTarget, dt * speedMult);
    bagXRef.current = currentXRef.current;
    const vx = (currentXRef.current - prevX) / Math.max(dt, 0.001);

    if (bodyRef.current) {
      bodyRef.current.setNextKinematicTranslation({
        x: currentXRef.current,
        y: -1.35,
        z: 0,
      });
    }

    if (meshGroupRef.current) {
      meshGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        meshGroupRef.current.rotation.z,
        THREE.MathUtils.clamp(-vx * 0.026, -0.26, 0.26),
        dt * 10
      );
      if (bounceTriggerRef.current > 0) {
        bounceTriggerRef.current = Math.max(0, bounceTriggerRef.current - dt * 4.2);
      }
      const b = Math.sin(bounceTriggerRef.current * Math.PI) * 0.17;
      meshGroupRef.current.scale.set(1 + b, 1 - b * 0.72, 1 + b);
    }

    // Ondas magnéticas concéntricas animadas cuando el Imán está activo
    const t = state.clock.elapsedTime;
    const updateWave = (mesh: THREE.Mesh | null, phaseOffset: number) => {
      if (!mesh) return;
      mesh.visible = magnetActive || comboActive;
      if (!mesh.visible) return;
      const p = (t * 1.45 + phaseOffset) % 1;
      const scale = 0.65 + p * 0.95;
      mesh.scale.setScalar(scale);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - p) * 0.72;
    };
    updateWave(waveOneRef.current, 0);
    updateWave(waveTwoRef.current, 0.5);
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      position={[0, -1.35, 0]}
      colliders="cuboid"
      name="collector"
    >
      <group ref={meshGroupRef}>
        {/* Bolsa WECOM en algodón/cuero crema PBR */}
        <RoundedBox args={[1.18, 0.64, 0.58]} radius={0.055} smoothness={4} castShadow>
          <meshStandardMaterial
            map={fabricPBR.map}
            normalMap={fabricPBR.normalMap}
            roughnessMap={fabricPBR.roughnessMap}
            metalness={0.06}
            roughness={1}
            emissive={comboActive ? '#00C896' : magnetActive ? '#C84B28' : '#000000'}
            emissiveIntensity={comboActive ? 0.16 : magnetActive ? 0.12 : 0}
          />
        </RoundedBox>

        {/* Interior oscuro profundo hueco */}
        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[1.04, 0.08, 0.44]} />
          <meshStandardMaterial color="#141210" roughness={0.92} metalness={0.05} />
        </mesh>

        {/* Borde superior dorado cepillado */}
        <mesh position={[0, 0.305, 0.26]} castShadow>
          <boxGeometry args={[1.2, 0.055, 0.07]} />
          <meshStandardMaterial
            map={brassPBR.map}
            normalMap={brassPBR.normalMap}
            roughnessMap={brassPBR.roughnessMap}
            color={comboActive ? '#00C896' : '#E5C675'}
            metalness={0.85}
            roughness={1}
          />
        </mesh>
        <mesh position={[0, 0.305, -0.26]} castShadow>
          <boxGeometry args={[1.2, 0.055, 0.07]} />
          <meshStandardMaterial
            map={brassPBR.map}
            normalMap={brassPBR.normalMap}
            roughnessMap={brassPBR.roughnessMap}
            color={comboActive ? '#00C896' : '#E5C675'}
            metalness={0.85}
            roughness={1}
          />
        </mesh>

        {/* Logotipo frontal WECOM */}
        <mesh position={[0, 0.01, 0.295]}>
          <planeGeometry args={[0.74, 0.36]} />
          <meshBasicMaterial map={bagLogoTex} transparent />
        </mesh>

        {/* Asas trenzadas frontal y trasera */}
        <mesh geometry={handleGeom} position={[0, 0.32, 0.17]} castShadow>
          <meshStandardMaterial color="#C84B28" roughness={0.42} metalness={0.18} />
        </mesh>
        <mesh geometry={handleGeom} position={[0, 0.32, -0.17]} castShadow>
          <meshStandardMaterial color="#C84B28" roughness={0.42} metalness={0.18} />
        </mesh>

        {/* Ondas magnéticas concéntricas alrededor de la bolsa */}
        <mesh ref={waveOneRef} position={[0, 0.1, 0]} visible={false}>
          <torusGeometry args={[0.85, 0.022, 10, 40]} />
          <meshStandardMaterial
            color={comboActive ? '#00C896' : '#F5C451'}
            emissive={comboActive ? '#00C896' : '#F5C451'}
            emissiveIntensity={1.5}
            transparent
            opacity={0.7}
          />
        </mesh>
        <mesh ref={waveTwoRef} position={[0, 0.1, 0]} visible={false}>
          <torusGeometry args={[0.85, 0.018, 10, 40]} />
          <meshStandardMaterial
            color={comboActive ? '#00C896' : '#C84B28'}
            emissive={comboActive ? '#00C896' : '#C84B28'}
            emissiveIntensity={1.4}
            transparent
            opacity={0.6}
          />
        </mesh>
      </group>
    </RigidBody>
  );
}

function FallingRigidItem({
  item,
  ticketGeom,
  ticketTex,
  boltGeom,
  fuseGeom,
  brassPBR,
  magnetActive,
  bagXRef,
  attractedMapRef,
  onResolve,
}: {
  item: FallingItem;
  ticketGeom: THREE.ExtrudeGeometry;
  ticketTex: THREE.CanvasTexture;
  boltGeom: THREE.ExtrudeGeometry;
  fuseGeom: THREE.TubeGeometry;
  brassPBR: ReturnType<typeof createProceduralPBR>;
  magnetActive: boolean;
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
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (meshRef.current) {
      if (item.kind === 'ticket') {
        meshRef.current.rotation.z = Math.sin(t * 4.5 + item.swayPhase) * 0.24;
        meshRef.current.rotation.y += dt * item.rotSpeed * 0.8;
      } else {
        meshRef.current.rotation.y += dt * item.rotSpeed;
      }
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 3.4;
      ringRef.current.rotation.x += dt * 1.9;
    }
    if (sparkRef.current) {
      const flicker = 0.8 + Math.sin(t * 28 + item.id) * 0.35;
      sparkRef.current.scale.setScalar(flicker);
    }

    if (bodyRef.current) {
      const pos = bodyRef.current.translation();
      _itemVec.set(pos.x, pos.y, 0);
      _bagVec.set(bagXRef.current, -1.35, 0);
      _deltaVec.copy(_bagVec).sub(_itemVec);
      const dist = _deltaVec.length();

      const isAttractable = item.kind === 'ticket' || item.kind === 'prism';

      // Física centrípeta real del Imán (r = 6.5) sobre cupones y rayos x2; repele bombas
      if (magnetActive && isAttractable && dist < 6.5 && dist > 0.05 && pos.y > -1.75) {
        const pull = THREE.MathUtils.lerp(18, 6, dist / 6.5);
        const dir = _deltaVec.normalize();
        const curVel = bodyRef.current.linvel();
        bodyRef.current.setLinvel(
          {
            x: THREE.MathUtils.damp(curVel.x, dir.x * pull, 12, dt),
            y: THREE.MathUtils.damp(curVel.y, dir.y * pull, 10, dt),
            z: 0,
          },
          true
        );
        attractedMapRef.current.set(item.id, { x: pos.x, y: pos.y });
      } else {
        attractedMapRef.current.delete(item.id);
        // Repulsión sutil a bombas cercanas cuando el Imán está activo
        if (magnetActive && item.kind === 'damaged' && dist < 2.1 && dist > 0.05) {
          const curVel = bodyRef.current.linvel();
          const awayX = pos.x >= bagXRef.current ? 1 : -1;
          bodyRef.current.setLinvel(
            {
              x: THREE.MathUtils.damp(curVel.x, awayX * 3.6, 8, dt),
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

  return (
    <RigidBody
      ref={bodyRef}
      position={[item.x, item.y, 0]}
      gravityScale={0.5}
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
        {item.kind === 'ticket' && (
          <group>
            <mesh geometry={ticketGeom} castShadow>
              <meshStandardMaterial
                map={brassPBR.map}
                normalMap={brassPBR.normalMap}
                roughnessMap={brassPBR.roughnessMap}
                metalness={0.82}
                roughness={1}
              />
            </mesh>
            <mesh position={[0, 0, 0.048]}>
              <planeGeometry args={[0.52, 0.26]} />
              <meshBasicMaterial map={ticketTex} />
            </mesh>
            <mesh position={[0, 0, -0.048]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.52, 0.26]} />
              <meshBasicMaterial map={ticketTex} />
            </mesh>
          </group>
        )}

        {item.kind === 'prism' && (
          <group>
            <mesh geometry={boltGeom} castShadow>
              <meshPhysicalMaterial
                color="#045743"
                emissive="#00C896"
                emissiveIntensity={0.72}
                metalness={0.35}
                roughness={0.14}
                clearcoat={0.9}
              />
            </mesh>
            <mesh ref={ringRef}>
              <torusGeometry args={[0.35, 0.022, 10, 32]} />
              <meshStandardMaterial
                color="#F5C451"
                emissive="#F5C451"
                emissiveIntensity={0.65}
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
            <mesh castShadow>
              <sphereGeometry args={[0.24, 24, 24]} />
              <meshStandardMaterial color="#1A1816" roughness={0.7} metalness={0.22} />
            </mesh>
            {/* Boquilla de mecha metálica + mecha trenzada + chispa viva */}
            <mesh position={[0, 0.23, 0]}>
              <cylinderGeometry args={[0.055, 0.07, 0.06, 14]} />
              <meshStandardMaterial color="#57534E" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh geometry={fuseGeom} position={[0, 0.24, 0]}>
              <meshStandardMaterial color="#C49A45" roughness={0.75} />
            </mesh>
            <mesh ref={sparkRef} position={[0.07, 0.39, 0]}>
              <sphereGeometry args={[0.052, 10, 10]} />
              <meshStandardMaterial
                color="#FFF3C4"
                emissive="#FF5722"
                emissiveIntensity={2.6}
              />
            </mesh>
            {/* ✕ terracota en relieve */}
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.42, 0.072, 0.42]} />
              <meshStandardMaterial
                color="#C84B28"
                emissive="#C84B28"
                emissiveIntensity={0.4}
              />
            </mesh>
            <mesh rotation={[0, 0, -Math.PI / 4]}>
              <boxGeometry args={[0.42, 0.072, 0.42]} />
              <meshStandardMaterial
                color="#C84B28"
                emissive="#C84B28"
                emissiveIntensity={0.4}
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
  frenzy,
  targetXRef,
  comboActive,
  magnetActive,
  bounceTriggerRef,
  shakeRef,
  onCatchItem,
}: {
  playing: boolean;
  frenzy: boolean;
  targetXRef: React.MutableRefObject<number>;
  comboActive: boolean;
  magnetActive: boolean;
  bounceTriggerRef: React.MutableRefObject<number>;
  shakeRef: React.MutableRefObject<number>;
  onCatchItem: (kind: ItemKind) => void;
}) {
  const { camera } = useThree();
  const [items, setItems] = useState<FallingItem[]>([]);
  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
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

  const ticketTex = useMemo(() => createCouponTicketTexture(), []);
  const handleGeom = useMemo(() => createBraidedHandleGeometry(), []);
  const fuseGeom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.03, 0.08, 0.02),
      new THREE.Vector3(0.07, 0.14, 0),
    ]);
    return new THREE.TubeGeometry(curve, 12, 0.015, 8, false);
  }, []);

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
      ticketTex.dispose();
      handleGeom.dispose();
      fuseGeom.dispose();
      ticketGeom.dispose();
      boltGeom.dispose();
    };
  }, [pbr, ticketTex, handleGeom, fuseGeom, ticketGeom, boltGeom]);

  useEffect(() => {
    if (!playing) {
      setItems([]);
      attractedMapRef.current.clear();
      spawnTimerRef.current = 0;
    }
  }, [playing]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    // Sacudida de cámara con decaimiento exponencial al golpear bomba
    if (shakeRef.current > 0.01) {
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
    const interval = frenzy ? 0.34 : 0.52;
    if (spawnTimerRef.current >= interval) {
      spawnTimerRef.current = 0;
      const roll = Math.random();
      const kind: ItemKind = frenzy
        ? roll < 0.78
          ? 'ticket'
          : 'prism'
        : roll < 0.56
          ? 'ticket'
          : roll < 0.72
            ? 'prism'
            : roll < 0.81
              ? 'magnet'
              : 'damaged';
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
        {/* Escenario boutique continuo (cero franjas negras laterales en desktop ni móvil) */}
        <mesh position={[0, 0, -1.65]} receiveShadow>
          <planeGeometry args={[28, 16]} />
          <meshStandardMaterial
            map={pbr.wall.map}
            normalMap={pbr.wall.normalMap}
            roughnessMap={pbr.wall.roughnessMap}
            roughness={1}
          />
        </mesh>
        {/* Mostrador continuo de travertino claro */}
        <mesh position={[0, -1.8, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[28, 12]} />
          <meshStandardMaterial
            map={pbr.stone.map}
            normalMap={pbr.stone.normalMap}
            roughnessMap={pbr.stone.roughnessMap}
            roughness={1}
          />
        </mesh>

        {/* Vitrinas iluminadas suaves de fondo */}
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

        {/* Columnas laterales del mostrador fuera del área central */}
        <mesh position={[-3.3, 0, -0.45]} castShadow>
          <boxGeometry args={[0.22, 5.6, 0.32]} />
          <meshStandardMaterial color="#1A1816" metalness={0.35} roughness={0.38} />
        </mesh>
        <mesh position={[3.3, 0, -0.45]} castShadow>
          <boxGeometry args={[0.22, 5.6, 0.32]} />
          <meshStandardMaterial color="#1A1816" metalness={0.35} roughness={0.38} />
        </mesh>

        {/* Polvo dorado ambiental de boutique */}
        <Sparkles count={28} scale={[8, 4.5, 2.5]} size={1.9} speed={0.28} color="#D4AF37" />

        <CatchCollector
          targetXRef={targetXRef}
          comboActive={comboActive}
          magnetActive={magnetActive}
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
            ticketTex={ticketTex}
            boltGeom={boltGeom}
            fuseGeom={fuseGeom}
            brassPBR={pbr.brass}
            magnetActive={magnetActive}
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
}

export function CouponCatch3D({
  hasPlayedToday,
  bestScore,
  onFinish,
  onApplyCoupon,
}: CouponCatch3DProps) {
  const [phase, setPhase] = useState<'intro' | 'countdown' | 'playing' | 'summary'>('intro');
  const [sceneReady, setSceneReady] = useState(false);
  const [countdownNum, setCountdownNum] = useState(3);
  const [timeLeft, setTimeLeft] = useState(25);
  const [score, setScore] = useState(0);
  const [comboUntil, setComboUntil] = useState(0);
  const [magnetUntil, setMagnetUntil] = useState(0);
  const [redFlash, setRedFlash] = useState(false);
  const [localBest, setLocalBest] = useState(bestScore);
  const [feedback, setFeedback] = useState<FloatingFeedback | null>(null);
  const targetXRef = useRef(0);
  const scoreRef = useRef(0);
  const comboUntilRef = useRef(0);
  const magnetUntilRef = useRef(0);
  const bounceTriggerRef = useRef(0);
  const shakeRef = useRef(0);
  const feedbackIdRef = useRef(1);

  const comboActive = Date.now() < comboUntil;
  const magnetActive = Date.now() < magnetUntil;
  const frenzy = phase === 'playing' && timeLeft <= 5;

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
    if (magnetUntil <= 0) return;
    const ms = magnetUntil - Date.now();
    if (ms <= 0) {
      setMagnetUntil(0);
      return;
    }
    const id = window.setTimeout(() => setMagnetUntil(0), ms + 20);
    return () => window.clearTimeout(id);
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
    }, 650);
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
        targetXRef.current = Math.max(-2.4, targetXRef.current - 0.55);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        targetXRef.current = Math.min(2.4, targetXRef.current + 0.55);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  const startMatch = () => {
    scoreRef.current = 0;
    comboUntilRef.current = 0;
    magnetUntilRef.current = 0;
    targetXRef.current = 0;
    setScore(0);
    setComboUntil(0);
    setMagnetUntil(0);
    setTimeLeft(25);
    setCountdownNum(3);
    setFeedback(null);
    setPhase('countdown');
    haptics.tap();
  };

  const handleCatchItem = useCallback((kind: ItemKind) => {
    const now = Date.now();
    const isCombo = now < comboUntilRef.current;
    bounceTriggerRef.current = 1;

    if (kind === 'ticket') {
      const pts = isCombo ? 30 : 15;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setFeedback({
        id: feedbackIdRef.current++,
        text: isCombo ? `+${pts} x2!` : `+${pts}`,
        color: '#C49A45',
        large: isCombo,
      });
      haptics.tap();
      soundFx.playDrop();
    } else if (kind === 'prism') {
      const until = now + 5000;
      comboUntilRef.current = until;
      setComboUntil(until);
      scoreRef.current += 20;
      setScore(scoreRef.current);
      setFeedback({ id: feedbackIdRef.current++, text: '¡COMBO x2!', color: '#045743', large: true });
      haptics.reward();
      soundFx.playReward();
    } else if (kind === 'magnet') {
      const base = Math.max(now, magnetUntilRef.current);
      const added = magnetUntilRef.current > now ? 3000 : 5000;
      const until = base + added;
      magnetUntilRef.current = until;
      setMagnetUntil(until);
      scoreRef.current += 10;
      setScore(scoreRef.current);
      setFeedback({
        id: feedbackIdRef.current++,
        text: added === 3000 ? '¡IMÁN +3s!' : '¡IMÁN 5s!',
        color: '#C84B28',
        large: true,
      });
      haptics.reward();
      soundFx.playReward();
    } else {
      comboUntilRef.current = 0;
      setComboUntil(0);
      scoreRef.current = Math.max(0, scoreRef.current - 10);
      setScore(scoreRef.current);
      shakeRef.current = 1.1;
      setRedFlash(true);
      window.setTimeout(() => setRedFlash(false), 260);
      setFeedback({ id: feedbackIdRef.current++, text: '-10', color: '#C84B28' });
      haptics.tick();
    }
  }, []);

  const prizeToApply = score >= 60 ? 'FLASH25' : hasPlayedToday ? 'FLASH25' : 'WECOM25';

  return (
    <div className="space-y-3">
      <div
        onPointerMove={(e) => {
          if (phase !== 'playing') return;
          const rect = e.currentTarget.getBoundingClientRect();
          const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          targetXRef.current = norm * 2.4;
        }}
      >
        <Scene3DContainer
          customLighting
          cameraPosition={[0, 0.2, 5.2]}
          fov={42}
          className={
            redFlash
              ? 'ring-4 ring-[#C84B28]/70'
              : frenzy
                ? 'ring-2 ring-[#D4AF37]/80'
                : ''
          }
          onSceneReady={() => setSceneReady(true)}
          overlay={
            <>
              {(phase === 'playing' || phase === 'countdown') && (
                <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between pointer-events-none">
                  <div className="px-3 py-1 rounded-full bg-[#F5F1E8]/88 backdrop-blur-md border border-[#1A1816]/10 text-[#1A1816] text-xs font-mono font-bold tabular-nums">
                    {score} pts
                    {comboActive && <span className="ml-2 text-[#045743]">COMBO x2</span>}
                    {magnetActive && <span className="ml-2 text-[#C84B28]">IMÁN</span>}
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#F5F1E8]/88 backdrop-blur-md border border-[#1A1816]/10 text-xs font-mono font-bold text-[#1A1816] tabular-nums">
                    {frenzy ? `¡FRENESÍ ${timeLeft}s!` : `${timeLeft}s`}
                  </div>
                </div>
              )}

              {phase === 'playing' && feedback && (
                <div
                  key={feedback.id}
                  className={`absolute top-14 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-white/95 border border-[#1A1816]/15 font-black pointer-events-none animate-bounce ${
                    feedback.large ? 'text-sm' : 'text-xs'
                  }`}
                  style={{ color: feedback.color }}
                >
                  {feedback.text}
                </div>
              )}

              {phase === 'intro' && (
                <div className="absolute inset-0 z-10 bg-[#F5F1E8]/95 flex flex-col items-center justify-center p-5 text-center gap-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-md text-left">
                    <div className="p-2.5 rounded-xl bg-white border border-[#C49A45]/40">
                      <p className="text-[11px] font-bold text-[#C49A45]">Cupón Dorado</p>
                      <p className="text-[11px] text-[#57534E]">+15 pts</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[#045743]/35">
                      <p className="text-[11px] font-bold text-[#045743]">Rayo x2</p>
                      <p className="text-[11px] text-[#57534E]">Combo x2 (5s)</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[#D4AF37]/40">
                      <p className="text-[11px] font-bold text-[#9A7422]">Imán 3D</p>
                      <p className="text-[11px] text-[#57534E]">Atrae cupones</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[#C84B28]/35">
                      <p className="text-[11px] font-bold text-[#C84B28]">Bomba ✕</p>
                      <p className="text-[11px] text-[#57534E]">-10 pts</p>
                    </div>
                  </div>
                  <KineticRewardButton variant="terracotta" readyPulse onClick={startMatch}>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Comenzar partida (25s)
                  </KineticRewardButton>
                </div>
              )}

              {phase === 'countdown' && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F5F1E8]/60 pointer-events-none">
                  <span className="text-5xl font-black text-[#C84B28] tabular-nums">
                    {countdownNum > 0 ? countdownNum : '¡YA!'}
                  </span>
                </div>
              )}

              {phase === 'summary' && (
                <div className="absolute inset-0 z-10 bg-[#F5F1E8]/96 flex flex-col items-center justify-center p-5 text-center gap-3">
                  <SparklesIcon className="w-7 h-7 text-[#C49A45]" aria-hidden="true" />
                  <div>
                    <p className="text-lg font-extrabold text-[#1A1816] tabular-nums">
                      ¡{score} puntos atrapados!
                    </p>
                    <p className="text-xs text-[#57534E]">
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
                    >
                      <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                      Usar premio en mi bolsa
                    </ActionButton>
                    <ActionButton variant="secondary" size="sm" onClick={startMatch}>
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
            frenzy={frenzy}
            targetXRef={targetXRef}
            comboActive={comboActive}
            magnetActive={magnetActive}
            bounceTriggerRef={bounceTriggerRef}
            shakeRef={shakeRef}
            onCatchItem={handleCatchItem}
          />
        </Scene3DContainer>
      </div>

      {phase === 'playing' && (
        <div className="flex items-center justify-between gap-3 sm:hidden">
          <ActionButton
            variant="secondary"
            fullWidth
            onClick={() => {
              targetXRef.current = Math.max(-2.4, targetXRef.current - 0.65);
            }}
            aria-label="Mover a la izquierda"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </ActionButton>
          <div className="flex items-center gap-1 text-[11px] font-mono text-[#57534E] shrink-0">
            <Zap className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>Mueve</span>
          </div>
          <ActionButton
            variant="secondary"
            fullWidth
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
