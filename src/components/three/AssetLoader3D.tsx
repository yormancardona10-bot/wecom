import { useEffect, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeObject3D } from './studioMaterials';

export interface AssetLoader3DProps {
  modelName: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
  fallback: ReactNode;
  onLoaded?: (gltf: GLTF) => void;
}

export interface OptionalGltfState {
  scene: THREE.Group | null;
  status: 'idle' | 'loading' | 'loaded' | 'fallback';
}

const missingModelCache = new Set<string>();
const loadedGlbBufferCache = new Map<string, ArrayBuffer>();

export function resolveModelAssetUrl(modelName: string): string {
  const cleanName = modelName.trim().replace(/^\/+/, '').replace(/\.glb$/i, '');
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}models/${cleanName}.glb`;
}

function hasGlbMagicHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  // "glTF" little-endian magic = 0x46546C67
  return view.getUint32(0, true) === 0x46546c67;
}

export function useOptionalGltfAsset(
  modelName: string,
  options?: {
    castShadow?: boolean;
    receiveShadow?: boolean;
    onLoaded?: (gltf: GLTF) => void;
  }
): OptionalGltfState {
  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;
  const onLoaded = options?.onLoaded;
  const [state, setState] = useState<OptionalGltfState>(() => ({
    scene: null,
    status: missingModelCache.has(modelName) ? 'fallback' : 'idle',
  }));

  useEffect(() => {
    if (!modelName.trim() || typeof window === 'undefined') {
      setState({ scene: null, status: 'fallback' });
      return;
    }

    const url = resolveModelAssetUrl(modelName);
    if (missingModelCache.has(url)) {
      setState({ scene: null, status: 'fallback' });
      return;
    }

    let cancelled = false;
    let parsedScene: THREE.Group | null = null;
    const controller = new AbortController();

    const load = async () => {
      setState({ scene: null, status: 'loading' });
      try {
        let buffer = loadedGlbBufferCache.get(url);
        if (!buffer) {
          const response = await fetch(url, {
            method: 'GET',
            signal: controller.signal,
          });
          const contentType =
            response.headers.get('content-type')?.toLowerCase() ?? '';
          if (!response.ok || contentType.includes('text/html')) {
            missingModelCache.add(url);
            if (!cancelled) setState({ scene: null, status: 'fallback' });
            return;
          }
          const rawBuffer = await response.arrayBuffer();
          if (!hasGlbMagicHeader(rawBuffer)) {
            missingModelCache.add(url);
            if (!cancelled) setState({ scene: null, status: 'fallback' });
            return;
          }
          buffer = rawBuffer;
          loadedGlbBufferCache.set(url, buffer);
        }

        const loader = new GLTFLoader();
        const gltf = await loader.parseAsync(buffer.slice(0), '');
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }

        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = castShadow;
            mesh.receiveShadow = receiveShadow;
          }
        });

        parsedScene = gltf.scene;
        setState({ scene: gltf.scene, status: 'loaded' });
        onLoaded?.(gltf);
      } catch {
        missingModelCache.add(url);
        if (!cancelled) {
          setState({ scene: null, status: 'fallback' });
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      controller.abort();
      if (parsedScene) {
        disposeObject3D(parsedScene);
        parsedScene = null;
      }
    };
  }, [modelName, castShadow, receiveShadow, onLoaded]);

  return state;
}

export function AssetLoader3D({
  modelName,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  castShadow = true,
  receiveShadow = true,
  fallback,
  onLoaded,
}: AssetLoader3DProps) {
  const { scene, status } = useOptionalGltfAsset(modelName, {
    castShadow,
    receiveShadow,
    onLoaded,
  });

  if (status !== 'loaded' || !scene) {
    return <>{fallback}</>;
  }

  return (
    <primitive
      object={scene}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}
