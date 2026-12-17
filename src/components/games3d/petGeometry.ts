import * as THREE from 'three';

export interface TaperedLimbOptions {
  aspectFn?: (t: number) => [number, number];
  colorFn?: (t: number, angle: number, pos: THREE.Vector3) => THREE.Color;
  deformVertex?: (pos: THREE.Vector3, t: number, angle: number) => void;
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
    deformVertex,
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
      if (deformVertex) {
        deformVertex(vertexVec, t, theta);
      }
      normalVec.normalize();

      positions.push(vertexVec.x, vertexVec.y, vertexVec.z);
      normals.push(normalVec.x, normalVec.y, normalVec.z);
      uvs.push(u, t);

      if (colorFn) {
        const c = colorFn(t, theta, vertexVec);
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
      const c = colorFn(0, 0, polePos);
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
      const c = colorFn(1, 0, polePos);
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
  colorFn?: (v: number, s: number) => THREE.Color;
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
    colorFn,
  } = opts;

  const buildShell = (isInner: boolean): THREE.BufferGeometry => {
    const rows = 14;
    const cols = 12;
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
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
        if (colorFn) {
          const c = colorFn(v, s);
          colors.push(c.r, c.g, c.b);
        }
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
    if (colorFn) {
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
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
      [0.048, 0.0],
      [0.047, 0.011],
      [0.041, 0.038],
      [0.035, 0.056],
      [0.037, 0.063],
      [0.030, 0.067],
      [0.0, 0.069],
    ],
    36,
    (pos) => {
      // Inclina hacia adelante la pinza del casco y estrecha los talones anatómicos
      const yRatio = THREE.MathUtils.clamp(pos.y / 0.069, 0, 1);
      if (pos.z > 0) {
        pos.z *= 1.22 - yRatio * 0.16;
      } else {
        pos.z *= 0.82;
      }
      pos.z += (1 - yRatio) * 0.012;
      pos.x *= 0.90;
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

/**
 * Construye una cinta tubular orgánica sin torsión Frenet (aspecto ancho y aplanado
 * con punta afilada) para mechones abundantes de crin, flequillo y cola equina.
 */
export function createManeRibbonGeometry(
  points: THREE.Vector3[],
  widths: number[],
  thicknesses: number[],
  tubularSegments = 20,
  outwardHint = new THREE.Vector3(-1, 0.15, 0.2)
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const radialSegments = 10;
  const stride = radialSegments + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const across = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const v = new THREE.Vector3();
  const hint = outwardHint.clone().normalize();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan).normalize();

    across.crossVectors(hint, tan);
    if (across.lengthSq() < 1e-5) {
      across.set(0, 0, 1).cross(tan);
    }
    across.normalize();
    normal.crossVectors(tan, across).normalize();

    const halfW = sampleCatmullRadius(widths, t);
    const halfT = sampleCatmullRadius(thicknesses, t);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      v.copy(pt)
        .addScaledVector(across, cos * halfW)
        .addScaledVector(normal, sin * halfT);

      positions.push(v.x, v.y, v.z);
      uvs.push(u, t);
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

  // Tapa inicial suave
  const p0 = curve.getPointAt(0);
  const t0 = curve.getTangentAt(0).normalize();
  const r0 = sampleCatmullRadius(thicknesses, 0);
  const startCapIdx = positions.length / 3;
  positions.push(p0.x - t0.x * r0 * 0.4, p0.y - t0.y * r0 * 0.4, p0.z - t0.z * r0 * 0.4);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(startCapIdx, j, j + 1);
  }

  // Punta afilada en el extremo
  const p1 = curve.getPointAt(1);
  const t1 = curve.getTangentAt(1).normalize();
  const w1 = sampleCatmullRadius(widths, 1);
  const endCapIdx = positions.length / 3;
  positions.push(
    p1.x + t1.x * Math.max(0.012, w1 * 1.4),
    p1.y + t1.y * Math.max(0.012, w1 * 1.4),
    p1.z + t1.z * Math.max(0.012, w1 * 1.4)
  );
  uvs.push(0.5, 1);
  const rowStart = stride * tubularSegments;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(endCapIdx, rowStart + j + 1, rowStart + j);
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
}

/**
 * Construye el arco dorado editorial mediante TubeGeometry cuyos extremos descienden
 * firmemente dentro del montículo de tierra (y = -0.18) sin flotar.
 */
export function createGoldenArchGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-1.08, -0.18, -0.78),
      new THREE.Vector3(-1.08, 0.22, -0.78),
      new THREE.Vector3(-0.92, 0.86, -0.78),
      new THREE.Vector3(-0.48, 1.32, -0.78),
      new THREE.Vector3(0.0, 1.46, -0.78),
      new THREE.Vector3(0.48, 1.32, -0.78),
      new THREE.Vector3(0.92, 0.86, -0.78),
      new THREE.Vector3(1.08, 0.22, -0.78),
      new THREE.Vector3(1.08, -0.18, -0.78),
    ],
    false,
    'centripetal',
    0.5
  );
  return new THREE.TubeGeometry(curve, 80, 0.018, 14, false);
}

/**
 * Genera el cuerpo equino completo (grupa -> lomo -> cruz -> pecho -> cuello -> cabeza -> hocico)
 * como UNA SOLA MALLA CONTINUA lofted (CatmullRomCurve3 con anillos elípticos de 32 vértices),
 * eliminando por completo cualquier corte, hendidura o esquina cuadrada.
 */
export function createContinuousEquineBodyGeometry(): THREE.BufferGeometry {
  const points = [
    new THREE.Vector3(0, -0.42, -0.16), // 0: grupa posterior baja
    new THREE.Vector3(0, -0.32, -0.22), // 1: anca / muslo superior
    new THREE.Vector3(0, -0.14, -0.18), // 2: grupa alta / inicio del lomo
    new THREE.Vector3(0, 0.04, -0.08),  // 3: centro del lomo (silla)
    new THREE.Vector3(0, 0.22, 0.04),   // 4: cruz marcada
    new THREE.Vector3(0, 0.38, 0.16),   // 5: base del cuello / pecho superior
    new THREE.Vector3(0, 0.55, 0.28),   // 6: mitad del cuello arqueado
    new THREE.Vector3(0, 0.72, 0.42),   // 7: nuca / unión con la cabeza
    new THREE.Vector3(0, 0.84, 0.52),   // 8: cráneo / frente
    new THREE.Vector3(0, 0.88, 0.62),   // 9: puente nasal superior
    new THREE.Vector3(0, 0.82, 0.74),   // 10: hocico medio
    new THREE.Vector3(0, 0.76, 0.82),   // 11: punta del hocico (ollares)
  ];

  const radii = [
    0.16, // grupa
    0.18, // anca
    0.17, // lomo
    0.15, // silla
    0.18, // cruz / costillar
    0.20, // pecho
    0.13, // cuello bajo
    0.10, // cuello alto
    0.09, // cráneo
    0.07, // puente nasal
    0.055,// hocico
    0.048,// punta hocico
  ];

  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const tubularSegments = 56;
  const radialSegments = 32;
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
  const tmpColor = new THREE.Color();
  const coatNeutral = new THREE.Color('#FFFFFF');
  const coatHighlight = new THREE.Color('#FFF7EA');
  const muzzleCharcoal = new THREE.Color('#343232');

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = sampleCatmullRadius(radii, t);

    // Relación de aspecto anatómica (cuerpo comprimido lateralmente, cabeza y hocico refinados)
    let ax = 0.82;
    let ay = 1.18;
    if (t > 0.55) {
      ax = 0.72;
      ay = 1.05;
    } else if (t < 0.35) {
      ax = 0.88;
      ay = 1.12;
    }

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);

      normalVec
        .set(0, 0, 0)
        .addScaledVector(N, cos * ax)
        .addScaledVector(B, sin * ay);
      vertexVec.copy(p).addScaledVector(normalVec, r);

      // Deformaciones anatómicas finas para mallas orgánicas sin esquinas
      if (t > 0.55 && t < 0.85) {
        // Cuencas oculares y arcos superciliares suaves
        const absX = Math.abs(vertexVec.x);
        if (absX > 0.02 && Math.abs(vertexVec.z - 0.50) < 0.06) {
          const sgn = Math.sign(vertexVec.x);
          vertexVec.x -= sgn * 0.014;
          vertexVec.y += 0.008;
        }
      }

      // Quijada continua redondeada
      if (t > 0.45 && t < 0.72 && vertexVec.y < p.y - 0.02) {
        vertexVec.x *= 1.12;
      }

      normalVec.normalize();
      positions.push(vertexVec.x, vertexVec.y, vertexVec.z);
      normals.push(normalVec.x, normalVec.y, normalVec.z);
      uvs.push(u, t);

      // Color e iluminación por vértices
      const darkMuzzle = THREE.MathUtils.smoothstep(t, 0.75, 1.0);
      const dorsalHighlight = t > 0.3 && t < 0.7 && cos < -0.4 ? 0.35 : 0;
      const c = tmpColor
        .copy(coatNeutral)
        .lerp(coatHighlight, dorsalHighlight)
        .lerp(muzzleCharcoal, darkMuzzle);
      colors.push(c.r, c.g, c.b);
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

  // Tapa trasera suave (grupa)
  const p0 = curve.getPointAt(0);
  const t0 = curve.getTangentAt(0);
  const r0 = sampleCatmullRadius(radii, 0);
  const startPole = p0.clone().addScaledVector(t0, -r0 * 0.5);
  const startIdx = positions.length / 3;
  positions.push(startPole.x, startPole.y, startPole.z);
  normals.push(-t0.x, -t0.y, -t0.z);
  uvs.push(0.5, 0);
  colors.push(0.8, 0.54, 0.29);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(startIdx, j, j + 1);
  }

  // Tapa delantera suave (hocico)
  const p1 = curve.getPointAt(1);
  const t1 = curve.getTangentAt(1);
  const r1 = sampleCatmullRadius(radii, 1);
  const endPole = p1.clone().addScaledVector(t1, r1 * 0.5);
  const endIdx = positions.length / 3;
  positions.push(endPole.x, endPole.y, endPole.z);
  normals.push(t1.x, t1.y, t1.z);
  uvs.push(0.5, 1);
  colors.push(0.2, 0.18, 0.17);
  const rowStart = stride * tubularSegments;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(endIdx, rowStart + j + 1, rowStart + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (geo.index && geo.attributes.uv && geo.attributes.normal) {
    geo.computeTangents();
  }
  return geo;
}

/**
 * Construye una pata equina continua con extremo superior redondeado (semiesfera)
 * que queda 100% envuelto dentro del torso sin bordes salidos.
 */
export function createEmbeddedEquineLegGeometry(isFront: boolean): THREE.BufferGeometry {
  const points = isFront
    ? [
        new THREE.Vector3(0, 0.58, 0.0),   // inicio redondeado dentro del pecho
        new THREE.Vector3(0, 0.44, 0.015), // codo
        new THREE.Vector3(0, 0.31, 0.02),  // rodilla / carpo
        new THREE.Vector3(0, 0.18, 0.012), // caña
        new THREE.Vector3(0, 0.10, 0.008), // menudillo
        new THREE.Vector3(0, 0.04, 0.022), // cuartilla hacia el casco
      ]
    : [
        new THREE.Vector3(0, 0.62, 0.0),    // inicio redondeado dentro de la grupa/cadera
        new THREE.Vector3(0, 0.46, 0.035),  // muslo / babilla
        new THREE.Vector3(0, 0.30, -0.042), // corvejón
        new THREE.Vector3(0, 0.17, -0.012), // caña trasera
        new THREE.Vector3(0, 0.10, 0.004),  // menudillo
        new THREE.Vector3(0, 0.04, 0.02),   // cuartilla
      ];

  const radii = isFront
    ? [0.088, 0.068, 0.052, 0.032, 0.038, 0.032]
    : [0.112, 0.086, 0.058, 0.034, 0.038, 0.032];

  return createTaperedLimb(points, radii, 24, 32, {
    aspectFn: () => [0.88, 1.05],
    capStart: true,
    capEnd: false,
    startBulge: 0.95, // semiesfera suave superior
  });
}

// ============================================================================
// ANCLAJE DE OJOS FRONTALES Y PLATO CON COMIDA ELEVADA POR ESPECIE
// ============================================================================

export type PetSpeciesId = 'caballo' | 'gato' | 'perro' | 'conejo';

export interface PetEyeAnchor {
  species: PetSpeciesId;
  offsetX: number;
  offsetY: number;
  /** Coordenada Z de la superficie frontal del cráneo a la altura del ojo */
  headRadiusZ: number;
  eyeRadius: number;
  /** Ángulo lateral suave (radianes) manteniendo visión frontal nítida */
  yawAngle: number;
  tiltZ: number;
  lidColor: string;
  lidScale: number;
  irisHex: string;
  browHex: string;
  cheekHex: string;
  showEyelashes: boolean;
}

export const PET_EYE_ANCHORS: Record<PetSpeciesId, PetEyeAnchor> = {
  caballo: {
    species: 'caballo',
    offsetX: 0.044,
    offsetY: 0.025,
    headRadiusZ: 0.082,
    eyeRadius: 0.021,
    yawAngle: 0.34,
    tiltZ: -0.04,
    lidColor: '#CC8B49',
    lidScale: 1.06,
    irisHex: '#5B3116',
    browHex: '#8E5324',
    cheekHex: '#DDA26A',
    showEyelashes: true,
  },
  gato: {
    species: 'gato',
    offsetX: 0.068,
    offsetY: 0.024,
    headRadiusZ: 0.162,
    eyeRadius: 0.031,
    yawAngle: 0.12,
    tiltZ: -0.06,
    lidColor: '#E5C49F',
    lidScale: 1.08,
    irisHex: '#589C43',
    browHex: '#9C6A3F',
    cheekHex: '#F3B4AF',
    showEyelashes: true,
  },
  perro: {
    species: 'perro',
    offsetX: 0.068,
    offsetY: 0.036,
    headRadiusZ: 0.182,
    eyeRadius: 0.030,
    yawAngle: 0.10,
    tiltZ: 0.0,
    lidColor: '#D5AA6B',
    lidScale: 1.08,
    irisHex: '#5C3216',
    browHex: '#9A682B',
    cheekHex: '#E9AA9E',
    showEyelashes: false,
  },
  conejo: {
    species: 'conejo',
    offsetX: 0.072,
    offsetY: 0.028,
    headRadiusZ: 0.178,
    eyeRadius: 0.029,
    yawAngle: 0.20,
    tiltZ: -0.02,
    lidColor: '#FBF7F0',
    lidScale: 1.08,
    irisHex: '#43271A',
    browHex: '#CEBFAC',
    cheekHex: '#F5B5BE',
    showEyelashes: true,
  },
};

export interface ComputedEyePairPlacement {
  left: { x: number; y: number; z: number; yaw: number; tiltZ: number };
  right: { x: number; y: number; z: number; yaw: number; tiltZ: number };
  forwardZ: number;
}

/**
 * Calcula la posición frontal garantizada de ambos ojos fuera del cráneo (z > 0),
 * evitando que queden enterrados en la malla o apuntando de perfil extremo.
 */
export function computeFrontEyePosition(anchor: PetEyeAnchor): ComputedEyePairPlacement {
  const forwardZ = anchor.headRadiusZ * 0.92 + anchor.eyeRadius * 0.24;
  return {
    left: {
      x: -anchor.offsetX,
      y: anchor.offsetY,
      z: forwardZ,
      yaw: -anchor.yawAngle,
      tiltZ: -anchor.tiltZ,
    },
    right: {
      x: anchor.offsetX,
      y: anchor.offsetY,
      z: forwardZ,
      yaw: anchor.yawAngle,
      tiltZ: anchor.tiltZ,
    },
    forwardZ,
  };
}

/** Piso interior del plato cerámico para asegurar comida visible sobre este nivel */
export const BOWL_INNER_FLOOR_Y = 0.08;
export const BOWL_RIM_TOP_Y = 0.142;

/**
 * Plato de cerámica con suelo interior elevado en Y = BOWL_INNER_FLOOR_Y (0.08)
 * y borde redondeado en Y = 0.142 para que toda porción de comida sobresalga nítida.
 */
export function createPetFoodBowlGeometry(): THREE.BufferGeometry {
  return createSculptedLathe(
    [
      [0.0, 0.0],
      [0.155, 0.0],
      [0.205, 0.048],
      [0.236, 0.132],
      [0.214, BOWL_RIM_TOP_Y],
      [0.188, 0.098],
      [0.135, BOWL_INNER_FLOOR_Y],
      [0.0, BOWL_INNER_FLOOR_Y],
    ],
    40
  );
}

export interface DietFoodPieceSpec {
  id: string;
  position: [number, number, number];
  radius: number;
  color: string;
  kind: 'hay' | 'apple' | 'kibble' | 'bone' | 'fish' | 'carrot' | 'leaf';
}

/**
 * Distribución de dieta 3D específica por especie con todos los alimentos
 * elevados estrictamente por encima de BOWL_INNER_FLOOR_Y (y >= 0.14).
 */
export function getSpeciesDietLayout(species: PetSpeciesId): DietFoodPieceSpec[] {
  const base = BOWL_INNER_FLOOR_Y;
  switch (species) {
    case 'caballo':
      return [
        { id: 'hay-bed', position: [0, base + 0.055, 0], radius: 0.125, color: '#D9B768', kind: 'hay' },
        { id: 'apple-main', position: [-0.032, base + 0.092, 0.015], radius: 0.058, color: '#C84B28', kind: 'apple' },
        { id: 'apple-amber', position: [0.058, base + 0.078, -0.014], radius: 0.046, color: '#DE702B', kind: 'apple' },
        { id: 'apple-leaf', position: [-0.018, base + 0.146, 0.015], radius: 0.02, color: '#4D7A3C', kind: 'leaf' },
        { id: 'oat-1', position: [0.04, base + 0.072, 0.058], radius: 0.022, color: '#C89E54', kind: 'hay' },
        { id: 'oat-2', position: [-0.072, base + 0.07, -0.038], radius: 0.02, color: '#C89E54', kind: 'hay' },
      ];
    case 'perro':
      return [
        { id: 'kibble-1', position: [-0.052, base + 0.062, 0.024], radius: 0.03, color: '#7D4926', kind: 'kibble' },
        { id: 'kibble-2', position: [0.048, base + 0.064, -0.026], radius: 0.03, color: '#8C542C', kind: 'kibble' },
        { id: 'kibble-3', position: [0.002, base + 0.078, 0.002], radius: 0.032, color: '#6E3F1E', kind: 'kibble' },
        { id: 'kibble-4', position: [-0.022, base + 0.064, -0.05], radius: 0.028, color: '#8C542C', kind: 'kibble' },
        { id: 'kibble-5', position: [0.042, base + 0.062, 0.048], radius: 0.028, color: '#7D4926', kind: 'kibble' },
        { id: 'bone-hero', position: [0, base + 0.105, 0.01], radius: 0.032, color: '#F6EFE2', kind: 'bone' },
      ];
    case 'gato':
      return [
        { id: 'salmon-fillet', position: [-0.014, base + 0.076, 0.008], radius: 0.065, color: '#EE7F5E', kind: 'fish' },
        { id: 'tuna-cut', position: [0.054, base + 0.074, -0.022], radius: 0.045, color: '#D95D48', kind: 'fish' },
        { id: 'herb-garnish', position: [-0.025, base + 0.108, 0.025], radius: 0.022, color: '#588B44', kind: 'leaf' },
      ];
    case 'conejo':
      return [
        { id: 'carrot-body', position: [0.01, base + 0.088, 0.012], radius: 0.046, color: '#E66924', kind: 'carrot' },
        { id: 'carrot-tops', position: [-0.062, base + 0.106, -0.018], radius: 0.034, color: '#4D7A3C', kind: 'leaf' },
        { id: 'clover-left', position: [-0.055, base + 0.068, 0.042], radius: 0.036, color: '#689F48', kind: 'leaf' },
        { id: 'clover-right', position: [0.062, base + 0.07, -0.034], radius: 0.034, color: '#5A8D3E', kind: 'leaf' },
      ];
  }
}

