export type Ai3dEngineId =
  | 'tripo3d-v3.1'
  | 'hunyuan3d-v3.1-pro'
  | 'trellis-2';

export interface Ai3dEngineSpec {
  id: Ai3dEngineId;
  label: string;
  summary: string;
}

export const AI_3D_ENGINES: Ai3dEngineSpec[] = [
  {
    id: 'tripo3d-v3.1',
    label: 'Tripo 3D v3.1',
    summary: 'Malla PBR rápida desde 1 fotografía frontal',
  },
  {
    id: 'hunyuan3d-v3.1-pro',
    label: 'Hunyuan 3D v3.1 Pro',
    summary: 'Geometría orgánica y texturas de alta fidelidad',
  },
  {
    id: 'trellis-2',
    label: 'TRELLIS 2',
    summary: 'Estructura volumétrica limpia para piezas de diseño',
  },
];

export interface ReconstructGlbRequest {
  imageDataUrl: string;
  productName?: string;
  dominantHex?: string;
  engine?: Ai3dEngineId;
  gatewayUrl?: string;
  dryRun?: boolean;
  signal?: AbortSignal;
}

export interface ReconstructGlbResult {
  ok: boolean;
  mode: 'gateway' | 'dry-run';
  engine: Ai3dEngineId;
  glbDataUrl: string;
  glbByteLength: number;
  message: string;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Construye un contenedor binario glTF 2.0 (.glb) válido y liviano (un prisma
 * editorial minimalista) para pruebas locales y modo offline (dryRun).
 */
export function buildProceduralStudioGlbBuffer(
  dominantHex = '#C84B28',
  productName = 'WECOM Piece'
): ArrayBuffer {
  const cleanHex = dominantHex.replace('#', '');
  const r = Number.parseInt(cleanHex.slice(0, 2) || 'C8', 16) / 255;
  const g = Number.parseInt(cleanHex.slice(2, 4) || '4B', 16) / 255;
  const b = Number.parseInt(cleanHex.slice(4, 6) || '28', 16) / 255;

  // Prisma compacto centrado (8 vértices, 12 triángulos = 36 índices)
  const positions = new Float32Array([
    -0.42, -0.45, 0.14,
     0.42, -0.45, 0.14,
     0.42,  0.45, 0.14,
    -0.42,  0.45, 0.14,
    -0.42, -0.45, -0.14,
     0.42, -0.45, -0.14,
     0.42,  0.45, -0.14,
    -0.42,  0.45, -0.14,
  ]);
  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3,
    5, 4, 7, 5, 7, 6,
    4, 0, 3, 4, 3, 7,
    1, 5, 6, 1, 6, 2,
    3, 2, 6, 3, 6, 7,
    4, 5, 1, 4, 1, 0,
  ]);

  const posByteLen = positions.byteLength; // 96
  const idxByteLen = indices.byteLength; // 72
  const rawBinLen = posByteLen + idxByteLen;
  const paddedBinLen = (rawBinLen + 3) & ~3;

  const gltfJson = JSON.stringify({
    asset: { version: '2.0', generator: 'WECOM AI3D Adapter' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: productName.slice(0, 40) }],
    materials: [
      {
        name: 'StudioFinish',
        pbrMetallicRoughness: {
          baseColorFactor: [
            Number(r.toFixed(3)),
            Number(g.toFixed(3)),
            Number(b.toFixed(3)),
            1,
          ],
          metallicFactor: 0.14,
          roughnessFactor: 0.36,
        },
      },
    ],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0 },
            indices: 1,
            material: 0,
          },
        ],
      },
    ],
    buffers: [{ byteLength: paddedBinLen }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posByteLen, target: 34962 },
      { buffer: 0, byteOffset: posByteLen, byteLength: idxByteLen, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
        min: [-0.42, -0.45, -0.14],
        max: [0.42, 0.45, 0.14],
      },
      {
        bufferView: 1,
        componentType: 5123,
        count: 36,
        type: 'SCALAR',
        min: [0],
        max: [7],
      },
    ],
  });

  const encoder = new TextEncoder();
  const jsonRaw = encoder.encode(gltfJson);
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunkLen = jsonRaw.length + jsonPad;
  const totalLen = 12 + 8 + jsonChunkLen + 8 + paddedBinLen;

  const out = new ArrayBuffer(totalLen);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);

  // Header glTF 2.0 binary
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);

  // JSON chunk
  view.setUint32(12, jsonChunkLen, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  bytes.set(jsonRaw, 20);
  for (let i = 0; i < jsonPad; i++) {
    bytes[20 + jsonRaw.length + i] = 0x20;
  }

  // BIN chunk
  const binHeaderOffset = 20 + jsonChunkLen;
  view.setUint32(binHeaderOffset, paddedBinLen, true);
  view.setUint32(binHeaderOffset + 4, 0x004e4942, true); // "BIN\0"
  bytes.set(new Uint8Array(positions.buffer), binHeaderOffset + 8);
  bytes.set(new Uint8Array(indices.buffer), binHeaderOffset + 8 + posByteLen);

  return out;
}

export function resolveAi3dGatewayUrl(explicitUrl?: string): string {
  if (explicitUrl?.trim()) return explicitUrl.trim();
  const envUrl =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | undefined> }).env
          ?.VITE_AI_3D_GATEWAY_URL
      : undefined;
  return envUrl?.trim() ?? '';
}

/**
 * Conector desacoplado Single-Image-to-3D (.GLB).
 * Usa `VITE_AI_3D_GATEWAY_URL` si está configurado o `dryRun` local 100% offline.
 */
export async function reconstructGlbFromSingleImage(
  request: ReconstructGlbRequest
): Promise<ReconstructGlbResult> {
  const engine: Ai3dEngineId = request.engine ?? 'tripo3d-v3.1';
  const gatewayUrl = resolveAi3dGatewayUrl(request.gatewayUrl);
  const useDryRun = request.dryRun === true || !gatewayUrl;

  if (useDryRun) {
    const buf = buildProceduralStudioGlbBuffer(
      request.dominantHex,
      request.productName
    );
    const glbDataUrl = `data:model/gltf-binary;base64,${uint8ToBase64(
      new Uint8Array(buf)
    )}`;
    const spec = AI_3D_ENGINES.find((e) => e.id === engine) ?? AI_3D_ENGINES[0];
    return {
      ok: true,
      mode: 'dry-run',
      engine,
      glbDataUrl,
      glbByteLength: buf.byteLength,
      message: `Malla .glb simulada localmente (${spec.label} · modo offline).`,
    };
  }

  try {
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify({
        engine,
        image: request.imageDataUrl,
        productName: request.productName ?? '',
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }

    const contentType = res.headers.get('content-type') ?? '';
    let buf: ArrayBuffer;
    if (contentType.includes('application/json')) {
      const json = (await res.json()) as { glbUrl?: string; glbBase64?: string };
      if (json.glbBase64) {
        const clean = json.glbBase64.replace(/^data:[^;]+;base64,/, '');
        const raw = atob(clean);
        const arr = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
        buf = arr.buffer;
      } else if (json.glbUrl) {
        const glbRes = await fetch(json.glbUrl, { signal: request.signal });
        if (!glbRes.ok) throw new Error('GLB_FETCH_FAIL');
        buf = await glbRes.arrayBuffer();
      } else {
        throw new Error('INVALID_GATEWAY_PAYLOAD');
      }
    } else {
      buf = await res.arrayBuffer();
    }

    if (buf.byteLength < 12 || new DataView(buf).getUint32(0, true) !== 0x46546c67) {
      throw new Error('INVALID_GLB_HEADER');
    }

    return {
      ok: true,
      mode: 'gateway',
      engine,
      glbDataUrl: `data:model/gltf-binary;base64,${uint8ToBase64(
        new Uint8Array(buf)
      )}`,
      glbByteLength: buf.byteLength,
      message: `Modelo .glb reconstruido con ${engine}.`,
    };
  } catch {
    const fallbackBuf = buildProceduralStudioGlbBuffer(
      request.dominantHex,
      request.productName
    );
    return {
      ok: false,
      mode: 'dry-run',
      engine,
      glbDataUrl: `data:model/gltf-binary;base64,${uint8ToBase64(
        new Uint8Array(fallbackBuf)
      )}`,
      glbByteLength: fallbackBuf.byteLength,
      message:
        'Gateway 3D no disponible; se activó malla de respaldo local offline.',
    };
  }
}
