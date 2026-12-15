import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  probeWebGLCapabilities,
  useReducedMotionPreference,
} from '../../utils/webglSupport';

interface ThreeErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ThreeErrorBoundaryState {
  hasError: boolean;
}

class ThreeErrorBoundary extends Component<
  ThreeErrorBoundaryProps,
  ThreeErrorBoundaryState
> {
  state: ThreeErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ThreeErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Fallback silencioso al modo 2D accesible cuando falla WebGL o WASM
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function EditorialSelectiveBloom() {
  const { gl, scene, camera, size } = useThree();

  const pipeline = useMemo(() => {
    const composer = new EffectComposer(gl);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
      0.42,
      0.35,
      1.05
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    return { composer, renderPass, bloomPass, outputPass };
  }, [gl, scene, camera]);

  useEffect(() => {
    const width = Math.max(1, size.width);
    const height = Math.max(1, size.height);
    pipeline.composer.setPixelRatio(Math.min(gl.getPixelRatio(), 1.5));
    pipeline.composer.setSize(width, height);
    pipeline.bloomPass.resolution.set(width, height);
  }, [pipeline, gl, size.width, size.height]);

  useEffect(() => {
    return () => {
      pipeline.bloomPass.dispose();
      pipeline.outputPass.dispose();
      pipeline.renderPass.dispose();
      pipeline.composer.dispose();
    };
  }, [pipeline]);

  useFrame(() => {
    pipeline.composer.render();
  }, 1);

  return null;
}

function ProceduralStudioEnvironment({
  isSoftwareGl,
  reducedMotion,
}: {
  isSoftwareGl: boolean;
  reducedMotion: boolean;
}) {
  const { gl } = useThree();

  useEffect(() => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.06;
  }, [gl]);

  return (
    <>
      <Environment resolution={256} frames={1}>
        {/* Softbox cenital cálido */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF8EE"
          position={[0, 5.6, 1.8]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8.5, 4.2, 1]}
        />
        {/* Rebote lateral arena editorial */}
        <Lightformer
          form="rect"
          intensity={1.55}
          color="#F5F1E8"
          position={[-5.4, 2.2, 2.6]}
          rotation={[0, Math.PI / 2.6, 0]}
          scale={[5.2, 4.2, 1]}
        />
        {/* Luz de contorno dorada */}
        <Lightformer
          form="ring"
          intensity={2.2}
          color="#C49A45"
          position={[4.6, 3.2, -3.4]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[3.8, 3.8, 1]}
        />
      </Environment>

      <hemisphereLight args={['#DDE7F2', '#2E2620', 0.65]} />
      <directionalLight
        position={[4.2, 6.5, 5.2]}
        intensity={1.45}
        color="#FFF5E6"
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight
        position={[-4.5, 3.2, -3.5]}
        intensity={0.72}
        color="#D7E6FF"
      />
      {!isSoftwareGl && (
        <ContactShadows
          position={[0, -0.02, 0]}
          opacity={0.44}
          scale={7.5}
          blur={2.1}
          far={4}
          resolution={256}
          color="#12100E"
        />
      )}
      {!isSoftwareGl && !reducedMotion && <EditorialSelectiveBloom />}
    </>
  );
}

export interface ThreeStageWrapperProps {
  ariaLabel: string;
  cameraPosition?: [number, number, number];
  fov?: number;
  backgroundColor?: string;
  heightClassName?: string;
  fallback2d: ReactNode;
  overlay?: ReactNode;
  children: ReactNode;
  onPointerMissed?: () => void;
}

export function ThreeStageWrapper({
  ariaLabel,
  cameraPosition = [0, 3.4, 5.2],
  fov = 38,
  backgroundColor = '#1C1917',
  heightClassName = 'h-[320px] sm:h-[380px]',
  fallback2d,
  overlay,
  children,
  onPointerMissed,
}: ThreeStageWrapperProps) {
  const reducedMotion = useReducedMotionPreference();
  const probe = useMemo(() => probeWebGLCapabilities(), []);
  const [contextLost, setContextLost] = useState(false);

  const cleanupCanvasListenersRef = useMemo(
    () => ({ fn: null as (() => void) | null }),
    []
  );

  useEffect(() => {
    return () => {
      cleanupCanvasListenersRef.fn?.();
      cleanupCanvasListenersRef.fn = null;
    };
  }, [cleanupCanvasListenersRef]);

  if (!probe.supported || reducedMotion || contextLost) {
    return <>{fallback2d}</>;
  }

  return (
    <ThreeErrorBoundary fallback={fallback2d}>
      <div
        role="region"
        aria-label={ariaLabel}
        className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-[#1C1917]/20 bg-[#1C1917] select-none touch-none`}
      >
        <Canvas
          shadows={!probe.isSoftwareGl}
          dpr={probe.isSoftwareGl ? 1 : [1, 1.5]}
          camera={{ position: cameraPosition, fov, near: 0.1, far: 60 }}
          gl={{
            antialias: !probe.isSoftwareGl,
            powerPreference: 'high-performance',
            alpha: false,
          }}
          onPointerMissed={onPointerMissed}
          onCreated={({ gl, scene }) => {
            scene.background = new THREE.Color(backgroundColor);
            const canvasEl = gl.domElement;
            const onLost = (event: Event) => {
              event.preventDefault();
              setContextLost(true);
            };
            const onRestored = () => {
              setContextLost(false);
            };
            canvasEl.addEventListener('webglcontextlost', onLost, false);
            canvasEl.addEventListener('webglcontextrestored', onRestored, false);
            cleanupCanvasListenersRef.fn?.();
            cleanupCanvasListenersRef.fn = () => {
              canvasEl.removeEventListener('webglcontextlost', onLost, false);
              canvasEl.removeEventListener(
                'webglcontextrestored',
                onRestored,
                false
              );
            };
          }}
        >
          <ProceduralStudioEnvironment
            isSoftwareGl={probe.isSoftwareGl}
            reducedMotion={reducedMotion}
          />
          <Suspense fallback={null}>{children}</Suspense>
        </Canvas>

        {overlay && (
          <div className="pointer-events-none absolute inset-0 z-10">
            {overlay}
          </div>
        )}
      </div>
    </ThreeErrorBoundary>
  );
}
