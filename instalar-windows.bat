@echo off
title RustNet Browser - Compilar Instalador para Windows
echo ========================================================
echo   RustNet Browser - Motor Chromium Real (Electron)
echo ========================================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado.
  echo Descargalo desde https://nodejs.org (version LTS) y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
echo [1/3] Instalando dependencias del proyecto...
call npm install --legacy-peer-deps
if errorlevel 1 goto :error

echo.
echo [2/3] Instalando Electron y electron-builder (motor Chromium)...
call npm install -D --legacy-peer-deps electron electron-builder
if errorlevel 1 goto :error

echo.
echo [3/3] Generando icono oficial e instalador .exe de RustNet Browser...
call node scripts/generate-icons.mjs
if errorlevel 1 goto :error
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npm run electron:build
if errorlevel 1 goto :error

echo.
echo ========================================================
echo   LISTO! Tu instalador .exe esta en la carpeta: release\
echo ========================================================
explorer release
pause
exit /b 0

:error
echo.
echo [ERROR] Ocurrio un problema durante la instalacion. Revisa el mensaje de arriba.
pause
exit /b 1
