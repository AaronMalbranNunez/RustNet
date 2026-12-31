# Instalar RustNet Browser en PC (Tauri v2 — Rust + WebView2)

RustNet Browser ahora corre sobre **Tauri v2 (Rust + Microsoft Edge WebView2 nativo)** e incluye un **instalador visual personalizado** (`RustNet-Browser-Setup-1.0.0.exe`) con el mismo estilo oscuro del navegador, selector de idioma, carpeta de destino con espacio libre real, accesos directos y vista previa en vivo de las 4 paletas Studio.

## Opción 0 (la más fácil): Descargar el `.exe` listo desde GitHub
1. Sincroniza este proyecto con tu **GitHub**.
2. En tu repositorio de GitHub, abre la pestaña **Actions**.
3. Espera a que termine **Build Windows Installer (.exe)** (o lánzalo manualmente con **Run workflow**).
4. Descarga **`RustNet-Browser-Windows-Installer`** en la sección **Artifacts**.
5. Descomprime el `.zip` y ejecuta **`RustNet-Browser-Setup-1.0.0.exe`**.

Al terminar, el instalador guarda tu idioma y paleta en `%LOCALAPPDATA%\dev.rustnet.browser\rustnet-bootstrap.json`, de modo que RustNet se abre directo con tu tema aplicado sin repetir el asistente inicial.

## Requisitos (solo si lo compilas tú mismo en tu PC)
1. **Node.js LTS** desde [https://nodejs.org](https://nodejs.org).
2. **Rustup** (con Visual Studio Build Tools C++) desde [https://rustup.rs](https://rustup.rs).

## Opción 1: Automático en Windows (1 clic)
Haz doble clic en **`instalar-windows.bat`**. Al terminar se abrirá **`release\RustNet-Browser-Setup-1.0.0.exe`**.

## Opción 2: Por terminal (PowerShell / CMD)
```bash
npm install --legacy-peer-deps

# Abrir RustNet en desarrollo con motor real Tauri v2:
npm run tauri:dev

# Compilar interfaz del instalador personalizado:
npm run installer:build-ui

# Compilar binario + instalador personalizado (o ejecuta instalar-windows.bat):
npm run tauri -- build --no-bundle
```

## ¿Qué incluye la versión Tauri v2?
- **Instalador personalizado**: Ventana oscura sin bordes, selección de carpeta con espacio libre real, accesos directos en Escritorio/Menú Inicio, desinstalador en Aplicaciones de Windows y las 4 paletas Studio en vivo.
- **Multi-WebView real**: Chrome, YouTube, Gmail y cualquier sitio web en pestañas aisladas.
- **Detección de región por IP**: Evita que Google o Gmail se abran en ruso (`google.ru` / `?hl=ru`).
- **Shields + Reglas compartidas**: Listas integradas + sincronización de 70k+ dominios (`StevenBlack` + `pgl.yoyo`).
- **Importador nativo en Rust**: SQLite integrado (`rusqlite bundled`) + Win32 DPAPI + AES-256-GCM.
- **Descargas Turbo (4x)** + soporte automático `yt-dlp`.
- **Sincronización en la nube** con Firebase Auth/Firestore (compatible con la app Android).
