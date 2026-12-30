# 🦀 RustNet Browser — Private & Fast Web Browser

> A modern, privacy-first web browser built with **Electron (Chromium)**, **React 19 + TypeScript + Tailwind**, **Android WebView (Capacitor)**, and a companion **Rust** proxy module. Designed for speed, strict ad/tracker blocking, Widevine DRM streaming (Netflix, Prime Video, Disney+), and **4x Turbo Downloads**.

---

## 🌟 GitHub Repository Configuration / Configuración para GitHub

### 📌 1. Repository "About" (Descripción corta para la página principal)
> **Description:** 🔒 Privacy-first web browser for Windows PC & Android with built-in Shields adblocker, Widevine DRM streaming, 4x Turbo Downloads, and React/Electron architecture.
> **Website:** `https://github.com/AaronMalbranNunez/RustNet`

---

### 🏷️ 2. Recommended Topics (Etiquetas / Tópicos para GitHub)
Agregá estos tópicos en la sección **About / Topics** de la página principal de tu repositorio en GitHub para mejorar el posicionamiento:

```text
browser privacy-browser electron chromium react typescript tailwindcss adblocker vpn rust android apk streaming widevine
```

---

### 📋 3. Release & Social Share Cards Overview
- **Windows PC Installer (`.exe`)**: Empaquetado automáticamente mediante GitHub Actions con el instalador NSIS y el icono oficial multi-resolución (`.ico`) incrustado.
- **Descargas Turbo & Selector de Calidad**: Interruptor 4x ON/OFF y selector de calidad para videos de YouTube (`Auto`, `1080p`, `720p`, `480p`, `360p`, `Solo audio`).
- **Android APK (`.apk`)**: Compilado mediante Capacitor con gestos de deslizamiento estilo Firefox y escudos unificados.
- **Streaming / DRM**: Las plataformas de streaming oficiales están excluidas de interferencia de Shields y preparadas para `components.whenReady()` (castLabs ECS + VMP). En Electron estándar se ofrece abrir en el navegador predeterminado mediante clic derecho.

---

### 🚀 Quick Start / Inicio Rápido
Para clonar y probar el proyecto localmente:

```bash
git clone https://github.com/AaronMalbranNunez/RustNet.git
cd RustNet
npm install --legacy-peer-deps
npm run dev
```

Para generar el instalador de Windows con motor Chromium real:
```bash
npm run electron:build
```
*(O ejecutá `instalar-windows.bat` en Windows para generar el `.exe` en 1 solo clic).*
