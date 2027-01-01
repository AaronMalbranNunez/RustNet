#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
#[cfg(feature = "bundled-payload")]
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

#[cfg(feature = "bundled-payload")]
const PAYLOAD_BYTES: &[u8] = include_bytes!("../payload/rustnet-browser.exe");

const APP_VERSION: &str = "1.0.0";
const APP_NAME: &str = "RustNet Browser";
const APP_IDENTIFIER: &str = "dev.rustnet.browser";

#[cfg(target_os = "windows")]
#[link(name = "kernel32")]
extern "system" {
    fn GetDiskFreeSpaceExW(
        lp_directory_name: *const u16,
        lp_free_bytes_available_to_caller: *mut u64,
        lp_total_number_of_bytes: *mut u64,
        lp_total_number_of_free_bytes: *mut u64,
    ) -> i32;
}

fn payload_size_mb() -> u64 {
    #[cfg(feature = "bundled-payload")]
    {
        let mb = (PAYLOAD_BYTES.len() as f64 / (1024.0 * 1024.0)).ceil() as u64;
        return mb.max(1);
    }
    #[cfg(not(feature = "bundled-payload"))]
    {
        12
    }
}

fn default_install_dir() -> PathBuf {
    if let Some(local) = dirs::data_local_dir() {
        return local.join("Programs").join(APP_NAME);
    }
    if let Some(home) = dirs::home_dir() {
        return home.join("AppData").join("Local").join("Programs").join(APP_NAME);
    }
    PathBuf::from(r"C:\Program Files\RustNet Browser")
}

fn nearest_existing_dir(path: &Path) -> PathBuf {
    let mut cur = path.to_path_buf();
    loop {
        if cur.exists() {
            return cur;
        }
        if !cur.pop() {
            return PathBuf::from(if cfg!(target_os = "windows") {
                r"C:\"
            } else {
                "/"
            });
        }
    }
}

fn get_disk_free_gb(path: &Path) -> f64 {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;
        let check = nearest_existing_dir(path);
        let wide: Vec<u16> = check
            .as_os_str()
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let mut free_avail: u64 = 0;
        let mut total_bytes: u64 = 0;
        let mut total_free: u64 = 0;
        let ok = unsafe {
            GetDiskFreeSpaceExW(
                wide.as_ptr(),
                &mut free_avail,
                &mut total_bytes,
                &mut total_free,
            )
        };
        if ok != 0 {
            let gb = free_avail as f64 / (1024.0 * 1024.0 * 1024.0);
            return (gb * 10.0).round() / 10.0;
        }
    }
    let _ = path;
    84.2
}

#[cfg(target_os = "windows")]
fn ps_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

#[cfg(target_os = "windows")]
fn run_hidden_powershell(script: &str) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let output = std::process::Command::new("powershell.exe")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            script,
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("PowerShell error: {e}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            "PowerShell command failed".to_string()
        } else {
            stderr
        });
    }
    Ok(())
}

fn emit_progress(app: &AppHandle, percent: u32, stage: &str, done: bool, error: Option<&str>) {
    let payload = json!({
        "percent": percent,
        "stage": stage,
        "done": done,
        "error": error,
    });
    let _ = app.emit("installer:progress", payload);
}

#[tauri::command]
fn get_default_install_info() -> Value {
    let dir = default_install_dir();
    let free_gb = get_disk_free_gb(&dir);
    json!({
        "defaultPath": dir.to_string_lossy().to_string(),
        "freeGb": free_gb,
        "version": APP_VERSION,
        "payloadMb": payload_size_mb(),
    })
}

#[tauri::command]
async fn pick_install_folder() -> Value {
    let picked = tokio::task::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Seleccionar carpeta de instalación")
            .pick_folder()
    })
    .await
    .ok()
    .flatten();

    let Some(mut dir) = picked else {
        return json!({ "canceled": true });
    };

    let already_named = dir
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.eq_ignore_ascii_case(APP_NAME))
        .unwrap_or(false);
    if !already_named {
        dir = dir.join(APP_NAME);
    }

    let free_gb = get_disk_free_gb(&dir);
    json!({
        "canceled": false,
        "path": dir.to_string_lossy().to_string(),
        "freeGb": free_gb,
    })
}

#[tauri::command]
fn installer_start_drag(app: AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.start_dragging();
    }
}

#[tauri::command]
fn installer_minimize(app: AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.minimize();
    }
}

#[tauri::command]
fn installer_close(app: AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.close();
    }
}

fn app_data_dir() -> PathBuf {
    dirs::data_local_dir()
        .or_else(dirs::config_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join(APP_IDENTIFIER)
}

#[cfg(target_os = "windows")]
fn kill_running_rustnet() {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let _ = std::process::Command::new("taskkill.exe")
        .args(["/IM", "rustnet-browser.exe", "/F", "/T"])
        .creation_flags(CREATE_NO_WINDOW)
        .output();
}

#[cfg(not(target_os = "windows"))]
fn kill_running_rustnet() {}

fn is_dedicated_rustnet_dir(path: &Path) -> bool {
    if path.components().count() < 3 {
        return false;
    }
    path.file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_ascii_lowercase().contains("rustnet"))
        .unwrap_or(false)
}

fn clean_previous_install(target_dir: &Path) -> Result<(), String> {
    if target_dir.exists() {
        if is_dedicated_rustnet_dir(target_dir) {
            for attempt in 0..4 {
                if std::fs::remove_dir_all(target_dir).is_ok() || !target_dir.exists() {
                    break;
                }
                if attempt < 3 {
                    std::thread::sleep(std::time::Duration::from_millis(250));
                }
            }
        }
        if target_dir.exists() {
            let _ = std::fs::remove_file(target_dir.join("rustnet-browser.exe"));
            let _ = std::fs::remove_file(target_dir.join("uninstall.bat"));
            let _ = std::fs::remove_dir_all(target_dir.join("rustnet-browser.exe.WebView2"));
        }
    }
    std::fs::create_dir_all(target_dir)
        .map_err(|e| format!("No se pudo crear la carpeta de destino: {e}"))?;
    Ok(())
}

fn clear_webview_caches(wipe_user_data: bool) {
    let data_dir = app_data_dir();
    if !data_dir.exists() {
        return;
    }
    if wipe_user_data {
        for attempt in 0..4 {
            if std::fs::remove_dir_all(&data_dir).is_ok() || !data_dir.exists() {
                break;
            }
            if attempt < 3 {
                std::thread::sleep(std::time::Duration::from_millis(250));
            }
        }
        return;
    }

    // Preserve user data (Local Storage, Cookies, IndexedDB, vault, bookmarks) while
    // purging stale WebView2 HTTP/Service Worker caches so updated UI always loads fresh.
    let eb_dir = data_dir.join("EBWebView");
    let default_profile = eb_dir.join("Default");
    let cache_dirs = [
        default_profile.join("Service Worker"),
        default_profile.join("Cache"),
        default_profile.join("Code Cache"),
        default_profile.join("GPUCache"),
        default_profile.join("DawnCache"),
        default_profile.join("DawnGraphiteCache"),
        default_profile.join("DawnWebGPUCache"),
        eb_dir.join("GrShaderCache"),
        eb_dir.join("ShaderCache"),
    ];
    for dir in cache_dirs {
        if dir.exists() {
            let _ = std::fs::remove_dir_all(dir);
        }
    }
}

fn write_bootstrap_prefs(
    install_dir: &Path,
    lang: &str,
    palette_id: &str,
    auto_region: bool,
) -> Result<(), String> {
    let data_dir = app_data_dir();
    std::fs::create_dir_all(&data_dir).map_err(|e| format!("No se pudo crear carpeta de datos: {e}"))?;

    let installed_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let prefs = json!({
        "lang": lang,
        "paletteId": palette_id,
        "autoRegion": auto_region,
        "setupCompleted": true,
        "installedAt": installed_at,
        "installDir": install_dir.to_string_lossy().to_string(),
        "version": APP_VERSION,
    });

    let file_path = data_dir.join("rustnet-bootstrap.json");
    let raw = serde_json::to_string_pretty(&prefs).map_err(|e| e.to_string())?;
    std::fs::write(&file_path, raw)
        .map_err(|e| format!("No se pudo guardar rustnet-bootstrap.json: {e}"))?;
    Ok(())
}

fn write_uninstall_script(install_dir: &Path) -> Result<PathBuf, String> {
    let uninst = install_dir.join("uninstall.bat");
    let ps_dir = install_dir.to_string_lossy().replace('\'', "''");
    let content = format!(
        "@echo off\r\n\
         echo Desinstalando {name}...\r\n\
         taskkill /IM rustnet-browser.exe /F /T >nul 2>&1\r\n\
         timeout /t 1 /nobreak >nul\r\n\
         del /F /Q \"%USERPROFILE%\\Desktop\\{name}.lnk\" >nul 2>&1\r\n\
         del /F /Q \"%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\{name}.lnk\" >nul 2>&1\r\n\
         reg delete \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\RustNetBrowser\" /f >nul 2>&1\r\n\
         cd /d \"%TEMP%\"\r\n\
         start \"\" /min powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command \"Start-Sleep -Seconds 1; Remove-Item -LiteralPath '{ps_dir}' -Recurse -Force -ErrorAction SilentlyContinue\"\r\n\
         exit /b 0\r\n",
        name = APP_NAME,
        ps_dir = ps_dir,
    );
    std::fs::write(&uninst, content)
        .map_err(|e| format!("No se pudo crear desinstalador: {e}"))?;
    Ok(uninst)
}

#[cfg(target_os = "windows")]
fn create_windows_shortcuts_and_registry(
    exe_path: &Path,
    install_dir: &Path,
    uninstall_bat: &Path,
    desktop_shortcut: bool,
    start_menu_shortcut: bool,
) -> Result<(), String> {
    let exe_str = exe_path.to_string_lossy();
    let dir_str = install_dir.to_string_lossy();
    let uninst_str = uninstall_bat.to_string_lossy();
    let estimated_kb = (payload_size_mb() * 1024).max(1024);

    let mut script = String::from("$ws = New-Object -ComObject WScript.Shell\n");

    if desktop_shortcut {
        script.push_str(&format!(
            "$d = [Environment]::GetFolderPath('Desktop')\n\
             $s = $ws.CreateShortcut((Join-Path $d {lnk}))\n\
             $s.TargetPath = {exe}\n\
             $s.WorkingDirectory = {dir}\n\
             $s.IconLocation = {exe}\n\
             $s.Description = 'RustNet Browser'\n\
             $s.Save()\n",
            lnk = ps_quote(&format!("{APP_NAME}.lnk")),
            exe = ps_quote(&exe_str),
            dir = ps_quote(&dir_str),
        ));
    }

    if start_menu_shortcut {
        script.push_str(&format!(
            "$p = [Environment]::GetFolderPath('Programs')\n\
             $s = $ws.CreateShortcut((Join-Path $p {lnk}))\n\
             $s.TargetPath = {exe}\n\
             $s.WorkingDirectory = {dir}\n\
             $s.IconLocation = {exe}\n\
             $s.Description = 'RustNet Browser'\n\
             $s.Save()\n",
            lnk = ps_quote(&format!("{APP_NAME}.lnk")),
            exe = ps_quote(&exe_str),
            dir = ps_quote(&dir_str),
        ));
    }

    // Per-user uninstall entry in Windows Apps & Features (no UAC needed)
    script.push_str(&format!(
        "$reg = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\RustNetBrowser'\n\
         if (-not (Test-Path $reg)) {{ New-Item -Path $reg -Force | Out-Null }}\n\
         Set-ItemProperty -Path $reg -Name 'DisplayName' -Value {name}\n\
         Set-ItemProperty -Path $reg -Name 'DisplayVersion' -Value {ver}\n\
         Set-ItemProperty -Path $reg -Name 'Publisher' -Value 'AaronMalbranNunez'\n\
         Set-ItemProperty -Path $reg -Name 'InstallLocation' -Value {dir}\n\
         Set-ItemProperty -Path $reg -Name 'DisplayIcon' -Value {exe}\n\
         Set-ItemProperty -Path $reg -Name 'UninstallString' -Value {uninst}\n\
         Set-ItemProperty -Path $reg -Name 'EstimatedSize' -Value {size} -Type DWord\n\
         Set-ItemProperty -Path $reg -Name 'NoModify' -Value 1 -Type DWord\n\
         Set-ItemProperty -Path $reg -Name 'NoRepair' -Value 1 -Type DWord\n",
        name = ps_quote(APP_NAME),
        ver = ps_quote(APP_VERSION),
        dir = ps_quote(&dir_str),
        exe = ps_quote(&exe_str),
        uninst = ps_quote(&format!("\"{uninst_str}\"")),
        size = estimated_kb,
    ));

    run_hidden_powershell(&script)
}

#[tauri::command]
async fn run_install(
    app: AppHandle,
    install_dir: String,
    lang: String,
    palette_id: String,
    desktop_shortcut: bool,
    start_menu_shortcut: bool,
    auto_region: bool,
    clean_data: Option<bool>,
) -> Result<Value, String> {
    let trimmed = install_dir.trim();
    if trimmed.is_empty() {
        let msg = "Carpeta de instalación inválida".to_string();
        emit_progress(&app, 0, &msg, false, Some(&msg));
        return Err(msg);
    }

    let wipe_user_data = clean_data.unwrap_or(false);
    let target_dir = PathBuf::from(trimmed);
    let exe_path = target_dir.join("rustnet-browser.exe");

    emit_progress(&app, 8, "Cerrando instancias anteriores de RustNet...", false, None);
    tokio::task::spawn_blocking(kill_running_rustnet)
        .await
        .map_err(|e| e.to_string())?;
    tokio::time::sleep(std::time::Duration::from_millis(350)).await;

    emit_progress(
        &app,
        14,
        if wipe_user_data {
            "Eliminando carpeta anterior y datos previos..."
        } else {
            "Reemplazando archivos y limpiando caché antigua..."
        },
        false,
        None,
    );
    let dir_clean = target_dir.clone();
    tokio::task::spawn_blocking(move || -> Result<(), String> {
        clean_previous_install(&dir_clean)?;
        clear_webview_caches(wipe_user_data);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|msg| {
        emit_progress(&app, 14, &msg, false, Some(&msg));
        msg
    })?;

    tokio::time::sleep(std::time::Duration::from_millis(120)).await;

    #[cfg(feature = "bundled-payload")]
    {
        emit_progress(&app, 22, "Extrayendo binario nativo de RustNet Browser...", false, None);
        let target_exe = exe_path.clone();
        let app_clone = app.clone();
        tokio::task::spawn_blocking(move || -> Result<(), String> {
            let mut last_err = None;
            let mut file_opt = None;
            for attempt in 0..8 {
                match std::fs::File::create(&target_exe) {
                    Ok(f) => {
                        file_opt = Some(f);
                        break;
                    }
                    Err(e) => {
                        last_err = Some(e);
                        if attempt < 7 {
                            std::thread::sleep(std::time::Duration::from_millis(250));
                        }
                    }
                }
            }
            let mut file = file_opt.ok_or_else(|| {
                let detail = last_err.map(|e| e.to_string()).unwrap_or_default();
                format!("No se pudo escribir rustnet-browser.exe (¿sigue abierto o bloqueado por antivirus?): {detail}")
            })?;
            let total = PAYLOAD_BYTES.len().max(1);
            let chunk_size = (total / 16).max(65_536);
            let mut written = 0usize;
            for chunk in PAYLOAD_BYTES.chunks(chunk_size) {
                file.write_all(chunk)
                    .map_err(|e| format!("Error extrayendo archivos: {e}"))?;
                written += chunk.len();
                let pct = 22 + ((written as f64 / total as f64) * 44.0) as u32;
                emit_progress(
                    &app_clone,
                    pct.min(66),
                    "Extrayendo binario nativo de RustNet Browser...",
                    false,
                    None,
                );
            }
            file.flush().map_err(|e| e.to_string())?;
            Ok(())
        })
        .await
        .map_err(|e| e.to_string())?
        .map_err(|msg| {
            emit_progress(&app, 22, &msg, false, Some(&msg));
            msg
        })?;
    }

    #[cfg(not(feature = "bundled-payload"))]
    {
        emit_progress(&app, 48, "Modo desarrollo: omitiendo binario embebido...", false, None);
        tokio::time::sleep(std::time::Duration::from_millis(320)).await;
    }

    emit_progress(&app, 74, "Guardando tema, idioma y preferencias...", false, None);
    write_bootstrap_prefs(&target_dir, &lang, &palette_id, auto_region)?;
    tokio::time::sleep(std::time::Duration::from_millis(160)).await;

    emit_progress(&app, 84, "Creando desinstalador local...", false, None);
    let uninstall_bat = write_uninstall_script(&target_dir)?;

    emit_progress(&app, 92, "Creando accesos directos de Windows...", false, None);
    #[cfg(target_os = "windows")]
    {
        let exe_c = exe_path.clone();
        let dir_c = target_dir.clone();
        let uninst_c = uninstall_bat.clone();
        let res = tokio::task::spawn_blocking(move || {
            create_windows_shortcuts_and_registry(
                &exe_c,
                &dir_c,
                &uninst_c,
                desktop_shortcut,
                start_menu_shortcut,
            )
        })
        .await
        .map_err(|e| e.to_string())?;
        if let Err(e) = res {
            // Do not abort install if shortcut creation is restricted by policy
            eprintln!("Shortcut/registry warning: {e}");
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&uninstall_bat, desktop_shortcut, start_menu_shortcut);
    }

    tokio::time::sleep(std::time::Duration::from_millis(180)).await;
    emit_progress(&app, 100, "¡Instalación completada!", true, None);

    Ok(json!({
        "ok": true,
        "exePath": exe_path.to_string_lossy().to_string(),
        "installDir": target_dir.to_string_lossy().to_string(),
    }))
}

#[tauri::command]
fn launch_installed_app(app: AppHandle, install_dir: String) -> Result<(), String> {
    let dir = PathBuf::from(install_dir.trim());
    let exe = dir.join("rustnet-browser.exe");
    if exe.exists() {
        std::process::Command::new(&exe)
            .current_dir(&dir)
            .spawn()
            .map_err(|e| format!("No se pudo abrir RustNet Browser: {e}"))?;
    }
    app.exit(0);
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_default_install_info,
            pick_install_folder,
            installer_start_drag,
            installer_minimize,
            installer_close,
            run_install,
            launch_installed_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running RustNet Browser Installer");
}
