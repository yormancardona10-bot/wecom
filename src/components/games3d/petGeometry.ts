import * as THREE from 'three';

export interface TaperedLimbOptions {
  aspectFn?: (t: number) => [number, number];
  colorFn?: (t: number, angle: number) => THREE.Color;
  capStart?: boolean;
  capEnd?: boolean;
  startBulge?: number;
  endBulge?: number;
}

function sampleCatmullRadius(radii: number[], t: number): number {
  if (radii.length === 0) return 0.05;
  if (radii.length === 1) return Math.max(0.0008, radii[0]);
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const scaled = clamped * (radii.length - 1);
  const i1 = Math.floor(scaled);
  const i0 = Math.max(0, i1 - 1);
  const i2 = Math.min(radii.length - 1, i1 + 1);
  const i3 = Math.min(radii.length - 1, i1 + 2);
  const u = scaled - i1;

  // Interpolación cúbica Catmull-Rom para transiciones anatómicas continuas
  const r0 = radii[i0];
  const r1 = radii[i1];
  const r2 = radii[i2];
  const r3 = radii[i3];

  const u2 = u * u;
  const u3 = u2 * u;
  const val =
    0.5 *
    (2 * r1 +
      (-r0 + r2) * u +
      (2 * r0 - 5 * r1 + 4 * r2 - r3) * u2 +
      (-r0 + 3 * r1 - 3 * r2 + r3) * u3);

  const minBound = Math.min(r1, r2) * 0.72;
  const maxBound = Math.max(r1, r2) * 1.18;
  return Math.max(0.0006, THREE.MathUtils.clamp(val, minBound, maxBound));
}

/**
 * Construye una malla tubular orgánica a lo largo de una curva CatmullRomCurve3
 * con radio variable por sección anatómica, óvalo transversal opcional y tapas suaves.
 */
export function createTaperedLimb(
  points: THREE.Vector3[],
  radii: number[],
  radialSegments = 20,
  tubularSegments = 28,
  options: TaperedLimbOptions = {}
): THREE.BufferGeometry {
  const {
    aspectFn,
    colorFn,
    capStart = true,
    capEnd = true,
    startBulge = 0.45,
    endBulge = 0.45,
  } = options;

  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const stride = radialSegments + 1;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const p = new THREE.Vector3();
  const normalVec = new THREE.Vector3();
  const vertexVec = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = sampleCatmullRadius(radii, t);
    const [ax, ay] = aspectFn ? aspectFn(t) : [1, 1];

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);

      normalVec
        .set(0, 0, 0)
        .addScaledVector(N, cos * ax)
        .addScaledVector(B, sin * ay);
      vertexVec.copy(p).addScaledVector(normalVec, radius);
      normalVec.normalize();

      positions.push(vertexVec.x, vertexVec.y, vertexVec.z);
      normals.push(normalVec.x, normalVec.y, normalVec.z);
      uvs.push(u, t);

      if (colorFn) {
        const c = colorFn(t, theta);
        colors.push(c.r, c.g, c.b);
      }
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = stride * i + j;
      const b = stride * (i + 1) + j;
      const c = stride * (i + 1) + (j + 1);
      const d = stride * i + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (capStart) {
    const startCenter = curve.getPointAt(0);
    const startTangent = frames.tangents[0];
    const r0 = sampleCatmullRadius(radii, 0);
    const polePos = startCenter.clone().addScaledVector(startTangent, -r0 * startBulge);
    const centerIdx = positions.length / 3;
    positions.push(polePos.x, polePos.y, polePos.z);
    normals.push(-startTangent.x, -startTangent.y, -startTangent.z);
    uvs.push(0.5, 0);
    if (colorFn) {
      const c = colorFn(0, 0);
      colors.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, j, j + 1);
    }
  }

  if (capEnd) {
    const endCenter = curve.getPointAt(1);
    const endTangent = frames.tangents[tubularSegments];
    const r1 = sampleCatmullRadius(radii, 1);
    const polePos = endCenter.clone().addScaledVector(endTangent, r1 * endBulge);
    const centerIdx = positions.length / 3;
    positions.push(polePos.x, polePos.y, polePos.z);
    normals.push(endTangent.x, endTangent.y, endTangent.z);
    uvs.push(0.5, 1);
    if (colorFn) {
      const c = colorFn(1, 0);
      colors.push(c.r, c.g, c.b);
    }
    const rowStart = stride * tubularSegments;
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, rowStart + j + 1, rowStart + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colorFn) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (geo.index && geo.attributes.uv && geo.attributes.normal) {
    geo.computeTangents();
  }
  return geo;
}

/**
 * Crea un volumen orgánico basado en LatheGeometry de 48 segmentos con deformación
 * asimétrica opcional (cráneos, mejillas, pechos y ancas esculpidas).
 */
export function createSculptedLathe(
  profile: Array<[number, number]>,
  radialSegments = 48,
  deformVertex?: (pos: THREE.Vector3, u: number, v: number) => void,
  colorFn?: (pos: THREE.Vector3, u: number, v: number) => THREE.Color
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
  const tmp = new THREE.Vector3();

  if (deformVertex || colorFn) {
    const colors = colorFn ? new Float32Array(posAttr.count * 3) : null;
    for (let i = 0; i < posAttr.count; i++) {
      tmp.fromBufferAttribute(posAttr, i);
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      if (deformVertex) {
        deformVertex(tmp, u, v);
        posAttr.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      if (colorFn && colors) {
        const c = colorFn(tmp, u, v);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
    }
    posAttr.needsUpdate = true;
    if (colors) {
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
  }

  geo.computeVertexNormals();
  if (geo.index && geo.attributes.uv && geo.attributes.normal) {
    geo.computeTangents();
  }
  return geo;
}

export interface OrganicEarOptions {
  length: number;
  width: number;
  thickness: number;
  curveBack?: number;
  cupDepth?: number;
  tipSharpness?: number;
  droop?: number;
}

export interface OrganicEarPair {
  outer: THREE.BufferGeometry;
  inner: THREE.BufferGeometry;
}

/**
 * Esculpe una oreja orgánica cóncava con capa externa peluda e interior anatómico.
 */
export function createOrganicEar(opts: OrganicEarOptions): OrganicEarPair {
  const {
    length,
    width,
    thickness,
    curveBack = 0.02,
    cupDepth = 0.018,
    tipSharpness = 0.25,
    droop = 0,
  } = opts;

  const buildShell = (isInner: boolean): THREE.BufferGeometry => {
    const rows = 14;
    const cols = 12;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= rows; i++) {
      const v = i / rows;
      // Perfil foliar anatómico de la oreja
      const profileW =
        Math.sin(Math.pow(v, 0.72) * Math.PI) *
        (1 - Math.pow(v, 2.4) * tipSharpness);
      const spanW = width * Math.max(0.06, profileW) * (isInner ? 0.74 : 1.0);
      const y = (droop !== 0 ? -v * length : v * length);
      const zCurve =
        -Math.sin(v * Math.PI) * curveBack +
        (droop !== 0 ? Math.sin(v * Math.PI) * droop : 0);

      for (let j = 0; j <= cols; j++) {
        const u = j / cols;
        const s = u * 2 - 1; // [-1..1]
        const x = s * spanW * 0.5;
        const edgeFade = Math.max(0, 1 - s * s);
        const bowl = cupDepth * Math.sin(v * Math.PI) * edgeFade;
        const z = isInner
          ? -bowl + thickness * 0.35
          : -bowl - thickness * 0.45 * edgeFade;

        positions.push(x, y, z + zCurve);
        uvs.push(u, v);
      }
    }

    const stride = cols + 1;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        if (isInner) {
          indices.push(a, d, b);
          indices.push(b, d, c);
        } else {
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    if (geo.index && geo.attributes.uv && geo.attributes.normal) {
      geo.computeTangents();
    }
    return geo;
  };

  return {
    outer: buildShell(false),
    inner: buildShell(true),
  };
}

/**
 * Esculpe un casco equino realista con pared inclinada en pinzas y banda coronaria.
 */
export function createEquineHoofGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.056, 0.0],
      [0.054, 0.015],
      [0.046, 0.052],
      [0.042, 0.068],
      [0.0, 0.072],
    ],
    32,
    (pos) => {
      // Inclina ligeramente hacia adelante la pinza del casco y estrecha los talones
      const yRatio = THREE.MathUtils.clamp(pos.y / 0.072, 0, 1);
      if (pos.z > 0) {
        pos.z *= 1.16 - yRatio * 0.14;
      } else {
        pos.z *= 0.88;
      }
      pos.z += (1 - yRatio) * 0.012;
      pos.x *= 0.94;
    }
  );
}

/**
 * Crea una brizna de césped orgánica curvada y afilada para InstancedMesh.
 */
export function createGrassBladeGeometry(): THREE.BufferGeometry {
  const segs = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const halfW = 0.014 * (1 - t * 0.92);
    const y = t * 0.23;
    const bendZ = t * t * 0.045;
    positions.push(-halfW, y, bendZ);
    positions.push(halfW, y, bendZ);
    uvs.push(0, t);
    uvs.push(1, t);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crea una piedra natural de río erosionada sin facetas poligonales bruscas.
 */
export function createSculptedStoneGeometry(
  seed: number,
  radius: number
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 22, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = Math.sin(v.x * 19 + seed) * Math.cos(v.z * 17 - seed);
    const n2 = Math.sin(v.y * 23 + seed * 1.7) * 0.5;
    const factor = 1 + n1 * 0.12 + n2 * 0.08;
    v.multiplyScalar(factor);
    v.y *= 0.68;
    if (v.y < -radius * 0.35) v.y = -radius * 0.35;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.015);
  shape.bezierCurveTo(0, 0.035, -0.035, 0.035, -0.035, 0.01);
  shape.bezierCurveTo(-0.035, -0.015, 0, -0.03, 0, -0.045);
  shape.bezierCurveTo(0, -0.03, 0.035, -0.015, 0.035, 0.01);
  shape.bezierCurveTo(0.035, 0.035, 0, 0.035, 0, 0.015);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}
