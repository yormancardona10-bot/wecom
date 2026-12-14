# Controles, Atajos y Códigos de Prueba — WECOM · Veloza

## Atajos de Teclado y Navegación
- **`Ctrl + K` / `⌘ + K`**: Abre o cierra el *Command Palette* (búsqueda instantánea indexada en IndexedDB + búsqueda visual por foto).
- **`Escape`**: Cierra cualquier modal o drawer abierto (`CommandPalette`, `Tu Selección`, `TryOnModal`, `NegotiationDrawer`, `CompareModal`, `GamificationHub`, `MysteryBox`, `WelcomeModal`) y restaura el foco al elemento previo.
- **`↑` / `↓` + `Enter`** (dentro de `Ctrl+K`): Navega por los resultados y abre la inmersión del producto seleccionado.
- **Deslizar hacia la derecha** (gesto táctil/pointer en `Tu Selección`): Cierra el drawer del carrito.
- **Rueda del mouse en la portada**: Alterna entre las páginas `01 / 02` de las 8 colecciones editoriales.

## Parámetros de Diagnóstico y Pruebas en Vivo
- **`?perf=1`** en la URL (ej. `http://localhost:3000/?perf=1`): Activa el monitor discreto en la esquina superior derecha con **FPS en vivo**, latencia de consulta a **IndexedDB** en milisegundos y cantidad de **SKUs indexados**.
- **WECOM STORE (Dashboard)**: Accesible desde el menú lateral o `WECOM ID` (ícono de perfil). Incluye botones para sembrar analítica demo, **Poblar catálogo a 200+ SKUs**, **Restaurar 24 SKUs base** y probar el flujo **Escrow** (`Simular llegada`, `Validar PIN y liberar Escrow`, `Abrir disputa de prueba`).

## Controles de Fases 7 y 8 (Audio, Macro, Bundles, Snap-to-List y Watchlist)
- **`[ LUPA 2.2× ]`** (en vista de producto, modo `FOTOS`): Activa la lente óptica macro `2.2×` con retícula de precisión `1px` e indicador `ZOOM 2.2× · X:% Y:%`. Compatible con mouse y arrastre táctil sin interferir con `VISTA 3D / 360°`.
- **`[ SFX ]` / `MUTE`** (en la barra lateral `56px` y menú): Activa o silencia el motor de audio táctil procedural (`Web Audio API`), persistido en `localStorage` (`wecom_sfx_enabled`).
- **`[ ARMAR SET -12% ]`** (en la cabecera secundaria y en ficha de producto): Abre el armador de Bundles para combinar 2 o 3 piezas de categorías distintas con cupón automático `SET12`.
- **`[ + PUBLICAR ]`** (en la barra lateral `56px` y en `WECOM STORE`): Abre el publicador *Snap-to-List* local (compresión WebP sin EXIF, extracción de color dominante, banda `P25 / P50 / P75` e inserción inmediata en IndexedDB).
- **Watchlist (`♥`)**: Guarda productos en `wecomDb.favorites` y detecta alertas `[ BAJÓ DE PRECIO ]` ante ofertas flash, cupones o `PriceLockToken` activos.
- **Portabilidad JSON** (en `WECOM STORE`): Permite exportar e importar un *Snapshot* `.json` completo (`Dexie` + `ec_gamify_v1`).

## Códigos de Cupones Activos
| Código | Beneficio | Condición |
| :--- | :--- | :--- |
| `WECOM30` | **30% extra** en el carrito | Compras desde `$60.000 COP` |
| `SET12` | **12% extra** editorial en Bundles | Al armar un Set de 2–3 categorías distintas |
| `VELOZA20` | **20% extra** | Sin monto mínimo |
| `VELOZA25` | **25% extra** | Sin monto mínimo |
| `VELOZA35` | **35% extra** | Compras desde `$50.000 COP` |
| `VELOZA40` | **40% extra VIP** | Compras desde `$80.000 COP` |
| `ENVIOGRATIS` | **Envío nacional sin costo** | Sin monto mínimo |
| `RACHA15` / `RACHA30` | **15% / 30% extra** | Desbloqueables por racha diaria (Días 3 y 7) |
| `SCRATCH10` / `SCRATCH15` | **10% / 15% extra** | Premio de *Raspa y Gana* |
| `FLASH25` | **25% extra** | Premio del minijuego *Flash 5s* |
| `MYSTERY35` | **35% extra VIP** | Revelado al abrir la *Caja Misteriosa* (`>= $250.000`) |
