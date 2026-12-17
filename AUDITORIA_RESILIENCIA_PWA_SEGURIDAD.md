# Auditoría de Resiliencia, PWA Offline-First y Seguridad — WECOM · Veloza (Fase 37)

## 1. Arquitectura PWA Offline-First Consolidada (Fase 37.5)
- **Estrategia Única de Service Worker:** Se consolidó en **`vite-plugin-pwa` (`generateSW` / Workbox)** configurado en `vite.config.ts` y registrado por `virtual:pwa-register` en `src/App.tsx`. Se eliminó `public/sw.js` para evitar doble registro/competencia en el mismo scope.
- **Reducción de Precache Inicial:**
  - **Antes:** `96 entradas` (`2135.48 KiB`).
  - **Después:** `16 entradas` (`642.71 KiB`) — reducción de **~70%**, precacheando únicamente el shell crítico (`index.html`, `manifest.webmanifest`, `icon.svg`, `pwa-192x192.png`, `apple-touch-icon.png`, `index-*.{js,css}`, `vendor-react`, `vendor-db`, `vendor-motion`).
  - **Runtime Caching:** Los chunks secundarios y lazy (`/assets/*.js`, `/assets/*.css`, fuentes e imágenes de producto) se sirven bajo `StaleWhileRevalidate` (`wecom-runtime-assets` y `wecom-product-images`).
- **Subpath GitHub Pages (`/wecom/`):** `vite.config.ts` normaliza `VITE_BASE_PATH` (`base`), aplicando `${base}` a `start_url`, `scope` y los iconos del manifest generado, mientras `public/manifest.webmanifest` usa rutas relativas (`./`).
- **Hook de diagnóstico y cuota (`src/hooks/usePwaDiagnostics.ts`):** Inspecciona pasivamente `navigator.serviceWorker.getRegistration()` (sin re-registrar SW), monitorea `navigator.onLine`, `navigator.storage.estimate()` y `navigator.storage.persisted()`/`persist()` para proteger IndexedDB.

## 2. Bus Multi-Pestaña (`BroadcastChannel API`)
- **Canal:** `wecom_veloza_sync_v1` en `src/utils/tabSyncBus.ts` con degradación silenciosa cuando `BroadcastChannel` no está disponible.
- **Prevención de ecos:** Cada pestaña genera un `tabId` único (`crypto.randomUUID()` con fallback) y descarta mensajes propios.
- **Puente Dexie (`src/utils/dbSyncBridge.ts`):** Engancha hooks `creating`, `updating` y `deleting` sobre `wecomDb.tables` sin modificar `src/db/wecomDb.ts`, emitiendo `ORDER_CREATED`, `INVENTORY_CHANGED` o `DB_MUTATION` y suprimiendo eventos granulares durante restauraciones atómicas (`VAULT_RESTORED`).

## 3. Bóveda Cifrada Web Crypto (`AES-256-GCM` + `PBKDF2`)
- **Derivación de llave (`src/utils/vaultCrypto.ts`):** `PBKDF2` con `SHA-256`, `120.000` iteraciones y `salt` aleatorio de 16 bytes.
- **Cifrado autenticado:** `AES-256-GCM` con `iv` aleatorio de 12 bytes por exportación.
- **Integridad:** Cálculo de huella `SHA-256` sobre JSON canónico (claves ordenadas) en formato `wecom.vault.v1`.
- **Importación en 2 pasos (`src/utils/dbBackup.ts`):**
  1. `dryRunImportVault`: valida esquema, descifrado, checksum `SHA-256` y tipos antes de tocar IndexedDB.
  2. `commitVaultImport`: ejecuta transacción atómica `wecomDb.transaction('rw', wecomDb.tables, ...)`.

## 4. Blindaje de Seguridad y Telemetría Local
- **Sanitización (`src/utils/securitySanitizer.ts`):**
  - `sanitizeExternalUrl`: bloquea `javascript:`, `vbscript:`, `data:text/html` y URLs protocol-relative (`//`). Conectado en `src/components/MessagesCenterModal.tsx` (`sanitizeDlpMessage`).
  - `escapeCsvCell`: neutraliza *CSV Formula Injection* anteponiendo `'` a celdas que inicien con `=`, `+`, `-`, `@`, `\t`, `\r`. Conectado en `src/components/merchant/MerchantReportsView.tsx` (`exportOrdersCsv`).
  - `sanitizePlainText`: recorte y limpieza de caracteres de control invisibles. Conectado en `src/components/MessagesCenterModal.tsx`.
- **Aislamiento de fallos (`src/components/ModuleErrorBoundary.tsx`):** Captura errores de renderizado en `src/main.tsx` con pantalla de recuperación y registro en ring-buffer local (`src/utils/runtimeVitals.ts`).
- **Consola técnica (`?view=diagnostics`):** Montada únicamente desde `src/main.tsx` (`src/components/DiagnosticsPanel.tsx`).

## 5. Cabecera Content-Security-Policy (CSP) Recomendada
Para despliegue en producción (Netlify/Vercel/Nginx/Cloudflare):
```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; object-src 'none';
```

## 6. Próximos Pasos Opcionales
- Integrar **Badging API** (`navigator.setAppBadge`) sobre el ícono PWA instalado para reflejar pedidos en custodia Escrow.
- Exportar métricas `LCP`/`CLS`/`INP` de `runtimeVitals.ts` hacia **OpenTelemetry Web** cuando exista backend de observabilidad.
- Habilitar **Web Push** con VAPID para notificaciones de liberación de PIN Escrow.
