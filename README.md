# WECOM · Veloza — E-Commerce Editorial de Alta Conversión (100% Frontend)

**WECOM · Veloza** es una aplicación e-commerce 100% client-side que combina diseño editorial de retícula `1px` sobre crema cálido (`#F5F1E8`) con mecánicas de alta conversión, IA en el navegador, persistencia local en IndexedDB y soporte PWA instalable offline.

## Arquitectura 100% Frontend
- **Capa Visual & Física:** React 19 + TypeScript estricto, Tailwind CSS v4, `Lenis` (scroll suave con `data-lenis-prevent` en modales/drawers), `Motion` (`LazyMotion` + `layoutId`), `View Transitions API` y retroalimentación háptica (`haptics.ts`).
- **Showroom 3D & IA Diferida (*Lazy*):**
  - `@google/model-viewer` en chunk separado con iluminación `DÍA / NOCHE` y *hotspots*.
  - Probador Virtual 2.5D (`TryOnModal`) con `@mediapipe/tasks-vision` (478 puntos faciales, WebGPU/WASM con respaldo manual).
  - Búsqueda Visual por foto en Web Worker (`@huggingface/transformers` CLIP con respaldo cromático local).
- **Marketplace, Escrow & Escala:**
  - Chat de negociación (`NegotiationDrawer`) con filtro DLP anti-evasión y tokens `PriceLockToken` de 15 minutos compatibles con cupones.
  - Seguimiento de custodia **Escrow** (`OrderEscrowTracker`) con PIN de 6 dígitos y código QR SVG determinístico sin dependencias externas.
  - Comparador editorial `1px` de hasta 3 productos con bandas de mercado `P25 / P50 / P75`.
  - Motor de catálogo e insights en **Dexie.js (IndexedDB)** escalable a **216+ SKUs** en 1 clic.
- **PWA Offline:** `vite-plugin-pwa` (`manifest.webmanifest`, `sw.js`, caché de catálogo e imágenes de producto).

## Comandos

```bash
npm install
npm run dev      # Servidor local en http://localhost:3000
npm run lint     # Verificación estricta de TypeScript (tsc --noEmit)
npm run test     # Suite de pruebas automatizadas con Vitest
npm run check    # Pipeline completo: tsc --noEmit && vitest run && npm run build
npm run build    # Compilación de producción en dist/
npm run preview  # Vista previa local del build de producción
```

## Guía de Despliegue (Vercel / Cloudflare Pages / Netlify)
Al ser una SPA + PWA estática 100% frontend, solo necesitas publicar la carpeta `dist/`:

- **Comando de build:** `npm run build`
- **Directorio de salida:** `dist`
- **Cabeceras recomendadas** (`_headers` en Cloudflare Pages / Netlify o `vercel.json`):
  - `Service-Worker-Allowed: /` para `/sw.js`
  - `Cache-Control: no-cache` para `/sw.js` y `/manifest.webmanifest`
  - `Cache-Control: public, max-age=31536000, immutable` para `/assets/*`
  - Opcional para aceleración WASM multi-hilo: `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Embedder-Policy: credentialless` (verificando compatibilidad con fuentes externas cacheadas).
