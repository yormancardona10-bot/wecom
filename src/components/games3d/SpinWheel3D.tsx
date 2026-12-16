import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Clock, Disc, Sparkles, Tag } from 'lucide-react';
import { fireEditorialConfetti } from '../../hooks/useGamificationStore';
import { trackEvent } from '../../utils/analytics';
import { haptics } from '../../utils/haptics';
import { soundFx } from '../../utils/soundFx';
import { ActionButton } from '../ui/ActionButton';
import { KineticRewardButton } from '../ui/KineticRewardButton';
import { createProceduralPBR, StudioLighting } from './pbrKit';
import { Scene3DContainer, usePrefersReducedMotion } from './Scene3DContainer';
import { createLabelTexture } from './textTexture';

export interface WheelSegment {
  id: string;
  topText: string;
  bottomText: string;
  icon: 'points' | 'tag' | 'shipping' | 'crown';
  points: number;
  couponCode: string | null;
  color: string;
  textColor: string;
  title: string;
  description: string;
}

const SEGMENTS: WheelSegment[] = [
  {
    id: 'pts50',
    topText: '+50',
    bottomText: 'PUNTOS',
    icon: 'points',
    points: 50,
    couponCode: null,
    color: '#F5F1E8',
    textColor: '#1A1816',
    title: '+50 Puntos WECOM',
    description: 'Sumados al instante a tu rango editorial.',
  },
  {
    id: 'wecom25',
    topText: '25%',
    bottomText: 'OFF',
    icon: 'tag',
    points: 20,
    couponCode: 'WECOM25',
    color: '#C84B28',
    textColor: '#F5F1E8',
    title: '25% OFF · WECOM25',
    description: 'Descuento extra desde $60.000 COP + 20 pts.',
  },
  {
    id: 'pts60',
    topText: '+60',
    bottomText: 'PUNTOS',
    icon: 'points',
    points: 60,
    couponCode: null,
    color: '#1A1816',
    textColor: '#F5F1E8',
    title: '+60 Puntos Club WECOM',
    description: 'Acelera hacia tu rango Coleccionista WECOM.',
  },
  {
    id: 'envio',
    topText: 'ENVÍO',
    bottomText: 'GRATIS',
    icon: 'shipping',
    points: 25,
    couponCode: 'ENVIOGRATIS',
    color: '#045743',
    textColor: '#F5F1E8',
    title: 'Envío Gratis · ENVIOGRATIS',
    description: 'Despacho nacional $0 COP + 25 pts.',
  },
  {
    id: 'wecom30',
    topText: '30%',
    bottomText: 'OFF',
    icon: 'tag',
    points: 30,
    couponCode: 'WECOM30',
    color: '#C49A45',
    textColor: '#1A1816',
    title: '30% OFF · WECOM30',
    description: 'Cupón editorial de 30% extra + 30 pts.',
  },
  {
    id: 'pts100',
    topText: '+100',
    bottomText: 'PUNTOS',
    icon: 'points',
    points: 100,
    couponCode: null,
    color: '#F5F1E8',
    textColor: '#1A1816',
    title: '+100 Puntos WECOM',
    description: 'Gran impulso directo a tu billetera de puntos.',
  },
  {
    id: 'wecom35',
    topText: '35%',
    bottomText: 'OFF',
    icon: 'crown',
    points: 40,
    couponCode: 'WECOM35',
    color: '#C84B28',
    textColor: '#F5F1E8',
    title: '35% OFF · WECOM35',
    description: '35% adicional desde $50.000 COP + 40 pts.',
  },
  {
    id: 'wecom40',
    topText: '40%',
    bottomText: 'OFF',
    icon: 'crown',
    points: 50,
    couponCode: 'WECOM40',
    color: '#1A1816',
    textColor: '#E5C675',
    title: '40% OFF · WECOM40',
    description: 'Premio mayor de la ruleta + 50 pts.',
  },
];

const SEGMENT_COUNT = SEGMENTS.length;
const SEGMENT_ANGLE = (Math.PI * 2) / SEGMENT_COUNT;

function drawSegmentIcon(
  ctx: CanvasRenderingContext2D,
  kind: WheelSegment['icon'],
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'points') {
    // Diamante editorial limpio
    ctx.beginPath();
    ctx.moveTo(512, 650);
    ctx.lineTo(558, 706);
    ctx.lineTo(512, 762);
    ctx.lineTo(466, 706);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'tag') {
    // Etiqueta minimalista de descuento
    ctx.beginPath();
    ctx.roundRect(452, 662, 120, 82, 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(482, 703, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'shipping') {
    // Paquete / caja minimalista
    ctx.beginPath();
    ctx.roundRect(458, 664, 108, 82, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(458, 694);
    ctx.lineTo(566, 694);
    ctx.moveTo(512, 664);
    ctx.lineTo(512, 746);
    ctx.stroke();
  } else {
    // Corona relojera de 3 puntas
    ctx.beginPath();
    ctx.moveTo(452, 744);
    ctx.lineTo(462, 672);
    ctx.lineTo(494, 706);
    ctx.lineTo(512, 656);
    ctx.lineTo(530, 706);
    ctx.lineTo(562, 672);
    ctx.lineTo(572, 744);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function createRadialSegmentTexture(seg: WheelSegment): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 1024);

    // Sutil resplandor radial para resaltar contraste
    const rad = ctx.createRadialGradient(512, 490, 40, 512, 490, 460);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.fillStyle = seg.textColor;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;

    ctx.font = '900 185px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.topText, 512, 325);

    ctx.font = '800 96px system-ui, -apple-system, sans-serif';
    ctx.fillText(seg.bottomText, 512, 510);

    drawSegmentIcon(ctx, seg.icon, seg.textColor);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
  onSpinTick: (remainingSec: number, progress: number) => void;
  onSwipeStart: (omega: number, dir: 1 | -1) => void;
  onSpinFinish: (winIdx: number) => void;
}

function WheelScene({
  spinCommand,
  spinning,
  winnerIndex,
  hasSpunToday,
  onSpinTick,
  onSwipeStart,
  onSpinFinish,
}: WheelSceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const { camera } = useThree();
  const wheelGroupRef = useRef<THREE.Group>(null);
  const pointerGroupRef = useRef<THREE.Group>(null);
  const winLightRef = useRef<THREE.PointLight>(null);
  const ledRefs = useRef<Array<THREE.Mesh | null>>([]);

  // Física real de velocidad angular, inercia, pines y resorte del puntero
  const wheelAngleRef = useRef(0);
  const omegaRef = useRef(0);
  const initialOmegaRef = useRef(18);
  const spinDirRef = useRef<1 | -1>(-1);
  const isSpinningRef = useRef(false);
  const lastPinIndexRef = useRef<number>(0);
  const pointerAngleRef = useRef<number>(0);
  const pointerVelRef = useRef<number>(0);
  const lastHudEmitRef = useRef<number>(0);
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
    if (!spinCommand) return;
    omegaRef.current = spinCommand.omega;
    initialOmegaRef.current = Math.max(1, spinCommand.omega);
    spinDirRef.current = spinCommand.dir;
    isSpinningRef.current = true;
    lastPinIndexRef.current = Math.floor(
      (wheelAngleRef.current + SEGMENT_ANGLE * 0.5) / SEGMENT_ANGLE
    );
  }, [spinCommand]);

  // Geometrías esculpidas sin desplazamiento radial artificial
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

  // Mapas PBR compartidos de alta relojería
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
    () => SEGMENTS.map((seg) => createRadialSegmentTexture(seg)),
    []
  );
  const centerTexture = useMemo(
    () =>
      createLabelTexture('WECOM', {
        color: '#E5C675',
        fontSize: 132,
        width: 512,
        height: 256,
      }),
    []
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
    soundFx.playTick();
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
      if (omega < 0.45 && Math.min(modPin, SEGMENT_ANGLE - modPin) < 0.08) {
        wheelAngleRef.current += spinDirRef.current * dt * 0.7;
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
        const twoPi = Math.PI * 2;
        const normAngle = (((-wheelAngleRef.current) % twoPi) + twoPi) % twoPi;
        const winIdx = Math.round(normAngle / SEGMENT_ANGLE) % SEGMENT_COUNT;
        onSpinFinish(winIdx);
      }
    } else if (winnerIndex === null && !reducedMotion && !dragRef.current) {
      wheelAngleRef.current += dt * 0.16;
      wheel.rotation.z = wheelAngleRef.current;
    } else {
      wheel.rotation.z = wheelAngleRef.current;
    }

    // Resorte amortiguado del puntero relojero
    const springForce = -180 * pointerAngleRef.current - 16 * pointerVelRef.current;
    pointerVelRef.current += springForce * dt;
    pointerAngleRef.current = Math.max(
      -0.65,
      Math.min(0.65, pointerAngleRef.current + pointerVelRef.current * dt)
    );
    if (pointerGroupRef.current) {
      pointerGroupRef.current.rotation.z = pointerAngleRef.current;
    }

    // 24 bombillas LED cálidas en persecución lumínica proporcional a omega
    const activeOmega = isSpinningRef.current ? omegaRef.current : 0.4;
    const chaseSpeed = isSpinningRef.current ? 5 + activeOmega * 1.8 : 2.6;
    const activeLed = Math.floor(state.clock.elapsedTime * chaseSpeed) % 24;
    const winFlash =
      winnerIndex !== null && !spinning
        ? Math.sin(state.clock.elapsedTime * 11) > 0
          ? 2.8
          : 0.45
        : null;

    for (let i = 0; i < 24; i++) {
      const mesh = ledRefs.current[i];
      if (!mesh) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (winFlash !== null) {
        mat.emissiveIntensity = i % 2 === 0 ? winFlash : 3.2 - winFlash;
      } else {
        const isLit = i === activeLed || (i + 12) % 24 === activeLed;
        mat.emissiveIntensity = isLit ? 2.3 : 0.25;
      }
    }

    // Foco sobre ganador + zoom sutil sin recortar pedestal
    if (winLightRef.current) {
      winLightRef.current.intensity = THREE.MathUtils.lerp(
        winLightRef.current.intensity,
        winnerIndex !== null && !spinning ? 3.2 : 0,
        dt * 6
      );
    }

    const isSlowing = isSpinningRef.current && omegaRef.current < 3.5;
    const targetZ =
      winnerIndex !== null && !spinning ? 5.05 : isSlowing ? 5.25 : 5.5;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, dt * 3.2);
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (isSpinningRef.current || hasSpunToday || spinning) return;
    e.stopPropagation();
    dragRef.current = {
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
      totalDx: 0,
    };
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!dragRef.current || isSpinningRef.current || hasSpunToday || spinning) return;
    const now = performance.now();
    const dtMs = Math.max(8, now - dragRef.current.lastTime);
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastTime = now;
    dragRef.current.totalDx += dx;

    // Gira ligeramente bajo el dedo y calcula velocidad tangencial
    const deltaRad = -dx * 0.008;
    wheelAngleRef.current += deltaRad;
    dragRef.current.velocity = (deltaRad / dtMs) * 1000;
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    const { velocity, totalDx } = dragRef.current;
    dragRef.current = null;
    if (isSpinningRef.current || hasSpunToday || spinning) return;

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
      <StudioLighting contactShadowY={-1.66} contactShadowScale={6.5} />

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
          onPointerLeave={handlePointerUp}
        >
          {/* Aro escalonado en latón cepillado */}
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
          {/* Respaldo de madera oscura satinada */}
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

          {/* 24 bombillas LED cálidas con cúpula translúcida */}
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

          {/* 8 gajos satinados PBR + tipografía radial derecha + separadores + pines */}
          {SEGMENTS.map((seg, idx) => {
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
                  <mesh position={[0.8, 0, 0.095]} rotation={[0, 0, -Math.PI / 2]}>
                    <planeGeometry args={[0.5, 0.5]} />
                    <meshBasicMaterial map={segmentTextures[idx]} transparent />
                  </mesh>
                </group>

                {/* Varilla divisoria dorada */}
                <mesh
                  position={[
                    Math.cos(pinAngle) * 0.8,
                    Math.sin(pinAngle) * 0.8,
                    0.095,
                  ]}
                  rotation={[0, 0, pinAngle + Math.PI / 2]}
                  castShadow
                >
                  <cylinderGeometry args={[0.011, 0.011, 0.9, 10]} />
                  <meshStandardMaterial
                    map={pbr.brass.map}
                    normalMap={pbr.brass.normalMap}
                    roughnessMap={pbr.brass.roughnessMap}
                    metalness={0.88}
                    roughness={1}
                  />
                </mesh>

                {/* 8 pines cilíndricos cromados */}
                <mesh
                  position={[
                    Math.cos(pinAngle) * 1.24,
                    Math.sin(pinAngle) * 1.24,
                    0.125,
                  ]}
                  rotation={[Math.PI / 2, 0, 0]}
                  castShadow
                >
                  <cylinderGeometry args={[0.025, 0.025, 0.12, 14]} />
                  <meshStandardMaterial color="#F1EDE4" metalness={0.95} roughness={0.08} />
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
          {/* Índices de esfera relojera */}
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
          {/* Cúpula de cristal física */}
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
}

export function SpinWheel3D({
  hasSpunToday,
  lastWheelPrize,
  onCompleteSpin,
  onApplyCoupon,
}: SpinWheel3DProps) {
  const [spinning, setSpinning] = useState(false);
  const [spinCommand, setSpinCommand] = useState<SpinImpulseCommand | null>(null);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [wonSegment, setWonSegment] = useState<WheelSegment | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [progress, setProgress] = useState(0);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight);
  const commandIdRef = useRef(1);

  useEffect(() => {
    if (!hasSpunToday) return;
    const id = window.setInterval(() => {
      setCountdown(getTimeUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasSpunToday]);

  const launchSpin = useCallback(
    (omega: number, dir: 1 | -1) => {
      if (spinning || hasSpunToday) return;
      setWinnerIndex(null);
      setWonSegment(null);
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
    [spinning, hasSpunToday]
  );

  const handleSpinFinish = useCallback(
    (winIdx: number) => {
      setSpinning(false);
      setRemainingSec(0);
      setProgress(1);
      setWinnerIndex(winIdx);
      const seg = SEGMENTS[winIdx] ?? SEGMENTS[0];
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

  return (
    <div className="space-y-4">
      <Scene3DContainer
        customLighting
        cameraPosition={[0, 0.95, 5.5]}
        fov={36}
        overlay={
          <>
            {spinning && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 w-[236px] bg-[#F5F1E8]/88 text-[#1A1816] px-3.5 py-2 rounded-full border border-[#1A1816]/12 shadow-sm backdrop-blur-md">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span>
                    {remainingSec > 0.15
                      ? `Deteniendo en ~${remainingSec.toFixed(1)}s`
                      : '¡Frenando!'}
                  </span>
                  <span className="text-[#C84B28] font-bold">
                    {Math.round(progress * 100)}%
                  </span>
                </div>
                <div className="mt-1.5 h-px w-full bg-[#1A1816]/12 overflow-hidden">
                  <div
                    className="h-full bg-[#C84B28] transition-[width] duration-75"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {!spinning && !hasSpunToday && !wonSegment && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-white/88 border border-[#1A1816]/15 text-[11px] text-[#57534E] pointer-events-none whitespace-nowrap">
                Arrastra y lanza la ruleta o pulsa Girar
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
          onSpinTick={(rem, prog) => {
            setRemainingSec(rem);
            setProgress(prog);
          }}
          onSwipeStart={(omega, dir) => launchSpin(omega, dir)}
          onSpinFinish={handleSpinFinish}
        />
      </Scene3DContainer>

      {wonSegment ? (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFFDF7] to-[#F9F2DF] border border-[#C49A45]/50 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[#C49A45]/20 text-[#9A7422] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1A1816]">{wonSegment.title}</p>
              <p className="text-xs text-[#57534E]">{wonSegment.description}</p>
            </div>
          </div>
          {wonSegment.couponCode && (
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => onApplyCoupon(wonSegment.couponCode!)}
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              Aplicar en mi bolsa ahora
            </ActionButton>
          )}
        </div>
      ) : hasSpunToday ? (
        <div className="p-4 rounded-2xl bg-white border border-[#1A1816]/15 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#1A1816]">
              Ya usaste tu giro gratuito de hoy
            </p>
            <p className="text-[11px] text-[#57534E]">
              Último premio: {lastWheelPrize ?? 'Registrado en Mis Premios'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECE6DA] font-mono text-xs font-bold text-[#1A1816] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>{countdown}</span>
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
    </div>
  );
}
