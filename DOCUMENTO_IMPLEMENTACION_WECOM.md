# Documento de Implementación Técnica — WECOM · Veloza (`main`)

## 1. Visión General y Stack Tecnológico

**WECOM · Veloza** es una plataforma de comercio electrónico editorial *Local-First* orientada al mercado del Valle de Aburrá (Medellín, Envigado, Itagüí, Sabaneta, Bello) y cobertura nacional en Colombia. Opera con persistencia reactiva en el navegador, custodia de pagos *Escrow* con validación presencial por PIN de 6 dígitos / QR SVG, bóveda cifrada local y protección de datos (DLP) en mensajería.

| Capa | Tecnología | Rol en la Arquitectura |
|---|---|---|
| **UI & Renderizado** | `React 19.0.1` + `TypeScript 7` | Componentes declarativos estrictamente tipados y carga diferida (`React.lazy`). |
| **Empaquetado** | `Vite 8` + `vite-plugin-pwa` | Code splitting por ruta/modal, Service Worker offline (`generateSW`) y build optimizado. |
| **Estilos & Motion** | `Tailwind CSS v4` + `motion` | Sistema **Blanco Galería** (`#FFFFFF`, `#F7F7F7`, borde `#E5E7EB`, tinta `#111827`/`#525252`, acentos `#045743` Escrow, `#C49A45` latón/premios, `#C84B28` énfasis CTA) con soporte opcional `[data-theme="arena"]` y `tabular-nums`. |
| **Persistencia Local** | `Dexie.js v6` (`WecomVelozaDB v6`) | IndexedDB reactiva con `useLiveQuery`, 10 tablas versionadas, sincronía multi-pestaña y bóveda cifrada. |
| **Inmersión 3D / AR** | `Three.js` + `@react-three/fiber` + MediaPipe | Exhibidor 3D, mapas de profundidad 2.5D, juegos 3D (`games3d/`) y probador virtual (`TryOnModal`). |
| **Calidad & QA** | `Vitest 5` + `fake-indexeddb` + `jsdom` | Pruebas unitarias, integración local y auditoría de resiliencia/seguridad. |

---

## 2. Diagramas de Arquitectura (Mermaid)

### 2.1 Flujo de Datos Local-First y Sincronización Multi-Pestaña

```mermaid
flowchart LR
  UI["Vistas UI (Storefront, MerchantWorkspace, CustomerOrders, VaultBackupPanel)"]
  Hooks["Hooks Reactivos (useAuthSession, useStore, useCatalogProducts, useLiveQuery)"]
  DB["Dexie.js v6 (WecomVelozaDB v6 · 10 tablas)"]
  Bus["tabSyncBus (BroadcastChannel wecom_veloza_sync_v1) + dbSyncBridge"]
  Exports["Salidas Operativas (CSV OWASP, QR/PIN, Bóveda AES-256-GCM / SHA-256)"]

  UI -->|"Acciones y Formularios sanitizados"| Hooks
  Hooks -->|"Lectura/Escritura"| DB
  DB -->|"useLiveQuery reactivo"| UI
  DB <-->|"ORDER_CREATED / VAULT_RESTORED / CACHE_UPDATED"| Bus
  DB -->|"exportOrdersCsv / exportWecomVault / renderQrSvg"| Exports
```

### 2.2 Secuencia: Custodia Escrow, Validación PIN 6 Dígitos y Filtro DLP

```mermaid
sequenceDiagram
  participant C as Comprador
  participant Chat as MessagesCenterModal (DLP)
  participant DB as WecomVelozaDB v6
  participant Bus as tabSyncBus (BroadcastChannel)
  participant M as Comerciante (MerchantOrdersBoard)

  C->>Chat: Envía mensaje con teléfono o URL externa
  Chat->>Chat: sanitizeDlpMessage() -> "[dato protegido por Escrow]"
  Chat->>DB: Guarda mensaje censurado en wecomDb.messages
  C->>DB: Confirma compra (generateDeterministicPin -> PIN 6 dígitos, HELD_IN_ESCROW)
  M->>DB: Avanza pedido a DELIVERY_PIN_READY
  DB->>Bus: Emite CACHE_UPDATED (domain: escrow)
  Bus-->>C: Sincroniza CustomerOrdersView entre pestañas
  C-->>M: Entrega presencial / Recogida en local + PIN 6 dígitos
  M->>DB: verifyAndReleaseEscrow(orderId, pin)
  DB-->>M: escrowStatus = RELEASED + historial actualizado
```

---

## 3. Matriz de Trazabilidad 24/24 Pantallas

| # | Pantalla / Flujo | Componente React | Ruta / Acceso | Tablas `wecomDb` | Estado |
|---|---|---|---|---|---|
| **01** | Portada Editorial & Descubrimiento | `EditorialColumnsGrid.tsx` | `/` | `products` | Verificada |
| **02** | Ingreso de Comprador | `AuthPortalModal.tsx` | Header / Rail (`Ingresar`) | `users` | Verificada |
| **03** | Registro de Comprador | `AuthPortalModal.tsx` | Pestaña `Crear cuenta` | `users` | Verificada |
| **04** | Exploración por Categoría | `VelozaFlashGrid.tsx` | Filtros / `CompactHeader` | `products` | Verificada |
| **05** | Directorio de Tiendas Oficiales | `OfficialStoresModal.tsx` | Barra / Rail (`Tiendas`) | `stores`, `products` | Verificada |
| **06** | Escaparate Público de Tienda | `StorefrontView.tsx` | `?view=storefront&store=...` | `stores`, `products`, `promotions` | Verificada |
| **07** | Ficha Inmersiva de Producto (5 láminas + 3D) | `CategoryImmersionView.tsx` | Clic en producto / `?sku=` | `products`, `events` | Verificada |
| **08** | Checkout Paso 1 (Aburrá / Recogida local) | `CheckoutFlowModal.tsx` | Desde `CartDrawer` | `orders` | Verificada |
| **09** | Checkout Paso 2 (Pago PSE/Nequi/Tarjeta) | `CheckoutFlowModal.tsx` | Paso `payment` | `orders` | Verificada |
| **10** | Confirmación y Comprobante QR/PIN | `CheckoutFlowModal.tsx` | Paso `confirmed` | `orders` | Verificada |
| **11** | Seguimiento de Pedido con PIN Escrow | `CustomerOrdersView.tsx` | `?view=orders` | `orders` | Verificada |
| **12** | Historial y Recompra (`Volver a pedir`) | `CustomerOrdersView.tsx` | `?view=orders` | `orders` | Verificada |
| **13** | Ingreso de Comerciante | `AuthPortalModal.tsx` | `Soy Comerciante` | `users`, `stores` | Verificada |
| **14** | Registro de Comercio (Valle de Aburrá) | `AuthPortalModal.tsx` | `Soy Comerciante` + `Crear cuenta` | `users`, `stores` | Verificada |
| **15** | Centro Operativo del Comerciante | `MerchantWorkspaceView.tsx` | `?view=merchant` / `DashboardView` | `stores`, `products`, `orders` + `VaultBackupPanel` | Verificada |
| **16** | Gestión de Catálogo (`Activo / Pausado`) | `MerchantProductsManager.tsx` | Pestaña `Catálogo` | `products` | Verificada |
| **17** | Editar Pieza / Oferta Relámpago | `MerchantProductsManager.tsx` | Modal `Editar pieza` | `products` | Verificada |
| **18** | Bandeja de Pedidos por Estado | `MerchantOrdersBoard.tsx` | Pestaña `Pedidos Escrow` | `orders` | Verificada |
| **19** | Detalle de Pedido y Liberación PIN | `MerchantOrdersBoard.tsx` | Tarjeta de pedido | `orders`, `events` | Verificada |
| **20** | Reportes de Ventas y Exportación `.csv` | `MerchantReportsView.tsx` | Pestaña `Reportes CSV` | `orders` | Verificada |
| **21** | Perfil de Tienda en Antioquia | `MerchantStoreProfileForm.tsx` | Pestaña `Perfil de Tienda` | `stores` | Verificada |
| **22** | Promociones y Cupones en Tiempo Real | `MerchantPromotionsManager.tsx` + `CartDrawer.tsx` | Pestaña `Cupones` | `promotions` | Verificada |
| **23** | Bandeja de Conversaciones | `MessagesCenterModal.tsx` | Botón `Mensajes` | `conversations` | Verificada |
| **24** | Chat Directo con Filtro DLP | `MessagesCenterModal.tsx` | Hilo activo | `conversations`, `messages` | Verificada |

---

## 4. Esquema de Base de Datos (`WecomVelozaDB v6`) y Persistencia

### Las 10 Tablas IndexedDB (`src/db/wecomDb.ts`)
1. **`products`**: `id, code, category, priceCop, page, isFlashDeal, isTopSeller, isActive, officialStoreId, promoVideoProvider, updatedAt` (incluye `productData?: Product`).
2. **`events`**: `++id, type, productId, category, amountCop, timestamp` (12 tipos de `AnalyticsEventType`).
3. **`orders`**: `id, paymentMethod, escrowStatus, officialStoreId, createdAt, totalCop` (incluye `deliveryPin`, `deliveryMode`, `escrowHistory`).
4. **`searchLogs`**: `++id, query, mode, resultsCount, timestamp`.
5. **`favorites`**: `productId, priceAtSaveCop, savedAt`.
6. **`stores`**: `id, municipality, updatedAt` (perfiles de tiendas en Medellín, Envigado, Itagüí, Sabaneta, Bello; incluye `websiteUrl` opcional validado).
7. **`promotions`**: `id, storeId, code, active, createdAt` (`percent` o `fixed`, `minOrderCop`).
8. **`conversations`**: `id, storeId, orderId, productId, updatedAt`.
9. **`messages`**: `++id, conversationId, sender, createdAt` (bandera `censored` por DLP).
10. **`users`**: `id, email, role, storeId, createdAt` (cuentas de comprador y comerciante).

### Llaves `localStorage`
- `wecom_auth_session_v1`: Sesión activa (`id`, `email`, `name`, `role`, `city`, `storeId`).
- `wecom_veloza_store_v1`: Carrito, favoritos locales, cupón activo, ciudad y `priceLocks`.
- `ec_gamify_v1`: Puntos, racha diaria, cupones desbloqueados y premios de gamificación.
- `wecom_surface_theme`: Preferencia visual (`Blanco Galería` por defecto o `arena` opcional).

---

## 5. Seguridad, Privacidad, PWA y Resiliencia (Fases 37–42)

- **Service Worker único y PWA (`vite.config.ts`, `usePWAInstall.ts`, `PWAInstallButton.tsx`):** consolidado en `vite-plugin-pwa` (`generateSW`), precache crítico reducido (~16 entradas) + `StaleWhileRevalidate` en runtime para chunks y assets, soporte de instalación `beforeinstallprompt`, guía paso a paso accesible (`useDialogA11y`) para Safari iOS e iPadOS moderno (`MacIntel` + `maxTouchPoints > 1`) y banner `OfflineStatusBanner` (`role="status"`).
- **Bus Multi-Pestaña y Sincronía Escrow (`tabSyncBus.ts`, `dbSyncBridge.ts`):** canal `BroadcastChannel('wecom_veloza_sync_v1')` con prevención de ecos propios (`tabId`). `attachDbSyncBridge()` se inicializa en `src/main.tsx` y `updateOrderEscrowStatus` / `verifyAndReleaseEscrow` emiten `CACHE_UPDATED` (`meta.domain = 'escrow'`), manteniendo sincronizados `MerchantOrdersBoard.tsx`, `CustomerOrdersView.tsx` y `useTabTitleReengagement.ts`.
- **Bóveda Cifrada AES-256-GCM (`vaultCrypto.ts`, `dbBackup.ts`, `VaultBackupPanel.tsx`):** derivación `PBKDF2` (`SHA-256`, `120.000` iteraciones), cifrado autenticado `AES-256-GCM` e integridad `SHA-256` (`wecom.vault.v1`). Importación en 2 pasos (`dryRunImportVault` -> `commitVaultImport` en modos `replace` / `merge` emitiendo `VAULT_RESTORED`). Integrado en `MerchantWorkspaceView` (pestaña `vault`) y `DashboardView`.
- **Sanitización OWASP y Filtro DLP (`securitySanitizer.ts`):**
  - `escapeCsvCell`: neutraliza *CSV Formula Injection* (`=`, `+`, `-`, `@`, `\t`, `\r`) en todas las celdas de `MerchantReportsView.tsx`.
  - `sanitizeExternalUrl`: bloquea `javascript:`, `vbscript:`, `data:text/html` y `//` en `MessagesCenterModal`, `MerchantStoreProfileForm`, `StorefrontView` y `SellerPublishModal`.
  - `sanitizePlainText`: limpia caracteres de control y recorta longitud en CRUDs de productos, promociones, perfiles, autenticación y reseñas.
- **Aislamiento y Telemetría Local (`ModuleErrorBoundary.tsx`, `runtimeVitals.ts`, `PerfDiagnosticsOverlay.tsx`, `DiagnosticsPanel.tsx`):** `ModuleErrorBoundary` protege el árbol raíz (`src/main.tsx`) y escenarios 3D/bóveda; `PerfDiagnosticsOverlay` (`?perf=1`) muestra `FPS`, `IDB ms`, `SKUs`, `LCP/CLS/INP`, estado `Online/Offline` y pestañas sincronizadas con botón para ocultar/mostrar; `?view=diagnostics` expone la consola técnica completa.
- **Aislamiento de Secretos:** `.gitignore` excluye `.env`, `.env.*`, `opencode.json`, `.opencode/` y `.agents/`.

---

## 6. Guía de Despliegue y Operación

```bash
# Desarrollo local
npm run dev

# Validación de tipos y pruebas unitarias/integración
npm run lint && npm test

# Build para raíz o subpath de GitHub Pages (/wecom/)
npm run build
VITE_BASE_PATH=/wecom/ npm run build
```

1. **GitHub Pages y Fallback SPA (`public/404.html` + `.github/workflows/static.yml`):** El workflow ejecuta `npm run lint && npm test`, compila con `VITE_BASE_PATH=/wecom/` y publica `dist/`. Las rutas profundas que reciban 404 en GitHub Pages cargan `public/404.html` (estética Blanco Galería `#FFFFFF` / `#045743`), que redirige de forma segura hacia `/wecom/` con validación anti *open-redirect* y cortacircuito anti-bucle.
2. **Fusión controlada a `main`:** Verificar `git diff` sin cambios en archivos bloqueados ni exposición de secretos y confirmar `npm run check` en verde.
