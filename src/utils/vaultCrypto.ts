export interface WecomVaultEnvelope {
  schema: 'wecom.vault.v1';
  encrypted: boolean;
  algorithm: 'AES-256-GCM' | 'NONE';
  kdf: 'PBKDF2-SHA256' | 'NONE';
  iterations: number;
  salt: string | null;
  iv: string | null;
  checksum: string;
  payload: string;
  createdAt: number;
}

const PBKDF2_ITERATIONS = 120_000;

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) no está disponible en este entorno.');
  }
  return subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Serialización JSON canónica (claves ordenadas) para garantizar checksums reproducibles.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries = keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`);
  return `{${entries.join(',')}}`;
}

export async function computeSha256Hex(text: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const encoded = new TextEncoder().encode(text);
  const digest = await subtle.digest('SHA-256', encoded);
  return toHex(new Uint8Array(digest));
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Empaqueta un objeto arbitrario en `wecom.vault.v1` (cifrado con AES-256-GCM o plano firmado).
 */
export async function sealVaultPayload(
  data: unknown,
  passphrase?: string
): Promise<WecomVaultEnvelope> {
  const canonicalJson = canonicalStringify(data);
  const checksum = await computeSha256Hex(canonicalJson);

  if (!passphrase || passphrase.trim().length === 0) {
    return {
      schema: 'wecom.vault.v1',
      encrypted: false,
      algorithm: 'NONE',
      kdf: 'NONE',
      iterations: 0,
      salt: null,
      iv: null,
      checksum,
      payload: canonicalJson,
      createdAt: Date.now(),
    };
  }

  const subtle = getSubtleCrypto();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);

  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(canonicalJson)
  );

  return {
    schema: 'wecom.vault.v1',
    encrypted: true,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    checksum,
    payload: bytesToBase64(new Uint8Array(cipherBuffer)),
    createdAt: Date.now(),
  };
}

/**
 * Abre y valida un sobre `wecom.vault.v1`, verificando contraseña (si aplica) y huella SHA-256.
 */
export async function openVaultEnvelope<T = unknown>(
  envelope: WecomVaultEnvelope,
  passphrase?: string
): Promise<T> {
  if (!envelope || envelope.schema !== 'wecom.vault.v1') {
    throw new Error('Esquema de bóveda inválido. Se esperaba "wecom.vault.v1".');
  }

  let canonicalJson = '';

  if (!envelope.encrypted) {
    canonicalJson = envelope.payload;
  } else {
    if (!passphrase || passphrase.trim().length === 0) {
      throw new Error('Este respaldo está cifrado. Ingresa la contraseña para desbloquearlo.');
    }
    if (!envelope.salt || !envelope.iv) {
      throw new Error('Metadatos criptográficos incompletos (salt/iv faltantes).');
    }
    const subtle = getSubtleCrypto();
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const cipherBytes = base64ToBytes(envelope.payload);
    const iterations = envelope.iterations >= 100_000 ? envelope.iterations : PBKDF2_ITERATIONS;
    const key = await deriveAesKey(passphrase, salt, iterations);

    try {
      const plainBuffer = await subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        key,
        cipherBytes as BufferSource
      );
      canonicalJson = new TextDecoder().decode(plainBuffer);
    } catch {
      throw new Error('Contraseña incorrecta o archivo cifrado alterado.');
    }
  }

  let parsed: T;
  try {
    parsed = JSON.parse(canonicalJson) as T;
  } catch {
    throw new Error('El contenido descifrado no es un JSON válido.');
  }

  const computedChecksum = await computeSha256Hex(canonicalStringify(parsed));
  if (computedChecksum !== envelope.checksum) {
    throw new Error('Verificación de integridad SHA-256 fallida: el archivo fue modificado o está corrupto.');
  }

  return parsed;
}
