# Radar Tecnológico, Hoja de Ruta y Prompts de Evolución: WECOM · Veloza (2025–2026)

**Proyecto:** WECOM · Veloza (100% Frontend — React + TypeScript + Tailwind CSS)  
**Estética Base:** Editorial Arena (`#F5F1E8`), retícula `1px`, barra lateral fija (`56px`), Header compacto (`<= 100px`), grilla 4 columnas (`01 / 02`), precios en `COP` y motor de conversión `ec_gamify_v1`.  
**Objetivo:** Llevar la tienda hacia una experiencia tipo app nativa con inspección 3D ligera, IA 100% client-side (WebGPU/WASM) y arquitectura PWA escalable a +200 productos sin depender de servidores externos.

---

## 1. Radar Tecnológico Frontend (100% Client-Side, 2025–2026)

Tras analizar el ecosistema actual (documentación oficial de **Hugging Face Transformers.js**, **Google AI Edge MediaPipe**, **Motion**, **LogRocket**, **Dexie.js**, **Needle / Tripo** y el proyecto de try-on **2.5D MediaPipe + WebGL**), estas son las **6 tecnologías de mayor impacto** que operan íntegramente en el navegador sin romper el presupuesto de FPS ni la estética `#F5F1E8`:

| Tecnología / Librería | Qué aporta al usuario | Peso / Impacto en rendimiento | Por qué encaja con nuestra estética editorial-Temu |
| :--- | :--- | :--- | :--- |
| **1. `motion` (antes Framer Motion) + `View Transitions API` + `Vaul`** | Transiciones compartidas (`layoutId`) al abrir un producto desde la grilla de 4 columnas, físicas de resorte (`useSpring`) en la tarjeta inclinada `-3deg`, drawers táctiles arrastrables en móvil (*Tu Selección*) y micro-vibración háptica (`navigator.vibrate`) en ruleta/raspa y gana. | `motion` (`~18–34 kB` gzip con `LazyMotion`), `Vaul` (`~6 kB`), `View Transitions` (`0 kB` nativo). Acelerado por GPU en compositor (`transform`/`opacity`), manteniendo 60 FPS constantes. | Convierte las líneas `1px` y tarjetas flotantes en una interfaz física y reactiva: el usuario siente la precisión editorial al abrir fichas y el "golpe" táctil estilo Temu al ganar cupones. |
| **2. `@google/model-viewer` + `React Three Fiber` (carga diferida)** | Permite girar productos en 360°, hacer *pinch-to-zoom*, cambiar acabados/materiales en vivo y activar vista AR en móvil desde la ficha a pantalla completa, mostrando primero un *poster* estático sin bloquear el primer pintado. | `<model-viewer>` carga *lazy* (`loading="lazy"`) con `poster` instantáneo; los modelos `.glb` comprimidos con Draco/Meshopt pesan `300 KB–1.5 MB` y se descargan solo al pulsar *"Vista 3D"*. | Respeta la limpieza de `#F5F1E8` y las marcas de agua gigantes: el objeto 3D flota sin cajas ni marcos pesados directamente sobre el lienzo editorial de la categoría. |
| **3. `@mediapipe/tasks-vision` (`FaceLandmarker` + `ImageEmbedder`)** | Probador virtual (*Virtual Try-On*) en tiempo real con cámara para **Optics & Film** (gafas/lentes) y accesorios faciales usando 478 puntos faciales + matriz de rotación 3D, sin enviar video ni fotos a ningún servidor. | Runtime WASM + delegado GPU; usando sprites 2.5D multi-ángulo (`40–120 KB` por SKU) en lugar de CAD pesados, corre a 60 FPS en Safari iOS y Chrome móvil con privacidad total. | Permite lanzar un probador instantáneo en **Optics & Film** con HUD minimalista de 1px y botón directo *"Drop in the basket"* al verse puesto el producto. |
| **4. `@huggingface/transformers` (v4 con WebGPU) + Chrome Prompt API** | Búsqueda visual (*sube una foto y encuentra productos similares en WECOM*) mediante embeddings locales (`feature-extraction`) y asistente inteligente en el `Command Palette` con aceleración WebGPU y fallback a WASM SIMD dentro de un Web Worker. | Librería modular; los pesos cuantizados (4-bit/8-bit) se descargan **una sola vez** bajo demanda (al usar búsqueda visual) y quedan cacheados en el navegador para uso offline. | Eleva el buscador `Ctrl+K` / `⌘K` por encima de cualquier tienda tradicional sin pagar APIs externas ni exponer datos del usuario. |
| **5. `Dexie.js` (IndexedDB) + `Comlink` (Web Workers)** | Escala el catálogo local de 24 a +200 productos con consultas indexadas (`liveQuery`), historial real de eventos (vistas, clics, conversiones, búsquedas) y analítica instantánea en el Dashboard **WECOM STORE** sin congelar el hilo principal. | `Dexie.js` (`~25 kB` gzip) + `Comlink` (`~1.1 kB`). Soporta cientos de MB frente al límite de `5 MB` de `localStorage`, moviendo cálculos de KPIs y embeddings a un Web Worker. | Mantiene la navegación de páginas `01 / 02`, filtros y dashboard administrativo instantáneos (`INP < 200 ms`) incluso con catálogos grandes. |
| **6. `vite-plugin-pwa` (Workbox)** | Convierte **WECOM · Veloza** en una app instalable en escritorio y móvil (pantalla completa, ícono propio) con precaché del *App Shell* y disponibilidad offline completa del catálogo y carrito. | `0 kB` de impacto en UI; Workbox gestiona el Service Worker y estrategias *Stale-While-Revalidate* para imágenes y assets de producto. | Refuerza la sensación de boutique-app exclusiva estilo mobile-first sin depender de App Store ni Play Store. |

> **Nota de arquitectura clave (WebGPU & Memoria):** Como documentan las guías de ingeniería WebGPU en navegador (Hugging Face y Niraj Kumar), los modelos de IA deben seguir una **escalera de capacidades** (`WebGPU` → `WebAssembly SIMD` → `heurística local`) y ejecutarse siempre dentro de un **Web Worker** para que los 60 FPS de la UI nunca se bloqueen durante la inferencia.

---

## 2. Hoja de Ruta Evolutiva (4 Fases)

### Fase 1 — Experiencia Táctil, Físicas de Arrastre y Pulido Editorial
* **Objetivo:** Dar sensación de app nativa a 60 FPS sobre la arquitectura actual.
* **Alcance:**
  * Sustituir cambios bruscos de estado por **`LazyMotion` (`motion/react`)** con `layoutId` compartido entre la tarjeta de la grilla (`01 / 02`) y la vista de detalle a pantalla completa.
  * Integrar **Vaul** (o gestos de arrastre con amortiguación elástica) en el drawer lateral **"Tu Selección"** y modales móviles para cerrar deslizando.
  * Añadir **Lenis** (scroll suave calibrado, desactivado automáticamente bajo `prefers-reduced-motion`) y una utilidad **`haptics.ts`** (`navigator.vibrate`) para micro-pulsos en ruleta, tarjeta raspa y gana, desbloqueo de escalones de regalo y `Drop in the basket`.
  * Envolver cambios de página `01 ↔ 02` con `document.startViewTransition` (con fallback transparente si el navegador no lo soporta).

### Fase 2 — Inspección 3D Ligera y Showroom Interactivo
* **Objetivo:** Evolucionar la vista de detalle y categorías estrella (`Tech Core`, `Footwear Studio`, `Optics & Film`, `Living Objects`) hacia inspección espacial 360° sin sacrificar carga inicial.
* **Alcance:**
  * Crear un componente **`ProductStage3D`** basado en **`@google/model-viewer`** (carga diferida con `loading="lazy"` y `poster` inmediato usando la foto actual del producto).
  * Implementar un **conmutador editorial `2D / 3D / Ángulos`** en la vista de detalle a pantalla completa: por defecto muestra la fotografía editorial instantánea; al activar `3D`, permite rotar 360°, hacer zoom táctil, alternar **iluminación Estudio / Noche** y cambiar variantes de color/material (`variantName` o fallback por shader/filtro CSS calibrado si el SKU aún no tiene `.glb`).
  * Añadir **hotspots minimalistas `1px`** sobre el modelo (ej. *Driver Planar*, *Chasis Titanio*, *Suela Carbon*) que revelan especificaciones técnicas sin saturar el lienzo `#F5F1E8`.

### Fase 3 — IA Local en el Navegador & Personalización Real
* **Objetivo:** Activar funciones inteligentes 100% client-side con costo cero de servidor.
* **Alcance:**
  * **Probador Virtual 2.5D (`TryOnModal.tsx`)** para la categoría **Optics & Film** (y gorras/accesorios) usando **`@mediapipe/tasks-vision` (`FaceLandmarker`)**: alinea las gafas con los puntos oculares y rotación de cabeza en vivo sobre `<canvas>` con botón de captura y *"Drop in the basket"*.
  * **Búsqueda Visual en `CommandPalette` (`Ctrl+K`):** Botón *"Buscar por foto"* que ejecuta un extractor de embeddings en un **Web Worker** (`@huggingface/transformers` con `device: 'webgpu'` y fallback `wasm`), comparando similitud coseno contra los vectores precalculados de los productos del catálogo.
  * **Motor de Recomendación Local:** Reordenamiento dinámico de sugerencias *"Para ti"* y *add-ons* del carrito según categorías vistas, tiempo de permanencia y rango de precio en `COP` del usuario.

### Fase 4 — PWA Offline, Catálogo +200 SKUs & Analítica Viva en WECOM STORE
* **Objetivo:** Convertir el prototipo en una plataforma instalable, veloz a escala y con métricas 100% reales.
* **Alcance:**
  * Migrar catálogo y analítica a **IndexedDB con `Dexie.js`** (`products`, `events`, `orders`, `searchLogs`) manteniendo `ec_gamify_v1` sincronizado.
  * Conectar cada interacción real de la tienda (`view_product`, `add_to_cart`, `coupon_applied`, `game_played`, `checkout_completed`) para alimentar en tiempo real las gráficas semanales, KPIs y Top Productos del Dashboard **WECOM STORE** mediante `useLiveQuery`.
  * Configurar **`vite-plugin-pwa`** con `manifest.webmanifest`, íconos de marca WECOM y caché de assets para funcionamiento offline completo.

---

## 3. Prompts Listos para Google AI Studio (Fase 1 y Fase 2)

> **Instrucción de uso:** Copia y pega cada bloque completo en **Google AI Studio** sobre tu repositorio actual de **WECOM · Veloza**. Están diseñados para ser modulares y preservar intacto el diseño `#F5F1E8`, los cupones, los precios en `COP` y `ec_gamify_v1`.

---

### PROMPT FASE 1 — Experiencia Táctil, Motion y Micro-interacciones Nativas

```markdown
Actúa como un **Senior Frontend Engineer & Design Technologist** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, 100% frontend).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **NO reescribas desde cero** los componentes ni alteres la estética editorial arena (`#F5F1E8`), las líneas divisorias de `1px`, la barra lateral fija de `56px`, el Header compacto de 2 niveles (`<= 100px`), los precios en `COP`, ni el estado de gamificación en `localStorage` (`ec_gamify_v1`).
2. **NO modifiques** la lógica de cupones (`WECOM30`, `VELOZA35`, `VELOZA40`, `VELOZA25`, `ENVIOGRATIS`), la ruleta, la tarjeta raspa y gana, el minijuego flash, ni el checkout simulado salvo para añadir los ganchos de animación/háptica solicitados.
3. Respeta estrictamente `prefers-reduced-motion: reduce` en **todas** las animaciones, scrolls suaves y vibraciones.
4. Entrega **únicamente los archivos nuevos o modificados** (y los comandos `npm install` necesarios), con TypeScript estricto sin `any`.

### OBJETIVO DE LA FASE 1: SENSACIÓN TÁCTIL Y FLUIDEZ TIPO APP NATIVA (60 FPS)
Implementa las siguientes 4 mejoras modulares sobre el código actual:

#### 1. Utilidad de Feedback Háptico Web (`src/utils/haptics.ts`)
- Crea una utilidad ligera segura para SSR/navegadores sin soporte (`typeof navigator !== 'undefined' && 'vibrate' in navigator`), que además se desactive si el usuario tiene `prefers-reduced-motion: reduce`.
- Expón patrones semánticos cortos:
  - `tap()` -> `[8]`
  - `success()` -> `[12, 30, 18]`
  - `reward()` -> `[15, 25, 15, 25, 30]`
  - `tick()` -> `[5]`
- Conecta `haptics` en: botón `Drop in the basket`, desbloqueo de escalón de regalo en el carrito, giro/premio de la Ruleta, toque ganador en el Minijuego Flash y revelado en Raspa y Gana.

#### 2. Transiciones Compartidas y Físicas Editorial-Táctiles (`motion`)
- Instala/usa `motion` (`motion/react` con `LazyMotion` y `domAnimation` en el root para minimizar peso).
- **Conexión Grilla → Vista de Detalle:** Añade `layoutId={`product-card-${product.id}`}` en la imagen principal de la tarjeta flotante/grilla editorial y en el contenedor de imagen de la vista de detalle a pantalla completa, con transición spring calibrada (`stiffness: 320, damping: 30, mass: 0.8`).
- **Micro-interacción en botones y píldoras:** Añade `whileTap={{ scale: 0.97 }}` en el botón `Drop in the basket`, selectores de variantes/ángulos y botones de cupones.
- **Drawer "Tu Selección" táctil:** Envuelve o mejora el drawer del carrito (usando `vaul` en móvil o `motion` con `drag="x"` / `dragConstraints` en escritorio) para permitir cerrarlo deslizando con gesto natural y resorte limpio.

#### 3. Transición Editorial entre Páginas (`01 ↔ 02`) con View Transitions API
- Crea un helper `src/utils/viewTransition.ts` que ejecute el cambio de página (`01 / 02`) o filtro de categoría dentro de `document.startViewTransition(() => ...)` cuando esté disponible (y sin `prefers-reduced-motion`), con fallback instantáneo en navegadores que no lo soporten.
- Añade en CSS global una transición limpia de `180ms` (`opacity` + leve desplazamiento vertical de `6px`) para `::view-transition-old(root)` y `::view-transition-new(root)`.

#### 4. Scroll Suave Editorial (`lenis`)
- Crea un hook/componente `src/components/SmoothScrollProvider.tsx` con `lenis` (`lerp: 0.1`, `smoothWheel: true`) que se desactive automáticamente dentro de contenedores con scroll interno (como el Drawer del carrito, modales o Command Palette) y bajo `prefers-reduced-motion: reduce`.

### VERIFICACIÓN FINAL
Al terminar, indícame:
- Lista exacta de paquetes instalados (`motion`, `lenis`, `vaul` si aplica).
- Archivos creados/editados y confirmación de que `tsc --noEmit` y `npm run build` pasan sin errores.
```

---

### PROMPT FASE 2 — Inspección 3D Ligera y Showroom Interactivo (60 FPS)

```markdown
Actúa como un **Senior Creative Technologist & WebGL/3D Frontend Engineer** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las mejoras de la Fase 1 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Rendimiento ante todo:** El renderizado inicial de la grilla de 4 columnas (`01 / 02`) **NO debe cargar ningún canvas WebGL ni librería 3D** hasta que el usuario entre a la vista de detalle y pulse activar el modo `3D / 360°`.
2. **Estética intacta:** Mantén el fondo `#F5F1E8`, las líneas `1px`, la marca de agua tipográfica gigante de fondo y el flujo de compra `Drop in the basket` + `ec_gamify_v1`.
3. **Resiliencia sin modelos externos:** Como el proyecto es 100% frontend y algunos productos pueden no tener todavía un archivo `.glb` real asignado, el visor debe soportar:
   - Modelo `.glb` real vía `@google/model-viewer` cuando `product.model3dUrl` exista.
   - **Modo Showroom 2.5D/3D Procedural de Respaldo** (órbita interactiva por arrastre `rotateX/rotateY` con iluminación especular dinámica + sombra de contacto reactiva sobre la imagen real del producto) cuando `product.model3dUrl` no esté definido, de modo que **los 24 productos funcionen al 100% desde el minuto uno**.

### OBJETIVO DE LA FASE 2: SHOWROOM 3D INTERACTIVO EN LA FICHA DE PRODUCTO
Implementa los siguientes módulos:

#### 1. Extensión Segura del Catálogo (`src/types/product.ts` y datos de productos)
- Añade propiedades **opcionales** al tipo `Product`:
  - `model3dUrl?: string`
  - `hotspots?: Array<{ id: string; label: string; detail: string; position: string; xPct: number; yPct: number }>`
  - `lightingPreset?: 'studio' | 'warm' | 'night'`
- Agrega al menos 3–4 `hotspots` técnicos reales (ej. materiales, batería, óptica, suela) a los productos estrella de `Tech Core`, `Footwear Studio` y `Optics & Film`.

#### 2. Componente Lazy `src/components/ProductStage3D.tsx`
- Carga `@google/model-viewer` de forma diferida (`React.lazy` + `Suspense`) solo cuando el usuario selecciona la pestaña **`Vista 3D`** dentro de la vista de detalle a pantalla completa.
- Si el producto tiene `model3dUrl`:
  - Renderiza `<model-viewer>` con `camera-controls`, `auto-rotate`, `shadow-intensity="1"`, `poster={product.image}`, `loading="eager"`, fondo transparente (`background-color: transparent`) para que se vea el fondo `#F5F1E8` y la marca de agua detrás, y botón **AR** en dispositivos compatibles (`ar ar-modes="webxr scene-viewer quick-look"`).
- Si el producto NO tiene `model3dUrl` (respaldo 100% funcional):
  - Renderiza un **Showroom Espacial Interactivo** con arrastre de puntero (`onPointerMove` / `onPointerDown`) que inclina el producto en perspectiva 3D (`perspective(1100px)`), proyecta un brillo especular que sigue al cursor y desplaza la sombra de contacto en sentido opuesto, permitiendo zoom `1x → 1.75x`.
- **Hotspots Editoriales (`1px`):** Renderiza pines circulares minimalistas sobre el producto que al hacer clic o hover muestran una ficha técnica flotante en tipografía monospace sin tapar el objeto.

#### 3. Conmutador Editorial en la Vista de Detalle
- Añade una barra segmentada minimalista (`1px solid`, estilo editorial) sobre/bajo el visor de producto:
  - `[ FOTOS ]` (vista actual con selector de ángulos)
  - `[ VISTA 3D / 360° ]` (activa `ProductStage3D`)
  - `[ LUZ: DÍA / NOCHE ]` (alterna la temperatura e intensidad de iluminación del escenario manteniendo la legibilidad del texto).
- Añade un indicador discreto de guía (`"Arrastra para girar · Scroll/Pinch para zoom"`) que desaparece tras la primera interacción del usuario.

### VERIFICACIÓN FINAL
Al terminar, confirma:
1. Que el bundle inicial no carga WebGL en la página principal (`lazy` chunk separado).
2. Que los 24 productos funcionan sin errores en el modo `VISTA 3D / 360°` (tanto con `.glb` como con el Showroom de respaldo).
3. Que `tsc --noEmit` y `npm run build` terminan en `exit 0`.
```
