# GeoReporte · Incidencias urbanas en terreno

Aplicación móvil híbrida **Ionic + Angular + Capacitor** para que vecinos e inspectores registren,
consulten, filtren y gestionen incidencias urbanas (baches, luminarias apagadas, microbasurales,
señalética dañada, fugas de agua u otras) con **evidencia fotográfica**, **coordenadas GPS**,
**dirección y clima** obtenidos desde APIs externas, y soporte **offline-first**.

**Autor:** Pablo Figueroa · Desarrollo de Aplicaciones Móviles

---

## Tabla de contenidos

1. [Funcionalidades](#funcionalidades)
2. [Stack tecnológico](#stack-tecnológico)
3. [Arquitectura y patrones](#arquitectura-y-patrones)
4. [Instalación y ejecución](#instalación-y-ejecución)
5. [APIs consumidas](#apis-consumidas)
6. [Periféricos, permisos y degradación](#periféricos-permisos-y-degradación)
7. [Optimización y offline-first](#optimización-y-offline-first)
8. [Diseño UI/UX](#diseño-uiux)
9. [Pruebas](#pruebas)
10. [Estructura del proyecto](#estructura-del-proyecto)
11. [Capturas](#capturas)
12. [Limitaciones y notas](#limitaciones-y-notas)
13. [Entregables](#entregables)

---

## Funcionalidades

- **Tabs** Reportes, Nuevo y Resumen (`ion-tabs` + `ion-tab-bar`) y **menú lateral** con filtros
  rápidos, sincronización manual, estado de red/caché y acerca de.
- **Listado de reportes** con búsqueda con debounce, filtros por estado y categoría, tarjetas con
  miniatura de la foto, chips de estado/prioridad/categoría, badge de sincronización, pull-to-refresh,
  skeleton de carga, scroll infinito y estados vacíos con acciones.
- **CRUD completo**: crear, ver detalle (`/reporte/:id`), editar (`/reporte/:id/editar`), cambiar
  estado y eliminar con confirmación (`ion-alert`).
- **Formulario reactivo** con validaciones por campo, limpieza automática tras guardar, prevención de
  envíos duplicados (`disabled` mientras procesa) y botón FAB para nuevo reporte.
- **Cámara y galería** (`@capacitor/camera`): foto redimensionada a máx. 800 px y comprimida en JPEG
  (calidad 0.65) con vista previa inmediata.
- **GPS** (`@capacitor/geolocation`): obtiene latitud, longitud y precisión automáticamente al abrir
  el formulario y permite actualizar la ubicación; timeout 10 s y manejo de permisos denegados.
- **Enriquecimiento**: geocodificación inversa con OpenStreetMap Nominatim (dirección legible) y clima
  con Open-Meteo (temperatura y condición) consultados en paralelo con cancelación de solicitudes
  previas (`debounceTime` + `switchMap`).
- **Conectividad y háptica**: `@capacitor/network` muestra chip Online/Offline y dispara
  sincronización automática al volver la señal; `@capacitor/haptics` confirma guardado/cambios.
- **Offline-first**: caché local en `@capacitor/preferences` y cola de operaciones (`upsert`/`delete`)
  que se sincroniza al recuperar conexión. Los reportes sin conexión quedan como «Por sincronizar».
- **Resumen** con métricas por estado, categorías, evidencias capturadas, estado de cola y última
  llamada a la API (latencia y código HTTP).

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Framework híbrido | Ionic 9, Angular 22 (standalone: false + módulos con lazy loading), TypeScript 6, RxJS 7, SCSS |
| Empaquetado móvil | Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/cli`) |
| Periféricos y estado | `@capacitor/camera`, `@capacitor/geolocation`, `@capacitor/preferences`, `@capacitor/network`, `@capacitor/haptics` |
| HTTP | `HttpClient` + interceptor funcional (`withInterceptors`) |
| APIs externas | JSONPlaceholder (CRUD remoto), OpenStreetMap Nominatim (dirección), Open-Meteo (clima) |
| Pruebas | Vitest vía `@angular/build:unit-test` |
| Build nativo | Gradle 8.14.3, AGP 8.13.0, Android SDK 36 (minSdk 24), Xcode/CocoaPods para iOS |

## Arquitectura y patrones

```text
┌──────────────────────────── GeoReporte (WebView) ────────────────────────────┐
│  Vistas Ionic (Shadow DOM) · TabsPage · ReportsPage · NewReportPage ·        │
│  EditReportPage · ReportDetailPage · SummaryPage · MenuComponent ·            │
│  ReportFormComponent (Reactivo)                                               │
│        │ DI / Signals / RxJS                                                  │
│  Servicios (providedIn: 'root')                                               │
│   ReportsService (store + cola offline) ──► ReportApiService ──► HttpClient  │
│        │                    │                      │ apiInterceptor (headers, │
│        │                    ├─► OfflineStorageService (Preferences)            │
│        │                    ├─► NetworkService (Network)                       │
│        │                    ├─► PeripheralsService (Camera/Geo/Haptics)        │
│        │                    └─► EnrichmentService (Nominatim + Open-Meteo)     │
└───────────────────────────────────┬───────────────────────────────────────────┘
                        Capacitor Bridge (plugins nativos)
┌───────────────────────────────────┴───────────────────────────────────────────┐
│  Android (AndroidManifest.xml) / iOS (Info.plist): cámara, GPS, red,         │
│  Preferences (SharedPreferences/UserDefaults), háptica, WebView               │
└───────────────────────────────────────────────────────────────────────────────┘
```

Patrones implementados en el proyecto (detalle y citas en `GeoReporte/INFORME_TECNICO.docx`):

- **MVVM / separación de capas**: modelos `src/app/models/report.model.ts`, vistas declarativas
  (`*.page.html`), estado en componentes/servicios con Signals y RxJS.
- **Componentes reutilizables**: `SharedModule` declara `MenuComponent` y `ReportFormComponent`;
  se usan en `NewReportPage` y `EditReportPage`.
- **Inyección de dependencias / Singleton**: servicios `providedIn: 'root'` desacoplan API, caché,
  red, periféricos y notificaciones.
- **Observer / reactivo**: `BehaviorSubject`/`Subject`, `debounceTime`, `switchMap`, `forkJoin`,
  `retry`, `timeout`; Signals y `computed` para el estado derivado.
- **Facade / Adapter**: `ReportsService` es fachada del dominio; `PeripheralsService`,
  `OfflineStorageService` y `ReportApiService` adaptan plugins/APIs a interfaces tipadas.

## Instalación y ejecución

Requisitos: **Node.js 20+** (probado con Node 24), npm 11+, Ionic CLI opcional
(`npm i -g @ionic/cli`), Android Studio con SDK 36 y un AVD para ejecución móvil.

```bash
cd GeoReporte/GeoReporte_app
npm install                      # reconstruye node_modules desde package-lock.json

# Desarrollo web (SPA)
npm start                        # ng serve --port 4200 -> http://localhost:4200
# o bien
ionic serve --port 4200

# Build de producción
npm run build                    # genera www/

# Sincronizar y abrir proyecto nativo
npx cap sync                     # copia www/ y plugins a android/ e ios/
npx cap open android             # abre Android Studio para ejecutar en AVD/dispositivo
npx cap open ios                 # Xcode (macOS)
# Compilar APK por línea de comandos (desde android/)
./gradlew assembleDebug
```

> En WSL/Linux sin entorno gráfico el APK queda en
> `android/app/build/outputs/apk/debug/app-debug.apk` y se instala con
> `adb install -r <apk>`.

Variables/entornos: las URLs de las APIs viven en `src/environments/environment.ts` y
`environment.prod.ts`. El archivo `capacitor.config.ts` define `appId=com.georeporte.app`,
`appName=GeoReporte` y `webDir=www`.

## APIs consumidas

### 1. CRUD remoto — JSONPlaceholder

Base: **https://jsonplaceholder.typicode.com/posts**

| Operación | Método y endpoint | Uso en GeoReporte |
| --- | --- | --- |
| Listar | `GET /posts` | Se filtran solo publicaciones con `title: "GeoReporte"` y payload válido; se complementa con la caché local sincronizada |
| Crear | `POST /posts` | Envía el reporte serializado en `body`; respuesta `201` con `id` |
| Actualizar / cambiar estado | `PATCH /posts/:id` | Actualiza el reporte completo (incluido `status`); se usa PATCH porque JSONPlaceholder responde sin `id` |
| Eliminar | `DELETE /posts/:id` | Elimina el reporte remoto |

**Solicitud de ejemplo (`POST /posts`)**

```json
{
  "userId": 1,
  "title": "GeoReporte",
  "body": "{\"app\":\"georeporte\",\"localId\":\"e8c771a6-3650-482f-9a23-8ad7e4c653db\",\"title\":\"Bache frente al paradero\",\"description\":\"Bache profundo en la calzada\",\"category\":\"bache\",\"priority\":\"media\",\"status\":\"pendiente\",\"photo\":\"data:image/jpeg;base64,/9j/4AAQ...\",\"latitude\":-33.4489,\"longitude\":-70.6693,\"accuracy\":8,\"address\":\"Virginia Opazo, Santiago, Región Metropolitana\",\"weather\":{\"temperature\":27,\"code\":0,\"condition\":\"Cielo despejado\"},\"createdAt\":\"2026-12-22T21:30:00.000Z\",\"updatedAt\":\"2026-12-22T21:30:00.000Z\"}"
}
```

**Respuesta de ejemplo (`POST /posts`, HTTP 201)**

```json
{
  "userId": 1,
  "id": 101,
  "title": "GeoReporte",
  "body": "{ ...mismo JSON serializado... }"
}
```

**Nota de persistencia:** JSONPlaceholder es una API de demostración: responde correctamente a
POST/PATCH/DELETE pero no conserva los cambios en el servidor y su `GET /posts` devuelve las 100
publicaciones de ejemplo. Por eso GeoReporte implementa **persistencia local sincronizada**
(`OfflineStorageService` + `ReportsService`): los reportes propios viven en caché local, la cola
registra los cambios y cada operación remota exitosa marca el reporte como «Sincronizado». Ante un
error HTTP la operación queda en cola para reintento. El límite de escritura remota se documenta en
la sección de limitaciones.

### 2. Geocodificación inversa — OpenStreetMap Nominatim

`GET https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=-33.4489&lon=-70.6693&zoom=18&addressdetails=1`

Cabecera `Accept-Language: es` y cliente identificado. Respuesta resumida:

```json
{
  "display_name": "17, Virginia Opazo, Santiago, Provincia de Santiago, Región Metropolitana de Santiago, Chile",
  "address": {
    "road": "Virginia Opazo",
    "city": "Santiago",
    "state": "Región Metropolitana de Santiago"
  }
}
```

Se mapea a `Virginia Opazo, Santiago, Región Metropolitana de Santiago`; si falla o hay timeout (6 s)
se devuelve `null` sin bloquear el registro.

### 3. Clima actual — Open-Meteo

`GET https://api.open-meteo.com/v1/forecast?latitude=-33.4489&longitude=-70.6693&current=temperature_2m,weather_code&timezone=auto`

Respuesta resumida:

```json
{
  "current": { "temperature_2m": 27.4, "weather_code": 0 }
}
```

Se traduce el código WMO con `weatherDescription()` (`src/app/utils/report.utils.ts`) a
`27 °C · Cielo despejado`.

### Manejo de errores de comunicación

- `ReportApiService` usa `timeout` (8–12 s), `retry` controlado solo en GET (2 reintentos, 400 ms
  crecientes, sin reintentar 4xx) y mapeo explícito de estados HTTP 2xx/4xx/5xx a `ApiError`
  (`network`, `timeout`, `client`, `server`).
- `apiInterceptor` agrega cabeceras comunes (`Accept`, cliente `X-GeoReporte-Client` en
  JSONPlaceholder, idioma en Nominatim), registra latencia y estado en consola y en
  `ApiMonitorService`, que alimenta el panel de resumen/menú.
- Enriquecimiento tolera fallos parciales: dirección y clima se consultan con `forkJoin` sobre
  observables que devuelven `null` ante error; si falla uno, el otro igual se muestra.
- Los errores se muestran con `ion-toast`, banners con botón **Reintentar** y el reporte permanece en
  cola local.

## Periféricos, permisos y degradación

`PeripheralsService` (`src/app/services/peripherals.service.ts`) encapsula:

- **Cámara**: `Camera.checkPermissions()` → `Camera.requestPermissions()` en nativo; en web se usa el
  input de archivo (la API de permisos web no implementa `requestPermissions`). Parámetros:
  `quality: 60`, `width: 1024`, `height: 768`, `correctOrientation`, `resultType: DataUrl`; luego
  `compressDataUrl()` reduce a máx. 800 px y JPEG 0.65. Permisos denegados/cancelaciones y ausencia de
  hardware se traducen a `PeripheralError` con mensaje amigable y `ion-toast`; nunca cierra la app.
- **GPS**: `Geolocation.checkPermissions()` → `requestPermissions()` en nativo; `getCurrentPosition({
  enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 })`. Errores de permiso/timeout se
  informan sin bloquear el formulario.
- **Háptica**: impacto medio tras guardar, editar, cambiar estado o eliminar; falla silenciosa si no
  hay soporte.
- **Red**: `NetworkService` escucha `networkStatusChange` y expone signal `online`; bloquea
  sincronización cuando no hay conexión y reintenta al reconectar.

Permisos declarados:

- Android (`android/app/src/main/AndroidManifest.xml`): `INTERNET`, `ACCESS_NETWORK_STATE`,
  `CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `READ_MEDIA_IMAGES`,
  `READ_EXTERNAL_STORAGE` (máx. SDK 32); `uses-feature` de cámara y GPS con `required=false`.
  `allowBackup="false"`.
- iOS (`ios/App/App/Info.plist`): `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`,
  `NSPhotoLibraryAddUsageDescription`, `NSLocationWhenInUseUsageDescription`.

## Optimización y offline-first

- **Caché local / offline-first**: al abrir la app se cargan de inmediato los reportes de
  `@capacitor/preferences`; luego se sincroniza si hay red. Los reportes creados/editados/eliminados
  sin conexión se guardan localmente y se encolan (`SyncOperation`: `upsert`/`delete`); al recuperar
  red `ReportsService` procesa la cola en orden y emite toast de sincronización.
- **Búsqueda**: `debounceTime(300)` + `distinctUntilChanged` sobre `ion-searchbar`.
- **Geocodificación**: `debounceTime(400)` + `switchMap` sobre las coordenadas GPS, cancelando la
  consulta anterior si el usuario actualiza la ubicación.
- **Timeouts y reintentos**: `timeout`, `retry` con backoff de 400 ms (solo GET), sin reintentar 4xx.
- **Interceptor HTTP**: cabeceras comunes, manejo global de errores/logs y medición de latencia.
- **Paginación / carga diferida**: rutas con `loadChildren` (lazy loading, chunks separados) y
  `ion-infinite-scroll` que muestra los reportes en páginas de 6.
- **Compresión de imágenes**: redimensionado + JPEG 0.65 antes de guardar/enviar.
- **Rendimiento percibido**: `ion-skeleton-text` en la carga inicial, `ion-spinner` no bloqueante en
  formulario/sincronización y `ion-refresher` para actualización manual.

## Diseño UI/UX

Tokens en `src/theme/variables.scss` (paleta primaria teal `#0b6477`, superficies claras, texto
`#102a33`, fondos de estado con contraste AA y escala de espaciado de 4 px):

- **Jerarquía**: títulos 22–24 px en detalle, títulos de tarjeta 16 px en negrita, chips de estado y
  prioridad, metadatos secundarios en 12 px y botones primarios sólidos.
- **Balance**: tarjetas con `ion-grid` de 2 columnas en resumen, márgenes consistentes y FAB
  separado del contenido; listas con miniatura 72 px y texto flexible.
- **Contraste**: estados diferenciados por color **y** texto — Pendiente (`#92400e` sobre `#fef3c7`),
  En revisión (`#1e40af` sobre `#dbeafe`), Resuelto (`#166534` sobre `#dcfce7`), Offline
  (`#991b1b` sobre `#fee2e2`), Pendiente de sincronizar y Error de sincronización.
- **Ritmo**: escala `--gr-space-1..6`, radios 10/16/22 px, sombra de tarjeta única e iconografía
  Ionicons coherente.
- **Proporción**: `--gr-touch-min: 44px` aplicado a botones, ítems, chips, FAB y tabs; miniaturas
  72 px; imágenes de detalle 220 px.

UX centrada en terreno: retroalimentación inmediata con `ion-toast`, confirmación antes de eliminar
con `ion-alert`, estados vacíos accionables («Crear primer reporte», «Limpiar filtros», «Reintentar»),
etiquetas explícitas, validación antes de enviar y botón deshabilitado durante el envío.

## Pruebas

```bash
npm run test:unit        # Vitest: 15 pruebas en 2 archivos (utilidades, mapeo, API HTTP, errores)
```

Cobertura actual: `src/app/utils/report.utils.spec.ts` (filtros, formato, serialización
JSONPlaceholder, fusión local/remoto) y `src/app/services/report-api.service.spec.ts` (GET/POST/PATCH/
DELETE con `HttpTestingController`, clasificación de errores HTTP y formateo de direcciones
Nominatim). Resultado: **15/15 pruebas aprobadas**.

También se validó el flujo completo en navegador móvil (Playwright, viewport 390×844):
crear reporte con foto/GPS/clima, modo offline, reconexión y sincronización automática, edición,
cambio de estado, búsqueda sin resultados, resumen, menú y eliminación con confirmación.

## Estructura del proyecto

```text
GeoReporte/
├── GeoReporte_app/                 # Proyecto Ionic completo
│   ├── src/app/
│   │   ├── models/report.model.ts
│   │   ├── utils/report.utils.ts (+ .spec.ts)
│   │   ├── services/               # ReportsService, ReportApiService, OfflineStorageService,
│   │   │                           # PeripheralsService, EnrichmentService, NetworkService,
│   │   │                           # ToastService, ApiMonitorService
│   │   ├── interceptors/api.interceptor.ts
│   │   ├── shared/                 # SharedModule, MenuComponent, ReportFormComponent
│   │   └── pages/                  # tabs, reports, new-report, edit-report, report-detail, summary
│   ├── src/theme/variables.scss
│   ├── android/                    # Proyecto Android (permisos en AndroidManifest.xml)
│   ├── ios/                        # Proyecto iOS (permisos en Info.plist)
│   ├── docs/screenshots/           # Capturas de la app
│   ├── capacitor.config.ts
│   ├── package.json / package-lock.json
│   ├── README.md
│   └── AGENTS.md                   # Contexto local para agentes (no versionado)
├── INFORME_TECNICO.docx            # Informe técnico (Partes A–D)
└── GUION_PRESENTACION.docx         # Guion para presentación oral en video
```

## Capturas

Capturas tomadas con viewport móvil 390×844 (2x) sobre la app ejecutándose y en el emulador
Android 16 (`Medium_Phone_API_36`, 1080×2400) con GPS simulado (`adb emu geo fix -70.6693 -33.4489`).

| Listado de reportes | Formulario con foto y GPS |
| --- | --- |
| ![Listado](docs/screenshots/01-reportes-lista.png) | ![Formulario](docs/screenshots/02-formulario.png) |

| Detalle con foto, dirección y clima | Menú lateral |
| --- | --- |
| ![Detalle](docs/screenshots/03-detalle.png) | ![Menú](docs/screenshots/04-menu.png) |

| Resumen | Modo offline con cola |
| --- | --- |
| ![Resumen](docs/screenshots/05-resumen.png) | ![Offline](docs/screenshots/06-offline.png) |

| Validación del formulario | Confirmación de eliminación |
| --- | --- |
| ![Validación](docs/screenshots/07-validacion.png) | ![Eliminar](docs/screenshots/08-confirmar-eliminar.png) |

| Emulador Android · Reportes | Emulador Android · Formulario + GPS | Emulador Android · Resumen |
| --- | --- | --- |
| ![Emulador reportes](docs/screenshots/09-emulador-android-reportes.png) | ![Emulador formulario](docs/screenshots/10-emulador-android-formulario-gps.png) | ![Emulador resumen](docs/screenshots/11-emulador-android-resumen.png) |

Diagramas y capturas anotadas para el informe: `docs/diagramas/arquitectura_georeporte.png`,
`docs/diagramas/flujo_offline.png`, `docs/diagramas/B1_principios_ui.png`,
`docs/diagramas/B3_ux.png` y `docs/diagramas/C1_emulador.png`.

## Limitaciones y notas

- **JSONPlaceholder no persiste escrituras**: es la API gratuita sugerida y permitida por la consigna;
  se complementa con persistencia local sincronizada. Todos los IDs remotos devueltos por POST son
  `101`, por lo que se usa PATCH para actualizar (JSONPlaceholder ignora el id en PATCH y acepta 101).
  Si se requiere persistencia remota multidispositivo real, basta cambiar `environment.apiBaseUrl` y
  el mapeo `toRemotePost`/`fromRemotePost` a MockAPI/Supabase/Firebase.
- **Cámara en emulador**: se usa la cámara virtual del AVD; si el hardware no está disponible el
  formulario muestra el error y permite guardar sin foto.
- **Nominatim** solicita un User-Agent descriptivo en producción; en navegador no se puede forzar
  dicha cabecera, por lo que se envía cliente `X-GeoReporte-Client` y `Accept-Language`. Para uso
  intensivo conviene un proxy o respetar la política de uso (1 req/s); la app hace debounce.
- **Paquete limpio**: no se versionan `node_modules/`, `www/`, `dist/`, `.angular/`, `.gradle/` ni
  `android/app/build/`. El proyecto se reconstruye con `npm install`.

## Entregables

- `GeoReporte_app/` — proyecto Ionic + Capacitor ejecutable, con README y AGENTS.md.
- `GeoReporte/INFORME_TECNICO.docx` — informe técnico Arial 12, interlineado 1,15, justificado,
  páginas numeradas, Partes A–D con diagramas, fragmentos de código, tabla comparativa y capturas.
- `GeoReporte/GUION_PRESENTACION.docx` — guion para la presentación oral en video (5–8 min).
