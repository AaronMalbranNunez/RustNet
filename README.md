<div align="center">
  <img src="public/assets/aistudio/Gemini_Generated_Image_77ce0cf8cfabf227_89d23581.jpeg" alt="RustNet Cybernetic Logo" width="128" height="128" style="border-radius: 50%;" />
  <h1>RustNet Browser</h1>
  <p>
    <strong>A fast, privacy-first web browser built with Electron (Chromium), React, Android WebView & Rust</strong>
    <br />
    <sub>Navegador web enfocado en privacidad con el icónico guardián cibernético, motor Electron Chromium, React y Android</sub>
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
    <a href="https://github.com/AaronMalbranNunez/Browser-Rust/actions/workflows/build-windows.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AaronMalbranNunez/Browser-Rust/build-windows.yml?style=for-the-badge&logo=githubactions&label=Windows%20Build" alt="Windows Build" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/Browser-Rust/releases">
      <img src="https://img.shields.io/github/v/release/AaronMalbranNunez/Browser-Rust?style=for-the-badge&color=A855F7&label=Release" alt="Latest Release" />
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

**EN:** **RustNet Browser** is a blazing-fast, privacy-first web browser designed for **Windows PC** and **Android**, featuring our cybernetic space-crab mascot guard. On desktop it runs a robust **Chromium (`WebContentsView`) engine via Electron** paired with a **React 19 + TypeScript + Tailwind CSS** UI. It features deep network & DOM ad/popup blocking (anti-popunder, push notification blocking, and Shadow DOM ad modal removal), Widevine DRM streaming support (Netflix, Disney+, Prime Video), instant YouTube ad skipping, **4x Turbo Downloads** with quick ON/OFF toggles, MP4 video saving, Site Audit tools, and an optional **Rust** SOCKS5 proxy module (`vpn-rust/`). On Android it ships as a **Capacitor + native Java WebView** APK with swipe-to-close tabs and unified Shields rules.

**ES:** **RustNet Browser** es un navegador web ultrarrápido enfocado en la privacidad para **Windows PC** y **Android**, presidido por nuestro guardián cibernético. En escritorio utiliza un motor real **Chromium (`WebContentsView`) con Electron** y una interfaz en **React 19 + TypeScript + Tailwind CSS**. Ofrece bloqueo avanzado de anuncios y popunders (bloqueo de notificaciones push engañosas y modales en Shadow DOM), soporte Widevine DRM para streaming (Netflix, Prime Video, Disney+), salto instantáneo de publicidad en YouTube, **Descargas Turbo (4x)** con interruptor Activar/Desactivar, descarga de videos `.mp4`, analizador de sitios y un módulo proxy en **Rust** (`vpn-rust/`). En Android funciona como APK nativo con **Capacitor + Java WebView** y gestos tipo Firefox.

---

## 📸 Screenshots / Capturas de Pantalla

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-home.jpg" alt="RustNet Home & Omnibox" />
      <br />
      <sub><strong>New Tab & Clean Omnibox</strong> · Cybernetic space-crab logo, favorites ★ & Shields badge</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/site-audit-mp4.jpg" alt="Site Audit & Turbo Downloads" />
      <br />
      <sub><strong>Site Inspector & Media Downloader</strong> · Single-file MP4 detection & 4x Turbo Downloads toggle</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/android-swipe-tabs.jpg" alt="Android Tab Switcher & Swipe Gestures" width="320" />
      <br />
      <sub><strong>Android Tab Switcher</strong> · Swipe left or right to close tabs (Firefox style) with synced adblock shields</sub>
    </td>
  </tr>
</table>

---

## ✨ Features / Características

| Feature / Característica | Description (EN) | Descripción (ES) | Status |
| :--- | :--- | :--- | :---: |
| **Cybernetic Space-Crab Logo** | Official cybernetic space-crab branding across app icons, PWA manifests & new tab screen | Identidad visual oficial del cangrejo cibernético en iconos, PWA y pestaña nueva | ✅ Ready |
| **Shields Ad & Popup Blocker** | Blocks ad networks, YouTube pre-rolls, popunders, push notification prompts & Shadow DOM modals | Bloquea redes de anuncios, YouTube, popunders, notificaciones push y modales falsos | ✅ Ready |
| **Widevine DRM Streaming** | Full Widevine DRM integration for seamless Netflix, Disney+, Prime Video & Max playback | Soporte completo Widevine DRM para reproducción en Netflix, Prime Video y Disney+ | ✅ Ready |
| **Turbo Downloads (4x) Toggle** | Instant multi-connection file accelerator with quick ON/OFF switch & MP4 YouTube saving | Acelerador instantáneo de archivos con interruptor Activar/Desactivar y `.mp4` | ✅ Ready |
| **Web Safety Traffic Light** | Green / Yellow / Red risk indicator in the omnibox, search results & bookmarks | Semáforo Verde / Amarillo / Rojo en barra de direcciones, búsquedas y favoritos | ✅ Ready |
| **Isolated Private Tabs** | Separate non-persistent Electron/WebView partitions cleared on close | Pestañas privadas aisladas que borran cookies y caché al cerrarse | ✅ Ready |
| **Favorites ★ & Clean Omnibox** | One-click bookmark star, auto-focused blank omnibox on `+` & quick bangs (`!yt`, `!gh`, `!w`) | Estrella de favoritos, barra limpia autoenfocada al abrir `+` y comandos rápidos (`!yt`) | ✅ Ready |
| **Android Swipe Tabs** | Native WebView browser APK with Firefox-style swipe left/right tab dismissal | Versión Android APK con WebView nativo y gestos de deslizar para cerrar pestañas | ✅ Ready |

---

## 🧱 Architecture / Arquitectura

- **`electron/`** — Desktop Chromium host (`main.cjs`, `preload.cjs`, `adblock-engine.cjs`, `content-shield.cjs`, `audit-engine.cjs`)
- **`src/`** — Shared React 19 + TypeScript + Tailwind CSS browser chrome, tabs, Downloads, Settings & Site Audit UI
- **`android-native/`** — Native Android `WebView` + adblock asset sync (`scripts/prepare-android-assets.mjs`) packaged with Capacitor
- **`vpn-rust/`** — Rust Cargo crate for local privacy proxy/tunnel testing

---

## 🗺️ Roadmap

- [x] Desktop Chromium engine (`WebContentsView` + Widevine DRM + `electron-builder` `.exe` installer)
- [x] Cybernetic space-crab logo branding across Windows, Android and Web UI
- [x] Network & DOM **Shields** (YouTube zero-wait skip + anti-popunder + push modal & notification blocker)
- [x] **Turbo Downloads (4x)** ON/OFF switch with instant non-blocking start & single-file `.mp4` YouTube downloads
- [x] Android APK pipeline with Firefox-style swipe tab gestures
- [x] Automated GitHub Actions builds for Windows (`.exe`) and Android (`.apk`)
- [ ] Tighter automatic startup integration with `vpn-rust` proxy daemon
- [ ] macOS (`.dmg`) & Linux (`.AppImage`) packaged builds

---

## 🚀 Installation / Instalación

### Option 1: Download Prebuilt Installer (Windows `.exe` / Android `.apk`)
1. Go to **[Releases](https://github.com/AaronMalbranNunez/Browser-Rust/releases)** (or **[Actions](https://github.com/AaronMalbranNunez/Browser-Rust/actions)** artifacts).
2. Download **`RustNet-Browser-Setup-1.0.0.exe`** for Windows PC or **`RustNet-Browser-Android.apk`** for Android.
3. Run the installer and launch **RustNet Browser**.

### Option 2: Build from Source on Windows / Compilar en PC

#### Prerequisites / Requisitos
- [Node.js LTS](https://nodejs.org/) (`20+`)
- *(Optional)* [Rust & Cargo](https://www.rust-lang.org/tools/install) if building `vpn-rust/`

**1-Click Windows Script / Script automático en Windows:**
Double-click **`instalar-windows.bat`** — it installs dependencies and generates `release/RustNet-Browser-Setup-1.0.0.exe` automatically.

**Manual Terminal / Por terminal:**
```bash
# 1. Clone the repository / Clonar el repositorio
git clone https://github.com/AaronMalbranNunez/Browser-Rust.git
cd Browser-Rust

# 2. Install dependencies & Electron / Instalar dependencias
npm install --legacy-peer-deps
npm install -D --legacy-peer-deps electron electron-builder

# 3. Launch Desktop Browser / Abrir navegador en modo escritorio
npm run electron:start

# 4. Build Windows Installer (.exe) / Generar instalador de Windows
npm run electron:build
```

---

## 🤝 Contributing / Contribuir

Contributions, bug reports, and feature ideas are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request, or use our issue templates:
- [Report a Bug](.github/ISSUE_TEMPLATE/bug_report.md)
- [Request a Feature](.github/ISSUE_TEMPLATE/feature_request.md)

---

## 📄 License / Licencia

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for details.
