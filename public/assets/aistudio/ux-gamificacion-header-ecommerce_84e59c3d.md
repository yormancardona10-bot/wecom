# UX/UI de Alta Conversión (2025–2026): Gamificación Frontend y Arquitectura de Header Compacto

**Enfoque:** E-commerce editorial moderno + mecánicas de retención de alta conversión (estilo Temu / Shein / AliExpress filtradas por estética editorial cálida `#F5F1E8`)  
**Stack Objetivo:** React + Tailwind CSS (100% Frontend, persistencia en `localStorage`, sin backend requerido)

---

## 1. Mecánicas de Gamificación y Micro-juegos E-commerce (100% Frontend)

El error más común al importar mecánicas tipo Temu o Shein a una tienda moderna es copiar el ruido visual (ruletas neón estridentes, pop-ups bloqueantes cada 10 segundos). En 2025–2026, la alta conversión combina **micro-recompensas táctiles y predecibles** con una **dirección de arte limpia** (paleta `#F5F1E8`, tipografía editorial, acentos de urgencia controlados).

Todas las dinámicas siguientes operan 100% en cliente usando un store centralizado respaldado en `localStorage` (ej. clave `shop_gamification_v1`).

### 1.1. Las 5 Mecánicas Clave (Más allá de la Ruleta)

1. **Racha de Check-in Diario (*Daily Streak* + Monedas Editorial):**
   - **Funcionamiento:** Widget compacto accesible desde el badge de monedas/cupones del header o drawer lateral. Registra visitas en días consecutivos (`lastCheckInDate`, `streakCount` de 1 a 7). Al día 3 y día 7 desbloquea multiplicadores o un cupón de descuento automático en el carrito.
   - **Lógica `localStorage`:** Compara `new Date().toISOString().slice(0, 10)` contra la última fecha guardada. Si la diferencia es `1` día, incrementa `streakCount`; si es `> 1` día, reinicia a `1` (opcionalmente ofreciendo 1 "protector de racha" al mes).

2. **Tarjeta Raspa y Gana (*Scratch Card* Táctil):**
   - **Funcionamiento:** En lugar de girar una ruleta pasiva, el usuario **raspa físicamente** una lámina metálica/editorial (cobre o papel foil sobre `#F5F1E8`) con el dedo o cursor para revelar un cupón (`5%`, `10%`, `Envío Gratis`).
   - **Implementación ligera:** Un `<canvas>` HTML5 nativo superpuesto sobre la tarjeta del premio usando `ctx.globalCompositeOperation = 'destination-out'`. Al detectar que `>= 45%` de los píxeles del canvas han sido borrados, disuelve el resto de la capa, dispara `canvas-confetti` y guarda el cupón en `unlockedCoupons`.

3. **Barra de Desbloqueo de Regalos Escalonados (*Tiered Cart Progress*):**
   - **Funcionamiento:** Vive fija en la parte superior del *Cart Drawer* y resumida en un micro-indicador del header. Muestra 3 hitos progresivos según el subtotal actual:
     - Hito 1 (`$35`): **Envío Gratis**
     - Hito 2 (`$75`): **10% Extra en el Carrito**
     - Hito 3 (`$120`): **Regalo Sorpresa / Mystery Box**
   - **Detalle UX crítico:** Cada vez que el usuario agrega un producto y cruza un umbral, la barra hace un pulso elástico (`motion`) y muestra exactamente cuánto falta para el siguiente nivel (*"Te faltan $12 para desbloquear 10% extra"*), acompañando un carrusel de 2–3 *add-ons* baratos para completar el monto con 1 clic.

4. **Caja Misteriosa por Umbral (*Cart Mystery Box*):**
   - **Funcionamiento:** Cuando el carrito alcanza el último nivel (o tras completar una racha de 3 días), aparece una caja interactiva 2D/isométrica con vibración sutil. Al hacer clic/tap, se abre con una secuencia de 3 pasos (`shake` -> `lid-open` -> `reveal`) y añade un ítem simbólico o cupón exclusivo de alto valor percibido al pedido local.
   - **Por qué funciona:** Convierte el último paso antes del checkout en un momento de recompensa y reduce el abandono del carrito en el tramo final.

5. **Minijuego Flash de 5 Segundos (*Coupon Drop / Chest Catch*):**
   - **Funcionamiento:** Se activa opcionalmente desde la píldora de ofertas del header (*"Flash 5s"* — máximo 1 intento cada 24 h guardado en `localStorage`). Durante exactamente **5 segundos**, caen 8–10 fichas de cupones o monedas; cada toque suma puntos o captura un código de descuento instantáneo que se aplica automáticamente al carrito.
   - **Por qué supera a la ruleta:** Da sensación de **agencia y habilidad** (*"yo me gané este cupón"*) en lugar de azar manipulado, aumentando la tasa de redención real del código.

---

### 1.2. Tabla Comparativa de Mecánicas de Gamificación

| Mecánica | Gatillo Psicológico | Complejidad Frontend | Impacto en Conversión |
| :--- | :--- | :--- | :--- |
| **Barra Escalonada de Regalos** | Efecto de progreso dotado + Aversión a perder el umbral cercano | **Baja** (estado derivado del subtotal del carrito + transición CSS/Motion) | **Muy Alto** (sube el Ticket Promedio / AOV directamente) |
| **Check-in Diario (Rachas)** | Consistencia, hábito diario y miedo a romper la racha (*Loss Aversion*) | **Baja** (comparación de fechas ISO en `localStorage`) | **Medio-Alto** (retención y recurrencia en 7 días) |
| **Tarjeta Raspa y Gana (*Scratch Card*)** | Curiosidad táctil + Efecto IKEA (esfuerzo físico percibido) | **Media** (`<canvas>` con `destination-out` + muestreo de transparencia) | **Alto** (captura rápida de intención en primera visita) |
| **Caja Misteriosa (*Mystery Box*)** | Recompensa variable + Anticipación dopaminérgica antes de pagar | **Media** (secuencia de animación en 3 estados con `motion`) | **Alto** (reduce abandono en el *Cart Drawer*) |
| **Minijuego Flash (5 segundos)** | Urgencia temporal extrema + Sensación de habilidad/agencia | **Media-Alta** (`requestAnimationFrame` o `motion` + hit-testing simple) | **Medio-Alto** (engagement viral y redención de cupones) |

---

### 1.3. Stack Ligero Recomendado (React + Tailwind)

| Necesidad | Librería / Enfoque | Peso aprox. | Uso exacto |
| :--- | :--- | :--- | :--- |
| **Animaciones y gestos** | `motion` (`motion/react`) | ~18–30 KB | Transiciones compartidas (`layoutId` en pills de categoría), resorte en barra de regalos, apertura de *Mystery Box* y *Smart Hide-on-Scroll*. |
| **Celebración visual** | `canvas-confetti` | ~6 KB | Explosión sutil con la paleta de la tienda (`['#E84A27', '#045743', '#D4AF37']`) al desbloquear un hito o raspar un premio. |
| **Iconografía crisp** | `lucide-react` | Tree-shakeable | Iconos uniformes (`1.75px` stroke) para fuego de racha, regalo, cofre, lupa, monedas y cronómetro. |
| **Command Palette** | `cmdk` (o portal accesible custom) | ~5 KB | Menú `Ctrl+K` / toque en lupa con navegación por teclado, búsquedas en tendencia y atajos a cupones. |
| **Scratch Card / Micro-FX** | HTML5 `<canvas>` + SVG nativo | 0 KB extra | Máscara de raspado (`destination-out`) y medidores circulares sin cargar motores pesados de juegos ni WebGL innecesario. |

> **Regla de Oro de Rendimiento y Accesibilidad:** Respetar siempre `@media (prefers-reduced-motion: reduce)` (o `useReducedMotion()` de `motion/react`) para sustituir sacudidas y confeti por transiciones simples de opacidad.

---

## 2. Optimización de Cabeceras Densas (Arquitectura de 2 Niveles <= 104px)

Una cabecera de **4 niveles** (logo/perfil + barra countdown + categorías + buscador/cupones) consume entre `180px` y `220px` verticales — casi el **30% de la pantalla de un smartphone** — antes de mostrar un solo producto.

### 2.1. Estrategia de Consolidación (4 Niveles -> 2 Niveles)

1. **Absorber la barra de cuenta regresiva dentro del Nivel 1:** En lugar de una franja horizontal exclusiva de `36px`, se convierte en una **Píldora de Urgencia Viva** (`FLASH 02:14:09`) junto al botón de cupones/gamificación. Al hacer clic abre el drawer de *Daily Streak / Flash Game*.
2. **Integrar Buscador + Command Palette (`Ctrl+K`):**
   - En **Desktop**: barra de búsqueda integrada directamente en el centro del Nivel 1 con indicador `⌘K` / `Ctrl+K`. Al enfocarla o pulsar el atajo, despliega el **Command Palette** con búsquedas en tendencia, historial reciente y filtros rápidos.
   - En **Mobile**: botón de lupa expandido en píldora compacta (*"Buscar productos, marcas..."*) que abre el Command Palette a pantalla completa con foco automático en el input.
3. **Nivel 2 con *Smart Hide-on-Scroll*:**
   - Contiene únicamente las **pills de categorías** con scroll horizontal suave (`scrollbar-none`, `snap-x`) e indicadores térmicos integrados (`🔥 Tendencia`, punto de acento o etiqueta `NUEVO` dentro de la misma pill).
   - **Comportamiento inteligente:**
     - En `scrollY < 48px` o cuando el usuario **sube** (`deltaY < -6px`): el Nivel 2 es visible (`translateY(0)`).
     - Cuando el usuario **baja** (`deltaY > 8px` y `scrollY > 80px`): el Nivel 2 se repliega suavemente (`translateY(-100%)`, `pointer-events-none`), dejando solo los **56px del Nivel 1** pegados arriba.

### 2.2. Paleta Editorial Cálida + Acentos de Urgencia

- **Superficie Header (Glass cálido):** `bg-[#F5F1E8]/92 backdrop-blur-md`
- **Bordes y divisores sutiles:** `border-[#E2DBD0]`
- **Texto principal / Iconos:** `#1A1816`
- **Píldora activa / Botón primario:** `#1A1816` con texto `#F5F1E8`
- **Acento de Urgencia / Fuego / Timer:** `#E84A27` (Terracota vibrante) sobre fondo suave `#FDECE8`
- **Acento de Recompensa / Desbloqueo:** `#045743` (Verde editorial)

---

### 2.3. Wireframes Exactos de Distribución (Altura Total: 96px – 100px)

#### A. Desktop (`>= 1024px`) — Altura total: `100px` (`56px` Nivel 1 + `44px` Nivel 2)

```text
+---------------------------------------------------------------------------------------------------+
| NIVEL 1 (56px, sticky top-0, bg-[#F5F1E8]/95, border-b border-[#E2DBD0])                          |
|                                                                                                   |
|  [ LOGO EDITORIAL ]    [ 🔍 Buscar piezas, marcas o categorías...        Ctrl+K ]                |
|                        (flex-1 max-w-md, bg-[#ECE6DA] rounded-full h-9)                           |
|                                                                                                   |
|                        [ 🔥 02:14:09 · 120 pts ]   [ 👤 Perfil ]   [ 🛍️ Carrito (2) · 78% 🎁 ]    |
|                        (Píldora Cupones/Racha)                     (Mini-anillo hacia Envío)      |
+---------------------------------------------------------------------------------------------------+
| NIVEL 2 (44px, Smart Hide-on-Scroll: visible arriba/al subir, oculto al bajar)                    |
|                                                                                                   |
|  [ Todo ]  [ 🔥 Drops ]  [ Tech & Audio ]  [ Sneakers ]  [ Escritorio ]  [ ✨ Flash -20% ]  [ > ] |
|  (Pills horizontales con layoutId animado e indicador térmico integrado)                          |
+---------------------------------------------------------------------------------------------------+
```

#### B. Mobile (`390px`) — Altura total: `96px` (`54px` Nivel 1 + `42px` Nivel 2)

```text
+-------------------------------------------------------+
| NIVEL 1 (54px, sticky top-0, bg-[#F5F1E8]/95)         |
|                                                       |
|  [ LOGO ]   [ 🔍 Buscar... ]   [🔥 02:14]  [🛍️ 2] [👤] |
|             (pill táctil)      (abre Hub)  (c/punto)  |
+-------------------------------------------------------+
| NIVEL 2 (42px, Smart Hide-on-Scroll, overflow-x-auto) |
|                                                       |
|  [ Todo ]  [ 🔥 Hot ]  [ Tech ]  [ Sneakers ]  [ + ]  |
+-------------------------------------------------------+
```

**Cuando el usuario hace scroll hacia abajo en Mobile o Desktop:**
- El Nivel 2 colapsa a `0px` visuales mediante `transform` GPU (`translateY(-100%)`, sin causar *layout shift* en el contenido porque el Nivel 2 usa posicionamiento absoluto/flotante bajo el Nivel 1 o contenedor con `overflow-hidden` suavizado).
- El header activo ocupa **solo `54px`–`56px`** en pantalla, maximizando la visibilidad del catálogo.

---

## 3. Prompt Técnico Listo para Copiar y Pegar en Google AI Studio

Copia el siguiente bloque completo y pégalo en **Google AI Studio** junto a tu proyecto React + Tailwind existente:

```markdown
Actúa como un **Senior Frontend Product Engineer y UI Systems Architect** especializado en **React, TypeScript y Tailwind CSS**.

Necesito que refactorices y mejores nuestro e-commerce **100% frontend** (sin backend; toda la persistencia va en `localStorage`) implementando dos mejoras de alto impacto sobre el proyecto existente, manteniendo estrictamente la **estética editorial cálida** (`#F5F1E8` fondo crema cálido, `#ECE6DA` superficies secundarias, `#1A1816` tinta principal, `#E2DBD0` bordes sutiles, `#E84A27` acento de urgencia/calor y `#045743` acento de éxito/desbloqueo):

---

### OBJETIVO 1: Consolidar el Header de 4 Niveles en un Header Compacto de 2 Niveles (Máx. 104px)

Reemplaza la cabecera densa actual por un componente `CompactHeader.tsx` con esta arquitectura exacta:
1. **Nivel 1 — Barra Principal Sticky (`h-[54px] md:h-[56px]`):**
   - **Izquierda:** Logo de la tienda.
   - **Centro:** Buscador integrado en desktop (`max-w-md`) con badge `Ctrl+K` / `⌘K` y píldora táctil compacta en móvil. Al hacer clic o presionar `Ctrl+K` / `⌘K`, abre `CommandPaletteModal.tsx`.
   - **Derecha:**
     - **Píldora de Urgencia & Gamificación:** Integra la cuenta regresiva en vivo (`🔥 HH:MM:SS`) + saldo actual de monedas/puntos en un solo botón compacto (`bg-[#FDECE8] text-[#E84A27]`). Al pulsarlo abre el hub de recompensas/cupones.
     - **Botón de Perfil** + **Botón de Carrito** con contador de ítems y micro-indicador visual de progreso hacia el siguiente regalo.
2. **Nivel 2 — Fila de Categorías con *Smart Hide-on-Scroll* (`h-[42px] md:h-[44px]`):**
   - Pills de categorías con scroll horizontal limpio (`overflow-x-auto no-scrollbar`), transición suave de píldora activa y badges térmicos integrados dentro de la misma pill (ej. `🔥 Tendencia`, `⚡ Flash`).
   - **Lógica Smart Hide-on-Scroll:** Implementa un hook `useScrollDirection` con umbral (`threshold = 8px`) usando `requestAnimationFrame` o listener pasivo. Cuando el usuario haga scroll hacia abajo (`scrollY > 80`), oculta suavemente el Nivel 2 (`-translate-y-full opacity-0 pointer-events-none`); cuando suba o esté en el tope, revélalo al instante (`translateY(0)`). Asegúrate de evitar *layout shift* (CLS = 0).
3. **Command Palette (`CommandPaletteModal.tsx`):**
   - Modal accesible (`Escape` para cerrar, flechas ↑/↓ y `Enter` para navegar).
   - Secciones: **Búsquedas en tendencia** (con badge de volumen/calor), **Historial reciente** (persistido en `localStorage`), **Cupones activos** y **Acceso rápido a categorías**.

---

### OBJETIVO 2: Sistema de Gamificación Modular 100% Frontend (`localStorage`)

Crea un store persistente (`useGamificationStore.ts` o Context + `localStorage` bajo la clave `ec_gamify_v1`) con soporte para estas 5 mecánicas (sin usar ruletas genéricas):

1. **Barra de Desbloqueo Escalonado en el Carrito (`TieredRewardBar.tsx`):**
   - Calcula el subtotal en tiempo real y muestra 3 hitos progresivos: `$35` (Envío Gratis) -> `$75` (10% Extra) -> `$120` (Caja Misteriosa).
   - Muestra mensaje dinámico (*"Te faltan $X para..."*) y dispara `canvas-confetti` (colores editoriales `#E84A27`, `#045743`, `#D4AF37`) la primera vez que se cruza cada umbral.
2. **Racha de Check-in Diario (`DailyStreakWidget.tsx`):**
   - Calendario compacto de 7 días que valida la fecha local ISO (`YYYY-MM-DD`). Permite reclamar monedas diarias una vez al día y desbloquea un cupón especial en los días 3 y 7.
3. **Tarjeta Raspa y Gana (`ScratchCardModal.tsx`):**
   - Implementada con `<canvas>` nativo (`globalCompositeOperation = 'destination-out'`), textura metálica cálida sobre fondo `#F5F1E8`, soporte táctil (`PointerEvent`) y de mouse.
   - Al raspar `>= 45%` del área, revela automáticamente el premio (ej. cupón `SCRATCH10`), dispara confeti, lo guarda en `unlockedCoupons` y bloquea repeticiones hasta el día siguiente.
4. **Caja Misteriosa en el Carrito (`MysteryBoxModal.tsx`):**
   - Se habilita cuando el carrito supera los `$120` (o desde recompensa de racha). Animación en 3 estados (`idle` -> `shaking` -> `revealed`) que desbloquea un regalo sorpresa o descuento extra aplicable en 1 clic al total.
5. **Minijuego Flash de 5 Segundos (`CouponCatchGame.tsx`):**
   - Micro-juego opcional (máx. 1 partida cada 24 h): durante `5.0 s` caen fichas de monedas/cupones que el usuario toca/clica para acumular puntos o atrapar un cupón relámpago.

---

### REQUISITOS TÉCNICOS Y RESTRICCIONES ESTRICTAS
- Usa únicamente librerías ligeras estándar en React: `lucide-react`, `canvas-confetti` (con `@types/canvas-confetti`) y `motion` (si ya está instalado; si no, usa transiciones CSS + Tailwind limpias sin dependencias pesadas).
- **Cero llamadas a APIs externas o backend.** Todo el estado (monedas, racha, fecha de último scratch/juego, cupones desbloqueados e historial de búsqueda) debe sobrevivir a recargas de página vía `localStorage` con manejo seguro de `JSON.parse` (`try/catch`).
- Respeta `prefers-reduced-motion` en todas las animaciones y confeti.
- Entrega los archivos completos, tipados en TypeScript estricto y listos para integrar, indicando en qué ruta va cada componente y cómo envolver el `App.tsx` existente.
```
