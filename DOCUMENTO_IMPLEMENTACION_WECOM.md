# Documento de Implementación Técnica — WECOM · Veloza (`feat/medellin-market`)

## 1. Visión General y Stack Tecnológico

**WECOM · Veloza** es una plataforma de comercio electrónico editorial *Local-First* orientada al mercado del Valle de Aburrá (Medellín, Envigado, Itagüí, Sabaneta, Bello) y cobertura nacional en Colombia. Opera con persistencia reactiva en el navegador, custodia de pagos *Escrow* con validación presencial por PIN de 6 dígitos / QR SVG y protección de datos (DLP) en mensajería.

| Capa | Tecnología | Rol en la Arquitectura |
|---|---|---|
| **UI & Renderizado** | `React 19.0.1` + `TypeScript 7` | Componentes declarativos estrictamente tipados y carga diferida (`React.lazy`). |
| **Empaquetado** | `Vite 8` + `vite-plugin-pwa` | Code splitting por ruta/modal, Service Worker offline y build optimizado. |
| **Estilos & Motion** | `Tailwind CSS v4` + `motion` | Sistema editorial (`#F5F1E8`, `#1A1816`, retícula `1px #1C1917/12`, `tabular-nums`). |
| **Persistencia Local** | `Dexie.js v6` (`WecomVelozaDB`) | IndexedDB reactiva con `useLiveQuery`, migraciones versionadas y cero latencia de red. |
| **Inmersión 3D / AR** | `Three.js` + `@react-three/fiber` + MediaPipe | Exhibidor 3D, mapas de profundidad 2.5D y probador virtual (`TryOnModal`). |
| **Calidad & QA** | `Vitest 5` + `fake-indexeddb` + Playwright | Pruebas unitarias, integración E2E local y auditoría visual Desktop/Móvil. |

---

## 2. Diagramas de Arquitectura (Mermaid)

### 2.1 Flujo de Datos Local-First

```mermaid
flowchart LR
  UI["Vistas UI (Storefront, MerchantWorkspace, CustomerOrders, CartDrawer)"]
  Hooks["Hooks Reactivos (useAuthSession, useStore, useCatalogProducts)"]
  DB["Dexie.js v6 (WecomVelozaDB IndexedDB)"]
  Exports["Salidas Operativas (CSV Reportes, Comprobante QR/PIN, JSON Snapshot)"]

  UI -->|"Acciones y Formularios"| Hooks
  Hooks -->|"Lectura/Escritura"| DB
  DB -->|"useLiveQuery reactivo"| UI
  DB -->|"exportOrdersCsv / renderQrSvg"| Exports
```

### 2.2 Secuencia: Custodia Escrow, Validación PIN 6 Dígitos y Filtro DLP

```mermaid
sequenceDiagram
  participant C as Comprador
  participant Chat as MessagesCenterModal (DLP)
  participant DB as WecomVelozaDB v6
  participant M as Comerciante (MerchantOrdersBoard)

  C->>Chat: Envía mensaje con teléfono o URL externa
  Chat->>Chat: sanitizeDlpMessage() -> "[dato protegido por Escrow]"
  Chat->>DB: Guarda mensaje censurado en wecomDb.messages
  C->>DB: Confirma compra (generateDeterministicPin -> PIN 6 dígitos, HELD_IN_ESCROW)
  M->>DB: Avanza pedido a DELIVERY_PIN_READY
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
| **15** | Centro Operativo del Comerciante | `MerchantWorkspaceView.tsx` | `?view=merchant` / `DashboardView` | `stores`, `products`, `orders` | Verificada |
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

### Tablas IndexedDB (`src/db/wecomDb.ts`)
1. **`products`**: `id, category, priceCop, page, isFlashDeal, promoVideoProvider, officialStoreId, isActive, updatedAt`
2. **`orders`**: `id, paymentMethod, escrowStatus, officialStoreId, createdAt, totalCop` (incluye `deliveryPin`, `deliveryMode`, `escrowHistory`)
3. **`stores`**: `id, municipality, updatedAt` (perfiles de tiendas en Medellín, Envigado, Itagüí, Sabaneta, Bello)
4. **`promotions`**: `id, storeId, code, active, createdAt` (`percent` o `fixed`, `minOrderCop`)
5. **`conversations`**: `id, storeId, orderId, productId, updatedAt`
6. **`messages`**: `++id, conversationId, sender, createdAt` (bandera `censored` por DLP)
7. **`users`**: `id, email, role, storeId, createdAt` (cuentas de comprador y comerciante)
8. **Tablas auxiliares**: `events`, `searchLogs`, `favorites`.

### Llaves `localStorage`
- `wecom_auth_session_v1`: Sesión activa (`id`, `email`, `name`, `role`, `city`, `storeId`).
- `wecom_veloza_store_v1`: Carrito, favoritos locales, cupón activo, ciudad y `priceLocks`.
- `ec_gamify_v1`: Puntos, racha diaria, cupones desbloqueados y premios de gamificación.

---

## 5. Seguridad, Privacidad y Rendimiento

- **Filtro DLP (`sanitizeDlpMessage`)**: Censura números celulares colombianos (`+57`, `3XX...`) y enlaces externos (`http://`, `https://`, `www.`, `wa.me/`) reemplazándolos por `[dato protegido por Escrow]`.
- **Aislamiento de Secretos**: `.gitignore` excluye explícitamente `.env`, `.env.*`, `opencode.json`, `.opencode/` y `.agents/`.
- **Code Splitting**: Vistas pesadas (`MerchantWorkspaceView`, `StorefrontView`, `CustomerOrdersView`, `AuthPortalModal`, `MessagesCenterModal`, `CategoryImmersionView`) cargadas bajo demanda con `React.lazy`.
- **Cobertura de Pruebas**: Suite completa en `Vitest` + `fake-indexeddb` + `jsdom` y verificación visual en navegador Desktop (`1440×900`) y Móvil (`390×844`).

---

## 6. Guía de Despliegue y Operación

```bash
# Desarrollo local
npm run dev

# Verificación integral (TypeScript + Vitest + Vite Build)
npm run check
```

1. **Fusión segura a `main`:** Revisar `git diff main..feat/medellin-market`, confirmar `npm run check` en verde y realizar *merge* o *Pull Request* hacia `main`.
2. **Despliegue en GitHub Pages:** El flujo `.github/workflows/static.yml` publica `dist/` automáticamente al actualizar `main`.
