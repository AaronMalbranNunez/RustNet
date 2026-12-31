@echo off
title RustNet Browser - Compilar Instalador para Windows (Tauri v2)
echo ========================================================
echo   RustNet Browser - Motor Tauri v2 (Rust + WebView2)
echo ========================================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado.
  echo Descargalo desde https://nodejs.org (version LTS) y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
where cargo >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Rust (cargo) no esta instalado.
  echo Descargalo desde https://rustup.rs y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
echo [1/3] Instalando dependencias web...
call npm install --legacy-peer-deps
if errorlevel 1 goto :error

echo.
echo [2/3] Preparando escudos compartidos e iconos...
call node scripts/prepare-android-assets.mjs
if errorlevel 1 goto :error
call node scripts/generate-icons.mjs
if errorlevel 1 goto :error

echo.
echo [3/3] Compilando instalador ligero .exe con Tauri v2...
call npm run tauri:build
if errorlevel 1 goto :error

echo.
echo ========================================================
echo   LISTO! Tu instalador .exe esta en:
echo   src-tauri\target\release\bundle\nsis\
echo ========================================================
explorer src-tauri\target\release\bundle\nsis
pause
exit /b 0

:error
echo.
echo [ERROR] Ocurrio un problema durante la compilacion. Revisa el mensaje de arriba.
pause
exit /b 1
