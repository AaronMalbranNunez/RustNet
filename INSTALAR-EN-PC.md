# Instalar RustNet Browser en PC (Tauri v2 — Rust + WebView2)

RustNet Browser corre sobre **Tauri v2 (Rust + Microsoft Edge WebView2 nativo)** e incluye un **instalador visual personalizado** (`RustNet-Browser-Setup-1.0.0.exe`) con el mismo estilo oscuro del navegador, selector de idioma, carpeta de destino con espacio libre real, accesos directos y vista previa en vivo de las 4 paletas Studio.

## Opción 0 (la más fácil): Descargar el `.exe` listo desde GitHub
1. Sincroniza este proyecto con tu **GitHub**.
2. En tu repositorio de GitHub, abre la pestaña **Actions**.
3. Espera a que termine **Build Windows Installer (.exe)** (o lánzalo manualmente con **Run workflow**).
4. Descarga **`RustNet-Browser-Windows-Installer`** en la sección **Artifacts**.
5. Descomprime el `.zip` y ejecuta **`RustNet-Browser-Setup-1.0.0.exe`**.

> **Nota si ya tenías una versión anterior instalada**: vuelve a ejecutar el nuevo `RustNet-Browser-Setup-1.0.0.exe` para obtener las últimas mejoras (inicio con Google en navegador del sistema, autocompletado en Kick y SPAs, descargas de YouTube con `yt-dlp`, corrección de reCAPTCHA en Google y verificación de correo en español).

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

## ¿Qué incluye la versión actual?
- **Instalador personalizado**: ventana oscura sin bordes, selección de carpeta con espacio libre real, accesos directos en Escritorio/Menú Inicio, desinstalador en Aplicaciones de Windows y las 4 paletas Studio en vivo.
- **Multi-WebView real e inicio limpio**: Chrome, YouTube, Gmail, Kick y cualquier sitio web en pestañas aisladas, sin pestañas de demostración antiguas al arrancar.
- **Bóveda de contraseñas y autocompletado**: ícono de llave con contador en la barra de direcciones + tarjeta flotante **Rellenar** en 1 clic dentro de formularios y modales SPA (como Kick.com), compatible con `shadowRoot`, `iframe`, URLs `android://` y CSV separados por `;` o en español.
- **Importador nativo en Rust**: SQLite integrado (`rusqlite bundled`) + Win32 DPAPI + AES-256-GCM para Chrome, Edge, Brave, Opera y Firefox (hasta 1.000 claves) + archivos `.CSV` y `.HTML`.
- **Cuenta y sincronización E2EE (PC ↔ Android)**: Firebase Auth/Firestore con **inicio con Google desde el navegador del sistema** (sin `auth/popup-blocked`) y correos de verificación en español con errores reales y aviso de Spam/Promociones (`firebaseapp.com`).
- **Descargas Turbo (4x) y YouTube (`yt-dlp`)**: progreso en vivo, cancelación, errores reales, detección automática de `ffmpeg` y respaldo en un solo archivo `.mp4`.
- **Detección de región por IP y menos CAPTCHAs en Google**: evita `google.ru` / `?hl=ru`, envía `--accept-lang` en formato válido y mantiene intacto `Navigator.prototype` y las páginas centrales de Google.
- **Shields + Reglas compartidas**: listas integradas + sincronización de 70k+ dominios (`StevenBlack` + `pgl.yoyo`).
