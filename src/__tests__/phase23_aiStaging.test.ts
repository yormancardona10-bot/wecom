import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SellerPublishModal } from '../components/SellerPublishModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 23: Previo de imagen + Ambientación IA en escena real', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const renderModal = async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(SellerPublishModal, {
              isOpen: true,
              onPublished: vi.fn(),
              onClose: vi.fn(),
            })
          )
        )
      );
    });
  };

  it('renombra el panel a "Previo de imagen" y ofrece "Ambientar en escena real" en el Paso 1', async () => {
    vi.stubEnv('VITE_AI_STAGING_GATEWAY_URL', '');
    await renderModal();

    const step1Text = host?.textContent ?? '';
    expect(step1Text).toContain('Previo de imagen');
    expect(step1Text).not.toContain('Estudio 3D · Previsualización');

    const ambientBtn = Array.from(host?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes('Ambientar en escena real')
    );
    expect(ambientBtn).toBeDefined();
    expect(ambientBtn?.disabled).toBe(false);

    await act(async () => {
      ambientBtn?.click();
    });

    // Sin gateway configurado el adapter responde en modo local inmediato.
    expect(host?.textContent).toContain('Modo local');
    expect(host?.textContent).not.toContain('Gateway IA');
  });
});
