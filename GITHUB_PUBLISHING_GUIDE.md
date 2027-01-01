# 🦀 RustNet Browser — Private & Fast Web Browser

> A modern, privacy-first web browser built with **Tauri v2 (Rust + native WebView2)**, **React 19 + TypeScript + Tailwind**, **Android WebView (Capacitor)**, and a companion **Rust** proxy module. Ships with a custom frameless dark Windows installer, Shields adblocking, site-matched password autofill, E2EE PC ↔ Android sync, **4x Turbo Downloads**, and **`yt-dlp` YouTube downloads**.

---

## 🌟 GitHub Repository Configuration / Configuración para GitHub

### 📌 1. Repository "About" (Descripción corta para la página principal)
> **Description:** 🔒 Privacy-first Tauri v2 web browser for Windows PC & Android with custom dark installer, Shields adblocker, 1-click password autofill, E2EE sync, 4x Turbo & YouTube (`yt-dlp`) downloads.
> **Website:** `https://github.com/AaronMalbranNunez/RustNet`

---

### 🏷️ 2. Recommended Topics (Etiquetas / Tópicos para GitHub)
Agregá estos tópicos en la sección **About / Topics** de la página principal de tu repositorio en GitHub para mejorar el posicionamiento:

```text
browser privacy-browser tauri rust webview2 react typescript tailwindcss adblocker password-manager yt-dlp vpn android apk firebase
```

---

### 📋 3. Release & Highlights Overview
- **Instalador Windows personalizado (`.exe`)**: compilado automáticamente por GitHub Actions (`src-tauri-installer/` + `installer/`), sin bordes, con 4 paletas Studio en vivo, selector de carpeta con espacio libre y accesos directos.
- **Bóveda y autocompletado en 1 clic**: ícono de llave en la barra + tarjeta flotante automática en páginas de inicio de sesión y modales SPA (como Kick), compatible con `android://`, subdominios, `shadowRoot`/iframes y CSV en español o `;`.
- **Sincronización E2EE PC ↔ Android**: Firebase Auth/Firestore con **inicio con Google desde el navegador del sistema** (sin `auth/popup-blocked`) y verificación de correo en español con errores claros y aviso de Spam/Promociones.
- **Descargas Turbo (4x) & YouTube (`yt-dlp`)**: progreso en vivo, cancelación, errores reales, detección de `ffmpeg` y respaldo automático en un solo `.mp4`.
- **Google Search limpio**: cabecera `--accept-lang` válida, sin alterar `Navigator.prototype` y sin interceptores en páginas centrales de Google para evitar reCAPTCHA (`/sorry/`).
- **Android APK (`.apk`)**: compilado mediante Capacitor con gestos de deslizamiento estilo Firefox y escudos unificados.

---

### 🚀 Quick Start / Inicio Rápido
Para clonar y probar el proyecto localmente:

```bash
git clone https://github.com/AaronMalbranNunez/RustNet.git
cd RustNet
npm install --legacy-peer-deps
npm run dev
```

Para ejecutar o generar el instalador de Windows con **Tauri v2 (Rust + WebView2)**:
```bash
npm run tauri:dev
npm run installer:build-ui
npm run tauri:build
```
*(O ejecutá `instalar-windows.bat` en Windows para generar el `.exe` en 1 solo clic).*
