<div align="center">
  <img src="public/pwa-512x512.png" alt="RustNet Logo" width="96" height="96" />
  <h1>RustNet Browser</h1>
  <p>
    <strong>A lightweight, privacy-first web browser built with Rust & Tauri v2</strong>
    <br />
    <sub>Navegador web ligero y enfocado en privacidad construido con Rust y Tauri v2</sub>
  </p>
  <p>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" />
    </a>
    <a href="https://www.rust-lang.org/">
      <img src="https://img.shields.io/badge/Rust-1.77%2B-DEA584?style=for-the-badge&logo=rust&logoColor=white" alt="Rust Version" />
    </a>
    <a href="https://v2.tauri.app/">
      <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=for-the-badge&logo=tauri&logoColor=black" alt="Tauri v2" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/RustNet/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AaronMalbranNunez/RustNet/release.yml?style=for-the-badge&logo=githubactions&label=Build" alt="Build Status" />
    </a>
    <a href="https://github.com/AaronMalbranNunez/RustNet/releases">
      <img src="https://img.shields.io/github/v/release/AaronMalbranNunez/RustNet?style=for-the-badge&color=3B82F6&label=Release" alt="Latest Release" />
    </a>
  </p>
  <p>
    <a href="#-features--características">Features</a> ·
    <a href="#-screenshots--capturas-de-pantalla">Screenshots</a> ·
    <a href="#-installation--instalación">Installation</a> ·
    <a href="#-roadmap">Roadmap</a> ·
    <a href="CONTRIBUTING.md">Contributing</a>
  </p>
</div>

---

## 📖 Overview / Descripción

**EN:** **RustNet** is a modern, privacy-focused desktop web browser powered by **Rust** and **Tauri v2**. Designed for speed and minimal footprint, it protects your browsing with built-in tracker & ad blocking, security indicators, isolated private sessions, and clean productivity tools—without heavy telemetry.

**ES:** **RustNet** es un navegador de escritorio moderno enfocado en la privacidad, desarrollado con **Rust** y **Tauri v2**. Pensado para ser rápido y ligero, protege tu navegación con bloqueo integrado de anuncios y rastreadores, semáforo de seguridad web, pestañas privadas aisladas y herramientas útiles sin telemetría invasiva.

---

## 📸 Screenshots / Capturas de Pantalla

> Replace or update the images inside `docs/screenshots/` anytime to showcase new releases.

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-home.jpg" alt="RustNet Home & Omnibox" />
      <br />
      <sub><strong>New Tab & Clean Omnibox</strong> · Blank address bar, favorites ★ & Shields badge</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/site-audit-mp4.jpg" alt="Site Audit & Turbo Downloads" />
      <br />
      <sub><strong>Site Inspector & Downloads</strong> · Media detection & fast multi-stream manager</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <!-- Placeholder for additional screenshot: add docs/screenshots/privacy-shields.png and update src below -->
      <img src="docs/screenshots/android-swipe-tabs.jpg" alt="Tab Switcher & Gestures Preview" width="320" />
      <br />
      <sub><strong>Tab Management Preview</strong> · Normal & Private groups with quick swipe/close controls</sub>
    </td>
  </tr>
</table>

---

## ✨ Features / Características

| Feature / Característica | Description (EN) | Descripción (ES) | Status |
| :--- | :--- | :--- | :---: |
| **Shields Ad & Tracker Blocker** | Blocks ads, trackers, analytics, and aggressive popups at network & DOM level | Bloquea anuncios, rastreadores, analítica y popunders a nivel de red y DOM | ✅ Ready |
| **Web Safety Traffic Light** | Green / Yellow / Red risk indicator in the omnibox, search results & bookmarks | Semáforo Verde / Amarillo / Rojo en barra de direcciones, búsquedas y favoritos | ✅ Ready |
| **Isolated Private Tabs** | Separate non-persistent storage/cookies cleared when closed | Pestañas privadas aisladas que limpian cookies y caché al cerrarse | ✅ Ready |
| **Favorites ★ & Quick Search** | One-click bookmark star, keyboard-ready blank omnibox & custom search bangs (`!yt`, `!gh`, `!w`) | Estrella de favoritos en 1 clic, barra limpia al abrir `+` y comandos rápidos (`!yt`, `!gh`) | ✅ Ready |
| **Site Audit & Media Tools** | Inspect DOM, network requests, SEO, console errors & downloadable media | Inspector de sitio: red, errores, SEO, accesibilidad y detector multimedia | ✅ Ready |
| **Classic Context Menu** | Back/Forward, Copy/Paste, Save Page/Image, Translate & Inspect Element | Menú contextual clásico: guardar imagen/página, traducir, copiar e inspeccionar | ✅ Ready |
| **Reader Mode & Fullscreen** | Distraction-free reading view and true edge-to-edge HTML5 video fullscreen | Modo lectura sin distracciones y pantalla completa real para videos | ✅ Ready |

---

## 🗺️ Roadmap

- [x] Core browser shell with **Rust + Tauri v2** architecture
- [x] Integrated **Shields** tracker/ad blocker & **Traffic Light** safety scoring
- [x] Tab management, Private Sessions, Favorites (`★`) & Site Audit tools
- [x] Automated **Windows (`.exe` / `.msi`)** release pipeline via GitHub Actions
- [ ] Built-in **SOCKS5 / WireGuard** privacy tunnel integration (`vpn-rust`)
- [ ] Cross-platform builds for **macOS (`.dmg`)** & **Linux (`.AppImage` / `.deb`)**
- [ ] Encrypted local-first bookmark & settings sync
- [ ] Extension API & custom filter list subscriptions (`AdGuard` / `uBlock` format)

---

## 🚀 Installation / Instalación

### Option 1: Download Installer (Windows)
1. Go to the **[Releases](https://github.com/AaronMalbranNunez/RustNet/releases)** page.
2. Download the latest Windows installer (`RustNet_x.x.x_x64-setup.exe` or `RustNet_x.x.x_x64_en-US.msi`).
3. Run the installer and launch **RustNet Browser**.

### Option 2: Build from Source / Compilar desde el código fuente

#### Prerequisites / Requisitos
- [Rust & Cargo](https://www.rust-lang.org/tools/install) (`1.77+`)
- [Node.js LTS](https://nodejs.org/) (`20+`)
- [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) (Windows: WebView2 & Microsoft C++ Build Tools)

```bash
# 1. Clone the repository / Clonar el repositorio
git clone https://github.com/AaronMalbranNunez/RustNet.git
cd RustNet

# 2. Install frontend dependencies / Instalar dependencias frontend
npm install

# 3. Run in development mode / Ejecutar en modo desarrollo
npm run tauri dev

# 4. Build production installers (.exe / .msi) / Compilar instaladores
npm run tauri build
```

---

## 🤝 Contributing / Contribuir

Contributions, bug reports, and feature ideas are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request, or use our issue templates:
- [Report a Bug](.github/ISSUE_TEMPLATE/bug_report.md)
- [Request a Feature](.github/ISSUE_TEMPLATE/feature_request.md)

---

## 📄 License / Licencia

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for details.
