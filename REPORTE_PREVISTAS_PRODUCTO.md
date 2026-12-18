# REPORTE_PREVISTAS_PRODUCTO

Auditoría en vivo sobre `http://localhost:5173/` en **Desktop (`1440×900`)** y **Móvil (`390×844`)** con **0 `console.error` / `pageerror`**.

---

## 1. Estado de las 5 Láminas en Catálogo y Ficha (`CategoryImmersionView`)

| Lámina | Desktop (`1440×900`) | Móvil (`390×844`) | Hallazgos clave |
| :--- | :--- | :--- | :--- |
| **01 · Estudio (`front`)** | **OK** | **OK** | Imagen nítida sobre `#F5F1E8`. Microtextos de borde pequeños en `254×254px`. |
| **02 · Medidas y Ficha (`params`)** | **Con detalle** | **Con detalle** | No sale negra ni vacía, pero las cotas y subtítulos (`Acabado Gris Grafito`) se ven pequeños/borrosos al escalarse a `358px` / `254px` y no reflejan el color activo. |
| **03 · En Uso (`lifestyle`)** | **Con detalle** | **Con detalle** | Carga completa con badge `Envío 24-48h Colombia`, pero el texto interno de los 3 callouts flotantes queda difícil de leer en `254×254px`. |
| **04 · Confianza 180° (`rear`)** | **Con detalle** | **Con detalle** | Encabezado `CONFIANZA 180°` legible; las 3 píldoras inferiores (`Compra Protegida Escrow`, `Envío 24-48h Colombia`, `Devolución Garantizada 30 días`) pierden legibilidad al reducirse a `254px`. |
| **05 · Macro (`macro`)** | **OK** | **OK** | Acercamiento textural nítido con retícula circular; píldoras `05 · MACRO` / `Detalle 2.2x` pequeñas en móvil. |

---

## 2. Interacciones en Ficha, Publicador y Estudio Publicitario

- **Lupa `2.2×`:** **OK** en Desktop y Móvil (`ZOOM 2.2× · X:50% Y:50%`).
- **Kits (`1 Unidad`, `Dúo Ahorro`, `Kit Completo -15% EXTRA`):** **OK** en Desktop y Móvil (`$389.700` → `$331.245` al seleccionar 3 uds).
- **Recoloreado por swatches:** **Con detalle** — Aplica tono sobre la foto y actualiza stock, pero `Arena Studio` luce gris-taupe oscuro y al activar `Relieve 2.5D` vuelve al color base.
- **Comparador Macro:** **Con detalle** — Presente dentro de `EditorialProductShowroom` en `SellerPublishModal`, ausente en el visor principal de `CategoryImmersionView`.
- **Publicador (`SellerPublishModal` -> `Previo de imagen`):**
  - **Con detalle (Desktop):** Sin subir foto nueva muestra `01 / 01`; el texto `PREVIO DE IMAGEN` roza/solapa el borde izquierdo de `COMPARAR MACRO`.
  - **Falla (Móvil `390×844`):** El contenedor de `PREVIO DE IMAGEN` colapsa a una franja estrecha (`01 / 01`) sin renderizar la imagen de muestra.
  - **Botón `Ambientar en escena real`:** Activa el indicador `Modo local`, pero no actualiza visualmente el visor cuando aún no hay archivo subido.
- **Estudio Publicitario (`PromoStudioModal`):** **OK** — Flyer QR renderiza en `~137–199 ms` y Reel MP4 inicia codificación (`WebCodecs`) sin errores; detalle menor de título truncado en móvil.
