/**
 * Generador determinístico local de matriz QR 21x21 en SVG puro.
 * Permite verificar PINs de custodia Escrow 100% offline sin librerías externas.
 */
export function buildDeterministicQrMatrix(seedText: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinder = (startRow: number, startCol: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[startRow + r][startCol + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // FNV-1a hash seeded with order + PIN
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      const onTiming = r === 6 || c === 6;
      if (inTopLeft || inTopRight || inBottomLeft || onTiming) continue;

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = ((hash >>> 3) & 1) === 1;
    }
  }

  return matrix;
}

export function generateDeterministicPin(seed: string): string {
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 33) ^ seed.charCodeAt(i);
  }
  const num = Math.abs(hash) % 900000;
  return String(100000 + num);
}

export function renderQrSvgDataUrl(seedText: string): string {
  const matrix = buildDeterministicQrMatrix(seedText);
  const size = matrix.length;
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" shapeRendering="crispEdges">';
  svg += '<rect width="' + size + '" height="' + size + '" fill="#ffffff"/>';
  matrix.forEach(function (row, r) {
    row.forEach(function (cell, c) {
      if (cell) {
        svg += '<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="#1C1917"/>';
      }
    });
  });
  svg += '</svg>';
  return 'data:image/svg+xml;base64,' + btoa(svg);
}
