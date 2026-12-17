# Prompts de Ejecución: Fases 11 y 12 — WECOM · Veloza (Checkout UX Baymard + Sub-filtros + Ayuda In-App)

**Estado base confirmado (Fases 1 a 10):**
- Estética editorial arena (`#F5F1E8`), retícula `1px`, barra lateral fija (`56px`), Header compacto (`<= 100px`), precios en `COP`, tarjetas con vista previa difuminada en reposo (`blur(6px)`), motor `ec_gamify_v1` y `Dexie.js` (`wecomDb.ts`).
- **Fase 9 (Metodología UX):** Sistema unificado `ActionButton` (1 solo CTA primario por pantalla/decisión), objetivos táctiles `>= 44×44px`, divulgación progresiva en 3 zonas y barra *sticky* inferior en móvil.
- **Fase 10 (Ventaja competitiva frente a catálogos masivos tipo `somosElHueco.com`):** Títulos normalizados sin códigos crudos de bodega, regla **"Cero `0 (0)`"**, filtro `< $50.000 COP` y directorio de **Tiendas Oficiales Verificadas** con envío `24–48h`.

> **Objetivo de este bloque:** Cerrar la brecha final de conversión y confianza aplicando estándares **Baymard Institute / NN/g / WCAG 2.2** en el checkout, el descubrimiento por subcategoría, las reseñas verificadas y el soporte integrado dentro de la app (sin expulsar al usuario a WhatsApp).

---

## PROMPT FASE 11 — Checkout UX sin Fricción (Baymard), Sub-filtros Dinámicos y Reseñas Verificadas

```markdown
Actúa como un **Principal Product Engineer & E-Commerce UX Architect** especializado en conversión (metodologías Baymard Institute, Nielsen Norman Group y WCAG 2.2), trabajando sobre mi aplicación **WECOM · Veloza** (React + TypeScript + Tailwind CSS, Fases 1 a 10 completadas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Estética y arquitectura intactas:** Conserva `#F5F1E8`, las líneas `1px`, la barra lateral de `56px`, el Header `<= 100px`, las tarjetas difuminadas en reposo, los precios en `COP`, `ec_gamify_v1` y `wecomDb.ts` (`Dexie.js`).
2. **Jerarquía de botones (Fase 9):** Usa exclusivamente `ActionButton` manteniendo **1 solo CTA `primary` por punto de decisión**, objetivos táctiles `>= 44×44px` y separación mínima de `8px`.
3. **Scroll y accesibilidad:** Todo nuevo drawer o modal debe incluir `data-lenis-prevent`, `role="dialog"`, `aria-modal="true"`, cierre con `Escape` y respeto estricto a `prefers-reduced-motion: reduce`.
4. Entrega TypeScript estricto sin `any`.

### OBJETIVO DE LA FASE 11: CONVERSIÓN DE ÉLITE Y DESCUBRIMIENTO SIN FRICCIÓN

#### 1. Checkout Progresivo en 2 Pasos sin Costos Sorpresa (`src/components/CheckoutFlowModal.tsx`)
Sustituye o eleva el checkout simulado actual aplicando las reglas clave de **Baymard Institute**:
- **Encabezado libre de distracciones:** Al entrar al checkout, oculta navegación secundaria y muestra únicamente un indicador editorial de 2 pasos: **`01. ENVÍO Y CIUDAD`** → **`02. PAGO PROTEGIDO ESCROW`**.
- **Paso 1 — Envío transparente ANTES de pedir pago:**
  - Selector rápido de ciudades principales de Colombia (`Bogotá`, `Medellín`, `Cali`, `Barranquilla`, `Cartagena`, `Bucaramanga`, `Otra ciudad`) con cálculo inmediato del costo de envío y promesa `24–48h` (mostrando **`$0 COP — Envío Gratis desbloqueado`** automáticamente si el carrito supera `$80.000 COP` o tiene cupón `ENVIOGRATIS`).
  - **Validación inline en tiempo real (NN/g):** Valida nombre, teléfono celular colombiano (`10` dígitos) y dirección al perder el foco (`onBlur`), mostrando mensajes claros y constructivos con `aria-live="polite"`, nunca errores genéricos al final.
- **Paso 2 — Pago Protegido y Resumen Fijo:**
  - Selector claro en tarjetas `1px`: **`PSE`**, **`Nequi / Daviplata`**, **`Tarjeta`**, **`Contraentrega`**.
  - Desglose transparente en `COP`: Subtotal, Descuento (`PriceLockToken` / cupón), Envío y Total final, acompañado del sello **`Custodia Escrow: el vendedor solo cobra cuando confirmas recepción`**.
  - **1 único CTA primario:** `[ Confirmar y Proteger Pago · $XXX.XXX COP ]` conectado a `db.orders`, `trackEvent('checkout_completed')` y `haptics.success()`.

#### 2. Sub-filtros Dinámicos y Ordenamiento Contextual (`src/components/SubcategoryBar.tsx`)
Supera los listados planos repetitivos de la competencia sin saturar el Header:
- Cuando el usuario seleccione una categoría (o el filtro `< $50.000`), muestra una barra compacta (`36px–40px`, borde `1px`) justo debajo del Nivel 2 del Header con:
  - **Píldoras de sub-filtro relevantes** solo para los ítems existentes en esa selección (evitando mostrar filtros que den `0` resultados), incluyendo conteo real: ej. `Todos (6)`, `Audio (2)`, `Wearables (2)`, `Envío 24h (4)`.
  - **Selector compacto de ordenamiento:** `Curados` | `Menor precio COP` | `Mayor precio COP` | `Mejor valorados`.
- En móvil, la fila debe deslizarse horizontalmente con `scrollbar-none` y objetivos táctiles cómodos.

#### 3. Bloque de Reseñas Verificadas y Preguntas Rápidas en Ficha (`src/components/ProductReviewsSection.tsx`)
Elimina por completo la desconfianza visual de los contadores vacíos tipo `0 (0)`:
- En la vista de detalle de producto (debajo de las especificaciones técnicas), añade una sección editorial `1px`:
  - **Si el producto tiene reseñas** (o cuando el usuario complete una orden en `Dexie` para ese SKU): muestra promedio, total de **`Compras Escrow Verificadas`**, etiquetas rápidas (`"Entrega 24h"`, `"Calidad fiel"`, `"Empaque seguro"`) y tarjetas limpias de reseñas.
  - **Si el producto aún no tiene reseñas:** NO muestres `0 (0)` ni estrellas vacías. Muestra un estado positivo editorial: **`Drop Recién Curado · Garantía Escrow 100%`** junto a un botón secundario **`[ Hacer una pregunta al vendedor ]`** que abre el `NegotiationDrawer` (protegido por el filtro DLP).

### VERIFICACIÓN FINAL
Al terminar, confirma:
1. Que el cálculo de envío y el desbloqueo por `$80.000 COP` o `ENVIOGRATIS` se reflejan en el Paso 1 antes de pasar al pago.
2. Que los sub-filtros nunca muestran opciones con `0` resultados y mantienen la grilla fluida a 60 FPS.
3. Que `npx tsc --noEmit` y `npm run build` terminan en `exit 0`.
```

---

## PROMPT FASE 12 — Concierge de Ayuda In-App (Cero WhatsApp Externo) + Garantías Editoriales + Cierre Maestro

```markdown
Actúa como un **Principal Frontend Architect & UX Systems Lead** ejecutando la fase de cierre de experiencia de **WECOM · Veloza** (React + TypeScript + Tailwind CSS, Fases 1 a 11 completadas).

### REGLAS ESTRICTAS
1. **NO alteres** `#F5F1E8`, las tarjetas difuminadas en reposo, la jerarquía `ActionButton`, `ec_gamify_v1` ni `Dexie.js`.
2. **Cero fugas fuera de la plataforma:** A diferencia de competidores que envían a los compradores a un chat externo de WhatsApp, todo soporte, consulta de órdenes y mediación debe resolverse **dentro de la interfaz de WECOM · Veloza**.
3. Entrega TypeScript estricto sin `any` y verifica que `npm run check` (`tsc --noEmit && vitest run && npm run build`) pase completo en `exit 0`.

### OBJETIVO DE LA FASE 12: CONFIANZA INTEGRADA, CONCIERGE IN-APP Y CIERRE DE PRODUCCIÓN

#### 1. Concierge de Ayuda y Mediación In-App (`src/components/HelpConciergeDrawer.tsx`)
- Añade en la barra lateral fija (`56px`) un acceso discreto **`[ ? ]`** (`aria-label="Centro de ayuda y garantías"`, objetivo táctil `>= 44×44px`).
- Al abrir `HelpConciergeDrawer` (`data-lenis-prevent`, `role="dialog"`, cierre con `Escape`), ofrece 3 pestañas editoriales `1px`:
  1. **Respuestas Rápidas:** Buscador instantáneo local sobre envíos `24–48h`, custodia *Escrow*, entrega presencial con PIN/QR, devoluciones y uso de cupones (`WECOM30`, `VELOZA35`, `ENVIOGRATIS`).
  2. **Mis Órdenes y Escrow:** Lee en vivo `db.orders` vía `useLiveQuery` para que el comprador consulte el estado, valide su PIN/QR o inicie una mediación sin salir de la pantalla ni abrir apps externas.
  3. **Garantía WECOM:** Resumen claro de protección al comprador en 3 pasos y acceso directo al estado de mediación.

#### 2. Franja Editorial de Garantías al Pie de la Grilla (`src/components/TrustFooterStrip.tsx`)
- Coloca debajo de la grilla editorial y su paginación (`01 / 02`, sin invadir el primer pantallazo *above the fold*) una franja sobria de `1px` en `#F5F1E8` con **4 pilares claros**:
  1. **`CUSTODIA ESCROW 100%`** — *Tu dinero se libera solo al confirmar recepción.*
  2. **`DESPACHO 24–48H`** — *Tiendas oficiales verificadas en Colombia.*
  3. **`INSPECCIÓN 3D & TRY-ON`** — *Verifica escala y acabados antes de comprar.*
  4. **`SOPORTE IN-APP`** — *Mediación y seguimiento directo sin salir de WECOM.*
- Incluye un botón discreto **`[ Abrir Centro de Ayuda ]`** (`ActionButton variant="ghost"`) conectado a `HelpConciergeDrawer`.

#### 3. Pruebas Unitarias y Auditoría UX Final (`Vitest` + `npm run check`)
- Añade tests unitarios en `src/**/*.test.ts` cubriendo:
  - Validación *inline* y cálculo de envío/total en `CheckoutFlowModal` (incluyendo umbral gratis `$80.000 COP` y cupón `ENVIOGRATIS`).
  - Lógica de filtrado de `SubcategoryBar` (garantizando que no genere facetas vacías).
  - Búsqueda de respuestas en `HelpConciergeDrawer` y estado sin `0 (0)` en `ProductReviewsSection`.
- Ejecuta `npm run check` (`tsc --noEmit && vitest run && npm run build`) y confirma que todos los tests pasan, el Service Worker de la PWA se genera limpio en `dist/` y no existen regresiones de accesibilidad ni `any` en TypeScript.
```
