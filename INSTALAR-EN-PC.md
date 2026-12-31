# Instalar RustNet Browser en PC (Tauri v2 — Rust + WebView2)

RustNet Browser ahora corre sobre **Tauri v2 (Rust + Microsoft Edge WebView2 nativo)**, lo que reduce el instalador de Windows de ~80 MB (Electron) a **~10 MB**, con menor consumo de RAM, DRM Widevine integrado de forma nativa y lectura SQLite/DPAPI directa en Rust.

## Opción 0 (la más fácil): Descargar el `.exe` listo sin instalar nada
1. Sincroniza este proyecto con tu **GitHub**.
2. En tu repositorio de GitHub, abre la pestaña **Actions**.
3. Espera unos minutos a que termine **Build Windows Installer (.exe)** (o lánzalo manualmente con **Run workflow**).
4. Descarga **`RustNet-Browser-Windows-Installer`** en la sección **Artifacts**.
5. Descomprime el `.zip` y ejecuta el instalador **NSIS `.exe`** generado.

## Requisitos (solo si lo compilas tú mismo en tu PC)
1. **Node.js LTS** desde [https://nodejs.org](https://nodejs.org).
2. **Rustup** (con Visual Studio Build Tools C++) desde [https://rustup.rs](https://rustup.rs).

## Opción 1: Automático en Windows (1 clic)
Haz doble clic en **`instalar-windows.bat`**. Al terminar se abrirá **`src-tauri/target/release/bundle/nsis/`** con tu instalador `.exe`.

## Opción 2: Por terminal (PowerShell / CMD)
```bash
npm install --legacy-peer-deps

# Abrir RustNet en desarrollo con motor real Tauri v2:
npm run tauri:dev

# Compilar instalador .exe ligero (~10 MB):
npm run tauri:build
```

## ¿Qué incluye la versión Tauri v2?
- **Multi-WebView real**: Chrome, YouTube, Gmail y cualquier sitio web en pestañas aisladas.
- **Detección de región por IP**: Evita que Google o Gmail se abran en ruso (`google.ru` / `?hl=ru`).
- **Shields + Reglas compartidas**: Listas integradas + sincronización de 70k+ dominios (`StevenBlack` + `pgl.yoyo`).
- **Importador nativo en Rust**: SQLite integrado (`rusqlite bundled`) + Win32 DPAPI + AES-256-GCM.
- **Descargas Turbo (4x)** + soporte automático `yt-dlp`.
- **Sincronización en la nube** con Firebase Auth/Firestore (compatible con la app Android).
