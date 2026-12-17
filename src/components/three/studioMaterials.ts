import { useEffect } from 'react';
import * as THREE from 'three';

export type StudioMaterialKind =
  | 'brushedBrass'
  | 'satinCharcoal'
  | 'enamelCream'
  | 'enamelTerracotta';

export interface StudioMaterialPreset {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  bumpScale: number;
}

export const STUDIO_MATERIAL_PRESETS: Record<
  StudioMaterialKind,
  StudioMaterialPreset
> = {
  brushedBrass: {
    color: '#C49A45',
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    bumpScale: 0.012,
  },
  satinCharcoal: {
    color: '#1A1816',
    metalness: 0.25,
    roughness: 0.58,
    clearcoat: 0.2,
    clearcoatRoughness: 0.42,
    bumpScale: 0.008,
  },
  enamelCream: {
    color: '#F5F1E8',
    metalness: 0.08,
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    bumpScale: 0.003,
  },
  enamelTerracotta: {
    color: '#C84B28',
    metalness: 0.08,
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    bumpScale: 0.004,
  },
};

interface CachedTexturePair {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, CachedTexturePair>();

function createCanvasElement(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function createProceduralTexturePair(
  cacheKey: string,
  painter: (
    roughCtx: CanvasRenderingContext2D,
    bumpCtx: CanvasRenderingContext2D,
    size: number
  ) => void
): CachedTexturePair | null {
  const existing = textureCache.get(cacheKey);
  if (existing) return existing;

  const size = 256;
  const roughCanvas = createCanvasElement(size, size);
  const bumpCanvas = createCanvasElement(size, size);
  if (!roughCanvas || !bumpCanvas) return null;

  const roughCtx = roughCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  if (!roughCtx || !bumpCtx) return null;

  painter(roughCtx, bumpCtx, size);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.userData = { sharedStudioTexture: true };
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.userData = { sharedStudioTexture: true };
  bumpMap.needsUpdate = true;

  const pair = { roughnessMap, bumpMap };
  textureCache.set(cacheKey, pair);
  return pair;
}

function getBrushedBrassTextures(): CachedTexturePair | null {
  return createProceduralTexturePair('brushed-brass', (rCtx, bCtx, size) => {
    rCtx.fillStyle = '#CFCFCF';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    // Micro-vetas radiales y concéntricas de latón torneado
    for (let i = 0; i < 160; i++) {
      const r = 4 + ((i * 1.55) % (size * 0.58));
      const tone = 165 + ((i * 29) % 70);
      rCtx.strokeStyle = `rgba(${tone}, ${tone}, ${tone}, 0.28)`;
      rCtx.lineWidth = 0.8 + (i % 3) * 0.35;
      rCtx.beginPath();
      rCtx.arc(cx, cy, r, 0, Math.PI * 2);
      rCtx.stroke();

      const bumpVal = 105 + ((i * 37) % 50);
      bCtx.strokeStyle = `rgba(${bumpVal}, ${bumpVal}, ${bumpVal}, 0.35)`;
      bCtx.lineWidth = 0.8;
      bCtx.beginPath();
      bCtx.arc(cx, cy, r, 0, Math.PI * 2);
      bCtx.stroke();
    }
  });
}

function getSatinCharcoalTextures(): CachedTexturePair | null {
  return createProceduralTexturePair('satin-charcoal', (rCtx, bCtx, size) => {
    rCtx.fillStyle = '#D8D8D8';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Grano fino satinado determinístico
    for (let i = 0; i < 1800; i++) {
      const x = (i * 73 + 17) % size;
      const y = (i * 139 + 41) % size;
      const w = 1 + (i % 2);
      const rShade = 185 + ((i * 19) % 55);
      const bShade = 110 + ((i * 23) % 36);
      rCtx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.35)`;
      rCtx.fillRect(x, y, w, w);
      bCtx.fillStyle = `rgba(${bShade}, ${bShade}, ${bShade}, 0.32)`;
      bCtx.fillRect(x, y, w, w);
    }
  });
}

function getEnamelAcrylicTextures(): CachedTexturePair | null {
  return createProceduralTexturePair('enamel-acrylic', (rCtx, bCtx, size) => {
    rCtx.fillStyle = '#EBEBEB';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 8) {
      const shade = 225 + ((y * 7) % 24);
      rCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.16)`;
      rCtx.fillRect(0, y, size, 2);
    }
  });
}

export function getTexturesForPreset(
  kind: StudioMaterialKind
): CachedTexturePair | null {
  if (kind === 'brushedBrass') return getBrushedBrassTextures();
  if (kind === 'satinCharcoal') return getSatinCharcoalTextures();
  return getEnamelAcrylicTextures();
}

export function calibrateSRGBColor(hex: string): THREE.Color {
  const c = new THREE.Color();
  c.setStyle(hex, THREE.SRGBColorSpace);
  return c;
}

export function createStudioPhysicalMaterial(
  kind: StudioMaterialKind,
  overrides: Partial<THREE.MeshPhysicalMaterialParameters> = {}
): THREE.MeshPhysicalMaterial {
  const preset = STUDIO_MATERIAL_PRESETS[kind];
  const maps = getTexturesForPreset(kind);
  const { color: overrideColor, ...restOverrides } = overrides;
  const resolvedColor =
    overrideColor instanceof THREE.Color
      ? overrideColor
      : calibrateSRGBColor(
          typeof overrideColor === 'string' ? overrideColor : preset.color
        );

  return new THREE.MeshPhysicalMaterial({
    color: resolvedColor,
    metalness: preset.metalness,
    roughness: preset.roughness,
    clearcoat: preset.clearcoat,
    clearcoatRoughness: preset.clearcoatRoughness,
    roughnessMap: maps?.roughnessMap ?? null,
    bumpMap: maps?.bumpMap ?? null,
    bumpScale: preset.bumpScale,
    ...restOverrides,
  });
}

export function createAcrylicSliceMaterial(
  fillHex: string,
  isWinner = false
): THREE.MeshPhysicalMaterial {
  const isMetallicGold = fillHex.toUpperCase() === '#C49A45';
  if (isMetallicGold) {
    return createStudioPhysicalMaterial('brushedBrass', {
      emissive: calibrateSRGBColor(isWinner ? fillHex : '#000000'),
      emissiveIntensity: isWinner ? 0.28 : 0,
    });
  }

  return createStudioPhysicalMaterial('enamelCream', {
    color: calibrateSRGBColor(fillHex),
    metalness: 0.08,
    roughness: isWinner ? 0.14 : 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    emissive: calibrateSRGBColor(isWinner ? fillHex : '#000000'),
    emissiveIntensity: isWinner ? 0.26 : 0,
  });
}

function isDisposableTexture(value: unknown): value is THREE.Texture {
  return (
    value instanceof THREE.Texture &&
    !Boolean((value.userData as { sharedStudioTexture?: boolean } | undefined)?.sharedStudioTexture)
  );
}

export function disposeMaterialResources(
  material: THREE.Material | THREE.Material[]
): void {
  const list = Array.isArray(material) ? material : [material];
  for (const mat of list) {
    const record = mat as unknown as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const value = record[key];
      if (isDisposableTexture(value)) {
        value.dispose();
      }
    }
    mat.dispose();
  }
}

export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      disposeMaterialResources(mesh.material);
    }
  });
}

export type DisposableResource =
  | THREE.BufferGeometry
  | THREE.Material
  | THREE.Texture
  | THREE.Object3D
  | { dispose: () => void };

export function useDispose3D(
  resources: ReadonlyArray<DisposableResource | null | undefined>
): void {
  useEffect(() => {
    return () => {
      for (const item of resources) {
        if (!item) continue;
        if (item instanceof THREE.Object3D) {
          disposeObject3D(item);
        } else if (item instanceof THREE.Material) {
          disposeMaterialResources(item);
        } else if (item instanceof THREE.Texture) {
          if (isDisposableTexture(item)) {
            item.dispose();
          }
        } else if (typeof item.dispose === 'function') {
          item.dispose();
        }
      }
    };
  }, [resources]);
}
