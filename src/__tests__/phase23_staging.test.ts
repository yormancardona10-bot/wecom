import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestAiProductStaging } from '../utils/aiProductStagingAdapter';

describe('Fase 23: Conector de Ambientación Fotográfica IA (aiProductStagingAdapter)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opera en modo local inmediato cuando VITE_AI_STAGING_GATEWAY_URL no está definida', async () => {
    vi.stubEnv('VITE_AI_STAGING_GATEWAY_URL', '');
    const result = await requestAiProductStaging({
      imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      scene: 'lifestyle-in-use',
      categoryId: 'tech-core',
      productName: 'Audífonos Studio',
    });

    expect(result.mode).toBe('local');
    expect(result.scene).toBe('lifestyle-in-use');
    expect(result.imageUrl).toBeTruthy();
  });

  it('usa el gateway remoto cuando VITE_AI_STAGING_GATEWAY_URL está configurada', async () => {
    vi.stubEnv('VITE_AI_STAGING_GATEWAY_URL', 'https://staging.wecom.test/api');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ imageUrl: 'https://cdn.wecom.test/staged.webp' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await requestAiProductStaging({
      imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      scene: 'studio-relight',
      categoryId: 'moda-atelier',
      productName: 'Chaqueta Lino',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.mode).toBe('gateway');
    expect(result.imageUrl).toBe('https://cdn.wecom.test/staged.webp');
  });
});
