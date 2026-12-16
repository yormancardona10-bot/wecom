import * as THREE from 'three';

export function createFurTextures(
  baseHex: string,
  accentHex: string,
  tabbyStripes = false
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    cCtx.fillStyle = baseHex;
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    if (tabbyStripes) {
      cCtx.fillStyle = accentHex;
      cCtx.globalAlpha = 0.26;
      for (let y = 0; y < size; y += 36) {
        cCtx.beginPath();
        cCtx.ellipse(size / 2, y, size * 0.6, 10, 0.08, 0, Math.PI * 2);
        cCtx.fill();
      }
      cCtx.globalAlpha = 1.0;
    }

    // Pelo fino procedural
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 6 + Math.random() * 10;
      const shade = Math.random() > 0.5 ? accentHex : baseHex;
      cCtx.strokeStyle = shade;
      cCtx.globalAlpha = 0.22;
      cCtx.lineWidth = 1.2;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + (Math.random() - 0.5) * 3, y + len);
      cCtx.stroke();

      const bVal = Math.floor(110 + Math.random() * 80);
      bCtx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + len);
      bCtx.stroke();
    }
    cCtx.globalAlpha = 1.0;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createEarthTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    cCtx.fillStyle = '#8C735B';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 4;
      cCtx.fillStyle = Math.random() > 0.45 ? '#6E5843' : '#9E856B';
      cCtx.globalAlpha = 0.35;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const v = Math.floor(90 + Math.random() * 110);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
    cCtx.globalAlpha = 1.0;
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return { map, bumpMap };
}
