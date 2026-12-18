# Stack Técnico Completo — WECOM · Veloza

> Inventario técnico verificado de herramientas, librerías, frameworks, skills, motores 3D/IA, APIs del navegador, persistencia y flujos de build/despliegue utilizados en el proyecto **WECOM · Veloza** (aplicación 100% frontend).

---

## 1. Frameworks Core y Lenguaje

| Tecnología | Versión (`package.json`) | Rol en el Proyecto |
| :--- | :--- | :--- |
| **React** + **React DOM** | `^19.0.1` | Motor de UI SPA basado en hooks, `React.lazy`, `Suspense` y concurrencia |
| **TypeScript** | `^7.0.2` | Tipado estático estricto (`ES2022`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`) |
| **Vite** | `^8.3.0` | Bundler, servidor de desarrollo (puerto `3000`) y splitting de chunks manuales |
| **@vitejs/plugin-react** | `^6.1.1` | Transformación JSX/React para Vite |
| **Tailwind CSS** + **@tailwindcss/vite** | `^4.3.3` | Framework de estilos utility-first v4 con tokens `@theme` en `src/index.css` |
| **Autoprefixer** | `^10.4.21` | Compatibilidad CSS multi-navegador |
| **esbuild** | `^0.28.2` | Transpilación rápida en pipeline de build y pruebas |

---

## 2. Animación, Scroll, Iconografía y Micro-interacciones

| Librería / API | Versión | Uso Concreto |
| :--- | :--- | :--- |
| **Motion** (`motion/react`) | `^12.23.24` | `LazyMotion` (`domAnimation`), `MotionConfig` (`reducedMotion="user"`), transiciones de tarjetas (`layoutId`), micro-estados táctiles (`whileTap`/`whileHover`) y subrayado animado |
| **Lenis** | `^1.3.30` | Scroll suave editorial en `src/components/SmoothScrollProvider.tsx` (modales con `data-lenis-prevent`) |
| **Lucide React** | `^0.546.0` | Sistema de iconografía vectorial consistente en toda la UI |
| **Canvas Confetti** (`canvas-confetti` + `@types/canvas-confetti`) | `^1.9.4` / `^1.9.0` | Celebraciones visuales en gamificación e hitos del carrito |
| **View Transitions API** (`document.startViewTransition`) | API nativa Web | Transiciones suaves entre vistas y cambio de láminas con fallback seguro (`src/utils/viewTransition.ts`) |
| **Web Audio API + Vibration API** | APIs nativas Web | Síntesis de audio UI/reels (`src/utils/soundFx.ts`, `src/utils/promoAudioSynth.ts`) y feedback háptico (`src/utils/haptics.ts`) |

---

## 3. Ecosistema 3D, Física y Visores de Producto

| Librería | Versión | Uso Concreto |
| :--- | :--- | :--- |
| **Three.js** (`+ @types/three`) | `0.183.2` / `^0.183.0` | Motor WebGL base, materiales PBR (`src/components/three/studioMaterials.ts`), `RoomEnvironment`, `GLTFLoader` y postprocesado (`EffectComposer`, `UnrealBloomPass`) |
| **@react-three/fiber** | `^9.0.0` | Renderizado declarativo de escenas 3D en React (`ProductStage3D`, `SellerPublish3DStage`, `src/components/games3d/`, `src/components/three/`) |
| **@react-three/drei** | `^10.0.0` | Helpers 3D (controles de órbita, entorno, luces, geometrías) |
| **@react-three/rapier** | `^2.0.0` | Motor de física 3D (WASM) para minijuegos (`CouponCatch3D`) y fallback 2D cuando no hay WebGL |
| **@google/model-viewer** | `^4.4.0` | Web Component (`src/components/ModelViewerStage.tsx`) para inspección `.glb`/`.gltf` y AR con lazy-load exclusivo |

### Visores 2D / 2.5D propios (Client-Side)
- `src/components/EditorialProductShowroom.tsx`: visor de 5 láminas (`Estudio`, `Medidas`, `En Uso`, `180°`, `Macro`), lupa `2.2×`, comparador *Macro vs. Base* e inclinación parallax.
- `src/components/InteractiveDepth25DView.tsx`: desplazamiento parallax en `<canvas>` a partir de mapas de profundidad.
- `src/components/OpticalLoupe.tsx`: lupa óptica de precisión `2.2×`.
- `src/utils/recolorProductCanvas.ts` y `src/utils/variantRecolorEngine.ts`: recoloreado de variantes en tiempo real en Canvas 2D preservando volumen y fondo `#F5F1E8`.

---

## 4. Inteligencia Artificial, Visión por Computador y Media en el Navegador

| Librería / Modelo / API | Versión / ID | Web Worker / Módulo | Función |
| :--- | :--- | :--- | :--- |
| **@huggingface/transformers** (ONNX Runtime Web / WebGPU + WASM `q8`) | `^4.3.2` | `src/workers/depthMap.worker.ts` (`onnx-community/depth-anything-v2-small`) | Estimación neuronal de mapas de profundidad con `numThreads = 1` y fallback heurístico |
| **@huggingface/transformers** (CLIP) | `^4.3.2` | `src/workers/visualSearch.worker.ts` (`Xenova/clip-vit-base-patch32`) | Búsqueda visual por imagen mediante similitud de embeddings en navegador |
| **@huggingface/transformers** (Image-to-Text) | `^4.3.2` | `src/workers/autoCatalog.worker.ts` (`Xenova/vit-gpt2-image-captioning`) | Etiquetado/descripción automática al publicar piezas desde foto |
| **@mediapipe/tasks-vision** (`FaceLandmarker`) | `^1.4.0` | `src/components/TryOnModal.tsx` + `src/utils/mediapipeConsoleGuard.ts` | Probador virtual 2.5D con cámara en vivo para gafas y audífonos |
| **Mediabunny** + **WebCodecs** + **OffscreenCanvas** | `^1.66.7` | `src/workers/promoVideo.worker.ts` | Renderizado real de Reels MP4 en navegador con audio sintetizado |
| **Canvas 2D + SVG determinístico** | APIs nativas Web | `promoFlyerCanvas.ts`, `multiViewGenerator.ts`, `qrSvg.ts`, `photoQualityGate.ts` | Flyers QR (`?sku=`), 5 vistas desde 1 foto, control de nitidez/exposición sin EXIF y comprobantes con QR |

> Adicionalmente, `src/utils/aiVideoProviders.ts` y `src/utils/aiProductStagingAdapter.ts` definen contratos tipados para pasarelas externas (Kling 3.0, Veo 3.1, Seedance 2.0, fal.ai, Replicate, Runway y Higgsfield), operando en modo de simulación local offline cuando no hay gateway configurado.

---

## 5. Persistencia Local, Datos, Seguridad y PWA

| Librería / Tecnología | Versión | Uso Concreto |
| :--- | :--- | :--- |
| **Dexie.js** | `^4.4.7` | Base de datos IndexedDB (`WecomVelozaDB` v6 en `src/db/wecomDb.ts`) para productos, órdenes Escrow, analítica, favoritos, tiendas, promociones, usuarios, conversaciones y mensajes |
| **dexie-react-hooks** (`useLiveQuery`) | `^4.4.0` | Suscripción reactiva en tiempo real entre interfaz comprador/comerciante e IndexedDB |
| **localStorage** | API nativa Web | Estado de carrito, sesión (`wecom_auth_session_v1`), cupones, rachas y premios |
| **vite-plugin-pwa** (Workbox) | `^2.0.0` | Service Worker offline (`dist/sw.js`), Web App Manifest (`#F5F1E8`), precaché selectiva (excluyendo WASM/3D pesados) y caché runtime de imágenes y Google Fonts |
| **DLP & Sanitización** | Módulos internos | Enmascaramiento de teléfonos/enlaces en chat pre-compra (`MessagesCenterModal.tsx`), exportación segura de pedidos (`MerchantOrdersBoard.tsx`) y comprobantes con QR (`checkout.ts`, `qrSvg.ts`) |

---

## 6. Testing, Calidad y Linting

| Herramienta | Versión | Uso Concreto |
| :--- | :--- | :--- |
| **Vitest** | `^5.1.2` | Runner de pruebas unitarias y de integración (`32` archivos, `128` tests en `src/**/__tests__/**/*.test.ts`) |
| **jsdom** | `^31.3.0` | Entorno DOM simulado para pruebas de componentes React 19 |
| **fake-indexeddb** | `^6.2.9` | Simulación completa de IndexedDB en Vitest para pruebas de `WecomVelozaDB` |
| **TypeScript (`tsc --noEmit`)** | `^7.0.2` | Validación de tipos en `npm run lint` y `npm run check` |
| **@types/node**, **@types/react**, **@types/react-dom** | `^22.14.0` / `^19.3.0` | Definiciones de tipos para Node, pruebas `fs` y React 19 |

---

## 7. Skills y Lineamientos de Diseño e Ingeniería Aplicados

Registrados en `skills-lock.json` y guías del entorno de desarrollo:

1. **`frontend-design`** (`anthropics/skills`, `skills/frontend-design/SKILL.md`): dirección de arte editorial de alto contraste (`#F5F1E8` arena cálida, tinta `#1A1816`, acentos `#C84B28` / `#045743` / `#C49A45`), tipografía `Plus Jakarta Sans` + `JetBrains Mono` (`tabular-nums`), jerarquía visual editorial y control de CTAs.
2. **`impeccable`** (`pbakaus/impeccable`, `.agents/skills/impeccable/SKILL.md`): contraste AAA, espaciado rítmico, accesibilidad en modales (`src/hooks/useDialogA11y.ts`), targets táctiles mínimos (`44×44px`) y eliminación de ruido visual (`0 (0)`).
3. **Skills de sistema aplicados en la arquitectura:**
   - **`pwa-integration`**: configuración de `vite-plugin-pwa`, manifest, íconos en `public/`, `OfflineStatusBanner` y `src/hooks/usePWAInstall.ts`.
   - **`threejs`**: materiales PBR, `disposeMaterialResources`, detección de soporte WebGL (`src/utils/webglSupport.ts`) y chunks separados 3D/física.
   - **`applet-seo`**: meta tags OpenGraph, Twitter Card, Schema.org JSON-LD (`OnlineStore`), `public/robots.txt`, `public/sitemap.xml` y `public/404.html`.
   - **`image-generation`**: activos editoriales locales en `src/assets/images/` copiados en build mediante `copy-unbundled-src-assets` en `vite.config.ts`.

---

## 8. CI/CD, Hosting y Empaquetado

- **Scripts (`package.json`):** `dev` (`vite --port=3000 --host=0.0.0.0`), `build` (`vite build`), `preview`, `clean`, `lint` (`tsc --noEmit`), `test` (`vitest run`), `check` (`tsc --noEmit && vitest run && npm run build`).
- **GitHub Actions (`.github/workflows/ci.yml` y `.github/workflows/static.yml`):** Node `22`, `npm ci`, `npm run check` en PRs (`ci.yml`) y validación + `npm run build` con `VITE_BASE_PATH` dinámico y despliegue a **GitHub Pages** (`static.yml`, `actions/deploy-pages@v4`).
- **Despliegue alternativo configurado:**
  - **Vercel (`vercel.json`):** SPA rewrites hacia `/index.html`, `Cache-Control: no-cache` para `/sw.js` y `manifest.webmanifest`, y caché inmutable de 1 año para `/assets/*`.
  - **Netlify (`netlify.toml`):** build `npm run build` desde `dist/`, redirect `/* -> /index.html` (`200`) y cabeceras PWA equivalentes.
- **Code Splitting (`vite.config.ts`):** separación en `vendor-react`, `vendor-motion`, `vendor-db`, `vendor-3d`, `vendor-physics` y `vendor-ai`, además de carga diferida (`React.lazy`) en vistas secundarias, modales y workers de IA.
