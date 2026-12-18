# WECOM · Veloza — E-Commerce Editorial de Alta Conversión (100% Frontend)

**WECOM · Veloza** es una aplicación e-commerce 100% client-side que combina diseño editorial de retícula `1px` sobre crema cálido (`#F5F1E8`) con mecánicas de alta conversión, IA en el navegador, persistencia local en IndexedDB y soporte PWA instalable offline.

## Arquitectura 100% Frontend
- **Capa Visual & Física:** React 19 + TypeScript estricto, Tailwind CSS v4, `Lenis` (scroll suave con `data-lenis-prevent` en modales/drawers), `Motion` (`LazyMotion` + `layoutId`), `View Transitions API` y retroalimentación háptica + Web Audio (`soundFx.ts` / `haptics.ts`).
- **Showroom 3D & IA Diferida (*Lazy*):**
  - Estudio 3D interactivo (`ProductStage3D`) con 3 ambientes de iluminación (`Estudio Día`, `Luz Cálida`, `Noche`), cámara (`Frente`, `3/4`, `Perfil`, `Auto-giro 360°`), zoom y pines técnicos `01–03`.
  - Probador Virtual 2.5D (`TryOnModal`) con `@mediapipe/tasks-vision` (478 puntos faciales, WebGPU/WASM con respaldo manual).
  - Búsqueda Visual por foto en Web Worker (`@huggingface/transformers` CLIP con respaldo cromático local).
- **Ecosistema de Juegos & Recompensas 3D:**
  - Centro de Recompensas (`GamificationHubModal`) con rango del comprador, **Gira & Gana 3D**, **Atrapa Cupones 3D** (físicas Rapier), **Raspa y Gana 3D**, **Racha 7 Días**, **Caja Misteriosa 3D** y billetera **Mis Premios** conectada a *"Tu Selección"* (con respaldo 2D accesible).
- **Documentación Maestra:** Consulta `WECOM_VELOZA_MASTER.md` para la arquitectura completa por dentro y por fuera, contratos exactos, tipos y especificaciones técnicas.
- **Marketplace, Escrow & Escala:**
  - Chat de negociación (`NegotiationDrawer`) con filtro DLP anti-evasión y tokens `PriceLockToken` de 15 minutos compatibles con cupones.
  - Seguimiento de custodia **Escrow** (`OrderEscrowTracker`) con estados en español claro, PIN de 6 dígitos y código QR SVG determinístico.
  - Catálogo persistido en **Dexie.js (IndexedDB)** escalable a **216+ SKUs** y PWA offline (`vite-plugin-pwa`).

## Comandos Locales

```bash
npm install
npm run dev      # Servidor local en http://localhost:3000
npm run lint     # Verificación estricta de TypeScript (tsc --noEmit)
npm run test     # Suite de pruebas automatizadas con Vitest
npm run check    # Pipeline completo: tsc --noEmit && vitest run && npm run build
npm run build    # Compilación de producción en dist/
npm run preview  # Vista previa local del build de producción
```

## Despliegue Rápido desde Git (Vista Previa para Cliente)

El repositorio incluye configuración lista para las 3 plataformas principales:

1. **GitHub Pages (automático con GitHub Actions):**
   - Sube el proyecto a tu repositorio (`main` o `master`).
   - En GitHub ve a **Settings → Pages → Source** y selecciona **GitHub Actions**.
   - El flujo `.github/workflows/static.yml` ejecuta `npm ci`, pruebas, compila con la ruta base del repositorio y publica la URL de vista previa automáticamente.
2. **Vercel (recomendado para enlace instantáneo):**
   - Importa el repositorio en Vercel (`vercel.json` ya configura SPA + cabeceras PWA).
3. **Netlify:**
   - Conecta el repositorio en Netlify (`netlify.toml` ya define `npm run build` y `dist/`).
