import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Disc,
  Gift,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { sanitizePlainText } from '../../utils/securitySanitizer';
import {
  isSfxEnabled,
  soundFx,
  subscribeSfx,
  toggleSfxEnabled,
} from '../../utils/soundFx';
import { ModuleErrorBoundary } from '../ModuleErrorBoundary';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import {
  createProceduralPBR,
  ProceduralRoomEnvironment,
} from './pbrKit';
import { ContactShadows } from '@react-three/drei';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import {
  clampAnisotropy,
  createLabelTexture,
  createWheelSliceTexture,
  resolveWheelTextureResolution,
  type WheelSliceIcon,
} from './textTexture';

export interface WheelSegment {
  id: string;
  topText: string;
  bottomText: string;
  subtitleText: string;
  icon: WheelSliceIcon;
  points: number;
  couponCode: string | null;
  minOrderCop: number;
  probabilityPct: number;
  color: string;
  textColor: string;
  badgeBgColor?: string;
  title: string;
  description: string;
  liveSummary: string;
}

export const WHEEL_SEGMENTS: WheelSegment[] = [
  {
    id: 'pts50',
    topText: '+50 PTS',
    bottomText: 'SALDO CLUB',
    subtitleText: 'SALDO CLUB',
    icon: 'points',
    points: 50,
    couponCode: null,
    minOrderCop: 0,
    probabilityPct: 12.5,
    color: '#F8F6F1',
    textColor: '#111827',
    badgeBgColor: 'rgba(17, 24, 39, 0.08)',
    title: '+50 Puntos WECOM',
    description: 'Sumados al instante a tu rango editorial (sin mínimo).',
    liveSummary: '+50 PTS directos a tu cuenta',
  },
  {
    id: 'wecom25',
    topText: '25% OFF',
    bottomText: 'MÍN. $60.000',
    subtitleText: 'MÍN. $60.000',
    icon: 'tag',
    points: 20,
    couponCode: 'WECOM25',
    minOrderCop: 60000,
    probabilityPct: 12.5,
    color: '#B93F1E',
    textColor: '#FFFFFF',
    badgeBgColor: 'rgba(0, 0, 0, 0.24)',
    title: '25% OFF · WECOM25',
    description: 'Descuento del 25% desde $60.000 COP + 20 pts.',
    liveSummary: '25% OFF en compras desde $60.000 COP',
  },
  {
    id: 'pts60',
    topText: '+60 PTS',
    bottomText: 'IMPULSO VIP',
    subtitleText: 'IMPULSO VIP',
    icon: 'points',
    points: 60,
    couponCode: null,
    minOrderCop: 0,
    probabilityPct: 12.5,
    color: '#111827',
    textColor: '#FFFFFF',
    badgeBgColor: 'rgba(255, 255, 255, 0.14)',
    title: '+60 Puntos Club WECOM',
    description: 'Acelera hacia tu rango Coleccionista WECOM.',
    liveSummary: '+60 PTS para subir de rango Club',
  },
  {
    id: 'envio',
    topText: 'ENVÍO $0',
    bottomText: 'SIN MÍNIMO',
    subtitleText: 'SIN MÍNIMO',
    icon: 'shipping',
    points: 25,
    couponCode: 'ENVIOGRATIS',
    minOrderCop: 0,
    probabilityPct: 12.5,
    color: '#045743',
    textColor: '#FFFFFF',
    badgeBgColor: 'rgba(0, 0, 0, 0.24)',
    title: 'Envío Gratis · ENVIOGRATIS',
    description: 'Despacho nacional $0 COP sin monto mínimo + 25 pts.',
    liveSummary: 'Envío nacional $0 COP sin mínimo',
  },
  {
    id: 'wecom30',
    topText: '30% OFF',
    bottomText: 'MÍN. $60.000',
    subtitleText: 'MÍN. $60.000',
    icon: 'tag',
    points: 30,
    couponCode: 'WECOM30',
    minOrderCop: 60000,
    probabilityPct: 12.5,
    color: '#C49A45',
    textColor: '#111827',
    badgeBgColor: 'rgba(255, 255, 255, 0.34)',
    title: '30% OFF · WECOM30',
    description: 'Cupón editorial de 30% extra desde $60.000 COP + 30 pts.',
    liveSummary: '30% OFF en compras desde $60.000 COP',
  },
  {
    id: 'pts100',
    topText: '+100 PTS',
    bottomText: 'BONO DIRECTO',
    subtitleText: 'BONO DIRECTO',
    icon: 'points',
    points: 100,
    couponCode: null,
    minOrderCop: 0,
    probabilityPct: 12.5,
    color: '#EFECE5',
    textColor: '#111827',
    badgeBgColor: 'rgba(17, 24, 39, 0.08)',
    title: '+100 Puntos WECOM',
    description: 'Gran impulso directo a tu billetera de puntos.',
    liveSummary: '+100 PTS directos a tu billetera',
  },
  {
    id: 'wecom35',
    topText: '35% OFF',
    bottomText: 'MÍN. $50.000',
    subtitleText: 'MÍN. $50.000',
    icon: 'crown',
    points: 40,
    couponCode: 'WECOM35',
    minOrderCop: 50000,
    probabilityPct: 12.5,
    color: '#993014',
    textColor: '#FFFFFF',
    badgeBgColor: 'rgba(0, 0, 0, 0.24)',
    title: '35% OFF · WECOM35',
    description: '35% adicional desde $50.000 COP + 40 pts.',
    liveSummary: '35% OFF en compras desde $50.000 COP',
  },
  {
    id: 'wecom40',
    topText: '40% OFF',
    bottomText: 'MÍN. $80.000',
    subtitleText: 'MÍN. $80.000',
    icon: 'crown',
    points: 50,
    couponCode: 'WECOM40',
    minOrderCop: 80000,
    probabilityPct: 12.5,
    color: '#1A1816',
    textColor: '#F3D27A',
    badgeBgColor: 'rgba(243, 210, 122, 0.14)',
    title: '40% OFF · WECOM40',
    description: 'Premio mayor VIP desde $80.000 COP + 50 pts.',
    liveSummary: '40% OFF VIP desde $80.000 COP',
  },
];

const SEGMENT_COUNT = WHEEL_SEGMENTS.length;
const SEGMENT_ANGLE = (Math.PI * 2) / SEGMENT_COUNT;

/**
 * Resuelve de forma determinista el índice del gajo situado exactamente
 * bajo el puntero de las 12 en punto dado el ángulo Z del tambor.
 */
export function resolveSegmentIndexFromWheelAngle(
  wheelAngleRad: number,
  segmentCount: number = SEGMENT_COUNT
): number {
  const twoPi = Math.PI * 2;
  const step = twoPi / segmentCount;
  const normAngle = (((-wheelAngleRad) % twoPi) + twoPi) % twoPi;
  return Math.round(normAngle / step) % segmentCount;
}

function createDeptSignTexture(
  label: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
  maxAnisotropy: number = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 140);

    ctx.fillStyle = textColor;
    ctx.font = '800 56px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 68);

    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.globalAlpha = 0.84;
    ctx.fillText(subtitle, 256, 120);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = clampAnisotropy(maxAnisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function getTimeUntilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diff = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

interface MerchandiseInstance {
  pos: [number, number, number];
  scale: [number, number, number];
  rotY: number;
  color: string;
}

interface DepartmentStoreBackdropProps {
  spinning: boolean;
  hasWinner: boolean;
  reducedMotion: boolean;
  brassPbr: ReturnType<typeof createProceduralPBR>;
  stonePbr: ReturnType<typeof createProceduralPBR>;
  darkWoodPbr: ReturnType<typeof createProceduralPBR>;
}

function DepartmentStoreBackdrop({
  spinning,
  hasWinner,
  reducedMotion,
  brassPbr,
  stonePbr,
  darkWoodPbr,
}: DepartmentStoreBackdropProps) {
  const storeWarmLightRef = useRef<THREE.PointLight>(null);
  const leftVitrineLightRef = useRef<THREE.PointLight>(null);
  const rightVitrineLightRef = useRef<THREE.PointLight>(null);
  const motesRef = useRef<THREE.Points>(null);

  const boxInstancesRef = useRef<THREE.InstancedMesh>(null);
  const cylInstancesRef = useRef<THREE.InstancedMesh>(null);
  const sphereInstancesRef = useRef<THREE.InstancedMesh>(null);

  const floorWood = useMemo(
    () =>
      createProceduralPBR({
        kind: 'lacquered_wood',
        baseColor: '#DFD2BC',
        accentColor: '#CBB89D',
        size: 512,
        repeat: [5, 4],
        roughnessBase: 0.42,
        roughnessVariance: 0.14,
        normalStrength: 1.3,
        seed: 5101,
      }),
    []
  );

  const signs = useMemo(() => {
    return {
      wecom: createDeptSignTexture(
        'WECOM',
        'GALERÍA DEPARTAMENTAL',
        '#1A1816',
        '#E5C675',
        '#C49A45'
      ),
      tech: createDeptSignTexture(
        'TECH',
        'AUDIO & GADGETS',
        '#1A1816',
        '#F5F1E8',
        '#C49A45'
      ),
      moda: createDeptSignTexture(
        'MODA',
        'ATELIER & DISEÑO',
        '#F5F1E8',
        '#1A1816',
        '#C84B28'
      ),
      hogar: createDeptSignTexture(
        'HOGAR',
        'CERÁMICA & LUZ',
        '#EFE9DC',
        '#1A1816',
        '#045743'
      ),
      belleza: createDeptSignTexture(
        'BELLEZA',
        'BOTÁNICA & SKIN',
        '#1A1816',
        '#F5F1E8',
        '#C49A45'
      ),
    };
  }, []);

  // Mercancía densa batched en InstancedMesh para 4 zonas + islas
  const merchandise = useMemo(() => {
    const boxes: MerchandiseInstance[] = [
      // Vitrina izquierda TECH (estantes y = -0.78, -0.14, 0.5)
      { pos: [-3.15, -0.76, -2.55], scale: [0.34, 0.24, 0.26], rotY: 0.22, color: '#242220' },
      { pos: [-2.72, -0.74, -2.35], scale: [0.28, 0.28, 0.24], rotY: -0.15, color: '#3F444A' },
      { pos: [-3.22, -0.12, -2.5], scale: [0.3, 0.22, 0.22], rotY: 0.35, color: '#1A1816' },
      { pos: [-2.78, 0.52, -2.38], scale: [0.36, 0.24, 0.24], rotY: -0.25, color: '#4B5563' },
      // Vitrina derecha MODA (cajas boutique crema/terracota/negro)
      { pos: [2.78, -0.75, -2.36], scale: [0.36, 0.2, 0.28], rotY: -0.28, color: '#C84B28' },
      { pos: [3.2, -0.77, -2.54], scale: [0.3, 0.26, 0.24], rotY: 0.14, color: '#F5F1E8' },
      { pos: [2.82, -0.13, -2.38], scale: [0.32, 0.22, 0.26], rotY: 0.3, color: '#1A1816' },
      { pos: [3.16, 0.5, -2.52], scale: [0.34, 0.18, 0.26], rotY: -0.2, color: '#C49A45' },
      // Vitrina lateral izquierda HOGAR
      { pos: [-3.78, -0.75, -1.2], scale: [0.28, 0.22, 0.28], rotY: 0.45, color: '#EAE2D2' },
      { pos: [-3.72, -0.11, -1.05], scale: [0.24, 0.24, 0.24], rotY: 0.2, color: '#045743' },
      // Vitrina lateral derecha BELLEZA
      { pos: [3.78, -0.76, -1.18], scale: [0.26, 0.2, 0.26], rotY: -0.4, color: '#F5F1E8' },
      { pos: [3.74, 0.51, -1.02], scale: [0.24, 0.2, 0.24], rotY: 0.25, color: '#C49A45' },
      // Islas frontales izquierda y derecha
      { pos: [-2.12, -1.0, -1.62], scale: [0.28, 0.18, 0.24], rotY: 0.32, color: '#1A1816' },
      { pos: [2.15, -1.0, -1.58], scale: [0.3, 0.18, 0.24], rotY: -0.35, color: '#C84B28' },
    ];

    const cylinders: MerchandiseInstance[] = [
      // Parlantes TECH, frascos BELLEZA, jarrones HOGAR
      { pos: [-2.74, -0.09, -2.35], scale: [0.11, 0.3, 0.11], rotY: 0, color: '#1A1816' },
      { pos: [-3.18, 0.55, -2.54], scale: [0.1, 0.28, 0.1], rotY: 0, color: '#C49A45' },
      { pos: [-3.74, -0.68, -0.82], scale: [0.12, 0.34, 0.12], rotY: 0, color: '#C84B28' },
      { pos: [-3.76, 0.56, -1.15], scale: [0.11, 0.32, 0.11], rotY: 0, color: '#F5F1E8' },
      { pos: [2.78, 0.54, -2.36], scale: [0.11, 0.26, 0.11], rotY: 0, color: '#045743' },
      { pos: [3.2, -0.1, -2.52], scale: [0.09, 0.28, 0.09], rotY: 0, color: '#D4A853' },
      { pos: [3.76, -0.1, -0.92], scale: [0.08, 0.26, 0.08], rotY: 0, color: '#045743' },
      { pos: [3.72, -0.11, -1.24], scale: [0.07, 0.22, 0.07], rotY: 0, color: '#B45309' },
      { pos: [3.76, -0.7, -0.84], scale: [0.09, 0.24, 0.09], rotY: 0, color: '#C49A45' },
      { pos: [-1.88, -0.94, -1.45], scale: [0.1, 0.28, 0.1], rotY: 0, color: '#045743' },
      { pos: [1.92, -0.95, -1.44], scale: [0.09, 0.26, 0.09], rotY: 0, color: '#C49A45' },
    ];

    const spheres: MerchandiseInstance[] = [
      // Luminarias decorativas y esferas cerámicas en estantes e islas
      { pos: [-3.74, -0.49, -0.82], scale: [0.14, 0.14, 0.14], rotY: 0, color: '#FFF4DC' },
      { pos: [-3.76, 0.74, -1.15], scale: [0.12, 0.12, 0.12], rotY: 0, color: '#E5C675' },
      { pos: [3.16, 0.72, -2.52], scale: [0.11, 0.11, 0.11], rotY: 0, color: '#F5F1E8' },
      { pos: [-2.12, -0.82, -1.62], scale: [0.11, 0.11, 0.11], rotY: 0, color: '#C49A45' },
      { pos: [2.15, -0.82, -1.58], scale: [0.11, 0.11, 0.11], rotY: 0, color: '#FFF4DC' },
    ];

    return { boxes, cylinders, spheres };
  }, []);

  const boxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const cylGeo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 18), []);
  const sphereGeo = useMemo(() => new THREE.SphereGeometry(1, 18, 14), []);
  const merchMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.36,
        metalness: 0.22,
      }),
    []
  );

  // Motas doradas flotantes en tienda departamental
  const moteData = useMemo(() => {
    const count = 64;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const seed = (i * 173 + 29) % 997;
      positions[i * 3] = ((seed / 997) - 0.5) * 8.2;
      positions[i * 3 + 1] = -1.3 + (((i * 311) % 503) / 503) * 3.8;
      positions[i * 3 + 2] = -3.4 + (((i * 197) % 401) / 401) * 3.2;
      speeds[i] = 0.08 + (i % 7) * 0.025;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#E5C675',
      size: 0.045,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    return { geo, mat, speeds, count };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const applyGroup = (
      mesh: THREE.InstancedMesh | null,
      items: MerchandiseInstance[]
    ) => {
      if (!mesh) return;
      items.forEach((item, idx) => {
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        color.set(item.color);
        mesh.setColorAt(idx, color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    applyGroup(boxInstancesRef.current, merchandise.boxes);
    applyGroup(cylInstancesRef.current, merchandise.cylinders);
    applyGroup(sphereInstancesRef.current, merchandise.spheres);
  }, [merchandise]);

  useEffect(() => {
    return () => {
      floorWood.dispose();
      Object.values(signs).forEach((t) => t.dispose());
      boxGeo.dispose();
      cylGeo.dispose();
      sphereGeo.dispose();
      merchMat.dispose();
      moteData.geo.dispose();
      moteData.mat.dispose();
    };
  }, [floorWood, signs, boxGeo, cylGeo, sphereGeo, merchMat, moteData]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const boost = spinning ? 1.55 : hasWinner ? 1.7 : 1.0;

    if (storeWarmLightRef.current) {
      storeWarmLightRef.current.intensity = THREE.MathUtils.lerp(
        storeWarmLightRef.current.intensity,
        2.1 * boost,
        dt * 4
      );
    }
    if (leftVitrineLightRef.current) {
      leftVitrineLightRef.current.intensity = THREE.MathUtils.lerp(
        leftVitrineLightRef.current.intensity,
        1.25 * boost,
        dt * 4
      );
    }
    if (rightVitrineLightRef.current) {
      rightVitrineLightRef.current.intensity = THREE.MathUtils.lerp(
        rightVitrineLightRef.current.intensity,
        1.25 * boost,
        dt * 4
      );
    }

    if (!reducedMotion && motesRef.current) {
      const posAttr = moteData.geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteData.count; i++) {
        let y = posAttr.getY(i) + moteData.speeds[i] * dt * (spinning ? 1.8 : 1);
        if (y > 2.6) y = -1.3;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }
  });

  const pendantPositions: Array<[number, number, number]> = [
    [-2.7, 2.08, -2.05],
    [-1.35, 2.22, -1.75],
    [0, 2.34, -1.45],
    [1.35, 2.22, -1.75],
    [2.7, 2.08, -2.05],
  ];

  const vitrineConfigs = [
    { x: -3.0, z: -2.45, rotY: 0.34, sign: signs.tech, signW: 1.05 },
    { x: 3.0, z: -2.45, rotY: -0.34, sign: signs.moda, signW: 1.05 },
    { x: -3.78, z: -1.05, rotY: 0.88, sign: signs.hogar, signW: 0.96 },
    { x: 3.78, z: -1.05, rotY: -0.88, sign: signs.belleza, signW: 0.96 },
  ];

  return (
    <group>
      {/* Suelo de madera lacada + tapete central de mármol con aro latón */}
      <mesh position={[0, -1.73, -1.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 14]} />
        <meshStandardMaterial
          map={floorWood.map}
          normalMap={floorWood.normalMap}
          roughnessMap={floorWood.roughnessMap}
          roughness={1}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[0, -1.718, -0.1]} receiveShadow>
        <cylinderGeometry args={[2.1, 2.15, 0.025, 48]} />
        <meshStandardMaterial
          map={stonePbr.map}
          normalMap={stonePbr.normalMap}
          roughnessMap={stonePbr.roughnessMap}
          roughness={1}
          metalness={0.05}
        />
      </mesh>
      <mesh position={[0, -1.703, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.06, 2.12, 56]} />
        <meshStandardMaterial color="#C49A45" metalness={0.86} roughness={0.22} />
      </mesh>

      {/* Paredes crema editoriales con molduras 1px-style y arco central */}
      <mesh position={[0, 1.1, -4.1]} receiveShadow>
        <planeGeometry args={[16, 6.2]} />
        <meshStandardMaterial color="#EFE9DC" roughness={0.86} metalness={0.02} />
      </mesh>
      <mesh position={[-5.2, 1.1, -1.4]} rotation={[0, Math.PI / 2.6, 0]} receiveShadow>
        <planeGeometry args={[7.2, 6.2]} />
        <meshStandardMaterial color="#EBE3D4" roughness={0.88} metalness={0.02} />
      </mesh>
      <mesh position={[5.2, 1.1, -1.4]} rotation={[0, -Math.PI / 2.6, 0]} receiveShadow>
        <planeGeometry args={[7.2, 6.2]} />
        <meshStandardMaterial color="#EBE3D4" roughness={0.88} metalness={0.02} />
      </mesh>

      {/* Molduras horizontales arquitectónicas */}
      <mesh position={[0, 2.75, -4.05]}>
        <boxGeometry args={[14, 0.045, 0.06]} />
        <meshStandardMaterial color="#C49A45" metalness={0.78} roughness={0.26} />
      </mesh>
      <mesh position={[0, -1.6, -4.05]}>
        <boxGeometry args={[14, 0.24, 0.08]} />
        <meshStandardMaterial color="#1A1816" roughness={0.45} metalness={0.18} />
      </mesh>

      {/* Gran arco central WECOM */}
      <mesh position={[0, 0.55, -3.92]}>
        <torusGeometry args={[2.1, 0.075, 16, 48, Math.PI]} />
        <meshStandardMaterial
          map={brassPbr.map}
          normalMap={brassPbr.normalMap}
          roughnessMap={brassPbr.roughnessMap}
          metalness={0.88}
          roughness={1}
        />
      </mesh>
      {[-2.1, 2.1].map((px, i) => (
        <mesh key={`pillar-${i}`} position={[px, -0.56, -3.92]} receiveShadow>
          <cylinderGeometry args={[0.09, 0.11, 2.25, 20]} />
          <meshStandardMaterial color="#E6DEC9" roughness={0.55} metalness={0.06} />
        </mesh>
      ))}

      {/* Rótulo iluminado WECOM sobre el arco */}
      <group position={[0, 2.25, -3.86]}>
        <mesh>
          <boxGeometry args={[1.64, 0.52, 0.06]} />
          <meshStandardMaterial color="#1A1816" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.036]}>
          <planeGeometry args={[1.56, 0.46]} />
          <meshStandardMaterial
            map={signs.wecom}
            emissive="#E5C675"
            emissiveMap={signs.wecom}
            emissiveIntensity={0.45}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* 4 Vitrinas curvas/arquitectónicas con letreros iluminados y cristal */}
      {vitrineConfigs.map((v, idx) => (
        <group key={`vitrine-${idx}`} position={[v.x, -0.35, v.z]} rotation={[0, v.rotY, 0]}>
          {/* Base lacada */}
          <mesh position={[0, -0.96, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.18, 0.82, 0.56]} />
            <meshStandardMaterial
              map={darkWoodPbr.map}
              normalMap={darkWoodPbr.normalMap}
              roughnessMap={darkWoodPbr.roughnessMap}
              roughness={1}
              metalness={0.22}
            />
          </mesh>
          {/* Fondo de vitrina crema */}
          <mesh position={[0, 0.18, -0.24]} receiveShadow>
            <boxGeometry args={[1.14, 1.56, 0.06]} />
            <meshStandardMaterial color="#F5F1E8" roughness={0.7} />
          </mesh>
          {/* Repisas iluminadas */}
          {[-0.55, 0.08, 0.72].map((sy, sIdx) => (
            <mesh key={`shelf-${sIdx}`} position={[0, sy, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.12, 0.045, 0.5]} />
              <meshStandardMaterial color="#231F1C" roughness={0.38} metalness={0.25} />
            </mesh>
          ))}
          {/* Marcos verticales de latón */}
          {[-0.56, 0.56].map((mx, mIdx) => (
            <mesh key={`frame-${mIdx}`} position={[mx, 0.2, 0.24]}>
              <boxGeometry args={[0.032, 1.6, 0.032]} />
              <meshStandardMaterial color="#C49A45" metalness={0.88} roughness={0.22} />
            </mesh>
          ))}
          {/* Panel frontal de vidrio templado */}
          <mesh position={[0, 0.18, 0.25]}>
            <planeGeometry args={[1.1, 1.5]} />
            <meshStandardMaterial
              color="#FFFFFF"
              transparent
              opacity={0.14}
              roughness={0.08}
              metalness={0.1}
              depthWrite={false}
            />
          </mesh>
          {/* Letrero superior de departamento */}
          <group position={[0, 1.18, 0.02]}>
            <mesh>
              <boxGeometry args={[v.signW + 0.06, 0.34, 0.05]} />
              <meshStandardMaterial color="#C49A45" metalness={0.86} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <planeGeometry args={[v.signW, 0.3]} />
              <meshStandardMaterial
                map={v.sign}
                emissive="#FFF5D6"
                emissiveMap={v.sign}
                emissiveIntensity={0.35}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* 2 Islas bajas de exhibición a ambos lados de la ruleta */}
      {[-2.02, 2.02].map((ix, idx) => (
        <group key={`island-${idx}`} position={[ix, -1.36, -1.52]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.48, 0.54, 0.68, 28]} />
            <meshStandardMaterial
              map={stonePbr.map}
              normalMap={stonePbr.normalMap}
              roughnessMap={stonePbr.roughnessMap}
              roughness={1}
              metalness={0.06}
            />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <torusGeometry args={[0.48, 0.02, 12, 36]} />
            <meshStandardMaterial color="#C49A45" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Lámparas colgantes de latón #C49A45 */}
      {pendantPositions.map(([lx, ly, lz], idx) => (
        <group key={`pendant-${idx}`} position={[lx, ly, lz]}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 1.1, 8]} />
            <meshStandardMaterial color="#1A1816" roughness={0.5} />
          </mesh>
          <mesh>
            <coneGeometry args={[0.16, 0.2, 24, 1, true]} />
            <meshStandardMaterial
              color="#C49A45"
              metalness={0.88}
              roughness={0.2}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, -0.05, 0]}>
            <sphereGeometry args={[0.055, 14, 14]} />
            <meshStandardMaterial
              color="#FFF9EA"
              emissive="#FFD580"
              emissiveIntensity={spinning || hasWinner ? 2.4 : 1.3}
            />
          </mesh>
        </group>
      ))}

      {/* Mercancía densa batched en InstancedMesh */}
      <instancedMesh
        ref={boxInstancesRef}
        args={[boxGeo, merchMat, merchandise.boxes.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={cylInstancesRef}
        args={[cylGeo, merchMat, merchandise.cylinders.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={sphereInstancesRef}
        args={[sphereGeo, merchMat, merchandise.spheres.length]}
        castShadow
      />

      {/* Motas doradas flotantes */}
      <points ref={motesRef} geometry={moteData.geo} material={moteData.mat} />

      {/* Luces cálidas de tienda departamental reactivas al giro */}
      <pointLight
        ref={storeWarmLightRef}
        position={[0, 1.9, -2.2]}
        color="#FFE4AE"
        intensity={2.1}
        distance={9}
      />
      <pointLight
        ref={leftVitrineLightRef}
        position={[-2.9, 1.0, -1.7]}
        color="#FFD696"
        intensity={1.25}
        distance={5.5}
      />
      <pointLight
        ref={rightVitrineLightRef}
        position={[2.9, 1.0, -1.7]}
        color="#FFD696"
        intensity={1.25}
        distance={5.5}
      />
    </group>
  );
}

export interface SpinImpulseCommand {
  id: number;
  omega: number;
  dir: 1 | -1;
}

interface WheelSceneProps {
  spinCommand: SpinImpulseCommand | null;
  spinning: boolean;
  winnerIndex: number | null;
  hasSpunToday: boolean;
  textureSize: 1024 | 2048;
  onSpinTick: (remainingSec: number, progress: number) => void;
  onActiveSliceChange: (idx: number) => void;
  onSwipeStart: (omega: number, dir: 1 | -1) => void;
  onSpinFinish: (winIdx: number) => void;
}

function WheelScene({
  spinCommand,
  spinning,
  winnerIndex,
  hasSpunToday,
  textureSize,
  onSpinTick,
  onActiveSliceChange,
  onSwipeStart,
  onSpinFinish,
}: WheelSceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const { camera, gl } = useThree();
  const maxAnisotropy = clampAnisotropy(gl.capabilities.getMaxAnisotropy());
  const wheelGroupRef = useRef<THREE.Group>(null);
  const pointerGroupRef = useRef<THREE.Group>(null);
  const winLightRef = useRef<THREE.PointLight>(null);
  const ledRefs = useRef<Array<THREE.Mesh | null>>([]);

  const wheelAngleRef = useRef(0);
  const omegaRef = useRef(0);
  const initialOmegaRef = useRef(18);
  const spinDirRef = useRef<1 | -1>(-1);
  const isSpinningRef = useRef(false);
  const lastPinIndexRef = useRef<number>(0);
  const lastReportedSliceRef = useRef<number>(0);
  const pointerAngleRef = useRef<number>(0);
  const pointerVelRef = useRef<number>(0);
  const lastHudEmitRef = useRef<number>(0);
  const lastCommandIdRef = useRef<number>(0);
  const dragRef = useRef<{
    lastX: number;
    lastTime: number;
    velocity: number;
    totalDx: number;
  } | null>(null);

  useEffect(() => {
    camera.lookAt(0, -0.04, 0);
  }, [camera]);

  useEffect(() => {
    if (!spinCommand || spinCommand.id === lastCommandIdRef.current) return;
    lastCommandIdRef.current = spinCommand.id;
    omegaRef.current = spinCommand.omega;
    initialOmegaRef.current = Math.max(1, spinCommand.omega);
    spinDirRef.current = spinCommand.dir;
    isSpinningRef.current = true;
    lastPinIndexRef.current = Math.floor(
      (wheelAngleRef.current + SEGMENT_ANGLE * 0.5) / SEGMENT_ANGLE
    );
  }, [spinCommand]);

  const sectorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const innerR = 0.34;
    const outerR = 1.25;
    const halfA = SEGMENT_ANGLE / 2 - 0.01;
    shape.moveTo(Math.cos(-halfA) * innerR, Math.sin(-halfA) * innerR);
    shape.lineTo(Math.cos(-halfA) * outerR, Math.sin(-halfA) * outerR);
    shape.absarc(0, 0, outerR, -halfA, halfA, false);
    shape.lineTo(Math.cos(halfA) * innerR, Math.sin(halfA) * innerR);
    shape.absarc(0, 0, innerR, halfA, -halfA, true);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.011,
      bevelSegments: 2,
    });
    geom.translate(0, 0, -0.065);
    geom.computeVertexNormals();
    return geom;
  }, []);

  const pbr = useMemo(() => {
    const brass = createProceduralPBR({
      kind: 'brushed_metal',
      baseColor: '#C49A45',
      accentColor: '#E5C675',
      size: 512,
      roughnessBase: 0.24,
      roughnessVariance: 0.12,
      normalStrength: 1.8,
      seed: 4101,
    });
    const stone = createProceduralPBR({
      kind: 'stone',
      baseColor: '#EAE3D5',
      accentColor: '#D6CEC0',
      size: 512,
      roughnessBase: 0.42,
      roughnessVariance: 0.16,
      normalStrength: 2.0,
      seed: 4102,
    });
    const wood = createProceduralPBR({
      kind: 'lacquered_wood',
      baseColor: '#1A1816',
      accentColor: '#2E2823',
      size: 512,
      roughnessBase: 0.34,
      roughnessVariance: 0.12,
      normalStrength: 1.6,
      seed: 4103,
    });
    const satin = createProceduralPBR({
      kind: 'satin',
      baseColor: '#FFFFFF',
      accentColor: '#ECE6D9',
      size: 512,
      roughnessBase: 0.36,
      roughnessVariance: 0.1,
      normalStrength: 1.4,
      seed: 4104,
    });
    return { brass, stone, wood, satin };
  }, []);

  const segmentTextures = useMemo(
    () =>
      WHEEL_SEGMENTS.map((seg) =>
        createWheelSliceTexture(
          {
            topText: seg.topText,
            subtitleText: seg.subtitleText,
            icon: seg.icon,
            textColor: seg.textColor,
            badgeBgColor: seg.badgeBgColor,
          },
          { size: textureSize, maxAnisotropy }
        )
      ),
    [textureSize, maxAnisotropy]
  );
  const centerTexture = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#E5C675',
        fontSize: 132,
        width: 512,
        height: 256,
        maxAnisotropy,
      }),
    [maxAnisotropy]
  );

  useEffect(() => {
    return () => {
      sectorGeometry.dispose();
      pbr.brass.dispose();
      pbr.stone.dispose();
      pbr.wood.dispose();
      pbr.satin.dispose();
      segmentTextures.forEach((t) => t.dispose());
      centerTexture.dispose();
    };
  }, [sectorGeometry, pbr, segmentTextures, centerTexture]);

  const emitPinTick = useCallback(() => {
    haptics.tick();
    soundFx.playWheelPin();
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const wheel = wheelGroupRef.current;
    if (!wheel) return;

    if (isSpinningRef.current) {
      let omega = omegaRef.current;
      const drag = omega > 2.5 ? 0.985 : 0.972;
      omega *= Math.pow(drag, dt * 60);

      wheelAngleRef.current += spinDirRef.current * omega * dt;

      // Evita que la ruleta muera exactamente sobre un pin entre dos gajos
      const modPin =
        (((wheelAngleRef.current + SEGMENT_ANGLE * 0.5) % SEGMENT_ANGLE) +
          SEGMENT_ANGLE) %
        SEGMENT_ANGLE;
      if (omega < 0.55 && Math.min(modPin, SEGMENT_ANGLE - modPin) < 0.12) {
        wheelAngleRef.current += spinDirRef.current * dt * 0.85;
      }

      const currentPinIndex = Math.floor(
        (wheelAngleRef.current + SEGMENT_ANGLE * 0.5) / SEGMENT_ANGLE
      );
      if (currentPinIndex !== lastPinIndexRef.current) {
        lastPinIndexRef.current = currentPinIndex;
        pointerVelRef.current += -spinDirRef.current * Math.min(omega * 2.4, 14);
        omega = Math.max(0, omega - 0.06);
        emitPinTick();
      }

      omegaRef.current = omega;
      wheel.rotation.z = wheelAngleRef.current;

      const liveIdx = resolveSegmentIndexFromWheelAngle(wheelAngleRef.current);
      if (liveIdx !== lastReportedSliceRef.current) {
        lastReportedSliceRef.current = liveIdx;
        onActiveSliceChange(liveIdx);
      }

      const now = performance.now();
      if (now - lastHudEmitRef.current > 80) {
        lastHudEmitRef.current = now;
        const estRemaining =
          omega > 0.08 ? Math.min(7.5, Math.log(omega / 0.08) / 1.15) : 0;
        const pct = THREE.MathUtils.clamp(
          1 - omega / initialOmegaRef.current,
          0,
          0.99
        );
        onSpinTick(estRemaining, pct);
      }

      if (omega <= 0.065) {
        omegaRef.current = 0;
        isSpinningRef.current = false;
        const winIdx = resolveSegmentIndexFromWheelAngle(wheelAngleRef.current);
        lastReportedSliceRef.current = winIdx;
        onActiveSliceChange(winIdx);
        onSpinFinish(winIdx);
      }
    } else if (winnerIndex === null && !reducedMotion && !dragRef.current) {
      wheelAngleRef.current += dt * 0.14;
      wheel.rotation.z = wheelAngleRef.current;
      const liveIdx = resolveSegmentIndexFromWheelAngle(wheelAngleRef.current);
      if (liveIdx !== lastReportedSliceRef.current) {
        lastReportedSliceRef.current = liveIdx;
        onActiveSliceChange(liveIdx);
      }
    } else {
      wheel.rotation.z = wheelAngleRef.current;
    }

    // Resorte amortiguado del puntero relojero
    const springForce = -185 * pointerAngleRef.current - 15 * pointerVelRef.current;
    pointerVelRef.current += springForce * dt;
    pointerAngleRef.current = Math.max(
      -0.65,
      Math.min(0.65, pointerAngleRef.current + pointerVelRef.current * dt)
    );
    if (pointerGroupRef.current) {
      pointerGroupRef.current.rotation.z = pointerAngleRef.current;
    }

    // 24 bombillas LED cálidas en persecución lumínica proporcional a omega (fijas si reducedMotion)
    const activeOmega = isSpinningRef.current ? omegaRef.current : 0.4;
    const chaseSpeed = isSpinningRef.current ? 5 + activeOmega * 1.8 : 2.6;
    const activeLed = Math.floor(state.clock.elapsedTime * chaseSpeed) % 24;
    const winFlash =
      winnerIndex !== null && !spinning
        ? reducedMotion
          ? 2.2
          : Math.sin(state.clock.elapsedTime * 11) > 0
            ? 2.8
            : 0.45
        : null;

    for (let i = 0; i < 24; i++) {
      const mesh = ledRefs.current[i];
      if (!mesh) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (winFlash !== null) {
        mat.emissiveIntensity = reducedMotion
          ? 2.0
          : i % 2 === 0
            ? winFlash
            : 3.2 - winFlash;
      } else if (reducedMotion) {
        mat.emissiveIntensity = i % 2 === 0 ? 1.5 : 0.45;
      } else {
        const isLit = i === activeLed || (i + 12) % 24 === activeLed;
        mat.emissiveIntensity = isLit ? 2.3 : 0.25;
      }
    }

    // Foco sobre ganador + breathing dolly sutil de cámara
    if (winLightRef.current) {
      winLightRef.current.intensity = THREE.MathUtils.lerp(
        winLightRef.current.intensity,
        winnerIndex !== null && !spinning ? 3.4 : 0,
        dt * 6
      );
    }

    const isSlowing = isSpinningRef.current && omegaRef.current < 3.5;
    const breatheZ = !reducedMotion
      ? Math.sin(state.clock.elapsedTime * 0.65) * 0.08
      : 0;
    const breatheY = !reducedMotion
      ? Math.cos(state.clock.elapsedTime * 0.5) * 0.03
      : 0;
    const breatheX = !reducedMotion
      ? Math.sin(state.clock.elapsedTime * 0.35) * 0.045
      : 0;

    const targetZ =
      (winnerIndex !== null && !spinning ? 5.05 : isSlowing ? 5.25 : 5.5) +
      breatheZ;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, dt * 3.2);
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      0.95 + breatheY,
      dt * 2.5
    );
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, breatheX, dt * 2.2);
    camera.lookAt(0, -0.04, 0);
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (
      isSpinningRef.current ||
      hasSpunToday ||
      spinning ||
      winnerIndex !== null
    ) {
      return;
    }
    e.stopPropagation();
    try {
      (e.nativeEvent?.target as Element | undefined)?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignorar si el contexto no soporta captura de puntero
    }
    dragRef.current = {
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
      totalDx: 0,
    };
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (
      !dragRef.current ||
      isSpinningRef.current ||
      hasSpunToday ||
      spinning ||
      winnerIndex !== null
    ) {
      return;
    }
    const now = performance.now();
    const dtMs = Math.max(8, now - dragRef.current.lastTime);
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastTime = now;
    dragRef.current.totalDx += dx;

    const deltaRad = -dx * 0.008;
    wheelAngleRef.current += deltaRad;
    dragRef.current.velocity = (deltaRad / dtMs) * 1000;
    const liveIdx = resolveSegmentIndexFromWheelAngle(wheelAngleRef.current);
    if (liveIdx !== lastReportedSliceRef.current) {
      lastReportedSliceRef.current = liveIdx;
      onActiveSliceChange(liveIdx);
    }
  };

  const handlePointerUp = (e?: ThreeEvent<PointerEvent>) => {
    if (e) {
      try {
        (e.nativeEvent?.target as Element | undefined)?.releasePointerCapture?.(
          e.pointerId
        );
      } catch {
        // Ignorar
      }
    }
    if (!dragRef.current) return;
    const { velocity, totalDx } = dragRef.current;
    dragRef.current = null;
    if (
      isSpinningRef.current ||
      hasSpunToday ||
      spinning ||
      winnerIndex !== null
    ) {
      return;
    }

    if (Math.abs(totalDx) > 16 || Math.abs(velocity) > 1.8) {
      const dir: 1 | -1 = velocity >= 0 ? 1 : -1;
      const launchOmega = THREE.MathUtils.clamp(
        Math.abs(velocity) * 1.35 + 11,
        14,
        24
      );
      onSwipeStart(launchOmega, dir);
    }
  };

  return (
    <>
      <color attach="background" args={['#F5F1E8']} />
      <fogExp2 attach="fog" args={['#F5F1E8', 0.058]} />
      <hemisphereLight args={['#FFF8EE', '#EAE2D0', 0.5]} />
      <directionalLight
        position={[3.8, 6.2, 4.8]}
        color="#FFF6E8"
        intensity={2.15}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
      />
      <directionalLight position={[-4.2, 3.2, -3.5]} color="#FFD996" intensity={0.95} />
      <directionalLight position={[-3.5, 1.8, 3.5]} color="#E6EEF8" intensity={0.55} />
      <ProceduralRoomEnvironment environmentIntensity={0.92} />
      <ContactShadows
        position={[0, -1.7, 0]}
        opacity={0.34}
        scale={6.8}
        blur={2.2}
        far={4}
        color="#1A1816"
      />

      {/* Escenografía de Tienda Departamental 3D detrás de la ruleta */}
      <DepartmentStoreBackdrop
        spinning={spinning}
        hasWinner={winnerIndex !== null && !spinning}
        reducedMotion={reducedMotion}
        brassPbr={pbr.brass}
        stonePbr={pbr.stone}
        darkWoodPbr={pbr.wood}
      />

      <group position={[0, -0.05, 0]}>
        {/* Pedestal de mármol/piedra + collar latón + columna trasera lacada */}
        <mesh position={[0, -1.55, -0.06]} castShadow receiveShadow>
          <cylinderGeometry args={[0.72, 0.92, 0.14, 40]} />
          <meshStandardMaterial
            map={pbr.stone.map}
            normalMap={pbr.stone.normalMap}
            roughnessMap={pbr.stone.roughnessMap}
            roughness={1}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0, -1.46, -0.06]} castShadow>
          <cylinderGeometry args={[0.74, 0.74, 0.04, 40]} />
          <meshStandardMaterial
            map={pbr.brass.map}
            normalMap={pbr.brass.normalMap}
            roughnessMap={pbr.brass.roughnessMap}
            metalness={0.88}
            roughness={1}
          />
        </mesh>
        <mesh position={[0, -0.78, -0.25]} castShadow receiveShadow>
          <cylinderGeometry args={[0.13, 0.17, 1.36, 24]} />
          <meshStandardMaterial
            map={pbr.wood.map}
            normalMap={pbr.wood.normalMap}
            roughnessMap={pbr.wood.roughnessMap}
            metalness={0.28}
            roughness={1}
          />
        </mesh>
        {/* Horquilla y buje trasero de latón sosteniendo el eje */}
        <mesh position={[0, -0.04, -0.19]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.2, 0.26, 24]} />
          <meshStandardMaterial
            map={pbr.brass.map}
            normalMap={pbr.brass.normalMap}
            roughnessMap={pbr.brass.roughnessMap}
            metalness={0.88}
            roughness={1}
          />
        </mesh>

        {/* Puntero relojero en las 12 en punto */}
        <group ref={pointerGroupRef} position={[0, 1.48, 0.21]}>
          <mesh position={[0, -0.14, 0]} rotation={[0, 0, Math.PI]} castShadow>
            <coneGeometry args={[0.115, 0.3, 4]} />
            <meshStandardMaterial color="#C84B28" metalness={0.38} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.09, 24]} />
            <meshStandardMaterial
              map={pbr.brass.map}
              normalMap={pbr.brass.normalMap}
              roughnessMap={pbr.brass.roughnessMap}
              metalness={0.88}
              roughness={1}
            />
          </mesh>
        </group>

        {/* Foco cálido dirigido al sector ganador */}
        <pointLight
          ref={winLightRef}
          position={[0, 0.95, 1.1]}
          color="#FFE39E"
          intensity={0}
          distance={3.5}
        />

        {/* Tambor giratorio multi-pieza */}
        <group
          ref={wheelGroupRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => handlePointerUp()}
        >
          <mesh castShadow receiveShadow>
            <torusGeometry args={[1.34, 0.09, 24, 64]} />
            <meshStandardMaterial
              map={pbr.brass.map}
              normalMap={pbr.brass.normalMap}
              roughnessMap={pbr.brass.roughnessMap}
              metalness={0.88}
              roughness={1}
            />
          </mesh>
          <mesh position={[0, 0, 0.045]} castShadow>
            <torusGeometry args={[1.24, 0.024, 14, 64]} />
            <meshStandardMaterial color="#F1EDE4" metalness={0.94} roughness={0.1} />
          </mesh>
          <mesh position={[0, 0, -0.095]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
            <cylinderGeometry args={[1.36, 1.36, 0.13, 48]} />
            <meshStandardMaterial
              map={pbr.wood.map}
              normalMap={pbr.wood.normalMap}
              roughnessMap={pbr.wood.roughnessMap}
              metalness={0.22}
              roughness={1}
            />
          </mesh>

          {/* 16 remaches metálicos perimetrales */}
          {Array.from({ length: 16 }).map((_, idx) => {
            const a = (idx / 16) * Math.PI * 2 + Math.PI / 16;
            return (
              <mesh
                key={`rivet-${idx}`}
                position={[Math.cos(a) * 1.385, Math.sin(a) * 1.385, 0.04]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.022, 0.022, 0.04, 12]} />
                <meshStandardMaterial color="#E5C675" metalness={0.92} roughness={0.14} />
              </mesh>
            );
          })}

          {/* 24 bombillas LED cálidas */}
          {Array.from({ length: 24 }).map((_, idx) => {
            const angle = (idx / 24) * Math.PI * 2;
            return (
              <mesh
                key={`led-${idx}`}
                ref={(el) => {
                  ledRefs.current[idx] = el;
                }}
                position={[Math.cos(angle) * 1.34, Math.sin(angle) * 1.34, 0.092]}
              >
                <sphereGeometry args={[0.032, 12, 12]} />
                <meshStandardMaterial
                  color="#FFF9EA"
                  emissive="#F5C451"
                  emissiveIntensity={0.6}
                  roughness={0.15}
                  transparent
                  opacity={0.92}
                />
              </mesh>
            );
          })}

          {/* 8 gajos satinados PBR + tipografía radial HD + separadores metálicos + pines especulares */}
          {WHEEL_SEGMENTS.map((seg, idx) => {
            const angle = idx * SEGMENT_ANGLE + Math.PI / 2;
            const isWinner = winnerIndex === idx && !spinning;
            const zOffset = isWinner ? 0.11 : 0.02;
            const pinAngle = angle + SEGMENT_ANGLE / 2;

            return (
              <group key={seg.id}>
                <group rotation={[0, 0, angle]} position={[0, 0, zOffset]}>
                  <mesh castShadow receiveShadow geometry={sectorGeometry}>
                    <meshStandardMaterial
                      color={seg.color}
                      map={pbr.satin.map}
                      normalMap={pbr.satin.normalMap}
                      roughnessMap={pbr.satin.roughnessMap}
                      roughness={1}
                      metalness={0.14}
                      emissive={isWinner ? seg.color : '#000000'}
                      emissiveIntensity={isWinner ? 0.28 : 0}
                    />
                  </mesh>
                  <mesh position={[0.81, 0, 0.097]} rotation={[0, 0, -Math.PI / 2]}>
                    <planeGeometry args={[0.7, 0.7]} />
                    <meshBasicMaterial
                      map={segmentTextures[idx]}
                      transparent
                      alphaTest={0.02}
                      polygonOffset
                      polygonOffsetFactor={-1}
                      polygonOffsetUnits={-1}
                    />
                  </mesh>
                </group>

                {/* Separador metálico oscuro #1A1816 + núcleo latón #C49A45 */}
                <mesh
                  position={[
                    Math.cos(pinAngle) * 0.8,
                    Math.sin(pinAngle) * 0.8,
                    0.092,
                  ]}
                  rotation={[0, 0, pinAngle + Math.PI / 2]}
                  castShadow
                >
                  <boxGeometry args={[0.028, 0.92, 0.018]} />
                  <meshStandardMaterial color="#1A1816" metalness={0.68} roughness={0.28} />
                </mesh>
                <mesh
                  position={[
                    Math.cos(pinAngle) * 0.8,
                    Math.sin(pinAngle) * 0.8,
                    0.104,
                  ]}
                  rotation={[0, 0, pinAngle + Math.PI / 2]}
                  castShadow
                >
                  <cylinderGeometry args={[0.011, 0.011, 0.92, 10]} />
                  <meshStandardMaterial
                    map={pbr.brass.map}
                    normalMap={pbr.brass.normalMap}
                    roughnessMap={pbr.brass.roughnessMap}
                    color="#E5C675"
                    metalness={0.92}
                    roughness={0.2}
                  />
                </mesh>

                {/* Pin perimetral con brillo especular */}
                <mesh
                  position={[
                    Math.cos(pinAngle) * 1.24,
                    Math.sin(pinAngle) * 1.24,
                    0.125,
                  ]}
                  rotation={[Math.PI / 2, 0, 0]}
                  castShadow
                >
                  <cylinderGeometry args={[0.027, 0.027, 0.125, 16]} />
                  <meshStandardMaterial color="#F3D27A" metalness={0.95} roughness={0.1} />
                </mesh>
              </group>
            );
          })}

          {/* Medallón central tipo cronógrafo con cúpula de cristal */}
          <mesh position={[0, 0, 0.11]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.36, 0.12, 36]} />
            <meshStandardMaterial color="#121110" metalness={0.55} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0, 0.17]}>
            <torusGeometry args={[0.33, 0.026, 14, 36]} />
            <meshStandardMaterial
              map={pbr.brass.map}
              normalMap={pbr.brass.normalMap}
              roughnessMap={pbr.brass.roughnessMap}
              metalness={0.9}
              roughness={1}
            />
          </mesh>
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <mesh
                key={`dial-${i}`}
                position={[Math.cos(a) * 0.275, Math.sin(a) * 0.275, 0.173]}
                rotation={[0, 0, a]}
              >
                <boxGeometry args={[0.028, 0.008, 0.006]} />
                <meshStandardMaterial color="#C49A45" metalness={0.85} roughness={0.2} />
              </mesh>
            );
          })}
          <mesh position={[0, 0, 0.178]}>
            <planeGeometry args={[0.42, 0.21]} />
            <meshBasicMaterial map={centerTexture} transparent />
          </mesh>
          <mesh position={[0, 0, 0.182]} scale={[1, 1, 0.22]}>
            <sphereGeometry args={[0.32, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial
              color="#FFFFFF"
              transparent
              opacity={0.22}
              roughness={0.04}
              metalness={0.05}
              clearcoat={1.0}
              clearcoatRoughness={0.04}
              ior={1.5}
              reflectivity={0.95}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
    </>
  );
}

interface SpinWheel3DProps {
  hasSpunToday: boolean;
  lastWheelPrize: string | null;
  onCompleteSpin: (
    bonusPoints: number,
    prizeCode: string | null,
    prizeLabel: string
  ) => void;
  onApplyCoupon: (code: string) => void;
  onOpenMyPrizes?: () => void;
}

export function SpinWheel3D({
  hasSpunToday,
  lastWheelPrize,
  onCompleteSpin,
  onApplyCoupon,
  onOpenMyPrizes,
}: SpinWheel3DProps) {
  const [spinning, setSpinning] = useState(false);
  const [spinCommand, setSpinCommand] = useState<SpinImpulseCommand | null>(null);
  const [activeSliceIdx, setActiveSliceIdx] = useState<number>(0);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [wonSegment, setWonSegment] = useState<WheelSegment | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [progress, setProgress] = useState(0);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight);
  const [sfxEnabled, setSfxEnabledState] = useState<boolean>(() => isSfxEnabled());
  const [showMobilePrizes, setShowMobilePrizes] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [textureSize, setTextureSize] = useState<1024 | 2048>(() =>
    resolveWheelTextureResolution()
  );
  const commandIdRef = useRef(1);
  const spinLockRef = useRef(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeSfx(setSfxEnabledState);
  }, []);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      const next = resolveWheelTextureResolution();
      setTextureSize((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!hasSpunToday) return;
    const id = window.setInterval(() => {
      setCountdown(getTimeUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasSpunToday]);

  const launchSpin = useCallback(
    (omega: number, dir: 1 | -1) => {
      if (spinLockRef.current || spinning || hasSpunToday || winnerIndex !== null) {
        return;
      }
      spinLockRef.current = true;
      setWinnerIndex(null);
      setWonSegment(null);
      setCopiedCode(false);
      setRemainingSec(4.2);
      setProgress(0);
      setSpinning(true);
      setSpinCommand({
        id: commandIdRef.current++,
        omega,
        dir,
      });
      haptics.tap();
    },
    [spinning, hasSpunToday, winnerIndex]
  );

  const handleSpinFinish = useCallback(
    (winIdx: number) => {
      spinLockRef.current = false;
      setSpinning(false);
      setRemainingSec(0);
      setProgress(1);
      setActiveSliceIdx(winIdx);
      setWinnerIndex(winIdx);
      const seg = WHEEL_SEGMENTS[winIdx] ?? WHEEL_SEGMENTS[0];
      setWonSegment(seg);
      haptics.reward();
      soundFx.playReward();
      fireEditorialConfetti();
      onCompleteSpin(seg.points, seg.couponCode, seg.title);
      trackEvent({
        type: 'game_played',
        meta: JSON.stringify({
          game: 'wheel_3d',
          prize: seg.title,
          points: seg.points,
        }),
      });
    },
    [onCompleteSpin]
  );

  const handleCopyWonCode = async (rawCode: string) => {
    const cleanCode = sanitizePlainText(rawCode, 32);
    if (!cleanCode) return;
    try {
      await navigator.clipboard.writeText(cleanCode);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
    haptics.tick();
    setCopiedCode(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const liveSeg = WHEEL_SEGMENTS[activeSliceIdx] ?? WHEEL_SEGMENTS[0];

  const prizeListItems = (
    <ul className="divide-y divide-[#E5E7EB]">
      {WHEEL_SEGMENTS.map((seg, idx) => {
        const isPointed = activeSliceIdx === idx;
        const isWon = winnerIndex === idx && !spinning;
        return (
          <li
            key={seg.id}
            className={`px-3 py-2 flex items-center justify-between gap-2.5 transition-colors ${
              isWon
                ? 'bg-[#FFFDF7]'
                : isPointed
                  ? 'bg-[#F7F7F7]'
                  : 'bg-[#FFFFFF]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-full border border-[#E5E7EB] shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-extrabold text-[#111827]">
                    {seg.topText}
                  </span>
                  {seg.couponCode && (
                    <span className="font-mono text-[10px] font-semibold text-[#C84B28]">
                      {seg.couponCode}
                    </span>
                  )}
                  {isPointed && !isWon && (
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#045743] font-bold">
                      ● Aguja
                    </span>
                  )}
                  {isWon && (
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#C49A45] font-bold">
                      ★ Ganado
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#525252] truncate">
                  {seg.minOrderCop > 0
                    ? `Desde $${seg.minOrderCop.toLocaleString('es-CO')} COP · +${seg.points} pts`
                    : `Sin monto mínimo · +${seg.points} pts`}
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#525252] tabular-nums shrink-0">
              {seg.probabilityPct.toFixed(1)}%
            </span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px] gap-4 items-start">
      <div className="space-y-3 min-w-0">
        {/* Indicador en vivo bajo la aguja */}
        <div
          aria-live="polite"
          className="px-3.5 py-2.5 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] flex items-center justify-between gap-2 shadow-2xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-full border border-[#111827]/15 shrink-0"
              style={{ backgroundColor: liveSeg.color }}
            />
            <p className="text-xs text-[#111827] truncate">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#525252] mr-1.5">
                Bajo la aguja:
              </span>
              <span className="font-extrabold">{liveSeg.liveSummary}</span>
            </p>
          </div>
          <span className="font-mono text-[10px] font-bold text-[#045743] tabular-nums shrink-0">
            {liveSeg.probabilityPct.toFixed(1)}%
          </span>
        </div>

        <ModuleErrorBoundary moduleName="Ruleta 3D WECOM">
          <Scene3DContainer
            customLighting
            cameraPosition={[0, 0.95, 5.5]}
            fov={36}
            overlay={
              <>
                <button
                  type="button"
                  onClick={() => toggleSfxEnabled()}
                  aria-label={
                    sfxEnabled
                      ? 'Silenciar sonido mecánico de ruleta'
                      : 'Activar sonido mecánico de ruleta'
                  }
                  title={sfxEnabled ? 'Sonido activo' : 'Sonido silenciado'}
                  className="absolute top-3 right-3 z-10 w-11 h-11 rounded-full bg-[#FFFFFF]/95 border border-[#E5E7EB] text-[#111827] flex items-center justify-center shadow-sm hover:border-[#C49A45] transition-colors cursor-pointer"
                >
                  {sfxEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#525252]" aria-hidden="true" />
                  )}
                </button>

                {spinning && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 w-[228px] bg-[#FFFFFF]/95 text-[#111827] px-3.5 py-2 rounded-2xl border border-[#E5E7EB] shadow-sm">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span>
                        {remainingSec > 0.15
                          ? `Deteniendo en ~${remainingSec.toFixed(1)}s`
                          : '¡Frenando!'}
                      </span>
                      <span className="text-[#C84B28] font-bold">
                        {Math.round(progress * 100)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full bg-[#F3F4F6] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#C84B28] transition-[width] duration-75"
                        style={{ width: `${Math.round(progress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {!spinning && !hasSpunToday && !wonSegment && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-[#FFFFFF]/95 border border-[#E5E7EB] text-[11px] text-[#525252] pointer-events-none whitespace-nowrap shadow-2xs">
                    Desliza sobre la ruleta o pulsa Girar
                  </div>
                )}
              </>
            }
          >
            <WheelScene
              spinCommand={spinCommand}
              spinning={spinning}
              winnerIndex={winnerIndex}
              hasSpunToday={hasSpunToday}
              textureSize={textureSize}
              onSpinTick={(rem, prog) => {
                setRemainingSec(rem);
                setProgress(prog);
              }}
              onActiveSliceChange={setActiveSliceIdx}
              onSwipeStart={(omega, dir) => launchSpin(omega, dir)}
              onSpinFinish={handleSpinFinish}
            />
          </Scene3DContainer>
        </ModuleErrorBoundary>

        {/* Tarjeta estilo boleto al ganar o estado diario / botón Girar */}
        {wonSegment ? (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#C49A45] overflow-hidden shadow-xs">
            <div className="px-4 py-2 bg-[#F7F7F7] border-b border-dashed border-[#E5E7EB] flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C49A45] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Boleto Premiado · Ruleta WECOM
              </span>
              <span className="font-mono text-[11px] font-bold text-[#045743] tabular-nums">
                +{wonSegment.points} pts
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-base font-extrabold text-[#111827]">
                    {wonSegment.title}
                  </p>
                  <p className="text-xs text-[#525252] mt-0.5 tabular-nums">
                    {wonSegment.description}
                  </p>
                </div>
                {wonSegment.couponCode && (
                  <span className="self-start sm:self-center font-mono text-xs font-bold text-[#C84B28] px-3 py-1 rounded-lg bg-[#F7F7F7] border border-dashed border-[#C84B28]/45">
                    {wonSegment.couponCode}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-dashed border-[#E5E7EB]">
                {wonSegment.couponCode && (
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopyWonCode(wonSegment.couponCode!)}
                    className="min-h-[44px] border border-[#E5E7EB]"
                  >
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {copiedCode ? 'Código copiado' : 'Copiar código'}
                  </ActionButton>
                )}

                {onOpenMyPrizes && (
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={onOpenMyPrizes}
                    className="min-h-[44px]"
                  >
                    <Gift className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                    Ver en Mis Premios
                  </ActionButton>
                )}

                {wonSegment.couponCode && (
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => onApplyCoupon(wonSegment.couponCode!)}
                    className="min-h-[44px]"
                  >
                    <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                    Aplicar en mi bolsa ahora
                  </ActionButton>
                )}
              </div>
            </div>
          </div>
        ) : hasSpunToday ? (
          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#111827]">
                Ya usaste tu giro gratuito de hoy
              </p>
              <p className="text-[11px] text-[#525252]">
                Último premio: {lastWheelPrize ?? 'Registrado en Mis Premios'}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {onOpenMyPrizes && (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={onOpenMyPrizes}
                  className="min-h-[44px]"
                >
                  <Gift className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                  Ver en Mis Premios
                </ActionButton>
              )}
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] font-mono text-xs font-bold text-[#111827] tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                <span>{countdown}</span>
              </div>
            </div>
          </div>
        ) : (
          <KineticRewardButton
            variant="terracotta"
            fullWidth
            readyPulse={!spinning}
            disabled={spinning}
            onClick={() => launchSpin(17.5 + Math.random() * 5.5, -1)}
          >
            <Disc className="w-4 h-4" aria-hidden="true" />
            {spinning ? 'Girando ruleta...' : 'Girar Ruleta'}
          </KineticRewardButton>
        )}

        {/* Panel de Premios Posibles colapsable en móvil (< 1024px) */}
        <div className="lg:hidden rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] overflow-hidden">
          <button
            type="button"
            aria-expanded={showMobilePrizes}
            onClick={() => {
              haptics.tick();
              setShowMobilePrizes((prev) => !prev);
            }}
            className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-xs font-bold text-[#111827] bg-[#F7F7F7] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Gift className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
              Premios posibles ({WHEEL_SEGMENTS.length})
            </span>
            {showMobilePrizes ? (
              <ChevronUp className="w-4 h-4 text-[#525252]" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#525252]" aria-hidden="true" />
            )}
          </button>
          {showMobilePrizes && prizeListItems}
        </div>
      </div>

      {/* Panel de Premios Posibles visible lateralmente en desktop (>= 1024px) */}
      <aside
        aria-label="Premios posibles de la ruleta"
        className="hidden lg:block rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] overflow-hidden"
      >
        <div className="px-3.5 py-2.5 bg-[#F7F7F7] border-b border-[#E5E7EB] flex items-center justify-between">
          <span className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
            Premios posibles
          </span>
          <span className="font-mono text-[10px] text-[#525252] tabular-nums">
            8 gajos · 100%
          </span>
        </div>
        {prizeListItems}
      </aside>
    </div>
  );
}
