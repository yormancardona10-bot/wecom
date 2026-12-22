import * as THREE from 'three';

export type PetTextureSpecies = 'caballo' | 'gato' | 'perro' | 'conejo';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  roughnessRange?: [number, number];
  dispose: () => void;
}

export interface MedallionTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Convierte un lienzo de alturas en escala de grises a un Normal Map en espacio
 * tangente mediante filtro Sobel 3×3 para simular relieve real del pelaje y tierra.
 */
function buildSobelNormalMapFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy = 8
): THREE.CanvasTexture {
  const size = heightCanvas.width;
  const hCtx = heightCanvas.getContext('2d');
  const outCanvas = document.createElement('canvas');
  outCanvas.width = size;
  outCanvas.height = size;
  const outCtx = outCanvas.getContext('2d');

  if (hCtx && outCtx) {
    const src = hCtx.getImageData(0, 0, size, size).data;
    const dstImg = outCtx.createImageData(size, size);
    const dst = dstImg.data;

    const sampleH = (x: number, y: number): number => {
      const wx = ((x % size) + size) % size;
      const wy = ((y % size) + size) % size;
      return src[(wy * size + wx) * 4] / 255;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const gx = tr + 2 * r + br - (tl + 2 * l + bl);
        const gy = bl + 2 * b + br - (tl + 2 * t + tr);

        let nx = -gx * strength;
        let ny = -gy * strength;
        let nz = 1.0;
        const inv = 1 / Math.hypot(nx, ny, nz);
        nx *= inv;
        ny *= inv;
        nz *= inv;

        const idx = (y * size + x) * 4;
        dst[idx] = clampByte((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(dstImg, 0, 0);
  }

  const normalMap = new THREE.CanvasTexture(outCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = anisotropy;
  normalMap.needsUpdate = true;
  return normalMap;
}

export interface FurTextureConfig {
  species: PetTextureSpecies;
  seed?: number;
}

const SPECIES_FUR_PALETTES: Record<
  PetTextureSpecies,
  {
    rootHex: string;
    midHex: string;
    tipHex: string;
    bellyHex: string;
    stripeHex: string;
    roughBase: number;
    strokeCount: number;
    strokeLen: [number, number];
    normalStrength: number;
  }
> = {
  caballo: {
    rootHex: '#D8CFC4',
    midHex: '#F3ECE2',
    tipHex: '#FFFFFF',
    bellyHex: '#ECE4D8',
    stripeHex: '#C6BBB0',
    roughBase: 224,
    strokeCount: 28000,
    strokeLen: [5, 11],
    normalStrength: 1.05,
  },
  gato: {
    rootHex: '#CFA378',
    midHex: '#E5C49F',
    tipHex: '#FBF7F0',
    bellyHex: '#FFFDF9',
    stripeHex: '#B88B5E',
    roughBase: 196,
    strokeCount: 16500,
    strokeLen: [10, 18],
    normalStrength: 1.8,
  },
  perro: {
    rootHex: '#C59555',
    midHex: '#DCAE70',
    tipHex: '#F0D4A8',
    bellyHex: '#F5E8D0',
    stripeHex: '#B88645',
    roughBase: 200,
    strokeCount: 17000,
    strokeLen: [12, 22],
    normalStrength: 1.9,
  },
  conejo: {
    rootHex: '#FAF7F2',
    midHex: '#FFFFFF',
    tipHex: '#FFFFFF',
    bellyHex: '#FFFFFF',
    stripeHex: '#F5EFE6',
    roughBase: 216,
    strokeCount: 17500,
    strokeLen: [8, 16],
    normalStrength: 1.2,
  },
};

/**
 * Genera proceduralmente mapas PBR 1024×1024 (map, normalMap Sobel y roughnessMap)
 * con miles de pinceladas direccionales de pelaje natural por especie.
 */
export function createFurTextures(
  speciesOrConfig: PetTextureSpecies | FurTextureConfig
): PBRTextureSet {
  const cfg: FurTextureConfig =
    typeof speciesOrConfig === 'string'
      ? { species: speciesOrConfig }
      : speciesOrConfig;

  const pal = SPECIES_FUR_PALETTES[cfg.species];
  const rand = createSeededRandom(
    cfg.seed ??
      (cfg.species === 'caballo'
        ? 2026
        : cfg.species === 'gato'
          ? 3037
          : cfg.species === 'perro'
            ? 1019
            : 4049)
  );

  const size = 1024;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && hCtx && rCtx) {
    // Subcapa cálida base con degradado sutil más claro hacia pecho/vientre
    const baseGrad = cCtx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0, pal.midHex);
    baseGrad.addColorStop(0.58, pal.midHex);
    baseGrad.addColorStop(1, pal.bellyHex);
    cCtx.fillStyle = baseGrad;
    cCtx.fillRect(0, 0, size, size);

    hCtx.fillStyle = '#7C7C7C';
    hCtx.fillRect(0, 0, size, size);

    const clampedBase = Math.max(184, Math.min(235, pal.roughBase));
    rCtx.fillStyle = `rgb(${clampedBase},${clampedBase},${clampedBase})`;
    rCtx.fillRect(0, 0, size, size);

    // Nubes tonales orgánicas sutiles y cálidas (sin manchas duras)
    if (cfg.species !== 'caballo' && cfg.species !== 'conejo') {
      for (let i = 0; i < 90; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const rad = 30 + rand() * 60;
        cCtx.fillStyle = rand() > 0.5 ? pal.midHex : pal.bellyHex;
        cCtx.globalAlpha = 0.04;
        cCtx.beginPath();
        cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        cCtx.fill();
      }
      cCtx.globalAlpha = 1.0;
    }

    // Patrón atigrado suave y cálido para Gato (sin franjas duras)
    if (cfg.species === 'gato') {
      cCtx.fillStyle = pal.stripeHex;
      for (let y = 40; y < size; y += 95) {
        const wave = Math.sin(y * 0.02) * 12;
        cCtx.globalAlpha = 0.08;
        cCtx.beginPath();
        cCtx.ellipse(size * 0.5 + wave, y, size * 0.44, 10, 0.04, 0, Math.PI * 2);
        cCtx.fill();
      }
      cCtx.globalAlpha = 1.0;
    }

    // Miles de pelos direccionales con raíz oscura -> punta más clara
    const [minLen, maxLen] = pal.strokeLen;
    for (let i = 0; i < pal.strokeCount; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = minLen + rand() * (maxLen - minLen);
      const flowAngle =
        Math.sin((x / size) * Math.PI * 4) * 0.12 +
        Math.cos((y / size) * Math.PI * 3) * 0.08;
      const dx = Math.sin(flowAngle) * len + (rand() - 0.5) * 3.5;
      const dy = Math.cos(flowAngle) * len;

      const isHorse = cfg.species === 'caballo';

      // Mitad raíz (más oscura)
      cCtx.strokeStyle = rand() > 0.28 ? pal.rootHex : pal.stripeHex;
      cCtx.globalAlpha = isHorse ? 0.14 + rand() * 0.1 : 0.2 + rand() * 0.15;
      cCtx.lineWidth = isHorse ? 0.55 + rand() * 0.45 : 1.0 + rand() * 1.1;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + dx * 0.52, y + dy * 0.52);
      cCtx.stroke();

      // Mitad punta (más luminosa)
      const isBelly = y / size > 0.65 && rand() > 0.4;
      cCtx.strokeStyle = isBelly ? pal.bellyHex : rand() > 0.35 ? pal.tipHex : pal.midHex;
      cCtx.globalAlpha = isHorse ? 0.16 + rand() * 0.12 : 0.22 + rand() * 0.18;
      cCtx.lineWidth = isHorse ? 0.45 + rand() * 0.4 : 0.85 + rand() * 0.85;
      cCtx.beginPath();
      cCtx.moveTo(x + dx * 0.45, y + dy * 0.45);
      cCtx.lineTo(x + dx, y + dy);
      cCtx.stroke();

      // Altura del pelo para filtro Sobel (trazo ultra fino en caballo)
      const hVal = clampByte(isHorse ? 120 + rand() * 48 : 110 + rand() * 125);
      hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.globalAlpha = isHorse ? 0.32 : 0.58;
      hCtx.lineWidth = isHorse ? 0.7 : 1.25;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x + dx, y + dy);
      hCtx.stroke();

      // Variación micro-rugosa mate-seda estricta en rango 0.72-0.92 (184..235)
      const rawRVal = isHorse
        ? pal.roughBase + (rand() - 0.5) * 26
        : pal.roughBase + (rand() - 0.5) * 44;
      const rVal = Math.max(184, Math.min(235, clampByte(rawRVal)));
      rCtx.strokeStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.globalAlpha = isHorse ? 0.36 : 0.45;
      rCtx.lineWidth = isHorse ? 0.8 : 1.3;
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x + dx, y + dy);
      rCtx.stroke();
    }
    cCtx.globalAlpha = 1.0;
    hCtx.globalAlpha = 1.0;
    rCtx.globalAlpha = 1.0;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(
    heightCanvas,
    pal.normalStrength,
    8
  );

  const bumpMap = new THREE.CanvasTexture(heightCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  return {
    map,
    normalMap,
    bumpMap,
    roughnessMap,
    roughnessRange: [0.72, 0.92],
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

const furTextureCache = new Map<PetTextureSpecies, PBRTextureSet>();
const eyeIrisTextureCache = new Map<PetTextureSpecies, THREE.CanvasTexture>();
const noseTextureCache = new Map<PetTextureSpecies, PBRTextureSet>();

export function getCachedFurTextures(species: PetTextureSpecies): PBRTextureSet {
  const existing = furTextureCache.get(species);
  if (existing) return existing;

  const built = createFurTextures(species);
  const rawDispose = built.dispose;
  const cached: PBRTextureSet = {
    ...built,
    dispose: () => {
      if (furTextureCache.get(species) === cached) {
        furTextureCache.delete(species);
      }
      rawDispose();
    },
  };
  furTextureCache.set(species, cached);
  return cached;
}

export function getCachedEyeIrisTexture(species: PetTextureSpecies): THREE.CanvasTexture {
  const existing = eyeIrisTextureCache.get(species);
  if (existing) return existing;
  const tex = createEyeIrisTexture(species);
  const rawDispose = tex.dispose.bind(tex);
  tex.dispose = () => {
    if (eyeIrisTextureCache.get(species) === tex) {
      eyeIrisTextureCache.delete(species);
    }
    rawDispose();
  };
  eyeIrisTextureCache.set(species, tex);
  return tex;
}

export function getCachedNoseTextures(species: PetTextureSpecies): PBRTextureSet {
  const existing = noseTextureCache.get(species);
  if (existing) return existing;
  const built = createNoseTextures(species);
  const rawDispose = built.dispose;
  const cached: PBRTextureSet = {
    ...built,
    dispose: () => {
      if (noseTextureCache.get(species) === cached) {
        noseTextureCache.delete(species);
      }
      rawDispose();
    },
  };
  noseTextureCache.set(species, cached);
  return cached;
}

export function disposeCachedPetTextures(species?: PetTextureSpecies): void {
  if (species) {
    furTextureCache.get(species)?.dispose();
    eyeIrisTextureCache.get(species)?.dispose();
    noseTextureCache.get(species)?.dispose();
    return;
  }
  for (const key of Array.from(furTextureCache.keys())) {
    furTextureCache.get(key)?.dispose();
  }
  for (const key of Array.from(eyeIrisTextureCache.keys())) {
    eyeIrisTextureCache.get(key)?.dispose();
  }
  for (const key of Array.from(noseTextureCache.keys())) {
    noseTextureCache.get(key)?.dispose();
  }
}

/**
 * Crea textura de ojo realista con esclerótica sutil, anillo limbal, fibras radiales
 * del iris y pupila anatómica específica por especie.
 */
export function createEyeIrisTexture(species: PetTextureSpecies): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(
    species === 'caballo' ? 501 : species === 'gato' ? 502 : species === 'perro' ? 503 : 504
  );

  if (ctx) {
    // Esclerótica ligeramente cálida
    ctx.fillStyle = '#EAE4D8';
    ctx.fillRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const irisR = size * 0.34;

    const palette =
      species === 'gato'
        ? { outer: '#3D7A3C', mid: '#6EB14D', inner: '#D5A946', limbal: '#1F3A1D' }
        : species === 'caballo'
          ? { outer: '#1B1009', mid: '#4E2914', inner: '#7E4721', limbal: '#0E0804' }
          : species === 'perro'
            ? { outer: '#2E190C', mid: '#633819', inner: '#8C5427', limbal: '#180D06' }
            : { outer: '#1C110C', mid: '#3A2117', inner: '#563425', limbal: '#0E0806' };

    // Anillo limbal oscuro
    const limbalGrad = ctx.createRadialGradient(cx, cy, irisR * 0.84, cx, cy, irisR * 1.04);
    limbalGrad.addColorStop(0, palette.outer);
    limbalGrad.addColorStop(0.75, palette.limbal);
    limbalGrad.addColorStop(1, 'rgba(234,228,216,0)');
    ctx.fillStyle = limbalGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 1.04, 0, Math.PI * 2);
    ctx.fill();

    // Iris base
    const irisGrad = ctx.createRadialGradient(cx, cy, irisR * 0.18, cx, cy, irisR * 0.94);
    irisGrad.addColorStop(0, palette.inner);
    irisGrad.addColorStop(0.52, palette.mid);
    irisGrad.addColorStop(1, palette.outer);
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Fibras radiales del estroma del iris
    for (let i = 0; i < 150; i++) {
      const a = (i / 150) * Math.PI * 2 + (rand() - 0.5) * 0.03;
      const rIn = irisR * (0.22 + rand() * 0.1);
      const rOut = irisR * (0.76 + rand() * 0.16);
      ctx.strokeStyle = rand() > 0.45 ? palette.inner : palette.limbal;
      ctx.globalAlpha = 0.25 + rand() * 0.25;
      ctx.lineWidth = 1.2 + rand() * 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;

    // Pupila anatómica por especie
    ctx.fillStyle = '#090808';
    ctx.beginPath();
    if (species === 'gato') {
      // Pupila elíptica vertical luminosa
      ctx.ellipse(cx, cy, irisR * 0.18, irisR * 0.64, 0, 0, Math.PI * 2);
    } else if (species === 'caballo') {
      // Pupila horizontal ovalada equina
      ctx.ellipse(cx, cy, irisR * 0.44, irisR * 0.22, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(cx, cy, irisR * 0.42, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crea textura granulada húmeda para trufas y hocicos reales (perro, gato, conejo, caballo).
 */
export function createNoseTextures(species: PetTextureSpecies): PBRTextureSet {
  const size = 256;
  const rand = createSeededRandom(species === 'perro' ? 701 : species === 'gato' ? 702 : 703);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const base =
    species === 'perro'
      ? { bg: '#1D1A18', hi: '#2C2724', lo: '#110F0E', r: 46 }
      : species === 'gato'
        ? { bg: '#D97E78', hi: '#E69993', lo: '#BE645E', r: 54 }
        : species === 'conejo'
          ? { bg: '#E695A3', hi: '#F1B0BB', lo: '#CB7988', r: 58 }
          : { bg: '#221E1D', hi: '#2F2A28', lo: '#161312', r: 152 };

  if (cCtx && hCtx && rCtx) {
    cCtx.fillStyle = base.bg;
    cCtx.fillRect(0, 0, size, size);

    hCtx.fillStyle = '#707070';
    hCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = `rgb(${base.r},${base.r},${base.r})`;
    rCtx.fillRect(0, 0, size, size);

    // Papilas / granulado dérmico húmedo de la trufa
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 2.0 + rand() * 3.8;

      cCtx.fillStyle = rand() > 0.45 ? base.hi : base.lo;
      cCtx.globalAlpha = 0.42;
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();

      const hGrad = hCtx.createRadialGradient(x, y, 0, x, y, rad);
      hGrad.addColorStop(0, 'rgb(228,228,228)');
      hGrad.addColorStop(1, 'rgb(84,84,84)');
      hCtx.fillStyle = hGrad;
      hCtx.globalAlpha = 0.85;
      hCtx.beginPath();
      hCtx.arc(x, y, rad, 0, Math.PI * 2);
      hCtx.fill();

      const rv = clampByte(base.r + (rand() - 0.5) * 32);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.globalAlpha = 0.5;
      rCtx.beginPath();
      rCtx.arc(x, y, rad, 0, Math.PI * 2);
      rCtx.fill();
    }
    cCtx.globalAlpha = 1;
    hCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 2.5, 4);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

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

/**
 * Crea cuero marrón texturizado con pespunte para el collar del perro.
 */
export function createCollarTextures(): PBRTextureSet {
  const width = 512;
  const height = 256;
  const rand = createSeededRandom(912);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = width;
  heightCanvas.height = height;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && hCtx && rCtx) {
    cCtx.fillStyle = '#5B351E';
    cCtx.fillRect(0, 0, width, height);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, width, height);
    rCtx.fillStyle = 'rgb(138,138,138)';
    rCtx.fillRect(0, 0, width, height);

    for (let i = 0; i < 2400; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const rad = 1.5 + rand() * 4;
      cCtx.fillStyle = rand() > 0.5 ? '#482815' : '#6F4227';
      cCtx.globalAlpha = 0.28;
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();

      const hv = clampByte(100 + rand() * 80);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.globalAlpha = 0.5;
      hCtx.beginPath();
      hCtx.arc(x, y, rad, 0, Math.PI * 2);
      hCtx.fill();
    }

    // Costura superior e inferior en hilo crema
    cCtx.globalAlpha = 0.9;
    hCtx.globalAlpha = 0.9;
    cCtx.strokeStyle = '#DFC9A6';
    hCtx.strokeStyle = '#E0E0E0';
    cCtx.lineWidth = 4;
    hCtx.lineWidth = 4;
    for (const sy of [36, height - 36]) {
      for (let x = 10; x < width; x += 28) {
        cCtx.beginPath();
        cCtx.moveTo(x, sy);
        cCtx.lineTo(x + 14, sy);
        cCtx.stroke();

        hCtx.beginPath();
        hCtx.moveTo(x, sy);
        hCtx.lineTo(x + 14, sy);
        hCtx.stroke();
      }
    }
    cCtx.globalAlpha = 1;
    hCtx.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 2.2, 4);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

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

/**
 * Crea medalla dorada con grabado 'W' en relieve.
 */
export function createMedallionWTexture(): MedallionTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  if (cCtx && hCtx) {
    cCtx.fillStyle = '#D4AF37';
    cCtx.fillRect(0, 0, size, size);
    cCtx.strokeStyle = '#A67C23';
    cCtx.lineWidth = 12;
    cCtx.beginPath();
    cCtx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
    cCtx.stroke();

    cCtx.fillStyle = '#7A5412';
    cCtx.font = 'bold 138px Georgia, serif';
    cCtx.textAlign = 'center';
    cCtx.textBaseline = 'middle';
    cCtx.fillText('W', size / 2, size / 2 + 8);

    hCtx.fillStyle = '#909090';
    hCtx.fillRect(0, 0, size, size);
    hCtx.strokeStyle = '#DFDFDF';
    hCtx.lineWidth = 12;
    hCtx.beginPath();
    hCtx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
    hCtx.stroke();

    hCtx.fillStyle = '#404040';
    hCtx.font = 'bold 138px Georgia, serif';
    hCtx.textAlign = 'center';
    hCtx.textBaseline = 'middle';
    hCtx.fillText('W', size / 2, size / 2 + 8);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 2.4, 4);

  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
    },
  };
}

/**
 * Crea tierra fértil orgánica 512×512 (#7D634B) mediante ruido fractal FBM continuo
 * y granos finos de arena/tierra suelta (cero círculos repetidos).
 */
export function createEarthTextures(): PBRTextureSet {
  const size = 512;

  const hash2D = (ix: number, iy: number, period: number, seed: number): number => {
    const wx = ((ix % period) + period) % period;
    const wy = ((iy % period) + period) % period;
    let n = Math.imul(wx, 374761393) + Math.imul(wy, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  const smoothTileNoise = (u: number, v: number, freq: number, seed: number): number => {
    const x = u * freq;
    const y = v * freq;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const n00 = hash2D(ix, iy, freq, seed);
    const n10 = hash2D(ix + 1, iy, freq, seed);
    const n01 = hash2D(ix, iy + 1, freq, seed);
    const n11 = hash2D(ix + 1, iy + 1, freq, seed);

    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };

  const fbm = (u: number, v: number): number => {
    const o1 = smoothTileNoise(u, v, 6, 11) * 0.44;
    const o2 = smoothTileNoise(u, v, 14, 29) * 0.28;
    const o3 = smoothTileNoise(u, v, 32, 53) * 0.18;
    const o4 = smoothTileNoise(u, v, 72, 97) * 0.10;
    return o1 + o2 + o3 + o4;
  };

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && hCtx && rCtx) {
    const cImg = cCtx.createImageData(size, size);
    const hImg = hCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const cd = cImg.data;
    const hd = hImg.data;
    const rd = rImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const baseFbm = fbm(u, v);
        const grain = hash2D(x, y, size, 773);
        const microClump = smoothTileNoise(u, v, 128, 311);
        const speckle = grain > 0.92 ? 0.14 : grain < 0.08 ? -0.14 : (grain - 0.5) * 0.08;

        const n = Math.min(1, Math.max(0, baseFbm * 0.78 + microClump * 0.22 + speckle));
        const idx = (y * size + x) * 4;

        // Degradado orgánico de tierra fértil (#5E4936 -> #7D634B -> #977B60)
        const r = clampByte(94 + n * 58);
        const g = clampByte(73 + n * 49);
        const b = clampByte(54 + n * 41);
        cd[idx] = r;
        cd[idx + 1] = g;
        cd[idx + 2] = b;
        cd[idx + 3] = 255;

        const hVal = clampByte(72 + (baseFbm * 0.65 + microClump * 0.25 + grain * 0.1) * 145);
        hd[idx] = hVal;
        hd[idx + 1] = hVal;
        hd[idx + 2] = hVal;
        hd[idx + 3] = 255;

        const rVal = clampByte(208 + (1 - n) * 40);
        rd[idx] = rVal;
        rd[idx + 1] = rVal;
        rd[idx + 2] = rVal;
        rd[idx + 3] = 255;
      }
    }
    cCtx.putImageData(cImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 1.85, 8);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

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

/**
 * Crea textura fibrosa PBR 1024×1024 en negro carbón (#171514) para crin, flequillo y cola del caballo.
 */
export function createHorseManeTextures(): PBRTextureSet {
  const size = 1024;
  const rand = createSeededRandom(6143);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && hCtx && rCtx) {
    cCtx.fillStyle = '#171514';
    cCtx.fillRect(0, 0, size, size);

    hCtx.fillStyle = '#707070';
    hCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = 'rgb(176,176,176)';
    rCtx.fillRect(0, 0, size, size);

    // Hebras longitudinales densas a lo largo del eje V (dirección del mechón)
    for (let i = 0; i < 6500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 70 + rand() * 180;
      const sway = (rand() - 0.5) * 16;
      const pick = rand();

      cCtx.strokeStyle =
        pick > 0.72 ? '#2B2725' : pick > 0.3 ? '#1B1817' : '#0D0C0B';
      cCtx.globalAlpha = 0.28 + rand() * 0.34;
      cCtx.lineWidth = 0.9 + rand() * 1.6;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
      cCtx.stroke();

      const hv = clampByte(90 + rand() * 150);
      hCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.globalAlpha = 0.52;
      hCtx.lineWidth = 1.3;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
      hCtx.stroke();

      const rv = clampByte(102 + rand() * 78);
      rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.globalAlpha = 0.48;
      rCtx.lineWidth = 1.4;
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
      rCtx.stroke();
    }
    cCtx.globalAlpha = 1;
    hCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 2.8, 8);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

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

/**
 * Crea textura de queratina estriada en gris oscuro (#3D3834) para cascos equinos.
 */
export function createHorseHoofTextures(): PBRTextureSet {
  const size = 512;
  const rand = createSeededRandom(3834);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && hCtx && rCtx) {
    const grad = cCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#2B2724');
    grad.addColorStop(0.3, '#3D3834');
    grad.addColorStop(1, '#4A443F');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = 'rgb(118,118,118)';
    rCtx.fillRect(0, 0, size, size);

    // Estrías verticales de queratina + anillos horizontales sutiles
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 30 + rand() * 110;
      cCtx.strokeStyle = rand() > 0.5 ? '#2E2A27' : '#524B45';
      cCtx.globalAlpha = 0.26;
      cCtx.lineWidth = 1 + rand() * 1.4;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + (rand() - 0.5) * 3, y + len);
      cCtx.stroke();

      const hv = clampByte(95 + rand() * 95);
      hCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.globalAlpha = 0.42;
      hCtx.lineWidth = 1.2;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x, y + len);
      hCtx.stroke();
    }

    for (let y = 24; y < size; y += 36 + rand() * 18) {
      cCtx.strokeStyle = '#2A2623';
      cCtx.globalAlpha = 0.16;
      cCtx.lineWidth = 2.5;
      cCtx.beginPath();
      cCtx.moveTo(0, y);
      cCtx.lineTo(size, y + (rand() - 0.5) * 8);
      cCtx.stroke();
    }
    cCtx.globalAlpha = 1;
    hCtx.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 2.0, 8);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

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
