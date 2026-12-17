import {
  Component,
  type ErrorInfo,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type PetSpecies = 'caballo' | 'gato' | 'perro' | 'conejo';

const SPECIES_GLB_SLUG: Record<PetSpecies, 'horse' | 'cat' | 'dog' | 'rabbit'> = {
  caballo: 'horse',
  gato: 'cat',
  perro: 'dog',
  conejo: 'rabbit',
};

interface ModelErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ModelErrorBoundaryState {
  hasError: boolean;
}

class PetModelErrorBoundary extends Component<
  ModelErrorBoundaryProps,
  ModelErrorBoundaryState
> {
  state: ModelErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ModelErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Fallback silencioso al modelo procedural esculpido
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface GLBLoadedPetProps {
  url: string;
}

function GLBLoadedPet({ url }: GLBLoadedPetProps) {
  const gltf = useGLTF(url);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  const { sceneClone, scale, offsetY } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        for (const mat of mats) {
          if (mat && 'envMapIntensity' in mat) {
            (mat as THREE.MeshStandardMaterial).envMapIntensity = 1.15;
            mat.needsUpdate = true;
          }
        }
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normalizedScale = 1.15 / maxDim;
    const minY = box.min.y * normalizedScale;

    return {
      sceneClone: clone,
      scale: normalizedScale,
      offsetY: -minY,
    };
  }, [gltf.scene]);

  useEffect(() => {
    if (!gltf.animations || gltf.animations.length === 0) return;
    const mixer = new THREE.AnimationMixer(sceneClone);
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
    };
  }, [gltf.animations, sceneClone]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    mixerRef.current?.update(dt);
  });

  return (
    <primitive
      object={sceneClone}
      scale={scale}
      position={[0, offsetY, 0]}
    />
  );
}

interface PetModelLoaderProps {
  species: PetSpecies;
  fallback: ReactNode;
}

const probeCache = new Map<string, boolean>();

export function PetModelLoader({ species, fallback }: PetModelLoaderProps) {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const slug = SPECIES_GLB_SLUG[species];
  const modelUrl = `${normalizedBase}models/pets/${slug}.glb`;

  const [hasValidGlb, setHasValidGlb] = useState<boolean>(
    () => probeCache.get(modelUrl) ?? false
  );

  useEffect(() => {
    let active = true;
    const cached = probeCache.get(modelUrl);
    if (cached !== undefined) {
      setHasValidGlb(cached);
      return;
    }

    fetch(modelUrl, { method: 'HEAD' })
      .then((res) => {
        if (!active) return;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        // Evita falsos positivos del SPA fallback HTML en Vite
        const valid =
          res.ok &&
          !ct.includes('text/html') &&
          (ct.includes('gltf') ||
            ct.includes('octet-stream') ||
            ct.includes('model/'));
        probeCache.set(modelUrl, valid);
        setHasValidGlb(valid);
      })
      .catch(() => {
        if (!active) return;
        probeCache.set(modelUrl, false);
        setHasValidGlb(false);
      });

    return () => {
      active = false;
    };
  }, [modelUrl]);

  if (!hasValidGlb) {
    return <>{fallback}</>;
  }

  return (
    <PetModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBLoadedPet url={modelUrl} />
      </Suspense>
    </PetModelErrorBoundary>
  );
}
