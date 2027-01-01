<div align="center">
  <img src="public/pwa-512x512.png" alt="RustNet Browser Logo" width="120" height="120" />
  <h1>RustNet Browser</h1>
  <p>
    <strong>A fast, privacy-first web browser built with Tauri v2 (Rust + WebView2), React 19 &amp; Android WebView</strong>
    <br />
    <sub>Navegador web enfocado en privacidad para Windows PC y Android, con instalador visual personalizado, Shields, bóveda con autocompletado, sincronización E2EE y descargas Turbo / YouTube</sub>
  </p>
  <p>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" />
    </a>
    <a href="https://v2.tauri.app/">
      <img src="https://img.shields.io/badge/Tauri%20v2-Rust%20%2B%20WebView2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri v2" />
    </a>
    <a href="https://react.dev/">
      <img src="https://img.shields.io/badge/React-19%20%2B%20TypeScript-3B82F6?style=for-the-badge&logo=react&logoColor=white" alt="React & TypeScript" />
    </a>
    <a href="https://www.rust-lang.org/">
      <img src="https://img.shields.io/badge/Rust-Native%20Core-DEA584?style=for-the-badge&logo=rust&logoColor=white" alt="Rust Core" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/RustNet/actions/workflows/build-windows.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AaronMalbranNunez/RustNet/build-windows.yml?style=for-the-badge&logo=githubactions&label=Windows%20Build" alt="Windows Build" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/RustNet/releases">
      <img src="https://img.shields.io/github/v/release/AaronMalbranNunez/RustNet?style=for-the-badge&color=A855F7&label=Release" alt="Latest Release" />
    </a>
  </p>
  <p>
    <a href="#-features--características">Features</a> ·
    <a href="#-screenshots--capturas-de-pantalla">Screenshots</a> ·
    <a href="#-installation--instalación">Installation</a> ·
    <a href="#-architecture--arquitectura">Architecture</a> ·
    <a href="#-roadmap">Roadmap</a> ·
    <a href="INSTALAR-EN-PC.md">Guía PC</a> ·
    <a href="CONTRIBUTING.md">Contributing</a>
  </p>
</div>

---

## 📖 Overview / Descripción

**EN:** **RustNet Browser** is a fast, privacy-first web browser for **Windows PC** and **Android**, featuring our official cybernetic space-crab mascot. On desktop it runs natively on **Tauri v2 (Rust + Microsoft Edge WebView2)** paired with a **React 19 + TypeScript + Tailwind CSS** UI and ships with a **custom frameless dark Windows installer** (`RustNet-Browser-Setup-1.0.0.exe`) with 4 live-preview Studio Dark Palettes. It includes network & DOM ad/popup blocking (**Shields**), instant YouTube ad skipping, **4x Turbo Downloads**, **YouTube `yt-dlp` downloader** with quality selector and safe fallback when `ffmpeg` is absent, **site-matched password vault & 1-click autofill** (including SPA login modals like Kick.com), **E2EE cross-device sync (PC ↔ Android)** with **system-browser Google OAuth**, Google anti-CAPTCHA compatibility, Site Audit tools, and an optional **Rust** proxy module (`vpn-rust/`).

**ES:** **RustNet Browser** es un navegador web rápido y enfocado en la privacidad para **Windows PC** y **Android**, con nuestro logo oficial del cangrejo cibernético. En escritorio corre de forma nativa sobre **Tauri v2 (Rust + Microsoft Edge WebView2)** con interfaz en **React 19 + TypeScript + Tailwind CSS**, e incluye un **instalador visual oscuro sin bordes** (`RustNet-Browser-Setup-1.0.0.exe`) con 4 paletas Studio con vista previa en vivo. Integra bloqueo de anuncios y popunders (**Shields**), salto instantáneo en YouTube, **Descargas Turbo (4x)**, **descargas de YouTube con `yt-dlp`** (detección automática de `ffmpeg`, respaldo en un solo archivo, progreso real y cancelación), **bóveda de contraseñas con autocompletado en 1 clic** (compatible con modales SPA como Kick.com y claves importadas de Chrome/Edge/Brave/Firefox o CSV), **sincronización E2EE PC ↔ Android** con **inicio de sesión Google desde el navegador del sistema**, compatibilidad anti-CAPTCHA en Google Search y módulo proxy en **Rust** (`vpn-rust/`).

---

## 📸 Screenshots / Capturas de Pantalla

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/custom-installer.jpg" alt="RustNet Browser Custom Tauri v2 Windows Installer" />
      <br />
      <sub><strong>Instalador Visual Personalizado (Tauri v2)</strong> · 4 paletas Studio con vista previa en vivo y espacio libre en disco</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/autofill-passwords.jpg" alt="RustNet Browser 1-Click Password Autofill on Kick" />
      <br />
      <sub><strong>Bóveda &amp; Autocompletado en 1 Clic</strong> · Ícono de llave en barra + tarjeta flotante en modales SPA (Kick)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/cloud-sync-account.jpg" alt="RustNet Account E2EE Sync and Browser Importer" />
      <br />
      <sub><strong>Sincronización E2EE (PC ↔ Android) &amp; Importador</strong> · Bóveda AES-256-GCM, dispositivos y migración nativa</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/site-audit-downloads.jpg" alt="RustNet Site Audit and Turbo yt-dlp Downloads" />
      <br />
      <sub><strong>Auditoría del Sitio &amp; Descargas Turbo / yt-dlp</strong> · Selector 1080p, progreso real y respaldo sin ffmpeg</sub>
    </td>
  </tr>
</table>

---

## ✨ Features / Características

| Feature / Característica | Description (EN) | Descripción (ES) | Status |
| :--- | :--- | :--- | :---: |
| **Tauri v2 Native Desktop** | Multi-WebView2 engine in Rust with isolated private tabs & native DRM support | Motor multi-WebView2 en Rust con pestañas privadas aisladas y soporte DRM nativo | ✅ Ready |
| **Custom Visual Installer** | Frameless dark setup `.exe` with 4 live Studio palettes, disk space check, shortcuts & bootstrap sync | Instalador oscuro sin bordes con 4 paletas Studio en vivo, espacio libre, accesos directos y sincronización inicial | ✅ Ready |
| **Password Vault & Autofill** | Omnibox key icon + automatic in-page 1-click fill card for SPA modals (e.g. Kick), `shadowRoot`/iframes, `android://` URIs & CSV (`;` / ES) | Ícono de llave en barra + tarjeta flotante en 1 clic para modales SPA (ej. Kick), `shadowRoot`/iframes, URLs `android://` y CSV (`;` / ES) | ✅ Ready |
| **Browser Data Importer** | Native Rust SQLite + DPAPI + AES-256-GCM importer for Chrome, Edge, Brave, Opera & Firefox (up to 1,000 passwords) + CSV/HTML | Importador nativo en Rust para Chrome, Edge, Brave, Opera y Firefox (hasta 1.000 claves) + CSV/HTML | ✅ Ready |
| **Cloud Sync & Google OAuth** | E2EE Firebase Auth/Firestore sync (PC ↔ Android), loopback Google login via system browser & Spanish email verification feedback | Sincronización E2EE PC ↔ Android, inicio con Google en el navegador del sistema y verificación de correo en español | ✅ Ready |
| **YouTube `yt-dlp` Downloader** | Live progress, cancel support, real error reporting, auto `ffmpeg` detection & safe single-file fallback (`Auto`, `1080p`–`360p`, `Audio`) | Progreso en vivo, cancelación, errores reales, detección de `ffmpeg` y respaldo automático en un solo archivo | ✅ Ready |
| **Turbo Downloads (4x)** | Multi-connection file accelerator with quick ON/OFF switch & real file path tracking | Acelerador en 4 conexiones con interruptor Activar/Desactivar y acceso directo al archivo/carpeta | ✅ Ready |
| **Shields & Google Compatibility** | Blocks ads, YouTube pre-rolls, popunders & fake modals while keeping native `Navigator` & clean `--accept-lang` on Google Search | Bloquea anuncios, popunders y modales falsos manteniendo `Navigator` nativo e idioma limpio en Google Search (evita reCAPTCHA) | ✅ Ready |
| **Clean Startup** | Cold launches open directly without legacy demo tabs (`Modo Lectura`, `crates.io`, etc.) | Inicio limpio sin pestañas de demostración antiguas | ✅ Ready |
| **Web Safety Traffic Light** | Green / Yellow / Red risk indicator in the omnibox, search results & bookmarks | Semáforo Verde / Amarillo / Rojo en barra de direcciones, búsquedas y favoritos | ✅ Ready |
| **Android Swipe Tabs** | Native WebView browser APK with Firefox-style swipe left/right tab dismissal | Versión Android APK con WebView nativo y gestos de deslizar para cerrar pestañas | ✅ Ready |

---

## 🆕 Recent Updates / Novedades Recientes

- **Instalador visual Tauri v2 (`src-tauri-installer/`)**: nuevo asistente oscuro sin bordes con vista previa en vivo de 4 paletas Studio, verificación de espacio libre en disco, creación de accesos directos y aplicación automática del idioma y tema al primer inicio (`rustnet-bootstrap.json`).
- **Inicio con Google sin `auth/popup-blocked`**: en Windows ahora utiliza OAuth loopback (`src-tauri/src/oauth.rs`) abriendo el navegador del sistema y conectando la sesión verificada con Firebase.
- **Verificación de correo mejorada**: correos enviados en español (`auth.languageCode = 'es'`), mensajes reales de error en **Reenviar correo** (ej. límite de intentos) y recordatorio de revisar **Spam / Promociones** (`firebaseapp.com`).
- **Autocompletado de claves mejorado (Kick y SPAs)**: ícono de llave con contador en la barra + tarjeta flotante automática en formularios de contraseña (compatible con React/Vue, `shadowRoot`, `iframe`, `android://` y CSV separados por `;` o en español).
- **Descargas de YouTube con `yt-dlp` corregidas**: detección de `ffmpeg`, respaldo automático en un solo `.mp4`, barra de progreso real, cancelación y mensajes de error claros.
- **Menos CAPTCHAs en Google Search**: corregido el formato `--accept-lang`, eliminados los overrides de `Navigator.prototype` y excluidos los dominios centrales de Google de interceptores de `fetch`/XHR/DOM/CSS.
- **Inicio limpio**: eliminadas las pestañas de ejemplo al abrir RustNet en frío.

---

## 🧱 Architecture / Arquitectura

- **`src-tauri/`** — Native desktop host in Rust (Tauri v2 multi-WebView2, `oauth.rs`, `downloads.rs`, `browser_import.rs`, `region.rs`, `adblock.rs`, `webview_tabs.rs`)
- **`src-tauri-installer/` & `installer/`** — Custom frameless dark Windows installer UI & Win32 payload/shortcut extractor
- **`src/`** — Shared React 19 + TypeScript + Tailwind CSS browser chrome, tabs, Vault/Autofill, Downloads, Account Sync, Settings & Site Audit UI
- **`scripts/`** — Cross-platform asset scripts (`generate-icons.mjs`, `prepare-android-assets.mjs`)
- **`android-native/`** — Native Android `WebView` + adblock asset sync packaged with Capacitor
- **`vpn-rust/`** — Rust Cargo crate for local privacy proxy/tunnel testing

---

## 🗺️ Roadmap

- [x] Desktop **Tauri v2** multi-WebView2 engine (Rust)
- [x] Custom visual frameless Windows installer (`RustNet-Browser-Setup-1.0.0.exe`) with 4 live Studio palettes
- [x] System-browser Google OAuth loopback + E2EE PC ↔ Android cloud sync (Firebase Auth/Firestore)
- [x] Native browser data importer (Chrome, Edge, Brave, Opera, Firefox) + universal CSV/HTML
- [x] Site-matched password vault & automatic 1-click autofill prompt for SPAs (Kick, etc.)
- [x] **Turbo Downloads (4x)** + **`yt-dlp` YouTube downloader** with `ffmpeg` detection & fallback
- [x] Google Search anti-CAPTCHA compatibility & clean cold startup
- [x] Android APK pipeline with Firefox-style swipe tab gestures
- [x] Automated GitHub Actions builds for Windows (`.exe`) and Android (`.apk`)
- [ ] Tighter automatic startup integration with `vpn-rust` proxy daemon
- [ ] macOS (`.dmg`) & Linux (`.AppImage`) packaged builds

---

## 🚀 Installation / Instalación

### Option 1: Download Prebuilt Installer (Windows `.exe` / Android `.apk`)
1. Go to **[Releases](https://github.com/AaronMalbranNunez/RustNet/releases)** (or **[Actions](https://github.com/AaronMalbranNunez/RustNet/actions)** artifacts).
2. Download **`RustNet-Browser-Windows-Installer`** (unzip and run **`RustNet-Browser-Setup-1.0.0.exe`**) for Windows PC, or **`RustNet-Browser-Android.apk`** for Android.
3. Choose your folder and Studio Dark Palette, install, and launch **RustNet Browser**.

> Ver la guía paso a paso en español en [`INSTALAR-EN-PC.md`](INSTALAR-EN-PC.md).

### Option 2: Build from Source on Windows / Compilar en PC

#### Prerequisites / Requisitos
- [Node.js LTS](https://nodejs.org/) (`20+`)
- [Rustup](https://rustup.rs/) with Visual Studio C++ Build Tools (for Tauri v2 desktop builds)

**1-Click Windows Script / Script automático en Windows:**
Double-click **`instalar-windows.bat`** — it installs dependencies, prepares icons/assets, compiles the custom installer UI and binary, and outputs **`release/RustNet-Browser-Setup-1.0.0.exe`**.

**Manual Terminal / Por terminal:**
```bash
# 1. Clone the repository / Clonar el repositorio
git clone https://github.com/AaronMalbranNunez/RustNet.git
cd RustNet

# 2. Install dependencies / Instalar dependencias
npm install --legacy-peer-deps

# 3. Run web preview / Vista previa web
npm run dev

# 4. Launch Tauri v2 Desktop Browser / Abrir navegador en escritorio
npm run tauri:dev

# 5. Build custom installer UI + app / Compilar instalador personalizado
npm run installer:build-ui
npm run tauri:build
```

---

## 🤝 Contributing / Contribuir

Contributions, bug reports, and feature ideas are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request, or use our issue templates:
- [Report a Bug](.github/ISSUE_TEMPLATE/bug_report.md)
- [Request a Feature](.github/ISSUE_TEMPLATE/feature_request.md)

---

## 📄 License / Licencia

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for details.
