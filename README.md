<div align="center">
  <img src="public/pwa-512x512.png" alt="RustNet Browser Logo" width="96" height="96" />
  <h1>RustNet Browser</h1>
  <p>
    <strong>Navegador web rápido y enfocado en privacidad para Windows (Chromium) y Android</strong>
  </p>
  <p>
    <a href="https://github.com/AaronMalbranNunez/Browser-Rust/releases">
      <img src="https://img.shields.io/github/v/release/AaronMalbranNunez/Browser-Rust?style=for-the-badge&color=3B82F6&label=Release" alt="Latest Release" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/Browser-Rust/actions/workflows/build-windows.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AaronMalbranNunez/Browser-Rust/build-windows.yml?style=for-the-badge&logo=windows&label=Windows%20.EXE" alt="Build Windows" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/Browser-Rust/actions/workflows/build-android.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AaronMalbranNunez/Browser-Rust/build-android.yml?style=for-the-badge&logo=android&label=Android%20APK" alt="Build Android" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" />
    </a>
  </p>
</div>

---

## 📸 Capturas de Pantalla

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-home.jpg" alt="RustNet Browser Escritorio" />
      <br />
      <sub><strong>Versión PC (Windows)</strong> — Nueva pestaña, barra limpia, favoritos ★ y Shields activos</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/site-audit-mp4.jpg" alt="Descargador Turbo y YouTube MP4" />
      <br />
      <sub><strong>Auditor Multimedia & Descarga Turbo 4x</strong> — Descarga videos MP4 en 1 clic sin CMD</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/android-swipe-tabs.jpg" alt="RustNet Browser Android Gestos" width="320" />
      <br />
      <sub><strong>Versión Android estilo Firefox</strong> — Gestos de deslizar a izquierda/derecha para cerrar ventanas</sub>
    </td>
  </tr>
</table>

---

## ✨ Características Principales

### 🛡️ Privacidad y Bloqueo Real (`Shields`)
- **Bloqueador integrado en red (`webRequest`)**: bloquea rastreadores, anuncios, popunders y scripts de publicidad usando listas integradas + sincronización de más de 70,000 dominios.
- **Limpiador de anuncios en YouTube**: elimina anuncios pre-roll/mid-roll y avisos sin recargar la página.
- **Sesiones privadas aisladas**: particiones de memoria independientes que borran cookies y caché al cerrar la pestaña.
- **Proxy / VPN por red**: soporte integrado de `SOCKS5`, `HTTP` y `HTTPS` desde configuración.

### 🚦 Semáforo Web de Seguridad & Favoritos (`★`)
- **Semáforo Verde / Amarillo / Rojo**: evalúa HTTPS, dominios sospechosos, acortadores y riesgo directamente en la barra de direcciones, en resultados de búsqueda y en marcadores.
- **Favoritos rápidos (`★`)**: guardá cualquier página con un clic desde la barra y accedé desde la pantalla de inicio.

### ⚡ Descargas Turbo & Video MP4 en 1 Clic
- **Motor Turbo multi-conexión (`4x`)**: acelera descargas HTTP/HTTPS mostrando velocidad real en `MB/s`, barra de progreso y botones de abrir archivo / carpeta.
- **Descarga de YouTube en `.mp4`**: desde **Analizar sitio → Multimedia**, prepara automáticamente el motor (`yt-dlp` + `ffmpeg`) sin usar consola CMD para guardar el video con audio en un solo archivo `.mp4`.

### 🛠️ Herramientas de Desarrollo y Navegación
- **Auditoría de sitios web**: detecta multimedia descargable (MP4/HLS), errores de consola, peticiones de red, SEO, accesibilidad y simulador de pantalla móvil/tablet/desktop.
- **Menú contextual clásico (clic derecho)**: Copiar, Pegar, Guardar imagen, Guardar página (`.html`), Traducir, Buscar texto seleccionado, Imprimir e Inspeccionar elemento.
- **Modo Lectura & Video Fullscreen real**: pantalla completa sin barras encima en PC y Android.
- **Experiencia Android tipo Firefox**: barra compacta con menú inferior, pestañas Normales/Privadas y gestos táctiles para deslizar y cerrar ventanas.

---

## 📦 Descargar Instaladores (Windows y Android)

1. Entrá a la sección **[Releases](https://github.com/AaronMalbranNunez/Browser-Rust/releases)** del repositorio.
2. Descargá el archivo correspondiente:
   - **Windows 10 / 11 (64-bit):** `RustNet-Browser-Setup-1.0.0.exe`
   - **Android:** `RustNet-Browser-Android.apk`
3. *(Opcional)* Si todavía no hay un release publicado, podés ir a **Actions → Publish Release (Windows + Android) → Run workflow** para generarlo automáticamente en tu cuenta.

---

## 🚀 Cómo Compilarlo en Local

### Requisitos
- [Node.js 20+ LTS](https://nodejs.org/)
- npm o bun

### 1. Clonar e instalar dependencias
```bash
git clone https://github.com/AaronMalbranNunez/Browser-Rust.git
cd Browser-Rust
npm install --legacy-peer-deps
```

### 2. Ejecutar versión Web (Desarrollo)
```bash
npm run dev
```

### 3. Ejecutar navegador real en PC (Electron + Chromium)
```bash
npm install -D electron electron-builder --legacy-peer-deps
npm run electron:start
```

### 4. Generar instalador `.exe` para Windows
```bash
npm run electron:build
```
*(También podés ejecutar directamente `instalar-windows.bat` en Windows).*

---

## 🗂️ Estructura del Proyecto

```text
Browser-Rust/
├── electron/                 # Motor Chromium Desktop (main, preload, adblock, audit, content-shield)
├── src/                      # Interfaz React 19 + TypeScript + Tailwind v4
│   ├── components/           # Barra de navegación, pestañas, menús, descargas y semáforo
│   ├── context/              # Estado global del navegador y puente desktop/Android
│   ├── views/                # Nueva pestaña, auditoría, descargas, favoritos, extensiones y ajustes
│   └── utils/                # Seguridad web, buscador e inspector
├── android-native/           # Bridge nativo Java WebView + scripts sincronizados para Android
├── scripts/                  # Generador de assets unificados Desktop -> Android
├── .github/workflows/        # Compilación automática de .exe, .apk y publicación de Releases
└── docs/screenshots/         # Capturas para documentación
```

---

## 📄 Licencia

Distribuido bajo la licencia **MIT**. Consultá el archivo [`LICENSE`](LICENSE) para más información.
