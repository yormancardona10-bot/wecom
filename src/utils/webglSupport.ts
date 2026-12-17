import { useEffect, useState } from 'react';

export interface WebGLProbeResult {
  supported: boolean;
  isSoftwareGl: boolean;
}

let cachedProbe: WebGLProbeResult | null = null;

export function probeWebGLCapabilities(): WebGLProbeResult {
  if (cachedProbe) return cachedProbe;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl') as WebGLRenderingContext | null);

    if (!gl) {
      cachedProbe = { supported: false, isSoftwareGl: true };
      return cachedProbe;
    }

    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererParam = debugExt
      ? debugExt.UNMASKED_RENDERER_WEBGL
      : gl.RENDERER;
    const gpuName = String(gl.getParameter(rendererParam) ?? '');
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);

    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedProbe = { supported: true, isSoftwareGl };
    return cachedProbe;
  } catch {
    cachedProbe = { supported: false, isSoftwareGl: true };
    return cachedProbe;
  }
}

export function resetWebGLProbeCacheForTests(): void {
  cachedProbe = null;
}

export function prefersReducedMotion(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useReducedMotionPreference(): boolean {
  const [reduced, setReduced] = useState<boolean>(prefersReducedMotion);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mql.matches);
    setReduced(mql.matches);

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  return reduced;
}
