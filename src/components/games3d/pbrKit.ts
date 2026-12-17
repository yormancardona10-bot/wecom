import { createElement, Fragment, useEffect } from 'react';
import { ContactShadows } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type PBRMaterialKind =
  | 'brushed_metal'
  | 'fabric'
  | 'lacquered_wood'
  | 'stone'
  | 'foil'
  | 'satin'
  | 'soil'
  | 'fur';

export interface CreateProceduralPBROptions {
  kind: PBRMaterialKind;
  baseColor: string;
  accentColor?: string;
  size?: 512 | 1024;
  repeat?: [number, number];
  normalStrength?: number;
  roughnessBase?: number;
  roughnessVariance?: number;
  seed?: number;
}

export interface ProceduralPBRBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createPrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
  ];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Calcula un Normal Map en espacio tangente mediante convolución Sobel 3×3
 * sobre un mapa de alturas normalizado [0..1].
 */
function buildSobelNormalTexture(
  heights: Float32Array,
  size: number,
  strength: number,
  repeat: [number, number]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const out = imgData.data;
    const sample = (x: number, y: number): number => {
      const wx = ((x % size) + size) % size;
      const wy = ((y % size) + size) % size;
      return heights[wy * size + wx];
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const gx = tr + 2 * r + br - (tl + 2 * l + bl);
        const gy = bl + 2 * b + br - (tl + 2 * t + tr);

        let nx = -gx * strength;
        let ny = -gy * strength;
        let nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        const idx = (y * size + x) * 4;
        out[idx] = clampByte((nx * 0.5 + 0.5) * 255);
        out[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
        out[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
        out[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const normalMap = new THREE.CanvasTexture(canvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeat[0], repeat[1]);
  normalMap.anisotropy = 8;
  normalMap.needsUpdate = true;
  return normalMap;
}

export function createProceduralPBR(
  options: CreateProceduralPBROptions
): ProceduralPBRBundle {
  const size = options.size ?? 512;
  const repeat = options.repeat ?? [1, 1];
  const strength = options.normalStrength ?? 2.2;
  const roughBase = options.roughnessBase ?? 0.48;
  const roughVar = options.roughnessVariance ?? 0.14;
  const rand = createPrng(options.seed ?? 1337);

  const [br, bg, bb] = hexToRgb(options.baseColor);
  const [ar, ag, ab] = hexToRgb(options.accentColor ?? options.baseColor);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const heights = new Float32Array(size * size);

  if (cCtx && rCtx) {
    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const cd = colorImg.data;
    const rd = roughImg.data;

    // Precomputar vetas/líneas para materiales direccionales
    const rowJitter = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      rowJitter[i] = rand() - 0.5;
    }

    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;
        const idx = y * size + x;
        const noise = rand() - 0.5;
        let h = 0.5;
        let mixT = 0.15;
        let roughOffset = noise * roughVar;

        switch (options.kind) {
          case 'brushed_metal': {
            const streak =
              Math.sin(y * 0.45 + Math.sin(nx * 14) * 0.8) * 0.18 +
              rowJitter[y] * 0.42;
            h = 0.5 + streak + noise * 0.08;
            mixT = THREE.MathUtils.clamp(0.25 + streak * 0.9, 0, 1);
            roughOffset = streak * roughVar + noise * 0.05;
            break;
          }
          case 'fabric': {
            const warp = Math.sin(nx * Math.PI * 96);
            const weft = Math.sin(ny * Math.PI * 96);
            const weave = (warp * 0.5 + weft * 0.5) * 0.25;
            h = 0.5 + weave + noise * 0.12;
            mixT = THREE.MathUtils.clamp(0.25 + weave * 0.8, 0, 1);
            roughOffset = -weave * 0.08 + noise * roughVar;
            break;
          }
          case 'lacquered_wood': {
            const grain =
              Math.sin(ny * 44 + Math.sin(nx * 8) * 2.4 + Math.cos(ny * 13) * 0.8) *
              0.3;
            h = 0.5 + grain * 0.5 + noise * 0.06;
            mixT = THREE.MathUtils.clamp(0.3 + grain, 0, 1);
            roughOffset = Math.abs(grain) * roughVar;
            break;
          }
          case 'stone': {
            const vein = Math.sin(
              nx * 12 + ny * 9 + Math.sin(nx * 24 + ny * 18) * 1.4
            );
            const pores = rand() > 0.985 ? -0.35 : 0;
            h = 0.5 + vein * 0.18 + pores + noise * 0.16;
            mixT = THREE.MathUtils.clamp(0.3 + vein * 0.35 + noise * 0.2, 0, 1);
            roughOffset = (pores < 0 ? 0.25 : vein * 0.08) + noise * roughVar;
            break;
          }
          case 'foil': {
            const diag = Math.sin((nx + ny) * Math.PI * 64) * 0.16;
            const micro = rowJitter[(x + y) % size] * 0.24;
            h = 0.5 + diag + micro + noise * 0.12;
            mixT = THREE.MathUtils.clamp(0.35 + diag * 1.4, 0, 1);
            roughOffset = diag * roughVar + noise * 0.06;
            break;
          }
          case 'satin': {
            const silk = Math.sin(nx * Math.PI * 48) * 0.1 + rowJitter[y] * 0.16;
            h = 0.5 + silk + noise * 0.08;
            mixT = THREE.MathUtils.clamp(0.2 + silk * 0.9, 0, 1);
            roughOffset = silk * roughVar * 0.6 + noise * 0.04;
            break;
          }
          case 'soil': {
            const clump =
              Math.sin(nx * 26) * Math.cos(ny * 26) * 0.22 +
              (rand() > 0.97 ? 0.28 : 0);
            h = 0.5 + clump + noise * 0.32;
            mixT = THREE.MathUtils.clamp(0.35 + clump + noise * 0.4, 0, 1);
            roughOffset = noise * roughVar;
            break;
          }
          case 'fur': {
            const strand =
              Math.sin(nx * 110 + Math.sin(ny * 18) * 2.0) * 0.2 +
              Math.sin(ny * 28) * 0.1;
            h = 0.5 + strand + noise * 0.18;
            mixT = THREE.MathUtils.clamp(0.28 + strand + noise * 0.2, 0, 1);
            roughOffset = strand * roughVar + noise * 0.08;
            break;
          }
        }

        heights[idx] = THREE.MathUtils.clamp(h, 0, 1);

        const pIdx = idx * 4;
        const rCol = br + (ar - br) * mixT + noise * 14;
        const gCol = bg + (ag - bg) * mixT + noise * 14;
        const bCol = bb + (ab - bb) * mixT + noise * 14;

        cd[pIdx] = clampByte(rCol);
        cd[pIdx + 1] = clampByte(gCol);
        cd[pIdx + 2] = clampByte(bCol);
        cd[pIdx + 3] = 255;

        const rVal = clampByte(
          THREE.MathUtils.clamp(roughBase + roughOffset, 0.04, 0.98) * 255
        );
        rd[pIdx] = rVal;
        rd[pIdx + 1] = rVal;
        rd[pIdx + 2] = rVal;
        rd[pIdx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  map.anisotropy = 8;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat[0], repeat[1]);
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  const normalMap = buildSobelNormalTexture(heights, size, strength, repeat);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function useDisposeTextures(
  disposables: Array<{ dispose: () => void } | null | undefined>
): void {
  useEffect(() => {
    return () => {
      for (const item of disposables) {
        item?.dispose();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, disposables);
}

export function ProceduralRoomEnvironment({
  environmentIntensity = 0.85,
}: {
  environmentIntensity?: number;
}) {
  const { gl, scene } = useThree();

  useEffect(() => {
    if (!gl || typeof gl.getContext !== 'function') return;
    let disposed = false;
    const previousEnv = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let roomEnv: RoomEnvironment | null = null;

    try {
      roomEnv = new RoomEnvironment();
      pmremGenerator = new THREE.PMREMGenerator(gl);
      pmremGenerator.compileEquirectangularShader();
      envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      if (!disposed) {
        scene.environment = envRT.texture;
        scene.environmentIntensity = environmentIntensity;
      }
    } catch {
      // Fallback silencioso si el contexto WebGL se perdió antes de generar IBL
    } finally {
      roomEnv?.dispose();
      pmremGenerator?.dispose();
    }

    return () => {
      disposed = true;
      if (envRT && scene.environment === envRT.texture) {
        scene.environment = previousEnv;
        scene.environmentIntensity = previousIntensity;
      }
      try {
        envRT?.dispose();
      } catch {
        // Ignora errores de limpieza si el contexto WebGL ya fue liberado
      }
    };
  }, [gl, scene, environmentIntensity]);

  return null;
}

interface StudioLightingProps {
  fogNear?: number;
  fogFar?: number;
  showContactShadow?: boolean;
  contactShadowY?: number;
  contactShadowScale?: number;
  contactShadowOpacity?: number;
}

export function StudioLighting({
  fogNear = 8,
  fogFar = 18,
  showContactShadow = true,
  contactShadowY = -1.8,
  contactShadowScale = 6,
  contactShadowOpacity = 0.32,
}: StudioLightingProps) {
  return createElement(
    Fragment,
    null,
    createElement('color', { attach: 'background', args: ['#F5F1E8'] }),
    createElement('fog', { attach: 'fog', args: ['#F5F1E8', fogNear, fogFar] }),
    createElement('hemisphereLight', { args: ['#FFF8EE', '#EAE2D0', 0.45] }),
    createElement('directionalLight', {
      position: [3.8, 6.2, 4.8],
      color: '#FFF6E8',
      intensity: 2.1,
      castShadow: true,
      'shadow-mapSize': [2048, 2048],
      'shadow-bias': -0.0003,
      'shadow-normalBias': 0.02,
      'shadow-camera-left': -3.8,
      'shadow-camera-right': 3.8,
      'shadow-camera-top': 3.8,
      'shadow-camera-bottom': -3.8,
      'shadow-camera-near': 0.5,
      'shadow-camera-far': 18,
    }),
    createElement('directionalLight', {
      position: [-4.2, 3.2, -3.5],
      color: '#FFD996',
      intensity: 0.95,
    }),
    createElement('directionalLight', {
      position: [-3.5, 1.8, 3.5],
      color: '#E6EEF8',
      intensity: 0.55,
    }),
    createElement(ProceduralRoomEnvironment, { environmentIntensity: 0.9 }),
    showContactShadow
      ? createElement(ContactShadows, {
          position: [0, contactShadowY, 0],
          opacity: contactShadowOpacity,
          scale: contactShadowScale,
          blur: 2.2,
          far: 4,
          color: '#1A1816',
        })
      : null
  );
}
