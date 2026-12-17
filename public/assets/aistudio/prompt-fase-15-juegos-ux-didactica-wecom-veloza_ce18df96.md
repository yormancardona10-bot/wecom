# Prompt Fase 15 — Rediseño UX de Juegos: Interfaz Editorial Bonita, Didáctica y Adictiva

> **Contexto auditado:** Basado en `resumen-repositorio-wecom-veloza.md` (Fases 1–14, `ec_gamify_v1` en `localStorage`, `GamificationHubModal.tsx`, `CouponCatchGame.tsx`, `ScratchCardModal.tsx`, `DailyStreakWidget.tsx`, `MysteryBoxModal.tsx`, `soundFx.ts`, `haptics.ts` y `ActionButton.tsx`).
> **Objetivo:** Transformar todos los minijuegos y mecánicas de recompensa de **WECOM · Veloza** en experiencias visualmente hermosas, táctiles, 100% en español natural y sumamente **didácticas** (el cliente entiende en 3 segundos cómo jugar, qué gana y cómo usar su premio en la bolsa sin confusión).

---

```markdown
Actúa como un **Principal Creative Technologist, Game Feel Designer & Senior UX Architect** trabajando sobre mi aplicación **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las Fases 1 a 14 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Identidad editorial intacta:** Conserva el lienzo `#F5F1E8`, las líneas `1px` (`#1C1917/12`), la tipografía editorial, los precios en `COP`, el sistema unificado `ActionButton` (1 solo CTA `primary` por pantalla/decisión, áreas táctiles `>= 44×44px`), `soundFx.ts` (Web Audio API + `BiquadFilterNode`), `haptics.ts`, `AnimatedCount` / `AnimatedCOP` y `data-lenis-prevent` en todo contenedor desplazable.
2. **Compatibilidad total de datos:** Mantén intacto el esquema `ec_gamify_v1` en `localStorage` y el registro de analítica `trackEvent('game_played', ...)` en `Dexie.js` (`wecomDb.ts`). No borres cupones existentes (`WECOM30`, `VELOZA35`, `ENVIOGRATIS`, etc.) ni rompas las pruebas unitarias previas.
3. **100% Español natural y claro:** Cero anglicismos o etiquetas técnicas crudas visibles para el usuario.
4. **Accesibilidad y rendimiento:** Todo modal de juego debe tener `role="dialog"`, `aria-modal="true"`, cierre limpio con `Escape`, alternativa de teclado o botón accesible para acciones de ratón/táctiles, y respeto estricto a `prefers-reduced-motion: reduce` (sin parpadeos ni animaciones mareantes).
5. Entrega TypeScript estricto sin `any`.

---

### OBJETIVO DE LA FASE 15: JUEGOS HERMOSOS, TÁCTILES Y 100% DIDÁCTICOS

Rediseña la interfaz y la experiencia de usuario de todo el ecosistema de juegos bajo la filosofía **"Aprende en 3 segundos · Disfruta · Usa tu premio en 1 clic"**:

#### 1. Hub Central Didáctico y Limpio (`src/components/GamificationHubModal.tsx`)
Convierte el hub en un centro de recompensas editorial elegante, ordenado y fácil de navegar:
- **Cabecera clara de progreso:**
  - Muestra los puntos actuales con `AnimatedCount`, el nivel/rango del comprador (ej. *Explorador → Curador → Coleccionista Veloza*) con barra de progreso `1px` y un resumen visual de **cuántos tiros/intentos disponibles** tiene hoy.
  - Añade un toggle discreto de sonido (`SFX`) sincronizado con `soundFx.ts`.
- **Navegación por pestañas editoriales `1px` (sin saturar la pantalla):**
  1. **`Ruleta Veloza`**
  2. **`Atrapa Cupones`**
  3. **`Raspa y Gana`**
  4. **`Racha 7 Días`**
  5. **`Mis Premios`** (billetera unificada de cupones desbloqueados)
- **Tarjetas guía "Cómo funciona" en 3 micro-pasos:** En la parte superior de cada juego, muestra una franja discreta y amigable (`1. Juega` → `2. Desbloquea` → `3. Aplica en tu bolsa`) con botón opcional **`[ ? Ver reglas ]`** para mantener la vista limpia pero educativa.

#### 2. Ruleta Editorial de Élite (`GamificationHubModal.tsx` / componente dedicado `EditorialWheel.tsx`)
Eleva la ruleta para que se sienta física, nítida y emocionante:
- **Diseño visual:** Rueda SVG de alta precisión con paleta editorial armoniosa sobre `#F5F1E8` (arena, terracota `#C84B28`, carbón `#1A1816`, dorado suave `#C49A45`, verde salvia `#2F5E4E`), separadores de `1px`, iconos y textos legibles en cada gajo (sin textos cortados o al revés).
- **Física y Game Feel real:**
  - Aguja/puntero superior con micro-rebote físico cada vez que cruza una división de gajo.
  - Dispara `haptics.tick()` y un clic mecánico suave de `soundFx` sincronizado con el paso de cada gajo (acelerando al inicio y espaciándose en la desaceleración final).
  - Curva de desaceleración realista (`4.2s` aprox., instantánea si `prefers-reduced-motion` está activo).
- **Estado posterior claro y accionable:**
  - Al caer en el premio, lanza confeti editorial sutil (`canvas-confetti`) y muestra una **Tarjeta de Premio Revelado** con: nombre del premio, código o puntos ganados, explicación en 1 línea de en qué compras aplica y **1 solo CTA primario**: **`[ Aplicar en mi bolsa ahora ]`** (aplica el cupón directo al carrito y cierra/abre *"Tu Selección"*) o **`[ Guardar en Mis Premios ]`**.
  - Si ya usó su giro del día, muestra el botón deshabilitado con una cuenta regresiva clara (`Próximo giro gratis en HH:MM:SS`) y sugiere qué otro juego sí tiene disponible hoy.

#### 3. Minijuego "Atrapa Cupones" Didáctico y Fluido (`src/components/CouponCatchGame.tsx`)
Haz que el minijuego sea intuitivo desde el primer segundo, tanto en computador como en celular:
- **Pantalla de Bienvenida Didáctica (antes de empezar):**
  - Muestra una **leyenda visual clara de los 3 elementos** que caen para que el jugador sepa exactamente qué atrapar y qué esquivar antes de que corra el reloj:
    - **Ticket Arena/Dorado (`+15 pts / Cupón`):** Atrápalo para sumar puntos y acercarte al descuento.
    - **Destello Relámpago (`Combo x2`):** Duplica los puntos durante 5 segundos.
    - **Caja Dañada / Obstáculo (`-10 pts` o rompe combo):** Evítala para no perder tu multiplicador.
  - Botón primario claro: **`[ Empezar partida (25s) ]`**.
- **Cuenta regresiva `3 · 2 · 1 · ¡YA!`** antes de soltar el primer ítem.
- **Jugabilidad a 60 FPS y Multi-control:**
  - Loop suave con `requestAnimationFrame` (delta-time independiente de los Hz del monitor).
  - Controles simultáneos sin fricción: **arrastrar con el dedo** en móvil, **mover el puntero** dentro del tablero o usar **flechas `← / →` / `A / D`** en teclado (con botones táctiles opcionales `◀` / `▶` debajo en móvil para máxima comodidad).
  - Retroalimentación visual inmediata al atrapar: texto flotante (`+15`, `¡COMBO x2!`), micro-pulso de la canasta, `haptics.tick()` y sonido tonal ascendente según el combo.
  - Barra superior limpia con 3 indicadores únicamente: **Tiempo restante**, **Puntos actuales** y **Multiplicador activo**.
- **Resumen Didáctico de Fin de Partida:**
  - Muestra el puntaje final, el récord personal, el premio exacto desbloqueado (puntos sumados a `ec_gamify_v1` y/o cupón ganado) y dos botones claros: **`[ Usar premio en mi bolsa ]`** (`primary`) y **`[ Jugar otra vez ]`** (`secondary`).

#### 4. Raspa y Gana Táctil Real (`src/components/ScratchCardModal.tsx`)
Convierte el raspa y gana en una tarjeta física memorable:
- **Capa raspable real en `<canvas>`:**
  - Textura editorial metálica arena/bronce con patrón sutil `1px` y texto guía encima: **`"Desliza tu dedo o ratón aquí para descubrir tu premio"`**.
  - Al raspar, revela suavemente la tarjeta de premio debajo mientras calcula el porcentaje raspado en tiempo real.
  - Dispara feedback táctil sutil mientras se raspa (`throttled` para no saturar) y revela automáticamente toda la tarjeta con confeti al superar el **55%** raspado.
- **Accesibilidad obligatoria:** Incluye debajo un enlace/botón discreto `ActionButton variant="ghost"`: **`[ Revelar sin raspar ]`** para usuarios de teclado o lectores de pantalla.
- **Estado post-revelado:** Muestra el código del cupón o puntos obtenidos, su vigencia/condición mínima en `COP` y botón directo **`[ Aplicar cupón a mi compra ]`**.

#### 5. Racha Diaria 7 Días y Caja Misteriosa (`src/components/DailyStreakWidget.tsx` & `src/components/MysteryBoxModal.tsx`)
- **Racha Diaria (`DailyStreakWidget.tsx`):**
  - Diseña una **ruta visual de 7 nodos conectados** (`Día 1` al `Día 7`) donde cada día muestre su recompensa exacta de forma anticipada (ej. Día 1: `+10 pts`, Día 3: `+25 pts`, Día 5: `Envío Gratis`, Día 7: `Caja Misteriosa + 35% OFF`).
  - Destaca el día de hoy con pulso suave y botón **`[ Reclamar recompensa de hoy ]`** (`primary`), explicando claramente qué pasa si vuelve mañana.
- **Caja Misteriosa (`MysteryBoxModal.tsx`):**
  - Coreografía en 3 momentos claros y divertidos:
    1. **Selección / Anticipación:** Muestra la caja editorial sellada con cinta `1px` y explica qué tipo de sorpresas puede contener (`Cupones hasta 35%`, `Envío Gratis`, `Puntos Bonus`).
    2. **Apertura interactiva:** Al pulsar **`[ Abrir Caja Misteriosa ]`** (o tocar la caja 3 veces para romper el sello con vibración creciente), se abre con animación fluida y sonido de recompensa.
    3. **Entrega clara:** Revela el premio obtenido con etiqueta de rareza (*Clásico*, *Especial*, *Edición Dorada*) y acción directa para aplicarlo en la bolsa.

#### 6. Pestaña "Mis Premios" Conectada al Carrito
- Dentro de `GamificationHubModal`, la pestaña **`Mis Premios`** lista todos los códigos activos y puntos acumulados desde `ec_gamify_v1`, mostrando en español sencillo:
  - El descuento o beneficio (`-30% en tu pedido`, `Envío gratis`, etc.).
  - Si ya cumple o no el monto mínimo en `COP` según lo que el usuario lleva ahora mismo en *"Tu Selección"*.
  - Botón directo **`[ Aplicar ahora ]`** para activar el cupón sin tener que memorizar ni escribir el código manualmente.

### VERIFICACIÓN FINAL
Al terminar, confirma y reporta:
1. Que los 5 componentes (`GamificationHubModal`, `CouponCatchGame`, `ScratchCardModal`, `DailyStreakWidget`, `MysteryBoxModal`) conservan `ec_gamify_v1`, `trackEvent('game_played')`, `data-lenis-prevent`, `role="dialog"` y cierre con `Escape`.
2. Que el raspa y gana funciona con `<canvas>` real + botón accesible **`[ Revelar sin raspar ]`**, y que `CouponCatchGame` funciona con mouse, touch y teclado a 60 FPS.
3. Que todos los textos, reglas, premios y botones están en español claro y usan `ActionButton`.
4. Resultado de `npm run check` (`tsc --noEmit && vitest run && npm run build`) terminando en `exit 0`.
```
