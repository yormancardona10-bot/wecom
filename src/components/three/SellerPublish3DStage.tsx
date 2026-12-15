import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  ProductDepthMapData,
  ProductDerivedView,
} from '../../types/store';
import { AssetLoader3D } from './AssetLoader3D';
import {
  calibrateSRGBColor,
  createStudioPhysicalMaterial,
  disposeObject3D,
  useDispose3D,
} from './studioMaterials';
import { ThreeStageWrapper } from './ThreeStageWrapper';

export type SellerFinishKind =
  | 'Edición Estudio'
  | 'Mate'
  | 'Texturizado'
  | 'Personalizado'
  | string;

export interface SellerPublish3DStageProps {
  frontImageSrc: string;
  rearImageSrc?: string;
  hasAuthenticRear?: boolean;
  customGlbUrl?: string | null;
  activeViewId: ProductDerivedView['id'];
  depthMap: ProductDepthMapData | null;
  finishKind: SellerFinishKind;
  dominantColor: string;
  categoryColor: string;
  productName: string;
  catalogRestMode: boolean;
  justProcessedPulse?: number;
  heightClassName?: string;
  fallback2d: ReactNode;
  overlay?: ReactNode;
}

interface SparkParticle {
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

interface RearPinSpec {
  id: string;
  code: string;
  title: string;
  detail: string;
  position: [number, number, number];
}

const REAR_PINS: RearPinSpec[] = [
  {
    id: 'pin-mat',
    code: '01',
    title: '01 · Material y Acabado',
    detail: 'Canto cerrado y relieve calibrado desde 1 fotografía',
    position: [-0.42, 0.36, -0.135],
  },
  {
    id: 'pin-garantia',
    code: '02',
    title: '02 · Garantía WECOM 30 días',
    detail: 'Custodia Escrow protegida hasta confirmar entrega',
    position: [0.42, 0.04, -0.135],
  },
  {
    id: 'pin-envio',
    code: '03',
    title: '03 · Envío 24–48h Colombia',
    detail: 'Despacho prioritario asegurado a todo el país',
    position: [-0.28, -0.36, -0.135],
  },
];

const SPARK_POOL_SIZE = 36;
const _dummy = new THREE.Object3D();

const VIEW_CAMERA_TARGETS: Record<
  ProductDerivedView['id'],
  { yaw: number; pitch: number; camZ: number; camY: number }
> = {
  front: { yaw: 0, pitch: 0.05, camZ: 3.75, camY: 0.72 },
  'left-34': { yaw: -0.56, pitch: 0.09, camZ: 3.7, camY: 0.76 },
  'right-34': { yaw: 0.56, pitch: 0.09, camZ: 3.7, camY: 0.76 },
  rear: { yaw: Math.PI, pitch: 0.07, camZ: 3.75, camY: 0.72 },
  macro: { yaw: 0.06, pitch: 0.03, camZ: 2.38, camY: 0.62 },
};

function buildRoundedBoxFrameGeometry(
  w: number,
  h: number,
  r: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function buildBrassBezelRingGeometry(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number
): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  const ohw = outerW / 2;
  const ohh = outerH / 2;
  const or = 0.085;
  outer.moveTo(-ohw + or, -ohh);
  outer.lineTo(ohw - or, -ohh);
  outer.quadraticCurveTo(ohw, -ohh, ohw, -ohh + or);
  outer.lineTo(ohw, ohh - or);
  outer.quadraticCurveTo(ohw, ohh, ohw - or, ohh);
  outer.lineTo(-ohw + or, ohh);
  outer.quadraticCurveTo(-ohw, ohh, -ohw, ohh - or);
  outer.lineTo(-ohw, -ohh + or);
  outer.quadraticCurveTo(-ohw, -ohh, -ohw + or, -ohh);
  outer.closePath();

  const inner = new THREE.Path();
  const ihw = innerW / 2;
  const ihh = innerH / 2;
  const ir = 0.055;
  inner.moveTo(-ihw + ir, -ihh);
  inner.lineTo(ihw - ir, -ihh);
  inner.quadraticCurveTo(ihw, -ihh, ihw, -ihh + ir);
  inner.lineTo(ihw, ihh - ir);
  inner.quadraticCurveTo(ihw, ihh, ihw - ir, ihh);
  inner.lineTo(-ihw + ir, ihh);
  inner.quadraticCurveTo(-ihw, ihh, -ihw, ihh - ir);
  inner.lineTo(-ihw, -ihh + ir);
  inner.quadraticCurveTo(-ihw, -ihh, -ihw + ir, -ihh);
  inner.closePath();

  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.014);
  return geo;
}

function buildTurntablePlinthGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.22, 0.0),
    new THREE.Vector2(1.22, 0.055),
    new THREE.Vector2(1.14, 0.085),
    new THREE.Vector2(1.06, 0.09),
    new THREE.Vector2(1.04, 0.145),
    new THREE.Vector2(0.92, 0.17),
    new THREE.Vector2(0.0, 0.17),
  ];
  return new THREE.LatheGeometry(pts, 48);
}

function buildTurntableCollarGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.92, 0.15),
    new THREE.Vector2(1.07, 0.15),
    new THREE.Vector2(1.08, 0.175),
    new THREE.Vector2(0.93, 0.185),
    new THREE.Vector2(0.92, 0.15),
  ];
  return new THREE.LatheGeometry(pts, 48);
}

function sampleDepthBilinear(
  depthMap: ProductDepthMapData,
  u: number,
  v: number
): number {
  const { width, height, values } = depthMap;
  if (width <= 0 || height <= 0 || values.length === 0) return 0;

  const gx = THREE.MathUtils.clamp(u, 0, 1) * (width - 1);
  const gy = THREE.MathUtils.clamp(1 - v, 0, 1) * (height - 1);
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = gx - x0;
  const ty = gy - y0;

  const v00 = values[y0 * width + x0] ?? 128;
  const v10 = values[y0 * width + x1] ?? v00;
  const v01 = values[y1 * width + x0] ?? v00;
  const v11 = values[y1 * width + x1] ?? v00;

  const top = v00 * (1 - tx) + v10 * tx;
  const bottom = v01 * (1 - tx) + v11 * tx;
  return (top * (1 - ty) + bottom * ty) / 255;
}

function applyDepthReliefToGeometry(
  geometry: THREE.PlaneGeometry,
  depthMap: ProductDepthMapData | null,
  reliefAmplitude = 0.18
): void {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const edgeX = Math.min(u, 1 - u);
    const edgeY = Math.min(v, 1 - v);
    const borderFade = THREE.MathUtils.smoothstep(
      Math.min(edgeX, edgeY),
      0.01,
      0.11
    );

    if (depthMap && depthMap.values.length > 0) {
      const normalizedDepth = sampleDepthBilinear(depthMap, u, v);
      pos.setZ(i, normalizedDepth * reliefAmplitude * borderFade);
    } else {
      const dx = u - 0.5;
      const dy = v - 0.5;
      const radial = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2.1);
      pos.setZ(i, radial * 0.045 * borderFade);
    }
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function createNormalMapFromDepthMap(
  depthMap: ProductDepthMapData | null
): THREE.DataTexture | null {
  if (!depthMap || depthMap.width < 4 || depthMap.height < 4) return null;
  const { width, height, values } = depthMap;
  const data = new Uint8Array(width * height * 4);
  const strength = 2.6;

  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);
      const hL = (values[y * width + xm] ?? 128) / 255;
      const hR = (values[y * width + xp] ?? 128) / 255;
      const hU = (values[ym * width + x] ?? 128) / 255;
      const hD = (values[yp * width + x] ?? 128) / 255;

      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createPlaceholderTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F5F1E8';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(256, 256, 172, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.fillStyle = '#1A1816';
    ctx.font = '700 26px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label.slice(0, 26), 256, 264);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOnePhotoRearStudioTexture(
  dominantColor: string,
  productName: string,
  finishKind: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#272320');
    grad.addColorStop(1, '#141210');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Tinte sutil coherente con el color dominante del producto
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = dominantColor || '#C84B28';
    ctx.beginPath();
    ctx.arc(256, 232, 168, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Textura fina de respaldo satinado / lino
    ctx.strokeStyle = 'rgba(245, 241, 232, 0.05)';
    ctx.lineWidth = 1;
    for (let y = 24; y < 488; y += 10) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(488, y);
      ctx.stroke();
    }

    // Luz de contorno dorada (#C49A45)
    ctx.strokeStyle = 'rgba(196, 154, 69, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.fillStyle = '#C49A45';
    ctx.font = '700 18px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VISTA 3D · 1 FOTO (180°)', 256, 86);

    ctx.fillStyle = '#F5F1E8';
    ctx.font = '700 24px Plus Jakarta Sans, sans-serif';
    ctx.fillText((productName || 'WECOM Studio').slice(0, 24), 256, 140);

    ctx.fillStyle = 'rgba(245, 241, 232, 0.72)';
    ctx.font = '500 16px Plus Jakarta Sans, sans-serif';
    ctx.fillText(`Acabado ${finishKind} · Reverso Sellado`, 256, 172);

    ctx.fillStyle = 'rgba(196, 154, 69, 0.9)';
    ctx.font = '600 15px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Toca los pines 01 · 02 · 03 para inspeccionar', 256, 446);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function useImageTexture(
  src: string | undefined,
  fallbackLabel: string,
  accentHex: string
): THREE.Texture {
  const [loadedTex, setLoadedTex] = useState<THREE.Texture | null>(null);
  const placeholderTex = useMemo(
    () => createPlaceholderTexture(fallbackLabel, accentHex),
    [fallbackLabel, accentHex]
  );

  useDispose3D([placeholderTex]);

  useEffect(() => {
    if (!src || typeof Image === 'undefined') {
      setLoadedTex(null);
      return;
    }

    let cancelled = false;
    let ownedTexture: THREE.CanvasTexture | null = null;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (cancelled) return;
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);

      const scale = Math.max(
        size / Math.max(1, img.naturalWidth || size),
        size / Math.max(1, img.naturalHeight || size)
      );
      const drawW = (img.naturalWidth || size) * scale;
      const drawH = (img.naturalHeight || size) * scale;
      ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      ownedTexture = tex;
      setLoadedTex(tex);
    };

    img.onerror = () => {
      if (!cancelled) setLoadedTex(null);
    };

    img.src = src;

    return () => {
      cancelled = true;
      if (ownedTexture) {
        ownedTexture.dispose();
        ownedTexture = null;
      }
    };
  }, [src]);

  return loadedTex ?? placeholderTex;
}

function useUploadedGlbScene(glbUrl?: string | null): THREE.Group | null {
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    if (!glbUrl) {
      setScene(null);
      return;
    }

    let cancelled = false;
    let loadedRoot: THREE.Group | null = null;

    const loadGlb = async () => {
      try {
        const res = await fetch(glbUrl);
        if (!res.ok) return;
        const buf = await res.arrayBuffer();
        const loader = new GLTFLoader();
        const gltf = await loader.parseAsync(buf, '');
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }

        const wrapper = new THREE.Group();
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetScale = 1.48 / maxDim;
        gltf.scene.scale.setScalar(targetScale);
        gltf.scene.position.set(
          -center.x * targetScale,
          -box.min.y * targetScale - 0.74,
          -center.z * targetScale
        );

        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        wrapper.add(gltf.scene);
        loadedRoot = wrapper;
        setScene(wrapper);
      } catch {
        if (!cancelled) setScene(null);
      }
    };

    void loadGlb();

    return () => {
      cancelled = true;
      if (loadedRoot) {
        disposeObject3D(loadedRoot);
        loadedRoot = null;
      }
    };
  }, [glbUrl]);

  return scene;
}

function StudioMonolithScene({
  frontImageSrc,
  rearImageSrc,
  hasAuthenticRear = false,
  customGlbUrl = null,
  activeViewId,
  depthMap,
  finishKind,
  dominantColor,
  categoryColor,
  productName,
  catalogRestMode,
  justProcessedPulse = 0,
}: Omit<SellerPublish3DStageProps, 'fallback2d' | 'overlay' | 'heightClassName'>) {
  const { camera } = useThree();
  const monolithGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const instancedSparksRef = useRef<THREE.InstancedMesh>(null);

  const draggingRef = useRef(false);
  const lastPointerXRef = useRef(0);
  const lastPointerYRef = useRef(0);
  const dragOffsetRef = useRef({ yaw: 0, pitch: 0 });
  const prevViewIdRef = useRef(activeViewId);
  const prevPulseRef = useRef(justProcessedPulse);
  const pulseAnimRef = useRef({ running: false, progress: 0 });

  const [selectedRearPinId, setSelectedRearPinId] = useState<string>(REAR_PINS[0].id);

  const sparksPoolRef = useRef<SparkParticle[]>(
    Array.from({ length: SPARK_POOL_SIZE }, () => ({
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
      maxLife: 0.8,
      scale: 1,
    }))
  );
  const sparkCursorRef = useRef(0);

  const uploadedGlbScene = useUploadedGlbScene(customGlbUrl);
  const frontTexture = useImageTexture(
    frontImageSrc,
    productName || 'WECOM Studio',
    categoryColor
  );
  const hasRealRearImage = Boolean(hasAuthenticRear && rearImageSrc);
  const verifiedRearTexture = useImageTexture(
    hasRealRearImage ? rearImageSrc : undefined,
    'Foto Real Verificada',
    categoryColor
  );
  const onePhotoRearTexture = useMemo(
    () =>
      createOnePhotoRearStudioTexture(
        dominantColor,
        productName || 'WECOM Studio',
        finishKind
      ),
    [dominantColor, productName, finishKind]
  );
  const normalMapTexture = useMemo(
    () => createNormalMapFromDepthMap(depthMap),
    [depthMap]
  );

  const geometries = useMemo(() => {
    const plinth = buildTurntablePlinthGeometry();
    const collar = buildTurntableCollarGeometry();
    const frameBody = buildRoundedBoxFrameGeometry(1.66, 1.66, 0.095, 0.17);
    const frontBezel = buildBrassBezelRingGeometry(1.61, 1.61, 1.44, 1.44);
    const rearBezel = buildBrassBezelRingGeometry(1.58, 1.58, 1.42, 1.42);
    const reliefFront = new THREE.PlaneGeometry(1.42, 1.42, 40, 40);
    const reliefRear = new THREE.PlaneGeometry(1.4, 1.4, 28, 28);
    const pulseRing = new THREE.RingGeometry(0.95, 1.06, 48);
    pulseRing.rotateX(-Math.PI / 2);
    const sparkFlake = new THREE.OctahedronGeometry(0.036, 0);
    const pinRing = new THREE.TorusGeometry(0.068, 0.012, 10, 24);
    const pinCore = new THREE.SphereGeometry(0.044, 16, 16);

    return {
      plinth,
      collar,
      frameBody,
      frontBezel,
      rearBezel,
      reliefFront,
      reliefRear,
      pulseRing,
      sparkFlake,
      pinRing,
      pinCore,
    };
  }, []);

  useEffect(() => {
    applyDepthReliefToGeometry(geometries.reliefFront, depthMap, 0.19);
    // Relieve sutil de contorno en la cara trasera para cerrar volumen desde 1 foto
    applyDepthReliefToGeometry(geometries.reliefRear, depthMap, 0.09);
  }, [geometries.reliefFront, geometries.reliefRear, depthMap]);

  const materials = useMemo(() => {
    const plinthCharcoal = createStudioPhysicalMaterial('satinCharcoal');
    const brushedBrass = createStudioPhysicalMaterial('brushedBrass');
    const frameMat = createStudioPhysicalMaterial('enamelCream', {
      color: calibrateSRGBColor('#2A2623'),
    });
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: calibrateSRGBColor('#C49A45').multiplyScalar(2.4),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const sparkMat = new THREE.MeshStandardMaterial({
      color: calibrateSRGBColor('#FDE68A'),
      emissive: calibrateSRGBColor('#C84B28'),
      emissiveIntensity: 1.45,
      metalness: 0.85,
      roughness: 0.18,
      toneMapped: false,
    });
    const pinGoldMat = new THREE.MeshStandardMaterial({
      color: calibrateSRGBColor('#C49A45'),
      emissive: calibrateSRGBColor('#C49A45'),
      emissiveIntensity: 0.42,
      metalness: 0.82,
      roughness: 0.22,
    });
    const pinActiveMat = new THREE.MeshStandardMaterial({
      color: calibrateSRGBColor('#F5F1E8'),
      emissive: calibrateSRGBColor('#C84B28'),
      emissiveIntensity: 0.65,
      metalness: 0.2,
      roughness: 0.3,
    });
    return {
      plinthCharcoal,
      brushedBrass,
      frameMat,
      pulseRingMat,
      sparkMat,
      pinGoldMat,
      pinActiveMat,
    };
  }, []);

  useEffect(() => {
    const mat = materials.frameMat;
    if (finishKind === 'Mate') {
      mat.color.copy(calibrateSRGBColor('#23201D'));
      mat.roughness = 0.78;
      mat.metalness = 0.12;
      mat.clearcoat = 0.08;
      mat.bumpScale = 0.008;
    } else if (finishKind === 'Texturizado') {
      mat.color.copy(calibrateSRGBColor('#3B342D'));
      mat.roughness = 0.56;
      mat.metalness = 0.22;
      mat.clearcoat = 0.26;
      mat.bumpScale = 0.024;
    } else if (finishKind === 'Personalizado') {
      mat.color.copy(calibrateSRGBColor(dominantColor || '#C84B28'));
      mat.roughness = 0.28;
      mat.metalness = 0.24;
      mat.clearcoat = 0.74;
      mat.bumpScale = 0.006;
    } else {
      mat.color.copy(calibrateSRGBColor(dominantColor || '#1A1816'));
      mat.roughness = 0.36;
      mat.metalness = 0.18;
      mat.clearcoat = 0.62;
      mat.clearcoatRoughness = 0.18;
      mat.bumpScale = 0.005;
    }
    mat.needsUpdate = true;
  }, [finishKind, dominantColor, materials.frameMat]);

  useDispose3D([
    geometries.plinth,
    geometries.collar,
    geometries.frameBody,
    geometries.frontBezel,
    geometries.rearBezel,
    geometries.reliefFront,
    geometries.reliefRear,
    geometries.pulseRing,
    geometries.sparkFlake,
    geometries.pinRing,
    geometries.pinCore,
    materials.plinthCharcoal,
    materials.brushedBrass,
    materials.frameMat,
    materials.pulseRingMat,
    materials.sparkMat,
    materials.pinGoldMat,
    materials.pinActiveMat,
    onePhotoRearTexture,
    normalMapTexture,
  ]);

  const emitBurst = (count: number) => {
    const pool = sparksPoolRef.current;
    for (let i = 0; i < count; i++) {
      const idx = sparkCursorRef.current % SPARK_POOL_SIZE;
      sparkCursorRef.current += 1;
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const radius = 0.55 + Math.random() * 0.55;
      const p = pool[idx];
      p.active = true;
      p.x = Math.cos(angle) * radius;
      p.y = 0.18 + Math.random() * 0.25;
      p.z = Math.sin(angle) * radius;
      p.vx = Math.cos(angle) * (0.45 + Math.random() * 0.65);
      p.vy = 1.05 + Math.random() * 1.15;
      p.vz = Math.sin(angle) * (0.45 + Math.random() * 0.65);
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.maxLife = 0.65 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = 0.75 + Math.random() * 0.65;
    }
  };

  useEffect(() => {
    if (prevViewIdRef.current !== activeViewId) {
      prevViewIdRef.current = activeViewId;
      dragOffsetRef.current = { yaw: 0, pitch: 0 };
    }
  }, [activeViewId]);

  useEffect(() => {
    if (justProcessedPulse > 0 && justProcessedPulse !== prevPulseRef.current) {
      prevPulseRef.current = justProcessedPulse;
      pulseAnimRef.current = { running: true, progress: 0 };
      emitBurst(28);
    }
  }, [justProcessedPulse]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const t = state.clock.elapsedTime;
    const target = VIEW_CAMERA_TARGETS[activeViewId] ?? VIEW_CAMERA_TARGETS.front;

    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      catalogRestMode ? 4.15 : target.camZ,
      6.5,
      dt
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      target.camY,
      6.5,
      dt
    );
    camera.lookAt(0, 0.88, 0);

    if (monolithGroupRef.current) {
      const idleBreath = draggingRef.current ? 0 : Math.sin(t * 1.1) * 0.032;
      const desiredYaw = target.yaw + dragOffsetRef.current.yaw + idleBreath;
      const desiredPitch = THREE.MathUtils.clamp(
        target.pitch + dragOffsetRef.current.pitch,
        -0.38,
        0.42
      );
      monolithGroupRef.current.rotation.y = THREE.MathUtils.damp(
        monolithGroupRef.current.rotation.y,
        desiredYaw,
        7.5,
        dt
      );
      monolithGroupRef.current.rotation.x = THREE.MathUtils.damp(
        monolithGroupRef.current.rotation.x,
        desiredPitch,
        7.5,
        dt
      );
      const bobY = catalogRestMode ? 0.96 : 1.02 + Math.sin(t * 1.6) * 0.02;
      monolithGroupRef.current.position.y = THREE.MathUtils.damp(
        monolithGroupRef.current.position.y,
        bobY,
        6,
        dt
      );
    }

    if (pulseRingRef.current) {
      if (pulseAnimRef.current.running) {
        pulseAnimRef.current.progress += dt / 0.85;
        const p = Math.min(1, pulseAnimRef.current.progress);
        pulseRingRef.current.visible = true;
        const s = 0.92 + p * 1.35;
        pulseRingRef.current.scale.set(s, 1, s);
        materials.pulseRingMat.opacity = Math.sin(p * Math.PI) * 0.88;
        if (p >= 1) {
          pulseAnimRef.current.running = false;
          pulseRingRef.current.visible = false;
        }
      } else {
        pulseRingRef.current.visible = false;
      }
    }

    const mesh = instancedSparksRef.current;
    if (mesh) {
      const pool = sparksPoolRef.current;
      for (let i = 0; i < SPARK_POOL_SIZE; i++) {
        const p = pool[i];
        if (!p.active) {
          _dummy.position.set(0, -99, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          mesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 2.4 * dt;
        p.rx += 5.4 * dt;
        p.ry += 4.8 * dt;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          _dummy.position.set(0, -99, 0);
          _dummy.scale.set(0, 0, 0);
        } else {
          const norm = p.life / p.maxLife;
          const s = p.scale * Math.sin(norm * Math.PI * 0.85);
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.rx, p.ry, 0);
          _dummy.scale.set(s, s * 0.65, s * 1.1);
        }
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    draggingRef.current = true;
    lastPointerXRef.current = e.clientX;
    lastPointerYRef.current = e.clientY;
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointerXRef.current;
    const dy = e.clientY - lastPointerYRef.current;
    lastPointerXRef.current = e.clientX;
    lastPointerYRef.current = e.clientY;
    dragOffsetRef.current.yaw += dx * 0.011;
    dragOffsetRef.current.pitch = THREE.MathUtils.clamp(
      dragOffsetRef.current.pitch + dy * 0.006,
      -0.35,
      0.35
    );
  };

  const stopDragging = () => {
    draggingRef.current = false;
  };

  const activeRearPin =
    REAR_PINS.find((pin) => pin.id === selectedRearPinId) ?? REAR_PINS[0];

  const monolithFallbackPedestal = (
    <group>
      <mesh
        geometry={geometries.plinth}
        material={materials.plinthCharcoal}
        receiveShadow
        castShadow
      />
      <mesh
        geometry={geometries.collar}
        material={materials.brushedBrass}
        receiveShadow
        castShadow
      />
    </group>
  );

  return (
    <group
      onPointerUp={stopDragging}
      onPointerLeave={stopDragging}
      onPointerMove={handlePointerMove}
    >
      <AssetLoader3D
        modelName="seller-pedestal"
        fallback={monolithFallbackPedestal}
      />

      <Suspense fallback={null}>
        <Text
          position={[0, 0.175, 0.99]}
          rotation={[-Math.PI / 6, 0, 0]}
          fontSize={0.068}
          fontWeight={800}
          letterSpacing={0.14}
          color="#C49A45"
          anchorX="center"
          anchorY="middle"
        >
          WECOM · ESTUDIO 3D
        </Text>
      </Suspense>

      <mesh
        ref={pulseRingRef}
        position={[0, 0.19, 0]}
        geometry={geometries.pulseRing}
        material={materials.pulseRingMat}
        visible={false}
      />

      <group
        ref={monolithGroupRef}
        position={[0, 1.02, 0]}
        onPointerDown={handlePointerDown}
        onDoubleClick={(e) => {
          e.stopPropagation();
          dragOffsetRef.current = { yaw: 0, pitch: 0 };
        }}
      >
        {uploadedGlbScene ? (
          <primitive object={uploadedGlbScene} />
        ) : (
          <>
            <mesh
              geometry={geometries.frameBody}
              material={materials.frameMat}
              castShadow
              receiveShadow
            />

            <mesh
              position={[0, 0, 0.088]}
              geometry={geometries.frontBezel}
              material={materials.brushedBrass}
              castShadow
              receiveShadow
            />

            {/* Cara frontal con mapa PBR (normalMap + relieve por profundidad) */}
            <mesh
              position={[0, 0, 0.092]}
              geometry={geometries.reliefFront}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                map={frontTexture}
                normalMap={normalMapTexture}
                normalScale={new THREE.Vector2(0.75, 0.75)}
                roughness={
                  catalogRestMode ? 0.82 : finishKind === 'Mate' ? 0.65 : 0.34
                }
                metalness={0.04}
                clearcoat={
                  catalogRestMode
                    ? 0.05
                    : finishKind === 'Edición Estudio'
                      ? 0.38
                      : 0.14
                }
                color={catalogRestMode ? '#ACA79E' : '#FFFFFF'}
              />
            </mesh>

            <mesh
              position={[0, 0, -0.088]}
              rotation={[0, Math.PI, 0]}
              geometry={geometries.rearBezel}
              material={materials.brushedBrass}
              castShadow
              receiveShadow
            />

            {/* Cara trasera 180° desbloqueada desde 1 foto (o Foto Real Verificada Pro) */}
            <mesh
              position={[0, 0, -0.092]}
              rotation={[0, Math.PI, 0]}
              geometry={geometries.reliefRear}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                map={hasRealRearImage ? verifiedRearTexture : onePhotoRearTexture}
                roughness={hasRealRearImage ? 0.42 : 0.48}
                metalness={hasRealRearImage ? 0.05 : 0.22}
                clearcoat={hasRealRearImage ? 0.22 : 0.36}
                color={catalogRestMode ? '#A6A096' : '#FFFFFF'}
              />
            </mesh>

            {/* 3 pines interactivos tipo Temu flotando sobre el reverso 180° */}
            {!hasRealRearImage &&
              REAR_PINS.map((pin) => {
                const isActivePin = activeRearPin.id === pin.id;
                return (
                  <group
                    key={pin.id}
                    position={pin.position}
                    rotation={[0, Math.PI, 0]}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRearPinId(pin.id);
                    }}
                  >
                    <mesh
                      geometry={geometries.pinRing}
                      material={materials.pinGoldMat}
                    />
                    <mesh
                      geometry={geometries.pinCore}
                      material={
                        isActivePin ? materials.pinActiveMat : materials.pinGoldMat
                      }
                    />
                    <Suspense fallback={null}>
                      <Text
                        position={[0, 0, 0.052]}
                        fontSize={0.046}
                        fontWeight={800}
                        color={isActivePin ? '#1A1816' : '#F5F1E8'}
                        anchorX="center"
                        anchorY="middle"
                      >
                        {pin.code}
                      </Text>
                    </Suspense>
                  </group>
                );
              })}

            <Suspense fallback={null}>
              <Text
                position={[0, -0.58, -0.14]}
                rotation={[0, Math.PI, 0]}
                fontSize={0.046}
                fontWeight={700}
                letterSpacing={0.04}
                color="#F5F1E8"
                anchorX="center"
                anchorY="middle"
                maxWidth={1.25}
              >
                {hasRealRearImage
                  ? 'FOTO REAL VERIFICADA · 180°'
                  : `${activeRearPin.title} · ${activeRearPin.detail}`}
              </Text>
            </Suspense>
          </>
        )}
      </group>

      <instancedMesh
        ref={instancedSparksRef}
        args={[geometries.sparkFlake, materials.sparkMat, SPARK_POOL_SIZE]}
        frustumCulled={false}
      />
    </group>
  );
}

export default function SellerPublish3DStage({
  fallback2d,
  overlay,
  heightClassName = 'h-[310px]',
  ...sceneProps
}: SellerPublish3DStageProps) {
  return (
    <ThreeStageWrapper
      ariaLabel="Estudio 3D interactivo para publicar pieza en WECOM"
      cameraPosition={[0, 0.72, 3.75]}
      fov={36}
      backgroundColor="#1A1816"
      heightClassName={heightClassName}
      fallback2d={fallback2d}
      overlay={overlay}
    >
      <StudioMonolithScene {...sceneProps} />
    </ThreeStageWrapper>
  );
}
