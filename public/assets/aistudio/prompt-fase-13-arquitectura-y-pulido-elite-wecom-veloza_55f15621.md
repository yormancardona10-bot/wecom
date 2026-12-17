# Prompt de Ejecución: Fase 13 — Arquitectura de Élite, Micro-Detalles UX y Auditoría Integral (`WECOM · Veloza`)

**Basado en la auditoría directa de `resumen-repositorio-wecom-veloza.md`:**
- Stack confirmado: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `motion` + `lenis` + `dexie` + `vite-plugin-pwa`.
- Estética y reglas intactas: `#F5F1E8`, retícula `1px`, tarjetas con vista previa difuminada en reposo, sistema unificado `ActionButton`, precios en `COP`, `ec_gamify_v1`, `wecomDb.ts` y `data-lenis-prevent` en todos los modales y drawers.

> **Instrucción de uso:** Copia y pega el bloque completo en **Google AI Studio** para ejecutar la **Fase 13** sobre tu repositorio actual.

---

## PROMPT FASE 13 — Optimización de Bundle, Accesibilidad WCAG 2.2, Fuente Única en Dexie y Micro-Detalles UI

```markdown
Actúa como un **Principal Frontend Architect, Design Systems Engineer & Performance Auditor** trabajando sobre mi repositorio existente **WECOM · Veloza** (React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `motion` + `lenis` + `dexie` + `vite-plugin-pwa`).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Identidad intacta:** Conserva `#F5F1E8`, divisiones `1px`, barra lateral fija de `56px`, `CompactHeader` (`<= 100px`), tarjetas difuminadas en reposo, el sistema `ActionButton`, precios en `COP`, cupones (`WECOM30`, `VELOZA35`, `VELOZA40`, `VELOZA25`, `ENVIOGRATIS`) y `ec_gamify_v1`.
2. **Usa todas tus herramientas de ingeniería y verificación disponibles:** Inspecciona los archivos reales antes de editar, verifica imports y tipos, ejecuta `npm run check` (`tsc --noEmit && vitest run && npm run build`), analiza los tamaños de chunks generados en `dist/assets/` y corrige cualquier advertencia o regresión hasta terminar en `exit 0`.
3. **Scroll y accesibilidad:** Todo nuevo modal, toast o drawer debe respetar `prefers-reduced-motion: reduce`, `data-lenis-prevent` y foco visible.
4. Entrega TypeScript estricto sin `any`.

---

### OBJETIVO DE LA FASE 13: ARQUITECTURA LIMPIA, RENDIMIENTO Y MICRO-DETALLES DE ÉLITE

#### 1. Carga Diferida (`React.lazy`) en `src/App.tsx` para Acelerar el Primer Pintado
Actualmente `App.tsx` solo carga de forma diferida `ProductStage3D` y `TryOnModal`, mientras importa de forma síncrona el Dashboard y ~14 modales/drawers (`DashboardView`, `CartDrawer`, `CheckoutFlowModal`, `GamificationHubModal`, `NegotiationDrawer`, `OfficialStoresModal`, `SellerPublishModal`, `BundleBuilderModal`, `HelpConciergeDrawer`, `CompareModal`, `MysteryBoxModal`, `WatchlistModal`, `WelcomeModal`, `CommandPaletteModal`).
- Convierte a `React.lazy(() => import(...))` todos los modales, drawers bajo demanda y `DashboardView`, envolviéndolos en `<Suspense fallback={null}>` (o un fallback editorial mínimo `1px` para vistas de pantalla completa como `DashboardView`).
- Mantén síncronos únicamente los componentes visibles en el primer pantallazo (`CompactHeader`, `SlimRail`, `EditorialColumnsGrid`, `TrustFooterStrip`, `CompareTray`, `LiveSocialProofToast`).
- En `vite.config.ts`, verifica que `manualChunks` siga aislando `vendor-react`, `vendor-motion` y `vendor-db`, y que el chunk inicial (`index-*.js`) disminuya en KB.

#### 2. Corrección de Accesibilidad (`WCAG 2.2`) en `src/components/EditorialColumnsGrid.tsx`
Actualmente cada tarjeta de categoría usa `<article role="button" tabIndex={0}>` con botones hermanos (`ActionButton` de Watchlist y Comparar) anidados en su interior, lo cual viola la jerarquía interactiva de lectores de pantalla.
- Elimina `role="button"` y `tabIndex={0}` del `<article>`.
- Convierte el CTA inferior **`Explore`** en un `<ActionButton>` (o enlace interactivo real) con técnica *stretched link* (`after:absolute after:inset-0 after:z-0`) para mantener toda la columna clicable con el ratón y accesible por teclado.
- Coloca las micro-acciones superiores (`Watchlist` y `± Comparar`) como hermanos en `relative z-10` para que tengan foco independiente sin anidamiento ni necesidad de `e.stopPropagation()` forzado.

#### 3. Fuente Única de Verdad para Órdenes en `Dexie.js` (`DashboardView.tsx` + `useStore.ts`)
Actualmente `DashboardView` recibe `orders` por props desde `useStore` mientras también consulta `wecomDb.orders` con `useLiveQuery`.
- Unifica el flujo para que **`wecomDb.orders` (vía `useLiveQuery`) sea la única fuente de verdad** para historial de órdenes, estado *Escrow* (`HELD_IN_ESCROW` → `RELEASED` / `DISPUTE_FROZEN`) y métricas de **WECOM STORE**.
- Si `useStore` mantiene órdenes en memoria o `localStorage` por compatibilidad inicial, migra/sincroniza de forma idempotente hacia `wecomDb.orders` al inicio y elimina la prop duplicada en `DashboardView`.

#### 4. Auditoría y Limpieza de `package.json`
En `package.json` aparecen dependencias orientadas a backend/servidor (`express`, `dotenv`, `@google/genai`, `@types/express`, `tsx`) en un proyecto 100% frontend.
- Inspecciona todo el repositorio para confirmar si algún script o archivo activo (`server.js`, scripts CLI o imports en `src/`) las utiliza realmente.
- Si NO se usan en el código activo ni en la app web, elimínalas de `package.json` (sin romper `npm run dev`, `test`, `lint` o `build`). Si algún script auxiliar las usa, documenta exactamente cuál en el reporte final y déjalas intactas.

#### 5. Micro-Detalles UI de Alta Gama (Toasts Unificados + Números Animados)
Eleva la sensación de producto terminado inspirándote en librerías especializadas (`sonner` / `NumberFlow`):
- **Sistema de Toasts Editorial Unificado (`src/components/ui/EditorialToast.tsx` o `sonner` estilizado en `#F5F1E8`):**
  - Reemplaza estados aislados como `showToast` dentro de `CategoryImmersionView.tsx` por un bus/cola unificada de notificaciones apilables (`aria-live="polite"`, borde `1px`, botón rápido opcional como *"Ver carrito"* y cierre automático/deslizable).
  - Conéctalo en: agregar al carrito (`Drop in the basket`), aplicar cupón, bloquear precio (`PriceLockToken`), guardar en Watchlist, armar Set y exportar/restaurar Snapshot JSON.
- **Transición Fluida de Precios y Puntos (`src/components/ui/AnimatedNumber.tsx` o `@number-flow/react`):**
  - Crea o integra un componente ligero (`AnimatedCOP` / `AnimatedCount`, con respeto absoluto a `prefers-reduced-motion: reduce` y `tabular-nums`) para animar con suavidad los cambios de total en `COP` dentro de `CartDrawer`, `CheckoutFlowModal`, `CompactHeader` (puntos `ec_gamify_v1`) y los KPIs de `DashboardView`.

#### 6. Pruebas Unitarias y Auditoría Final Completa
- Añade o actualiza tests en `Vitest` cubriendo:
  1. Accesibilidad estructural de `EditorialColumnsGrid` (sin botones interactivos anidados dentro de `role="button"`).
  2. Cola de notificaciones del sistema de toasts unificado y formato de `AnimatedCOP` bajo `prefers-reduced-motion`.
  3. Consistencia única de `wecomDb.orders` tras confirmar una orden en el checkout.
- Ejecuta y reporta obligatoriamente:
  1. Salida completa de `npm run check` (`tsc --noEmit && vitest run && npm run build`).
  2. Comparativa de tamaños de los archivos en `dist/assets/` (destacando el tamaño del bundle principal tras el `React.lazy` de modales y `DashboardView`).
  3. Confirmación de que todas las rutas, modales con `data-lenis-prevent`, PWA y pruebas pasan al 100%.
```
