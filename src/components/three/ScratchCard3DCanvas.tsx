import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import {
  calibrateSRGBColor,
  createStudioPhysicalMaterial,
  useDispose3D,
} from './studioMaterials';
import { ThreeStageWrapper } from './ThreeStageWrapper';

export interface ScratchCard3DCanvasProps {
  prizeLabel: string;
  prizeCode: string;
  prizeDesc: string;
  revealed: boolean;
  onProgressPct: (pct: number) => void;
  onScratchTick: () => void;
  onRevealComplete: () => void;
  fallback2d: ReactNode;
  overlay?: ReactNode;
}

interface ShavingParticle {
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

const SPARK_POOL_SIZE = 48;
const MAX_TILT_RAD = THREE.MathUtils.degToRad(10);
const _dummy = new THREE.Object3D();

function buildRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  s.closePath();
  return s;
}

function buildNormalizedRoundedPlaneGeometry(
  w: number,
  h: number,
  r: number
): THREE.ShapeGeometry {
  const shape = buildRoundedRectShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, 16);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = x / w + 0.5;
    uvs[i * 2 + 1] = y / h + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function buildVipCoreGeometry(): THREE.ExtrudeGeometry {
  const shape = buildRoundedRectShape(3.96, 2.32, 0.16);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.055);
  return geo;
}

function buildVipBrassBezelGeometry(): THREE.ExtrudeGeometry {
  const outer = buildRoundedRectShape(3.9, 2.26, 0.14);
  const hw = 3.68 / 2;
  const hh = 2.02 / 2;
  const r = 0.09;
  const inner = new THREE.Path();
  inner.moveTo(-hw + r, -hh);
  inner.lineTo(hw - r, -hh);
  inner.quadraticCurveTo(hw, -hh, hw, -hh + r);
  inner.lineTo(hw, hh - r);
  inner.quadraticCurveTo(hw, hh, hw - r, hh);
  inner.lineTo(-hw + r, hh);
  inner.quadraticCurveTo(-hw, hh, -hw, hh - r);
  inner.lineTo(-hw, -hh + r);
  inner.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  inner.closePath();
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, 0.048);
  return geo;
}

function createRewardCanvasTexture(
  prizeLabel: string,
  prizeCode: string,
  prizeDesc: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FBF9F4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(196, 154, 69, 0.5)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    ctx.strokeStyle = 'rgba(26, 24, 22, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

    ctx.fillStyle = '#2F5E4E';
    ctx.font = '700 22px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PREMIO REVELADO · +40 PTS CLUB WECOM', canvas.width / 2, 108);

    ctx.fillStyle = '#1A1816';
    ctx.font = '800 62px Plus Jakarta Sans, sans-serif';
    ctx.fillText(prizeLabel, canvas.width / 2, 198);

    ctx.fillStyle = '#C84B28';
    ctx.font = '800 42px JetBrains Mono, monospace';
    ctx.fillText(prizeCode, canvas.width / 2, 274);

    ctx.fillStyle = '#57534E';
    ctx.font = '500 22px Plus Jakarta Sans, sans-serif';
    ctx.fillText(prizeDesc, canvas.width / 2, 344);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFoilPbrData(): {
  canvas: HTMLCanvasElement;
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
} {
  const w = 640;
  const h = 368;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#E8CE9E');
    grad.addColorStop(0.45, '#C49A45');
    grad.addColorStop(1, '#9E7339');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Trama impresa de seguridad diagonal + micro-guilloché
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.14)';
    ctx.lineWidth = 2;
    for (let x = -40; x < w + 60; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 36, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 248, 238, 0.22)';
    ctx.lineWidth = 1;
    for (let y = 18; y < h; y += 26) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(w - 24, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(26, 24, 22, 0.32)';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.fillStyle = '#1A1816';
    ctx.font = '800 22px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WECOM · EDICIÓN OFICIAL · RASPA AQUÍ', w / 2, h / 2 - 14);

    ctx.fillStyle = 'rgba(26, 24, 22, 0.74)';
    ctx.font = '700 17px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Desliza sobre la lámina metálica VIP', w / 2, h / 2 + 24);
  }

  // Roughness & metalness maps en espacio lineal para reflejos de oro satinado
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d');
  if (rCtx) {
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) {
      const shade = 52 + ((i * 13) % 34);
      rCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.55)`;
      rCtx.fillRect(0, i, 256, 2);
    }
  }

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mCtx = metalCanvas.getContext('2d');
  if (mCtx) {
    mCtx.fillStyle = '#EAEAEA';
    mCtx.fillRect(0, 0, 256, 256);
    mCtx.strokeStyle = '#C8C8C8';
    mCtx.lineWidth = 2;
    for (let x = 0; x < 256; x += 12) {
      mCtx.beginPath();
      mCtx.moveTo(x, 0);
      mCtx.lineTo(x - 16, 256);
      mCtx.stroke();
    }
  }

  const albedoMap = new THREE.CanvasTexture(canvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.wrapS = THREE.RepeatWrapping;
  metalnessMap.wrapT = THREE.RepeatWrapping;
  metalnessMap.colorSpace = THREE.NoColorSpace;
  metalnessMap.needsUpdate = true;

  return { canvas, albedoMap, roughnessMap, metalnessMap };
}

function ScratchSlabScene({
  prizeLabel,
  prizeCode,
  prizeDesc,
  revealed,
  onProgressPct,
  onScratchTick,
  onRevealComplete,
}: Omit<ScratchCard3DCanvasProps, 'fallback2d' | 'overlay'>) {
  const cardGroupRef = useRef<THREE.Group>(null);
  const foilMeshRef = useRef<THREE.Mesh>(null);
  const sweepBarRef = useRef<THREE.Mesh>(null);
  const instancedSparksRef = useRef<THREE.InstancedMesh>(null);

  const sparksPoolRef = useRef<ShavingParticle[]>(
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
      maxLife: 0.5,
      scale: 1,
    }))
  );
  const sparkCursorRef = useRef(0);
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const scratchingRef = useRef(false);
  const completedRef = useRef(revealed);
  const sweepAnimRef = useRef({ running: false, progress: 0 });
  const lastSampleAtRef = useRef(0);
  const lastTickAtRef = useRef(0);

  const callbacksRef = useRef({
    onProgressPct,
    onScratchTick,
    onRevealComplete,
  });
  callbacksRef.current = { onProgressPct, onScratchTick, onRevealComplete };

  const geometries = useMemo(() => {
    return {
      vipCore: buildVipCoreGeometry(),
      brassBezel: buildVipBrassBezelGeometry(),
      rewardFace: buildNormalizedRoundedPlaneGeometry(3.68, 2.02, 0.09),
      foilFace: buildNormalizedRoundedPlaneGeometry(3.68, 2.02, 0.09),
      sparkFlake: new THREE.OctahedronGeometry(0.042, 0),
    };
  }, []);

  const materials = useMemo(() => {
    const charcoalCore = createStudioPhysicalMaterial('satinCharcoal');
    const brushedBrass = createStudioPhysicalMaterial('brushedBrass');
    const sparkMat = new THREE.MeshStandardMaterial({
      color: calibrateSRGBColor('#FDE68A'),
      emissive: calibrateSRGBColor('#F59E0B'),
      emissiveIntensity: 1.65,
      metalness: 0.92,
      roughness: 0.14,
      toneMapped: false,
    });
    const sweepMat = new THREE.MeshBasicMaterial({
      color: calibrateSRGBColor('#FFD166').multiplyScalar(2.4),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    return { charcoalCore, brushedBrass, sparkMat, sweepMat };
  }, []);

  const rewardTexture = useMemo(
    () => createRewardCanvasTexture(prizeLabel, prizeCode, prizeDesc),
    [prizeLabel, prizeCode, prizeDesc]
  );

  const foil = useMemo(() => createFoilPbrData(), []);

  useDispose3D([
    geometries.vipCore,
    geometries.brassBezel,
    geometries.rewardFace,
    geometries.foilFace,
    geometries.sparkFlake,
    materials.charcoalCore,
    materials.brushedBrass,
    materials.sparkMat,
    materials.sweepMat,
    rewardTexture,
    foil.albedoMap,
    foil.roughnessMap,
    foil.metalnessMap,
  ]);

  useEffect(() => {
    if (revealed && !completedRef.current) {
      completedRef.current = true;
      sweepAnimRef.current = { running: true, progress: 0 };
    } else if (revealed) {
      completedRef.current = true;
    }
  }, [revealed]);

  const emitSparkBurst = (worldPt: THREE.Vector3, count: number) => {
    const pool = sparksPoolRef.current;
    for (let i = 0; i < count; i++) {
      const idx = sparkCursorRef.current % SPARK_POOL_SIZE;
      sparkCursorRef.current += 1;
      const p = pool[idx];
      p.active = true;
      p.x = worldPt.x + (Math.random() - 0.5) * 0.14;
      p.y = worldPt.y + (Math.random() - 0.5) * 0.14;
      p.z = Math.max(0.18, worldPt.z + 0.06);
      p.vx = (Math.random() - 0.5) * 1.85;
      p.vy = 0.75 + Math.random() * 1.45;
      p.vz = 0.35 + Math.random() * 0.65;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.maxLife = 0.42 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.scale = 0.75 + Math.random() * 0.65;
    }
  };

  const triggerCelebratoryReveal = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    sweepAnimRef.current = { running: true, progress: 0 };
    emitSparkBurst(new THREE.Vector3(0, 0.12, 0.22), 24);
    callbacksRef.current.onRevealComplete();
  };

  const measureScratched = () => {
    if (completedRef.current) return;
    const ctx = foil.canvas.getContext('2d');
    if (!ctx) return;
    const pixels = ctx.getImageData(0, 0, foil.canvas.width, foil.canvas.height).data;
    let transparent = 0;
    const stride = 24;
    const samples = Math.floor(pixels.length / stride);
    for (let i = 3; i < pixels.length; i += stride) {
      if (pixels[i] < 128) transparent++;
    }
    const pct = Math.min(100, Math.round((transparent / Math.max(1, samples)) * 100));
    callbacksRef.current.onProgressPct(pct);
    if (pct >= 55) {
      triggerCelebratoryReveal();
    }
  };

  const applyScratchAtUv = (uv: THREE.Vector2, worldPt: THREE.Vector3) => {
    if (completedRef.current) return;
    const ctx = foil.canvas.getContext('2d');
    if (!ctx) return;

    const px = uv.x * foil.canvas.width;
    const py = (1 - uv.y) * foil.canvas.height;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(px, py, 34, 0, Math.PI * 2);
    ctx.fill();
    foil.albedoMap.needsUpdate = true;

    emitSparkBurst(worldPt, 4);

    const now = performance.now();
    if (now - lastTickAtRef.current > 95) {
      lastTickAtRef.current = now;
      callbacksRef.current.onScratchTick();
    }
    if (now - lastSampleAtRef.current > 140) {
      lastSampleAtRef.current = now;
      measureScratched();
    }
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const t = state.clock.elapsedTime;

    // Inclinación parallax suave (±10° máx) para recorrer reflejos del Environment
    if (cardGroupRef.current) {
      const idleRoll = Math.sin(t * 1.1) * 0.025;
      const targetRotY = THREE.MathUtils.clamp(
        pointerTiltRef.current.x * MAX_TILT_RAD + idleRoll,
        -MAX_TILT_RAD,
        MAX_TILT_RAD
      );
      const targetRotX = THREE.MathUtils.clamp(
        -pointerTiltRef.current.y * (MAX_TILT_RAD * 0.78),
        -MAX_TILT_RAD,
        MAX_TILT_RAD
      );
      cardGroupRef.current.rotation.y = THREE.MathUtils.damp(
        cardGroupRef.current.rotation.y,
        targetRotY,
        8,
        dt
      );
      cardGroupRef.current.rotation.x = THREE.MathUtils.damp(
        cardGroupRef.current.rotation.x,
        targetRotX,
        8,
        dt
      );
    }

    // Disolución de lámina + ola luminosa Bloom celebratoria al cruzar 55%
    if (foilMeshRef.current) {
      const mat = foilMeshRef.current.material as THREE.MeshPhysicalMaterial;
      const targetOpacity = completedRef.current ? 0 : 1;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 9, dt);
      foilMeshRef.current.visible = mat.opacity > 0.02;
    }

    if (sweepBarRef.current) {
      if (sweepAnimRef.current.running) {
        sweepAnimRef.current.progress += dt / 0.58;
        const p = Math.min(1, sweepAnimRef.current.progress);
        sweepBarRef.current.visible = true;
        sweepBarRef.current.position.x = THREE.MathUtils.lerp(-2.0, 2.0, p);
        materials.sweepMat.opacity = Math.sin(p * Math.PI) * 0.85;
        if (p >= 1) {
          sweepAnimRef.current.running = false;
          sweepBarRef.current.visible = false;
        }
      } else {
        sweepBarRef.current.visible = false;
      }
    }

    // Actualizar pool InstancedMesh de virutas doradas (0 alocaciones por frame)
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
        p.vy -= 4.2 * dt;
        p.rx += 7.5 * dt;
        p.ry += 6.2 * dt;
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
          _dummy.scale.set(s, s * 0.45, s * 1.25);
        }
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  const handleCardMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.uv) {
      pointerTiltRef.current = {
        x: (e.uv.x - 0.5) * 2,
        y: (e.uv.y - 0.5) * 2,
      };
    }
    if (scratchingRef.current && e.uv) {
      e.stopPropagation();
      applyScratchAtUv(e.uv, e.point);
    }
  };

  return (
    <group>
      <group ref={cardGroupRef} position={[0, 0.12, 0]}>
        {/* Placa VIP física biselada en núcleo carbón #1A1816 */}
        <mesh
          geometry={geometries.vipCore}
          material={materials.charcoalCore}
          castShadow
          receiveShadow
        />

        {/* Bisel perimetral en latón cepillado #C49A45 */}
        <mesh
          geometry={geometries.brassBezel}
          material={materials.brushedBrass}
          castShadow
          receiveShadow
        />

        {/* Respaldo grabado (visible al inclinar la tarjeta) */}
        <Suspense fallback={null}>
          <Text
            position={[0, 0.08, -0.08]}
            rotation={[0, Math.PI, 0]}
            fontSize={0.14}
            fontWeight={800}
            letterSpacing={0.18}
            color="#C49A45"
            anchorX="center"
            anchorY="middle"
          >
            WECOM · OFICIAL
          </Text>
          <Text
            position={[0, -0.14, -0.08]}
            rotation={[0, Math.PI, 0]}
            fontSize={0.085}
            fontWeight={700}
            letterSpacing={0.12}
            color="#EAE3D5"
            anchorX="center"
            anchorY="middle"
          >
            PLACA VIP EDICIÓN LIMITADA
          </Text>
        </Suspense>

        {/* Cara del premio revelado */}
        <mesh position={[0, 0, 0.052]} geometry={geometries.rewardFace}>
          <meshPhysicalMaterial
            map={rewardTexture}
            roughness={0.34}
            metalness={0.06}
            clearcoat={0.28}
          />
        </mesh>

        {/* Lámina metálica PBR raspable con trama de seguridad */}
        <mesh
          ref={foilMeshRef}
          position={[0, 0, 0.064]}
          geometry={geometries.foilFace}
          onPointerDown={(e) => {
            e.stopPropagation();
            scratchingRef.current = true;
            if (e.uv) applyScratchAtUv(e.uv, e.point);
          }}
          onPointerMove={handleCardMove}
          onPointerUp={() => {
            scratchingRef.current = false;
            measureScratched();
          }}
          onPointerLeave={() => {
            scratchingRef.current = false;
          }}
        >
          <meshPhysicalMaterial
            map={foil.albedoMap}
            roughnessMap={foil.roughnessMap}
            metalnessMap={foil.metalnessMap}
            transparent
            roughness={0.26}
            metalness={0.86}
            clearcoat={0.65}
            clearcoatRoughness={0.18}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* Ola luminosa Bloom celebratoria */}
        <mesh
          ref={sweepBarRef}
          position={[-2.0, 0, 0.088]}
          material={materials.sweepMat}
          visible={false}
        >
          <planeGeometry args={[0.38, 2.04]} />
        </mesh>
      </group>

      {/* InstancedMesh de virutas metálicas doradas al raspar */}
      <instancedMesh
        ref={instancedSparksRef}
        args={[geometries.sparkFlake, materials.sparkMat, SPARK_POOL_SIZE]}
        frustumCulled={false}
      />
    </group>
  );
}

export default function ScratchCard3DCanvas({
  fallback2d,
  overlay,
  ...sceneProps
}: ScratchCard3DCanvasProps) {
  return (
    <ThreeStageWrapper
      ariaLabel="Placa VIP 3D Raspa y Gana metálica de WECOM"
      cameraPosition={[0, 0.24, 4.35]}
      fov={38}
      backgroundColor="#1A1816"
      heightClassName="h-[260px] sm:h-[310px]"
      fallback2d={fallback2d}
      overlay={overlay}
    >
      <ScratchSlabScene {...sceneProps} />
    </ThreeStageWrapper>
  );
}
