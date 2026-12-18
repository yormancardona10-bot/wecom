# Integración Pendiente · Estudio WECOM · Veloza (Fases 41 y 42)

Documento de cierre operativo y puente de integración hacia `src/App.tsx` (territorio reservado de Google AI Studio durante las Fases 39–40).

## 1. Confirmaciones Ya Activas (Sin tocar `src/App.tsx`)

- **`attachDbSyncBridge()` activo desde `src/main.tsx`**: conectado junto a `initRuntimeVitals()`, por lo que toda mutación sobre las 10 tablas de `WecomVelozaDB v6` se propaga automáticamente vía `BroadcastChannel('wecom_veloza_sync_v1')`.
- **`<VaultBackupPanel />` integrado**: montado en `src/components/MerchantWorkspaceView.tsx` (nueva pestaña `vault` — *"Bóveda Cifrada"*, protegida con `ModuleErrorBoundary`) y en `src/components/DashboardView.tsx` (junto al bloque de Portabilidad de Datos).
- **Sincronía Escrow multi-pestaña**: `updateOrderEscrowStatus` y `verifyAndReleaseEscrow` en `src/db/wecomDb.ts` emiten `CACHE_UPDATED` (`meta.domain = 'escrow'`); `MerchantOrdersBoard` y `CustomerOrdersView` se suscriben a `tabSyncBus` con recarga reactiva (`syncTick`) e indicador *"Sincronizado entre pestañas"*.
- **Diagnóstico y PWA ya montados en `src/App.tsx`**: `<PerfDiagnosticsOverlay />` (`?perf=1`) y `<OfflineStatusBanner />` ya están conectados en `src/App.tsx` y actualizados con métricas de `runtimeVitals`, pestañas sincronizadas, botón de ocultar/mostrar y banner accesible `role="status"`.

## 2. Snippets Opcionales para `src/App.tsx` (Listos para Copiar en Studio)

Si en una iteración posterior Google AI Studio desea habilitar deep-link directo a la pestaña de bóveda cifrada (`?view=merchant&tab=vault`) o abrir la Caja Misteriosa directamente con opción de copiar código:

### 2.1 Deep-link opcional `?view=merchant&tab=vault` hacia `MerchantWorkspaceView`

```tsx
// En ViewMode (src/App.tsx):
| { kind: 'merchant'; initialTab?: MerchantTabId }

// En el efecto de deep-link (src/App.tsx):
if (viewParam === 'merchant') {
  const tabParam = params.get('tab');
  const initialTab =
    tabParam === 'vault' ||
    tabParam === 'orders' ||
    tabParam === 'reports' ||
    tabParam === 'promotions' ||
    tabParam === 'profile'
      ? tabParam
      : 'products';
  setView({ kind: 'merchant', initialTab });
  setSkuHandled(true);
  return;
}

// Al renderizar MerchantWorkspaceView:
<MerchantWorkspaceView
  initialTab={view.initialTab ?? 'products'}
  onBackToStore={resetToEditorialHome}
  onOpenNewProduct={() => setIsPublishOpen(true)}
  onOpenMessages={(storeId) => {
    setMessagesStoreId(storeId);
    setIsMessagesOpen(true);
  }}
/>
```

### 2.2 Botón opcional `<PWAInstallButton />` en cabecera o barra de herramientas

```tsx
import { PWAInstallButton } from './components/PWAInstallButton';

// Dentro del popover/menú de herramientas o cabecera:
<PWAInstallButton variant="menu-button" />
```

## 3. Esquema `WecomVelozaDB v6` (10 tablas)

| # | Tabla | Uso |
| :--- | :--- | :--- |
| 1 | `products` | Catálogo y estado activo/pausado |
| 2 | `events` | Telemetría local de analítica |
| 3 | `orders` | Pedidos y custodia Escrow con PIN |
| 4 | `searchLogs` | Búsquedas de texto y visuales |
| 5 | `favorites` | Favoritos del comprador |
| 6 | `stores` | Perfiles de tiendas oficiales (incluye `websiteUrl` validado) |
| 7 | `promotions` | Cupones y promociones por tienda |
| 8 | `conversations` | Hilos de mensajería |
| 9 | `messages` | Mensajes con filtro DLP |
| 10 | `users` | Cuentas de comprador y comerciante |

## 4. Cierre de Territorio y Verificación

- **Sanitización OWASP**: `sanitizeExternalUrl` bloquea `javascript:` y `data:text/html` en tiendas y modelos 3D; `escapeCsvCell` neutraliza CSV Formula Injection en todas las celdas de `MerchantReportsView`; `sanitizePlainText` limpia caracteres de control en CRUDs y formularios.
- **PWA & Fallback**: `PWAInstallButton` + `usePWAInstall` detectan `beforeinstallprompt`, iOS/iPadOS (`MacIntel` + `maxTouchPoints > 1`) y estado `online/offline`; `public/404.html` redirige de forma segura hacia `/wecom/` con protección anti open-redirect y estética `#FFFFFF` / `#045743`; `MysteryBoxModal` conserva superficie `#FFFFFF` y copia `MYSTERY35`.
- **Pendiente opcional futuro**: pruebas en dispositivos físicos iOS/Android y exportación remota de `runtimeVitals` cuando exista backend de observabilidad.
- **Verificación**: `npx tsc --noEmit` + `npx vitest run` (`phase41_vault_escrow_security.test.ts`, `phase42_pwa_perf_docs_closure.test.ts` y suite completa) + `npm run build` (`VITE_BASE_PATH=/wecom/`).
