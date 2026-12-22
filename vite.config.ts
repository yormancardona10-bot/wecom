import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function normalizeBasePath(rawBase?: string): string {
  if (!rawBase || rawBase.trim() === '' || rawBase.trim() === '/') {
    return '/';
  }
  const trimmed = rawBase.trim().replace(/^\/+|\/+$/g, '');
  return `/${trimmed}/`;
}

function getLatestMtimeMs(targetPath: string): number {
  let latest = 0;
  try {
    const stat = fs.statSync(targetPath);
    if (!stat.isDirectory()) return stat.mtimeMs;
    const entries = fs.readdirSync(targetPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      const full = path.join(targetPath, entry.name);
      const t = entry.isDirectory()
        ? getLatestMtimeMs(full)
        : fs.statSync(full).mtimeMs;
      if (t > latest) latest = t;
    }
  } catch {
    return 0;
  }
  return latest;
}

const STATIC_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

const COMPRESSIBLE_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.webmanifest',
  '.svg',
]);

export default defineConfig(() => {
  const base = normalizeBasePath(process.env.VITE_BASE_PATH);

  return {
    base,
    plugins: [
      {
        name: 'dev-sw-cleanup',
        apply: 'serve',
        configureServer(server) {
          const swPaths = new Set([
            '/sw.js',
            '/dev-sw.js',
            `${base}sw.js`,
            `${base}dev-sw.js`,
          ]);
          const killSwBody = `
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
  })());
});
`.trim();

          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url ?? '').split('?')[0];
            if (swPaths.has(urlPath)) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              res.end(killSwBody);
              return;
            }
            next();
          });
        },
        transformIndexHtml(html) {
          const cleanupScript = `<script>
(function(){
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.getRegistrations().then(function(regs){
    if (!regs || regs.length === 0) return;
    return Promise.all(regs.map(function(r){ return r.unregister(); })).then(function(){
      if ('caches' in window) {
        return caches.keys().then(function(keys){
          return Promise.all(keys.map(function(k){ return caches.delete(k); }));
        });
      }
    });
  }).catch(function(){});
})();
</script>`;
          return html.replace('</head>', `${cleanupScript}\n  </head>`);
        },
      },
      {
        name: 'dev-serve-fresh-dist',
        apply: 'serve',
        configureServer(server) {
          if (process.env.DISABLE_HMR !== 'true') return;

          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const distIndex = path.join(distDir, 'index.html');

          let freshnessCache: { checkedAt: number; useDist: boolean } = {
            checkedAt: 0,
            useDist: false,
          };

          const isDistFresh = (): boolean => {
            const now = Date.now();
            if (now - freshnessCache.checkedAt < 2000) {
              return freshnessCache.useDist;
            }
            let useDist = false;
            try {
              if (fs.existsSync(distIndex)) {
                const distMtime = fs.statSync(distIndex).mtimeMs;
                const latestSrcMtime = Math.max(
                  getLatestMtimeMs(path.join(rootDir, 'src')),
                  getLatestMtimeMs(path.join(rootDir, 'index.html'))
                );
                useDist = latestSrcMtime <= distMtime + 1000;
              }
            } catch {
              useDist = false;
            }
            freshnessCache = { checkedAt: now, useDist };
            return useDist;
          };

          const swCleanupSnippet = `<script>
(function(){
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.getRegistrations().then(function(regs){
    if (!regs || regs.length === 0) return;
    return Promise.all(regs.map(function(r){ return r.unregister(); })).then(function(){
      if ('caches' in window) {
        return caches.keys().then(function(keys){
          return Promise.all(keys.map(function(k){ return caches.delete(k); }));
        });
      }
    });
  }).catch(function(){});
})();
</script>`;

          const gzCache = new Map<string, { mtimeMs: number; buf: Buffer }>();

          server.middlewares.use((req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') return next();
            if (!isDistFresh()) return next();
            const rawUrl = req.url ?? '/';
            const urlPath = decodeURIComponent(rawUrl.split('?')[0] || '/');
            if (urlPath.startsWith('/__') || urlPath.startsWith('/@')) {
              return next();
            }

            const isRootHtml = urlPath === '/' || urlPath === '/index.html';
            const relPath = isRootHtml ? 'index.html' : urlPath.replace(/^\/+/, '');
            if (relPath.includes('..')) return next();

            const targetPath = path.resolve(distDir, relPath);
            if (!targetPath.startsWith(distDir)) return next();

            let stat: fs.Stats;
            try {
              stat = fs.statSync(targetPath);
              if (!stat.isFile()) return next();
            } catch {
              return next();
            }

            const ext = path.extname(targetPath).toLowerCase();
            const mime = STATIC_MIME[ext] ?? 'application/octet-stream';
            const acceptGzip = String(req.headers['accept-encoding'] ?? '').includes('gzip');
            const isImmutableAsset = urlPath.startsWith('/assets/');

            let rawBuf: Buffer;
            if (isRootHtml) {
              const htmlStr = fs
                .readFileSync(targetPath, 'utf8')
                .replace('</head>', `${swCleanupSnippet}\n  </head>`);
              rawBuf = Buffer.from(htmlStr, 'utf8');
            } else {
              rawBuf = fs.readFileSync(targetPath);
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', mime);
            res.setHeader(
              'Cache-Control',
              isImmutableAsset
                ? 'public, max-age=31536000, immutable'
                : 'no-cache'
            );
            res.setHeader('Vary', 'Accept-Encoding');

            if (acceptGzip && COMPRESSIBLE_EXTS.has(ext)) {
              const cacheKey = targetPath + (isRootHtml ? ':html' : '');
              const hit = gzCache.get(cacheKey);
              let gzBuf: Buffer;
              if (hit && hit.mtimeMs === stat.mtimeMs) {
                gzBuf = hit.buf;
              } else {
                gzBuf = zlib.gzipSync(rawBuf, { level: 6 });
                if (gzCache.size > 80) gzCache.clear();
                gzCache.set(cacheKey, { mtimeMs: stat.mtimeMs, buf: gzBuf });
              }
              res.setHeader('Content-Encoding', 'gzip');
              res.setHeader('Content-Length', String(gzBuf.length));
              res.end(req.method === 'HEAD' ? undefined : gzBuf);
              return;
            }

            res.setHeader('Content-Length', String(rawBuf.length));
            res.end(req.method === 'HEAD' ? undefined : rawBuf);
          });
        },
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: base,
          name: 'WECOM · Veloza',
          short_name: 'WECOM',
          description:
            'E-Commerce editorial WECOM con ofertas relámpago Veloza, visor 3D y prueba virtual.',
          theme_color: '#18181B',
          background_color: '#FFFFFF',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: [
            'index.html',
            'manifest.webmanifest',
            'icon.svg',
            'pwa-192x192.png',
            'apple-touch-icon.png',
            'assets/index-*.{js,css}',
            'assets/vendor-core-*.js',
          ],
          globIgnores: [
            'src/assets/**',
            '**/ort-wasm*',
            '**/ModelViewerStage*',
            '**/vendor-3d*',
            '**/vendor-physics*',
            '**/vendor-ai*',
            '**/vision_bundle*',
            '**/DiagnosticsPanel*',
            '**/SellerPublishModal*',
            '**/MerchantWorkspaceView*',
            '**/PromoStudioModal*',
            '**/og-cover.jpg',
          ],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/__/],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/.*\.(?:js|css|woff2?)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'wecom-runtime-assets',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/(?:src\/assets\/images|assets)\/.*\.(?:jpg|jpeg|png|webp|svg)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'wecom-product-images',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'scheduler',
        'three',
        '@react-three/fiber',
        '@react-three/drei',
      ],
    },
    optimizeDeps: {
      holdUntilCrawlEnd: true,
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'motion/react',
        'dexie',
        'dexie-react-hooks',
        'canvas-confetti',
        'lenis',
        'three',
        'three/examples/jsm/environments/RoomEnvironment.js',
        'three/examples/jsm/loaders/GLTFLoader.js',
        'three/examples/jsm/postprocessing/EffectComposer.js',
        'three/examples/jsm/postprocessing/OutputPass.js',
        'three/examples/jsm/postprocessing/RenderPass.js',
        'three/examples/jsm/postprocessing/UnrealBloomPass.js',
        '@react-three/fiber',
        '@react-three/drei',
        '@react-three/rapier',
        '@google/model-viewer',
        '@mediapipe/tasks-vision',
        '@huggingface/transformers',
        'mediabunny',
      ],
    },
    environments: {
      client: {
        dev: {
          sourcemap: false,
        },
      },
    },
    worker: {
      format: 'es' as const,
    },
    build: {
      chunkSizeWarningLimit: 1100,
      modulePreload: {
        resolveDependencies: (_filename, deps) =>
          deps.filter(
            (dep) =>
              !dep.includes('three') &&
              !dep.includes('rapier') &&
              !dep.includes('model-viewer') &&
              !dep.includes('transformers') &&
              !dep.includes('onnxruntime') &&
              !dep.includes('vision_bundle')
          ),
      },
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined;
            if (
              id.includes('/react-dom/') ||
              id.includes('/react/') ||
              id.includes('/scheduler/') ||
              id.includes('/motion/') ||
              id.includes('/framer-motion/') ||
              id.includes('/dexie')
            ) {
              return 'vendor-core';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
