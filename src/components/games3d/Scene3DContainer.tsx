import { Component, type ErrorInfo, type ReactNode, Suspense, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ProceduralRoomEnvironment } from './pbrKit';

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[WebGLErrorBoundary] Error al renderizar escena 3D:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

interface Scene3DContainerProps {
  cameraPosition?: [number, number, number];
  fov?: number;
  className?: string;
  reducedMotionFallback?: ReactNode;
  overlay?: ReactNode;
  customLighting?: boolean;
  onSceneReady?: () => void;
  children: ReactNode;
}

function isTexture(value: unknown): value is THREE.Texture {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'isTexture' in (value as Record<string, unknown>) &&
      (value as { isTexture?: boolean }).isTexture
  );
}

function disposeMaterial(material: THREE.Material): void {
  const mat = material as THREE.Material & Record<string, unknown>;
  for (const key of Object.keys(mat)) {
    const value = mat[key];
    if (isTexture(value)) {
      value.dispose();
    }
  }
  material.dispose();
}

export function disposeThreeSceneResources(scene: THREE.Scene): void {
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };

    if (mesh.geometry) {
      mesh.geometry.dispose();
    }

    const { material } = mesh;
    if (Array.isArray(material)) {
      for (const mat of material) {
        if (mat) disposeMaterial(mat);
      }
    } else if (material) {
      disposeMaterial(material);
    }
  });

  // Limpia referencias de la escena para facilitar GC.
  scene.clear();
}

function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

function WebGLContextListener({
  onLost,
  onRestored,
}: {
  onLost: () => void;
  onRestored: () => void;
}) {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    const dom = gl?.domElement;
    if (!dom) return;
    const handleLost = (e: Event) => {
      e.preventDefault();
      onLost();
    };
    const handleRestored = () => {
      onRestored();
      invalidate();
    };
    dom.addEventListener('webglcontextlost', handleLost, false);
    dom.addEventListener('webglcontextrestored', handleRestored, false);
    return () => {
      dom.removeEventListener('webglcontextlost', handleLost, false);
      dom.removeEventListener('webglcontextrestored', handleRestored, false);
    };
  }, [gl, invalidate, onLost, onRestored]);
  return null;
}

export function Scene3DContainer({
  cameraPosition = [0, 1.45, 5.0],
  fov = 38,
  className = '',
  reducedMotionFallback,
  overlay,
  customLighting = false,
  onSceneReady,
  children,
}: Scene3DContainerProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [webglAvailable] = useState<boolean>(() => canCreateWebGLContext());
  const [contextLost, setContextLost] = useState(false);

  const fallbackUI = reducedMotionFallback ?? (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F5F1E8] text-[#1A1816]">
      <p className="text-sm font-semibold">Vista 3D simplificada</p>
      <p className="text-xs text-[#57534E] mt-1">
        WebGL no está disponible en este dispositivo o fue bloqueado por el navegador.
      </p>
    </div>
  );

  const shouldShowFallback =
    !webglAvailable || (prefersReducedMotion && Boolean(reducedMotionFallback));

  return (
    <div
      className={`h-[330px] sm:h-[390px] w-full rounded-2xl border border-[#1A1816]/10 overflow-hidden relative bg-[#F5F1E8] select-none ${className}`}
    >
      {shouldShowFallback ? (
        fallbackUI
      ) : (
        <WebGLErrorBoundary fallback={fallbackUI}>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: cameraPosition, fov, near: 0.1, far: 100 }}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
            onCreated={() => {
              onSceneReady?.();
            }}
            className="w-full h-full touch-none"
          >
            <WebGLContextListener
              onLost={() => setContextLost(true)}
              onRestored={() => setContextLost(false)}
            />
            {!customLighting && (
              <>
                <color attach="background" args={['#F5F1E8']} />
                <fog attach="fog" args={['#F5F1E8', 8, 18]} />
                <ambientLight color="#FFF8EE" intensity={0.85} />
                <directionalLight
                  position={[3.5, 6, 4.5]}
                  intensity={1.8}
                  castShadow
                  shadow-mapSize-width={1024}
                  shadow-mapSize-height={1024}
                  shadow-bias={-0.0004}
                />
                <directionalLight position={[-4, 2.5, -3]} intensity={0.75} color="#FFD28E" />
                <ProceduralRoomEnvironment environmentIntensity={0.85} />
              </>
            )}
            <Suspense fallback={null}>{children}</Suspense>
          </Canvas>
          {contextLost && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F5F1E8]/95 text-center p-4">
              <p className="text-xs font-semibold text-[#1A1816]">
                Restaurando escena 3D…
              </p>
              <p className="text-[11px] text-[#57534E] mt-1">
                Tu progreso y premios siguen intactos.
              </p>
            </div>
          )}
        </WebGLErrorBoundary>
      )}
      {overlay}
    </div>
  );
}
