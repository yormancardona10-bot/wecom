import * as THREE from 'three';

export type PetTextureSpecies = 'caballo' | 'gato' | 'perro' | 'conejo';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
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
    rootHex: '#4E2614',
    midHex: '#6E3B23',
    tipHex: '#8B4E2F',
    bellyHex: '#9A5B3A',
    stripeHex: '#592D18',
    roughBase: 122,
    strokeCount: 15000,
    strokeLen: [9, 17],
    normalStrength: 2.2,
  },
  gato: {
    rootHex: '#B8865B',
    midHex: '#D9B38C',
    tipHex: '#F4EDE4',
    bellyHex: '#F7F1E8',
    stripeHex: '#9A6941',
    roughBase: 186,
    strokeCount: 16500,
    strokeLen: [12, 23],
    normalStrength: 2.8,
  },
  perro: {
    rootHex: '#B68548',
    midHex: '#CFA063',
    tipHex: '#DFB980',
    bellyHex: '#EFE0C2',
    stripeHex: '#C29050',
    roughBase: 194,
    strokeCount: 17000,
    strokeLen: [14, 28],
    normalStrength: 3.1,
  },
  conejo: {
    rootHex: '#DFD3BF',
    midHex: '#F6F2EA',
    tipHex: '#FCFBF7',
    bellyHex: '#FFFFFF',
    stripeHex: '#E5DAC8',
    roughBase: 208,
    strokeCount: 17500,
    strokeLen: [11, 21],
    normalStrength: 2.6,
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

    rCtx.fillStyle = `rgb(${pal.roughBase},${pal.roughBase},${pal.roughBase})`;
    rCtx.fillRect(0, 0, size, size);

    // Nubes tonales orgánicas (manchas suaves y profundidad de subpelo)
    for (let i = 0; i < 180; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 26 + rand() * 78;
      cCtx.fillStyle =
        rand() > 0.5 ? pal.rootHex : rand() > 0.35 ? pal.tipHex : pal.bellyHex;
      cCtx.globalAlpha = cfg.species === 'caballo' ? 0.05 : 0.075;
      cCtx.beginPath();
      cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      cCtx.fill();
    }
    cCtx.globalAlpha = 1.0;

    // Bandas atigradas sutiles para Gato
    if (cfg.species === 'gato') {
      cCtx.fillStyle = pal.stripeHex;
      for (let y = 36; y < size; y += 74) {
        const wave = Math.sin(y * 0.025) * 14;
        cCtx.globalAlpha = 0.24;
        cCtx.beginPath();
        cCtx.ellipse(size * 0.5 + wave, y, size * 0.48, 15, 0.05, 0, Math.PI * 2);
        cCtx.fill();

        cCtx.globalAlpha = 0.14;
        cCtx.beginPath();
        cCtx.ellipse(size * 0.22, y + 18, size * 0.18, 10, -0.18, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.beginPath();
        cCtx.ellipse(size * 0.78, y + 18, size * 0.18, 10, 0.18, 0, Math.PI * 2);
        cCtx.fill();
      }
      cCtx.globalAlpha = 1.0;
    }

    // Sombreado sutil en zonas de ojos, hocico y extremidades (bordes UV)
    const edgeShade = cCtx.createRadialGradient(
      size * 0.5,
      size * 0.45,
      size * 0.22,
      size * 0.5,
      size * 0.5,
      size * 0.72
    );
    edgeShade.addColorStop(0, 'rgba(0,0,0,0)');
    edgeShade.addColorStop(1, 'rgba(30,18,12,0.12)');
    cCtx.fillStyle = edgeShade;
    cCtx.fillRect(0, 0, size, size);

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

      // Mitad raíz (más oscura)
      cCtx.strokeStyle = rand() > 0.28 ? pal.rootHex : pal.stripeHex;
      cCtx.globalAlpha = 0.2 + rand() * 0.15;
      cCtx.lineWidth = 1.0 + rand() * 1.1;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + dx * 0.52, y + dy * 0.52);
      cCtx.stroke();

      // Mitad punta (más luminosa)
      const isBelly = y / size > 0.65 && rand() > 0.4;
      cCtx.strokeStyle = isBelly ? pal.bellyHex : rand() > 0.35 ? pal.tipHex : pal.midHex;
      cCtx.globalAlpha = 0.22 + rand() * 0.18;
      cCtx.lineWidth = 0.85 + rand() * 0.85;
      cCtx.beginPath();
      cCtx.moveTo(x + dx * 0.45, y + dy * 0.45);
      cCtx.lineTo(x + dx, y + dy);
      cCtx.stroke();

      // Altura del pelo para filtro Sobel
      const hVal = clampByte(110 + rand() * 125);
      hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.globalAlpha = 0.58;
      hCtx.lineWidth = 1.25;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x + dx, y + dy);
      hCtx.stroke();

      // Variación micro-rugosa para evitar acabado plástico
      const rVal = clampByte(pal.roughBase + (rand() - 0.5) * 64);
      rCtx.strokeStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.globalAlpha = 0.45;
      rCtx.lineWidth = 1.3;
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

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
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
          ? { outer: '#2B170C', mid: '#563119', inner: '#7B4926', limbal: '#160B06' }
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
          : { bg: '#4E3B35', hi: '#604B44', lo: '#3B2B26', r: 110 };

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
 * Crea tierra fértil orgánica 1024×1024 (#7D634B) con normalMap Sobel granuloso.
 */
export function createEarthTextures(): PBRTextureSet {
  const rand = createSeededRandom(8841);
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
    cCtx.fillStyle = '#7D634B';
    cCtx.fillRect(0, 0, size, size);

    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = 'rgb(220,220,220)';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 140; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 24 + rand() * 72;
      cCtx.fillStyle = rand() > 0.5 ? '#654F3B' : '#917459';
      cCtx.globalAlpha = 0.16;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
    }

    for (let i = 0; i < 11000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 5.0;
      const pick = rand();
      cCtx.fillStyle =
        pick > 0.65 ? '#94785E' : pick > 0.28 ? '#654F3B' : '#4E3B2B';
      cCtx.globalAlpha = 0.28 + rand() * 0.22;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const hVal = clampByte(75 + rand() * 145);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.globalAlpha = 0.68;
      hCtx.beginPath();
      hCtx.arc(x, y, r, 0, Math.PI * 2);
      hCtx.fill();

      const rVal = clampByte(185 + rand() * 62);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.globalAlpha = 0.6;
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }
    cCtx.globalAlpha = 1.0;
    hCtx.globalAlpha = 1.0;
    rCtx.globalAlpha = 1.0;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildSobelNormalMapFromHeightCanvas(heightCanvas, 2.6, 8);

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
