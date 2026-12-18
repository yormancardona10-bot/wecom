import * as THREE from 'three';

export function createLabelTexture(
  text: string,
  options?: {
    color?: string;
    fontSize?: number;
    width?: number;
    height?: number;
    fontWeight?: string;
    letterSpacing?: string;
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
    ctx.fillStyle = options?.color ?? '#1A1816';
    const fontWeight = options?.fontWeight ?? '800';
    const fontSize = options?.fontSize ?? 112;
    ctx.font = `${fontWeight} ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
