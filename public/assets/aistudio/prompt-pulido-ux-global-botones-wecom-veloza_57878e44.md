# Prompt de Pulido UX Global: Jerarquía de Botones y Comodidad Visual — WECOM · Veloza

**Estado previo confirmado:**
- Cabecera `CompactHeader` (2 niveles, `<= 100px`) y `SubcategoryBar` con pestañas planas (`role="tablist"`), subrayado de `2px` en `#1A1816`, selector `ghost` de ordenamiento y eliminación de botones duplicados (`< $50.000`, `Relámpago`, `Tiendas Oficiales`).
- `npx tsc --noEmit`, `npx vitest run` (27 pruebas en 7 archivos) y `npm run build` en `exit 0`.

> **Instrucción de uso:** Copia y pega este bloque completo en **Google AI Studio** para extender la misma metodología UX y descanso visual al resto de botones de toda la aplicación.

---

```markdown
Excelente trabajo con el pulido del Header y `SubcategoryBar`. Ahora extiende esa misma metodología UX y comodidad visual a **todos los botones restantes de WECOM · Veloza** (ficha de producto, tarjetas, drawer *"Tu Selección"*, checkout, negociación, comparador, modales de gamificación y dashboard **WECOM STORE**), manteniendo intacto `#F5F1E8`, los precios en `COP`, `ec_gamify_v1`, `Dexie.js` y `data-lenis-prevent`.

### REGLAS DE COMODIDAD VISUAL Y JERARQUÍA (APLICAR EN TODA LA APP)
1. **Cero `<button>` sueltos sin sistema:** Reemplaza cualquier botón con estilos manuales inconsistentes por el componente unificado `ActionButton` con sus 4 niveles (`primary`, `secondary`, `ghost`, `danger`), más `pill-filter` para chips de selección.
2. **Bordes y contrastes más suaves para descansar la vista:**
   - En `secondary`, usa borde sutil (`border-[#1A1816]/20` en reposo y `border-[#1A1816]/50` + fondo `#ECE6DA` en hover) en lugar de bordes negros sólidos al 100%.
   - Evita abusar de `uppercase` + `font-bold` + *tracking* exagerado dentro de botones secundarios o utilitarios: usa tipografía legible (`text-[13px]` o `text-sm`, `font-medium`) y reserva el estilo editorial compacto solo para badges informativos.
3. **Respiro interno y separación cómoda:**
   - Garantiza *padding* horizontal generoso (`px-4` a `px-5` en botones estándar), separación mínima de `8px–12px` (`gap-2.5` / `gap-3`) entre botones adyacentes y área táctil mínima de `44px` en móvil.
   - **Máximo 1 CTA `primary` por punto de decisión:** Nunca pongas dos botones sólidos oscuros compitiendo en el mismo bloque o modal.

### DÓNDE APLICAR LA LIMPIEZA AHORA
1. **Tarjetas de producto (Grilla y Listado):**
   - Deja las micro-acciones (`Watchlist` / `± Comparar`) discretas y cómodas (`#F5F1E8/85` con `backdrop-blur-sm` y borde `#1A1816/12`), sin tapar la vista previa difuminada ni competir con el título y el precio en `COP`.
2. **Vista de Detalle (`ProductDetail`):**
   - Convierte los controles del visor (`FOTOS | VISTA 3D / 360°`, `Luz: Día / Noche`, `Lupa 2.2×`, `Probar en vivo`) en un *segmented control* y utilidades `ghost` suaves sin cajas pesadas.
   - En la zona de compra, deja únicamente **`Drop in the basket`** como `primary` y **`Hacer oferta`** como `secondary` suave, con buen margen interior en la barra *sticky* móvil.
3. **Drawer *"Tu Selección"* y Checkout (`CartDrawer`, `CheckoutFlowModal`):**
   - Estiliza los cupones (`WECOM30`, `VELOZA35`, etc.) y selector de método de pago (`Contraentrega` / `PSE`) como chips limpios (`#E8E1D3` en reposo, `#1A1816` solo en el activo).
   - Deja los *add-ons* en 1 clic como `secondary` compactos y un solo botón `primary` al pie del resumen.
4. **Modales (`NegotiationDrawer`, `CompareModal`, `TryOnModal`, Gamificación y `WECOM STORE`):**
   - Aplica la misma jerarquía: acciones de utilidades/exportar/cerrar en `ghost` o `secondary` suave, y acciones destructivas (limpiar analítica, restaurar catálogo, abrir disputa) en `danger` sutil separado del flujo principal.

### VERIFICACIÓN FINAL
Confirma que `npx tsc --noEmit`, `npx vitest run` y `npm run build` pasan con `exit 0` sin romper ninguna funcionalidad de las Fases 1 a 12.
```
