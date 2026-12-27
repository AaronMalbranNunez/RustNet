# Instalar RustNet Browser en PC (Motor Chromium Real)

Este proyecto incluye un motor de navegador real basado en **Electron (Chromium `WebContentsView`)** que abre **YouTube, Google, WhatsApp Web y cualquier sitio web real** directamente dentro de las pestañas de RustNet, con bloqueo real de rastreadores (Shields), sesiones privadas aisladas y gestor de descargas real.

## Opción 0 (la más fácil): Descargar el `.exe` listo sin instalar Node.js
1. Sincroniza este proyecto con tu **GitHub**.
2. En tu repositorio de GitHub, abre la pestaña **Actions**.
3. Espera unos minutos a que termine **Build Windows Installer (.exe)** (puedes lanzarlo a mano con **Run workflow**).
4. Haz clic en el flujo terminado y descarga **`RustNet-Browser-Windows-Installer`** en la sección **Artifacts**.
5. Descomprime el `.zip` y haz doble clic en **`RustNet-Browser-Setup-1.0.0.exe`** para instalarlo como cualquier programa normal.

## Requisitos (solo para compilarlo tú mismo en tu PC)
1. **Node.js LTS** instalado desde [https://nodejs.org](https://nodejs.org) (reinicia PowerShell después de instalar).

## Opción 1: Automático en Windows (1 clic)
Haz doble clic en **`instalar-windows.bat`**. Al terminar se abrirá la carpeta **`release/`** con el instalador **`RustNet Browser Setup.exe`**.

## Opción 2: Por terminal (PowerShell / CMD)
```bash
npm install
npm install -D electron electron-builder

# Para abrir RustNet directamente con motor Chromium real:
npm run electron:start

# Para crear el instalador .exe en la carpeta release/:
npm run electron:build
```

## ¿Qué funciona en modo Desktop (Chromium real)?
- **YouTube, Google, GitHub, Reddit y cualquier web** se abren dentro de las pestañas de RustNet (sin bloqueos de `X-Frame-Options`).
- **Shields real**: bloquea peticiones a dominios de publicidad y analítica con `webRequest.onBeforeRequest` y muestra el conteo real por pestaña.
- **Pestañas privadas reales**: particiones de memoria aisladas que borran caché y cookies al cerrar la pestaña.
- **Atrás / Adelante / Recargar / Descargas** conectados directamente al motor Chromium.
