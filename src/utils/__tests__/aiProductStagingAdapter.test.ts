import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AI_PRODUCT_STAGING_SCENE_LABELS,
  AI_PRODUCT_STAGING_SCENES,
  isAiProductStagingLocalMode,
  requestAiProductStaging,
  resolveAiProductStagingGatewayUrl,
} from '../aiProductStagingAdapter';

const SOURCE_IMAGE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

describe('aiProductStagingAdapter — staging de producto con IA', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('soporta las 4 escenas con sus etiquetas en español', () => {
    expect([...AI_PRODUCT_STAGING_SCENES]).toEqual([
      'studio-relight',
      'lifestyle-in-use',
      'model-tryon',
      'color-variant',
    ]);
    expect(AI_PRODUCT_STAGING_SCENE_LABELS['lifestyle-in-use']).toBe(
      'Ambientar en escena real'
    );
  });

  it('resuelve el gateway opcional desde el env y con override explícito', () => {
    vi.stubEnv('VITE_AI_STAGING_GATEWAY_URL', 'https://gw.test/staging');
    expect(resolveAiProductStagingGatewayUrl()).toBe('https://gw.test/staging');
    expect(resolveAiProductStagingGatewayUrl('  https://override.test  ')).toBe(
      'https://override.test'
    );
    expect(isAiProductStagingLocalMode('https://override.test')).toBe(false);

    vi.stubEnv('VITE_AI_STAGING_GATEWAY_URL', '');
    expect(resolveAiProductStagingGatewayUrl()).toBe('');
    expect(isAiProductStagingLocalMode()).toBe(true);
  });

  it('entra en modo local inmediato sin gateway y sin tocar la red', async () => {
    vi.stubEnv('VITE_AI_STAGING_GATEWAY_URL', '');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const result = await requestAiProductStaging({
      imageUrl: SOURCE_IMAGE,
      scene: 'lifestyle-in-use',
      categoryId: 'living-objects',
      productName: 'Lámpara Mineral',
    });

    expect(result.mode).toBe('local');
    expect(result.scene).toBe('lifestyle-in-use');
    expect(typeof result.imageUrl).toBe('string');
    expect(result.imageUrl.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('usa el gateway cuando está configurado y devuelve mode gateway', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: {
        get: (key: string) =>
          key.toLowerCase() === 'content-type' ? 'application/json' : null,
      },
      json: async () => ({
        imageUrl: 'data:image/png;base64,U1RBR0VEX0lNQUdF',
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await requestAiProductStaging({
      imageUrl: SOURCE_IMAGE,
      scene: 'model-tryon',
      categoryId: 'fashion-unisex',
      productName: 'Chaqueta Veloza',
      gatewayUrl: 'https://gw.test/staging',
    });

    expect(result.mode).toBe('gateway');
    expect(result.scene).toBe('model-tryon');
    expect(result.imageUrl).toBe('data:image/png;base64,U1RBR0VEX0lNQUdF');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [endpoint, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(endpoint).toBe('https://gw.test/staging');
    const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(payload.scene).toBe('model-tryon');
    expect(payload.categoryId).toBe('fashion-unisex');
    expect(payload.productName).toBe('Chaqueta Veloza');
    expect(payload.image).toBe(SOURCE_IMAGE);
  });

  it('cae a modo local si el gateway falla o devuelve un payload inválido', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('NETWORK_DOWN');
      })
    );

    const failed = await requestAiProductStaging({
      imageUrl: SOURCE_IMAGE,
      scene: 'studio-relight',
      categoryId: 'tech-core',
      productName: 'Audífonos Nébula',
      gatewayUrl: 'https://gw.test/staging',
    });
    expect(failed.mode).toBe('local');
    expect(failed.scene).toBe('studio-relight');
    expect(failed.imageUrl.length).toBeGreaterThan(0);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: {
          get: (key: string) =>
            key.toLowerCase() === 'content-type' ? 'application/json' : null,
        },
        json: async () => ({ nota: 'sin imagen' }),
      }))
    );

    const invalid = await requestAiProductStaging({
      imageUrl: SOURCE_IMAGE,
      scene: 'color-variant',
      categoryId: 'living-objects',
      productName: 'Jarrón Terracota',
      gatewayUrl: 'https://gw.test/staging',
    });
    expect(invalid.mode).toBe('local');
    expect(invalid.scene).toBe('color-variant');
  });

  it('nunca lanza con imagen vacía y devuelve mode local', async () => {
    const result = await requestAiProductStaging({
      imageUrl: '',
      scene: 'studio-relight',
      categoryId: 'living-objects',
      productName: '',
    });
    expect(result).toEqual({
      imageUrl: '',
      mode: 'local',
      scene: 'studio-relight',
    });
  });
});
