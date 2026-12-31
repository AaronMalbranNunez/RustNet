@echo off
title RustNet Browser - Compilar Instalador Personalizado para Windows (Tauri v2)
echo ========================================================
echo   RustNet Browser - Instalador Personalizado Tauri v2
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
echo [1/5] Instalando dependencias web...
call npm install --legacy-peer-deps
if errorlevel 1 goto :error

echo.
echo [2/5] Preparando escudos compartidos e iconos...
call node scripts/prepare-android-assets.mjs
if errorlevel 1 goto :error
call node scripts/generate-icons.mjs
if errorlevel 1 goto :error

echo.
echo [3/5] Compilando binario principal rustnet-browser.exe...
call npm run tauri -- build --no-bundle
if errorlevel 1 goto :error

echo.
echo [4/5] Empaquetando payload e iconos en el instalador personalizado...
if not exist "src-tauri-installer\payload" mkdir "src-tauri-installer\payload"
if not exist "src-tauri-installer\icons" mkdir "src-tauri-installer\icons"
copy /Y "src-tauri\target\release\rustnet-browser.exe" "src-tauri-installer\payload\rustnet-browser.exe" >nul
if errorlevel 1 goto :error
copy /Y "src-tauri\icons\*" "src-tauri-installer\icons\" >nul
call npm run installer:build-ui
if errorlevel 1 goto :error

echo.
echo [5/5] Compilando RustNet-Browser-Setup-1.0.0.exe...
pushd src-tauri-installer
call ..\node_modules\.bin\tauri.cmd build --no-bundle --features bundled-payload
set ERR=%ERRORLEVEL%
popd
if not "%ERR%"=="0" goto :error

if not exist "release" mkdir "release"
copy /Y "src-tauri-installer\target\release\rustnet-installer.exe" "release\RustNet-Browser-Setup-1.0.0.exe" >nul

echo.
echo ========================================================
echo   LISTO! Tu instalador personalizado esta en:
echo   release\RustNet-Browser-Setup-1.0.0.exe
echo ========================================================
explorer release
pause
exit /b 0

:error
echo.
echo [ERROR] Ocurrio un problema durante la compilacion. Revisa el mensaje de arriba.
pause
exit /b 1
