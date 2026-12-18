import * as THREE from 'three';

export function resolveWheelTextureResolution(viewportWidth?: number): 1024 | 2048 {
  const width =
    typeof viewportWidth === 'number'
      ? viewportWidth
      : typeof window !== 'undefined'
        ? window.innerWidth
        : 1280;
  return width >= 640 ? 2048 : 1024;
}

export function clampAnisotropy(maxAnisotropy?: number): number {
  const max =
    typeof maxAnisotropy === 'number' && Number.isFinite(maxAnisotropy)
      ? maxAnisotropy
      : 8;
  return Math.max(1, Math.min(8, max));
}

function configureCrispTexture(
  texture: THREE.CanvasTexture,
  maxAnisotropy?: number
): THREE.CanvasTexture {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = clampAnisotropy(maxAnisotropy);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createLabelTexture(
  text: string,
  options?: {
    color?: string;
    fontSize?: number;
    width?: number;
    height?: number;
    fontWeight?: string;
    letterSpacing?: string;
    maxAnisotropy?: number;
  }
): THREE.CanvasTexture {
  const width = options?.width ?? 1024;
  const height = options?.height ?? 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = options?.color ?? '#111827';
    const fontWeight = options?.fontWeight ?? '800';
    const fontSize = options?.fontSize ?? 112;
    ctx.font = `${fontWeight} ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2, width * 0.9);
  }
  const texture = new THREE.CanvasTexture(canvas);
  return configureCrispTexture(texture, options?.maxAnisotropy);
}

export type WheelSliceIcon = 'points' | 'tag' | 'shipping' | 'crown';

function drawScaledSliceIcon(
  ctx: CanvasRenderingContext2D,
  kind: WheelSliceIcon,
  color: string,
  scale: number
) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'points') {
    ctx.beginPath();
    ctx.moveTo(512, 668);
    ctx.lineTo(558, 722);
    ctx.lineTo(512, 776);
    ctx.lineTo(466, 722);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'tag') {
    ctx.beginPath();
    ctx.roundRect(454, 680, 116, 78, 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(482, 719, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'shipping') {
    ctx.beginPath();
    ctx.roundRect(460, 680, 104, 78, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(460, 710);
    ctx.lineTo(564, 710);
    ctx.moveTo(512, 680);
    ctx.lineTo(512, 758);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(454, 758);
    ctx.lineTo(464, 688);
    ctx.lineTo(494, 722);
    ctx.lineTo(512, 674);
    ctx.lineTo(530, 722);
    ctx.lineTo(560, 688);
    ctx.lineTo(570, 758);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function createWheelSliceTexture(
  slice: {
    topText: string;
    subtitleText: string;
    icon: WheelSliceIcon;
    textColor: string;
    badgeBgColor?: string;
  },
  options?: {
    size?: 1024 | 2048;
    maxAnisotropy?: number;
  }
): THREE.CanvasTexture {
  const size = options?.size ?? resolveWheelTextureResolution();
  const s = size / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Brillo radial sutil sobre la zona tipográfica
    const rad = ctx.createRadialGradient(
      512 * s,
      460 * s,
      40 * s,
      512 * s,
      460 * s,
      450 * s
    );
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    // Línea principal (bold grande, alto contraste, sin recorte)
    ctx.fillStyle = slice.textColor;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 10 * s;
    ctx.shadowOffsetY = 3 * s;
    ctx.font = `900 ${Math.round(168 * s)}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(slice.topText, 512 * s, 302 * s, 820 * s);

    // Subtítulo corto (medio, legible, en zona segura del gajo)
    ctx.shadowBlur = 6 * s;
    ctx.shadowOffsetY = 2 * s;
    if (slice.badgeBgColor) {
      ctx.save();
      ctx.fillStyle = slice.badgeBgColor;
      ctx.beginPath();
      ctx.roundRect(184 * s, 434 * s, 656 * s, 108 * s, 26 * s);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = slice.textColor;
    ctx.font = `800 ${Math.round(78 * s)}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillText(slice.subtitleText, 512 * s, 490 * s, 620 * s);

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    drawScaledSliceIcon(ctx, slice.icon, slice.textColor, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureCrispTexture(tex, options?.maxAnisotropy);
}
