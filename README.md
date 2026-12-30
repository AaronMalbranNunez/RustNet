<div align="center">
  <img src="public/pwa-512x512.png" alt="RustNet Browser Logo" width="120" height="120" />
  <h1>RustNet Browser</h1>
  <p>
    <strong>A fast, privacy-first web browser built with Electron (Chromium), React, Android WebView & Rust</strong>
    <br />
    <sub>Navegador web enfocado en privacidad para Windows PC y Android, con bloqueador Shields, Descargas Turbo (4x) y selector de calidad</sub>
  </p>
  <p>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" />
    </a>
    <a href="https://www.electronjs.org/">
      <img src="https://img.shields.io/badge/Electron-Chromium-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
    </a>
    <a href="https://react.dev/">
      <img src="https://img.shields.io/badge/React-19%20%2B%20TypeScript-3B82F6?style=for-the-badge&logo=react&logoColor=white" alt="React & TypeScript" />
    </a>
    <a href="https://www.rust-lang.org/">
      <img src="https://img.shields.io/badge/Rust-VPN%20Proxy-DEA584?style=for-the-badge&logo=rust&logoColor=white" alt="Rust Proxy Module" />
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
    <a href="CONTRIBUTING.md">Contributing</a>
  </p>
</div>

---

## 📖 Overview / Descripción

**EN:** **RustNet Browser** is a fast, privacy-first web browser for **Windows PC** and **Android**, featuring our official cybernetic space-crab mascot. On desktop it runs a real **Chromium (`WebContentsView`) engine via Electron** paired with a **React 19 + TypeScript + Tailwind CSS** UI, delivering network & DOM ad/popup blocking (anti-popunder, push notification blocking, and Shadow DOM ad modal removal), instant YouTube ad skipping, **4x Turbo Downloads** with quick ON/OFF toggle, **selectable video/audio download quality** (`Auto`, `1080p`, `720p`, `480p`, `360p`, `Audio MP3/M4A`), Site Audit tools, and an optional **Rust** SOCKS5 proxy module (`vpn-rust/`). *(Note: DRM-protected platforms like Netflix, Disney+, and Prime Video require Widevine CDM + VMP signing via castLabs ECS; stock Electron builds provide a quick right-click fallback to open in your default browser.)* On Android it ships as a **Capacitor + native Java WebView** APK with swipe-to-close tabs and unified Shields rules.

**ES:** **RustNet Browser** es un navegador web rápido y enfocado en la privacidad para **Windows PC** y **Android**, con nuestro logo oficial del cangrejo cibernético. En escritorio utiliza un motor real **Chromium (`WebContentsView`) con Electron** y una interfaz en **React 19 + TypeScript + Tailwind CSS**. Incluye bloqueo avanzado de anuncios y popunders (notificaciones push falsas y modales en Shadow DOM), salto instantáneo de publicidad en YouTube, **Descargas Turbo (4x)** con interruptor Activar/Desactivar, **selector de calidad de descarga** (`Auto`, `1080p`, `720p`, `480p`, `360p`, `Solo audio MP3/M4A`), analizador de sitios y un módulo proxy en **Rust** (`vpn-rust/`). *(Nota: las películas con DRM como Netflix, Disney+ y Prime Video requieren Widevine CDM + VMP mediante castLabs ECS; en compilaciones estándar de Electron podés hacer clic derecho → abrir en tu navegador predeterminado).* En Android funciona como APK nativo con **Capacitor + Java WebView** y gestos tipo Firefox.

---

## 📸 Screenshots / Capturas de Pantalla

<table>
  <tr>
    <td align="center" width="55%">
      <img src="docs/screenshots/media-downloader.png" alt="RustNet Media Detector & YouTube Downloader" />
      <br />
      <sub><strong>Detector Multimedia &amp; YouTube</strong> · Enlaces directos, MP4 y descarga con selector de calidad</sub>
    </td>
    <td align="center" width="45%">
      <img src="docs/screenshots/downloads-turbo.png" alt="RustNet Turbo Downloads Popover" />
      <br />
      <sub><strong>Panel de Descargas Turbo (4x)</strong> · Interruptor Activado/Desactivado y progreso en tiempo real</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/site-audit-mp4.jpg" alt="Site Audit & Multimedia Downloader Overview" width="760" />
      <br />
      <sub><strong>Auditoría del Sitio &amp; Descargas Turbo</strong> · Resumen de red, multimedia y descarga directa MP4</sub>
    </td>
  </tr>
</table>

---

## ✨ Features / Características

| Feature / Característica | Description (EN) | Descripción (ES) | Status |
| :--- | :--- | :--- | :---: |
| **Video Quality Selector** | Pick `Auto (MP4)`, `1080p`, `720p`, `480p`, `360p`, or `Audio (MP3/M4A)` with automatic fallback | Elegí `Auto (MP4)`, `1080p`, `720p`, `480p`, `360p` o `Solo audio (MP3/M4A)` con respaldo automático | ✅ Ready |
| **Turbo Downloads (4x) Toggle** | Multi-connection file accelerator with quick ON/OFF switch & instant standard start | Acelerador en 4 conexiones con interruptor Activar/Desactivar e inicio inmediato en modo estándar | ✅ Ready |
| **Shields Ad & Popup Blocker** | Blocks ad networks, YouTube pre-rolls, popunders, push prompts & Shadow DOM modals | Bloquea redes de anuncios, YouTube, popunders, notificaciones push y modales falsos | ✅ Ready |
| **DRM Streaming Support** | Shields auto-bypass + `components.whenReady()` ready for castLabs ECS Widevine CDM builds & external browser option | Shields en pausa automática + preparado para castLabs ECS (Widevine CDM) y apertura en navegador externo | ⚠️ Needs ECS |
| **Web Safety Traffic Light** | Green / Yellow / Red risk indicator in the omnibox, search results & bookmarks | Semáforo Verde / Amarillo / Rojo en barra de direcciones, búsquedas y favoritos | ✅ Ready |
| **Isolated Private Tabs** | Separate non-persistent Electron/WebView partitions cleared on close | Pestañas privadas aisladas que borran cookies y caché al cerrarse | ✅ Ready |
| **Official Crab Branding** | Valid multi-size `.ico` (16–256px) and PNG icons across Windows installer, Electron & PWA | Icono oficial multi-resolución `.ico` (16–256px) y PNG en instalador Windows, Electron y PWA | ✅ Ready |
| **Android Swipe Tabs** | Native WebView browser APK with Firefox-style swipe left/right tab dismissal | Versión Android APK con WebView nativo y gestos de deslizar para cerrar pestañas | ✅ Ready |

---

## 🧱 Architecture / Arquitectura

- **`electron/`** — Desktop Chromium host (`main.cjs`, `preload.cjs`, `adblock-engine.cjs`, `content-shield.cjs`, `audit-engine.cjs`)
- **`src/`** — Shared React 19 + TypeScript + Tailwind CSS browser chrome, tabs, Downloads, Settings & Site Audit UI
- **`scripts/`** — Cross-platform asset scripts (`generate-icons.mjs`, `prepare-android-assets.mjs`)
- **`android-native/`** — Native Android `WebView` + adblock asset sync packaged with Capacitor
- **`vpn-rust/`** — Rust Cargo crate for local privacy proxy/tunnel testing

---

## 🗺️ Roadmap

- [x] Desktop Chromium engine (`WebContentsView` + `electron-builder` `.exe` installer)
- [ ] Optional castLabs ECS + EVS/VMP signing build for native Widevine DRM (Netflix, Disney+, Prime Video)
- [x] Multi-resolution cybernetic crab `.ico` & PNG branding across Windows installer, app & PWA
- [x] Network & DOM **Shields** (YouTube zero-wait skip + anti-popunder + push modal & notification blocker)
- [x] **Turbo Downloads (4x)** ON/OFF switch with instant standard start & **quality selector** (`Auto`, `1080p`, `720p`, `480p`, `360p`, `Audio`)
- [x] Android APK pipeline with Firefox-style swipe tab gestures
- [x] Automated GitHub Actions builds for Windows (`.exe`) and Android (`.apk`)
- [ ] Tighter automatic startup integration with `vpn-rust` proxy daemon
- [ ] macOS (`.dmg`) & Linux (`.AppImage`) packaged builds

---

## 🚀 Installation / Instalación

### Option 1: Download Prebuilt Installer (Windows `.exe` / Android `.apk`)
1. Go to **[Releases](https://github.com/AaronMalbranNunez/RustNet/releases)** (or **[Actions](https://github.com/AaronMalbranNunez/RustNet/actions)** artifacts).
2. Download **`RustNet-Browser-Setup-1.0.0.exe`** for Windows PC or **`RustNet-Browser-Android.apk`** for Android.
3. Run the installer and launch **RustNet Browser**.

### Option 2: Build from Source on Windows / Compilar en PC

#### Prerequisites / Requisitos
- [Node.js LTS](https://nodejs.org/) (`20+`)
- *(Optional)* [Rust & Cargo](https://www.rust-lang.org/tools/install) if building `vpn-rust/`

**1-Click Windows Script / Script automático en Windows:**
Double-click **`instalar-windows.bat`** — it installs dependencies, regenerates the official `.ico` icon, and generates `release/RustNet-Browser-Setup-1.0.0.exe` automatically.

**Manual Terminal / Por terminal:**
```bash
# 1. Clone the repository / Clonar el repositorio
git clone https://github.com/AaronMalbranNunez/RustNet.git
cd RustNet

# 2. Install dependencies & Electron / Instalar dependencias
npm install --legacy-peer-deps
npm install -D --legacy-peer-deps electron electron-builder

# 3. Launch Desktop Browser / Abrir navegador en modo escritorio
npm run electron:start

# 4. Build Windows Installer (.exe) / Generar instalador de Windows
npm run electron:build
```

### Enable Native DRM Playback (Prime Video, Disney+, Netflix, Max)
GitHub Actions already builds **RustNet for Windows** with **castLabs Electron for Content Security (ECS)** (`+wvcus`, which ships the Widevine CDM runtime updater). For production **Verified Media Path (VMP)** signing required by Prime Video, Disney+ and Netflix:
1. Sign up for a free **castLabs EVS** account (`python -m pip install castlabs-evs && python -m castlabs_evs.account signup`).
2. Add two secrets in your GitHub repo (**Settings → Secrets and variables → Actions**): `EVS_ACCOUNT_NAME` and `EVS_PASSWD`.
3. Re-run the Windows build workflow — `scripts/afterPack-vmp.cjs` signs the app automatically before creating the `.exe`.

---

## 🤝 Contributing / Contribuir

Contributions, bug reports, and feature ideas are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request, or use our issue templates:
- [Report a Bug](.github/ISSUE_TEMPLATE/bug_report.md)
- [Request a Feature](.github/ISSUE_TEMPLATE/feature_request.md)

---

## 📄 License / Licencia

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for details.
