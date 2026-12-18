# CICLO_CLIENTE_ESTADO — Alineación WECOM · Veloza (Blanco + Falabella + Panitas)

## FASE 0 — Auditoría de Superficies y Tokens
- [x] Escaneo de `src/index.css`, `src/App.tsx` y `src/components/` para localizar usos rígidos de `#F5F1E8`, `#EFE9DC` y `#FAF7F0`.
- [x] Protección de contratos: `wecomDb.ts` v6, flujo Escrow/PIN, DLP de mensajería, `MerchantWorkspaceView`, `AuthPortalModal` y `games3d/`.

## FASE 1 — Sistema de Tokens "Blanco Galería" (`#FFFFFF`) sin Romper la Línea WECOM
- [x] Tokens semánticos en `:root` dentro de `src/index.css` (`--bg-canvas: #FFFFFF`, `--bg-surface: #F7F7F7`, `--bg-surface-hover: #EFEFEF`, `--border-hairline`, `--ink-primary`, `--ink-secondary`, `--accent-cta`, `--accent-escrow`, `--accent-gold`) y soporte opcional `[data-theme="arena"]`.
- [x] Migración a blanco galería `#FFFFFF` y pedestales `#F7F7F7` en `CompactHeader.tsx`, `SubcategoryBar.tsx`, `EditorialColumnsGrid.tsx`, `VelozaFlashGrid.tsx`, `CategoryImmersionView.tsx`, `EditorialProductShowroom.tsx`, `StorefrontView.tsx`, `OfficialStoresModal.tsx`, `CartDrawer.tsx`, `CheckoutFlowModal.tsx`, `HelpConciergeDrawer.tsx`, `CustomerOrdersView.tsx`, `ProductReviewsSection.tsx`, `SlimRail.tsx` y `index.html`.

## FASE 2 — Franja Móvil Continua Superior (`TopPromoMarquee.tsx`)
- [x] Creado `src/components/TopPromoMarquee.tsx` con doble pista GPU (`wecom-marquee-track` / `translate3d(-50%,0,0)`), pausa al `hover` y `focus-within`, soporte `prefers-reduced-motion`, clics contextuales (Escrow y Arena 3D) y ocultamiento automático en `view.kind === 'merchant'`.

## FASE 3 — Hook de Retención en Pestaña Inactiva (`useTabAttention.ts`)
- [x] Creados `src/utils/tabAttentionCopy.ts` y `src/hooks/useTabAttention.ts` con Page Visibility API (`visibilitychange`), prioridad de bolsa (`cartCount > 0`), badge `#C84B28` sobre favicon en canvas (con fallback seguro), soporte `prefers-reduced-motion` y restauración inmediata de `document.title` y favicon.

## FASE 4 — UX e Interacción de Ficha de Producto (Falabella + Panitas)
- [x] Creado `src/utils/deliveryEstimator.ts` para municipios del Valle de Aburrá (*Medellín, Itagüí, Envigado, Sabaneta, Bello*) y recogida `$0 COP`.
- [x] Refinado `CategoryImmersionView.tsx` y `EditorialProductShowroom.tsx`: miga de pan, caja de precio COP + cuotas informativas, selector de color + cantidad + estimador de entrega, 4 pestañas escaneables (*Descripción, Especificaciones, Envío y Escrow, Reseñas y Preguntas*), barra sticky escritorio y barra fija móvil.

## FASE 5 — Pulido de Exposición en Catálogo, Tarjetas y Vitrina Blanca
- [x] Tarjetas sobre blanco galería `#FFFFFF` con pedestales `#F7F7F7` en `VelozaFlashGrid.tsx` y `StorefrontView.tsx`, hover `scale-[1.03]` y botón discreto `Vista rápida`.

## FASE 6 — Bucle Creativo Senior
- [x] Creado `src/components/QuickViewModal.tsx` para añadir variantes y cantidades sin perder el scroll del catálogo.
- [x] Añadido selector de ambiente (`Blanco Galería` vs `Arena Editorial`) en el popover `Preferencias` de `CompactHeader.tsx` con persistencia en `localStorage`.
- [x] Añadida guía rápida de tallas/equivalencias Colombia dentro de `CategoryImmersionView.tsx` para moda y wearables.

## FASE 7 — Pruebas, Auditoría Final y Cierre
- [x] Suite `src/__tests__/phase36_client_references.test.ts` + actualización de `phase14.test.ts` y `phase28_ux_fusion.test.ts` + `npm run check` (`tsc --noEmit`: 0 errores, Vitest: 35 archivos / 143 pruebas aprobadas, `dist/assets/index-C1mxkiVr.js`: 187.81 kB / gzip 47.42 kB).
