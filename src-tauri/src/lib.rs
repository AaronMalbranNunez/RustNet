pub mod adblock;
pub mod browser_import;
pub mod downloads;
pub mod oauth;
pub mod power_tools;
pub mod region;
pub mod webview_tabs;

use adblock::AdblockState;
use browser_import::ImportOptions;
use downloads::DownloadsState;
use power_tools::PowerToolsState;
use region::RegionState;
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::webview::WebviewBuilder;
use tauri::window::WindowBuilder;
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, WebviewUrl, WindowEvent};
use webview_tabs::{
    audit_script, configure_split_view, eval_with_result, layout_webviews, open_or_navigate_tab,
    overflow_script, reader_mode_script, TabsState,
};

#[tauri::command]
async fn open_url(
    app: AppHandle,
    tab_id: String,
    url: String,
    is_private: bool,
    profile_id: Option<String>,
) -> Result<(), String> {
    open_or_navigate_tab(&app, tab_id, url, is_private, profile_id).await
}

#[tauri::command]
fn sync_tab(app: AppHandle, tab_id: String, visible: bool, pause_media: bool) {
    let tabs_state = app.state::<Arc<TabsState>>();
    if pause_media {
        let lbl = TabsState::label_for(&tab_id);
        if let Some(wv) = app.get_webview(&lbl) {
            let _ = wv.eval("document.querySelectorAll('video,audio').forEach(m=>{try{m.pause();}catch{}});");
        }
    }
    if let Ok(mut active) = tabs_state.active_tab_id.write() {
        *active = Some(tab_id);
    }
    if let Ok(mut vis) = tabs_state.visible.write() {
        *vis = visible;
    }
    layout_webviews(&app);
}

#[tauri::command]
fn set_overlay_open(app: AppHandle, open: bool) {
    let tabs_state = app.state::<Arc<TabsState>>();
    if let Ok(mut o) = tabs_state.overlay_open.write() {
        *o = open;
    }
    layout_webviews(&app);
}

#[tauri::command]
fn set_chrome_height(app: AppHandle, px: f64) {
    let tabs_state = app.state::<Arc<TabsState>>();
    if let Ok(mut h) = tabs_state.chrome_height.write() {
        *h = px.clamp(48.0, 180.0);
    }
    layout_webviews(&app);
}

#[tauri::command]
fn close_tab(app: AppHandle, tab_id: String) {
    let tabs_state = app.state::<Arc<TabsState>>();
    let lbl = TabsState::label_for(&tab_id);
    let was_private = tabs_state
        .tabs
        .write()
        .ok()
        .and_then(|mut m| m.remove(&tab_id))
        .map(|t| t.is_private)
        .unwrap_or(false);
    if let Some(wv) = app.get_webview(&lbl) {
        if was_private {
            let _ = wv.clear_all_browsing_data();
        }
        let _ = wv.close();
    }
    layout_webviews(&app);
}

#[tauri::command]
fn go_back(app: AppHandle, tab_id: String) {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let _ = wv.eval("history.back();");
    }
}

#[tauri::command]
fn go_forward(app: AppHandle, tab_id: String) {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let _ = wv.eval("history.forward();");
    }
}

#[tauri::command]
fn reload_tab(app: AppHandle, tab_id: String) {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let _ = wv.reload();
    }
}

#[tauri::command]
fn set_shields(app: AppHandle, tab_id: String, enabled: bool) {
    let tabs_state = app.state::<Arc<TabsState>>();
    if let Ok(mut m) = tabs_state.tabs.write() {
        if let Some(meta) = m.get_mut(&tab_id) {
            meta.shields_enabled = enabled;
        }
    }
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let js = format!(
            "window.__rustnetShieldsEnabled={};if(!{}){{const s=document.getElementById('rustnet-ad-css');if(s)s.remove();}}else if(window.__rustnetAdCssText){{let s=document.getElementById('rustnet-ad-css');if(!s){{s=document.createElement('style');s.id='rustnet-ad-css';(document.head||document.documentElement).appendChild(s);}}s.textContent=window.__rustnetAdCssText;}}",
            enabled, enabled
        );
        let _ = wv.eval(&js);
    }
}

#[tauri::command]
fn set_site_safety(app: AppHandle, enabled: bool) {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut g) = pt.site_safety_enabled.write() {
        *g = enabled;
    };
}

#[tauri::command]
fn set_turbo_downloads(app: AppHandle, enabled: bool) {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut g) = pt.turbo_downloads_enabled.write() {
        *g = enabled;
    };
}

#[tauri::command]
fn set_lang(app: AppHandle, lang: String) {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut g) = pt.lang.write() {
        *g = lang;
    };
}

#[tauri::command]
fn window_minimize(app: AppHandle) {
    if let Some(w) = app.get_window("main") {
        let _ = w.minimize();
    }
}

#[tauri::command]
fn window_maximize(app: AppHandle) {
    if let Some(w) = app.get_window("main") {
        if w.is_maximized().unwrap_or(false) {
            let _ = w.unmaximize();
        } else {
            let _ = w.maximize();
        }
    }
}

#[tauri::command]
fn window_close(app: AppHandle) {
    if let Some(w) = app.get_window("main") {
        let _ = w.close();
    }
}

#[tauri::command]
fn start_dragging(app: AppHandle) {
    if let Some(w) = app.get_window("main") {
        let _ = w.start_dragging();
    }
}

#[tauri::command]
fn get_drm_status() -> Value {
    json!({
        "hasWidevine": true,
        "ready": true,
        "statusText": "WebView2 nativo (Edge Widevine DRM integrado)",
        "isEcs": false,
        "vmpSignedByBuild": true,
        "vmpSigPresent": true,
        "sigFiles": [],
    })
}

#[tauri::command]
fn set_tab_muted(app: AppHandle, tab_id: String, muted: bool) -> Value {
    let tabs_state = app.state::<Arc<TabsState>>();
    if let Ok(mut m) = tabs_state.tabs.write() {
        if let Some(meta) = m.get_mut(&tab_id) {
            meta.muted = muted;
        }
    }
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let js = format!("document.querySelectorAll('video,audio').forEach(m=>{{try{{m.muted={};}}catch{{}}}});", muted);
        let _ = wv.eval(&js);
    }
    let _ = app.emit("rustnet:tab-updated", json!({ "tabId": tab_id, "muted": muted }));
    json!({ "ok": true, "muted": muted })
}

#[tauri::command]
async fn toggle_pip(app: AppHandle, tab_id: String) -> Value {
    let js = r#"(() => {
      if (document.pictureInPictureElement) {
        document.exitPictureInPicture().catch(() => {});
        return { ok: true, active: false };
      }
      const v = document.querySelector('video');
      if (!v) return { ok: false, error: 'No hay ningún video en esta pestaña' };
      try { v.requestPictureInPicture(); return { ok: true, active: true }; }
      catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    })()"#;
    eval_with_result(&app, &tab_id, js, 3500).await
}

#[tauri::command]
fn suspend_tab(app: AppHandle, tab_id: String) -> Value {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let _ = wv.close();
    }
    let tabs_state = app.state::<Arc<TabsState>>();
    if let Ok(mut m) = tabs_state.tabs.write() {
        m.remove(&tab_id);
    }
    layout_webviews(&app);
    json!({ "ok": true })
}

#[tauri::command]
fn export_pdf(app: AppHandle, tab_id: String) -> Value {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let _ = wv.eval("window.print();");
        return json!({ "ok": true });
    }
    json!({ "ok": false, "error": "Pestaña no disponible" })
}

#[tauri::command]
fn capture_screenshot() -> Value {
    json!({
        "ok": false,
        "error": "Usa Win+Shift+S o imprimir como PDF en Tauri v2 WebView2."
    })
}

#[tauri::command]
async fn set_split_view(
    app: AppHandle,
    enabled: bool,
    url: Option<String>,
    ratio: Option<f64>,
) -> Value {
    configure_split_view(&app, enabled, url, ratio).await
}

#[tauri::command]
fn get_network_log(app: AppHandle, tab_id: Option<String>) -> Vec<Value> {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(map) = pt.network_logs.read() {
        if let Some(tid) = tab_id {
            return map.get(&tid).cloned().unwrap_or_default();
        }
        return map.values().flat_map(|v| v.clone()).collect();
    }
    vec![]
}

#[tauri::command]
fn clear_network_log(app: AppHandle, tab_id: Option<String>) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut map) = pt.network_logs.write() {
        if let Some(tid) = tab_id {
            map.remove(&tid);
        } else {
            map.clear();
        }
    }
    json!({ "ok": true })
}

#[tauri::command]
fn get_block_log(app: AppHandle) -> Vec<Value> {
    let pt = app.state::<Arc<PowerToolsState>>();
    pt.block_log.read().map(|g| g.clone()).unwrap_or_default()
}

#[tauri::command]
fn clear_block_log(app: AppHandle) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut g) = pt.block_log.write() {
        g.clear();
    }
    json!({ "ok": true })
}

#[tauri::command]
fn get_power_config(app: AppHandle) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    serde_json::to_value(pt.snapshot()).unwrap_or_else(|_| json!({}))
}

#[tauri::command]
fn save_custom_rules(app: AppHandle, rules: Vec<Value>) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut cfg) = pt.config.write() {
        cfg.custom_rules = rules;
    }
    pt.save();
    json!({ "ok": true })
}

#[tauri::command]
fn save_user_scripts(app: AppHandle, scripts: Vec<Value>) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut cfg) = pt.config.write() {
        cfg.user_scripts = scripts;
    }
    pt.save();
    json!({ "ok": true })
}

#[tauri::command]
fn save_site_overrides(app: AppHandle, overrides: Vec<Value>) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut cfg) = pt.config.write() {
        cfg.site_overrides = overrides;
    }
    pt.save();
    json!({ "ok": true })
}

#[tauri::command]
fn save_doh(app: AppHandle, cfg: Value) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut c) = pt.config.write() {
        c.doh = cfg.clone();
    }
    pt.save();
    let mode = cfg.get("provider").and_then(|v| v.as_str()).unwrap_or("default");
    json!({ "ok": true, "mode": mode })
}

#[tauri::command]
async fn get_site_storage(app: AppHandle, tab_id: String) -> Value {
    let js = r#"(() => {
      const cookies = (document.cookie || '').split(';').filter(Boolean).map(c => {
        const idx = c.indexOf('=');
        const name = (idx >= 0 ? c.slice(0, idx) : c).trim();
        const value = idx >= 0 ? c.slice(idx + 1).trim() : '';
        return { name, value, domain: location.hostname, path: '/', secure: location.protocol === 'https:', httpOnly: false };
      });
      const ls = [];
      for (let i = 0; i < Math.min(localStorage.length, 80); i++) {
        const k = localStorage.key(i);
        ls.push({ key: k, value: String(localStorage.getItem(k) || '').slice(0, 200) });
      }
      const ss = [];
      for (let i = 0; i < Math.min(sessionStorage.length, 80); i++) {
        const k = sessionStorage.key(i);
        ss.push({ key: k, value: String(sessionStorage.getItem(k) || '').slice(0, 200) });
      }
      return { ok: true, origin: location.origin, cookies, localStorage: ls, sessionStorage: ss };
    })()"#;
    eval_with_result(&app, &tab_id, js, 3500).await
}

#[tauri::command]
fn delete_cookie(app: AppHandle, tab_id: String, name: String) -> Value {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let n_json = serde_json::to_string(&name).unwrap_or_else(|_| "\"\"".to_string());
        let js = format!("document.cookie = {} + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';", n_json);
        let _ = wv.eval(&js);
        return json!({ "ok": true });
    }
    json!({ "ok": false, "error": "Pestaña no disponible" })
}

#[tauri::command]
fn set_local_storage(app: AppHandle, tab_id: String, store: String, key: String, value: String) -> Value {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let obj = if store == "session" { "sessionStorage" } else { "localStorage" };
        let k = serde_json::to_string(&key).unwrap_or_else(|_| "\"\"".to_string());
        let v = serde_json::to_string(&value).unwrap_or_else(|_| "\"\"".to_string());
        let _ = wv.eval(&format!("try{{{}.setItem({},{});}}catch{{}}", obj, k, v));
        return json!({ "ok": true });
    }
    json!({ "ok": false, "error": "Pestaña no disponible" })
}

#[tauri::command]
fn delete_local_storage(app: AppHandle, tab_id: String, store: String, key: String) -> Value {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let obj = if store == "session" { "sessionStorage" } else { "localStorage" };
        let k = serde_json::to_string(&key).unwrap_or_else(|_| "\"\"".to_string());
        let _ = wv.eval(&format!("try{{{}.removeItem({});}}catch{{}}", obj, k));
        return json!({ "ok": true });
    }
    json!({ "ok": false, "error": "Pestaña no disponible" })
}

#[tauri::command]
fn clear_site_data(app: AppHandle, tab_id: String, url: Option<String>) -> Value {
    let lbl = TabsState::label_for(&tab_id);
    if let Some(wv) = app.get_webview(&lbl) {
        let _ = wv.eval("try{localStorage.clear();sessionStorage.clear();}catch{}");
        let _ = wv.clear_all_browsing_data();
        return json!({ "ok": true, "origin": url.unwrap_or_default() });
    }
    json!({ "ok": false, "error": "Pestaña no disponible" })
}

#[tauri::command]
fn get_unpacked_extensions(app: AppHandle) -> Vec<Value> {
    let pt = app.state::<Arc<PowerToolsState>>();
    pt.snapshot().unpacked_extensions
}

#[tauri::command]
async fn pick_unpacked_extension(app: AppHandle) -> Value {
    let folder = tokio::task::spawn_blocking(|| rfd::FileDialog::new().pick_folder())
        .await
        .ok()
        .flatten();
    let dir = match folder {
        Some(d) => d,
        None => return json!({ "ok": false, "canceled": true }),
    };
    let manifest_path = dir.join("manifest.json");
    let manifest: Value = std::fs::read_to_string(&manifest_path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_else(|| json!({}));
    let name = manifest
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or("Extensión local")
        .to_string();
    let version = manifest
        .get("version")
        .and_then(|v| v.as_str())
        .unwrap_or("1.0")
        .to_string();
    let id = format!(
        "ext-{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(1)
    );
    let ext = json!({
        "id": id,
        "name": name,
        "version": version,
        "path": dir.to_string_lossy().to_string(),
    });
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut cfg) = pt.config.write() {
        cfg.unpacked_extensions.push(ext.clone());
    }
    pt.save();
    json!({ "ok": true, "extension": ext })
}

#[tauri::command]
fn remove_unpacked_extension(app: AppHandle, id: String) -> Value {
    let pt = app.state::<Arc<PowerToolsState>>();
    if let Ok(mut cfg) = pt.config.write() {
        cfg.unpacked_extensions
            .retain(|v| v.get("id").and_then(|x| x.as_str()) != Some(id.as_str()));
    }
    pt.save();
    json!({ "ok": true })
}

#[tauri::command]
fn set_proxy(app: AppHandle, enabled: bool, protocol: String, host: String, port: u16) -> Value {
    let tabs_state = app.state::<Arc<TabsState>>();
    if !enabled {
        if let Ok(mut p) = tabs_state.proxy_url.write() {
            *p = None;
        }
        return json!({ "ok": true, "active": false });
    }
    let clean_host = host.trim();
    if clean_host.is_empty() || port == 0 {
        return json!({ "ok": false, "active": false, "error": "Host o puerto inválido" });
    }
    let proto = match protocol.as_str() {
        "http" | "https" | "socks5" => protocol.as_str(),
        _ => "socks5",
    };
    let rule = format!("{}://{}:{}", proto, clean_host, port);
    if let Ok(mut p) = tabs_state.proxy_url.write() {
        *p = Some(rule.clone());
    }
    json!({ "ok": true, "active": true, "rule": rule })
}

#[tauri::command]
async fn test_proxy(host: String, port: u16) -> Value {
    match tokio::task::spawn_blocking(move || power_tools::test_proxy_tcp(&host, port)).await {
        Ok(Ok(ms)) => json!({ "ok": true, "latencyMs": ms }),
        Ok(Err(e)) => json!({ "ok": false, "error": e }),
        Err(e) => json!({ "ok": false, "error": e.to_string() }),
    }
}

#[tauri::command]
async fn toggle_reader_mode(
    app: AppHandle,
    tab_id: String,
    is_dark: bool,
    exit_label: String,
    no_content_label: String,
) -> Value {
    let js = reader_mode_script(is_dark, &exit_label, &no_content_label);
    eval_with_result(&app, &tab_id, &js, 4000).await
}

#[tauri::command]
async fn run_audit(app: AppHandle, tab_id: String) -> Value {
    let report = eval_with_result(&app, &tab_id, audit_script(), 8000).await;
    if report.get("ok").and_then(|v| v.as_bool()) == Some(false) {
        return report;
    }
    json!({ "ok": true, "report": report })
}

#[tauri::command]
async fn set_viewport_width(app: AppHandle, tab_id: String, width: String) -> Value {
    let tabs_state = app.state::<Arc<TabsState>>();
    let parsed_w = match width.as_str() {
        "375" | "768" | "1280" => width.parse::<f64>().ok(),
        _ => None,
    };
    if let Ok(mut vw) = tabs_state.viewport_width.write() {
        *vw = parsed_w;
    }
    layout_webviews(&app);
    tokio::time::sleep(std::time::Duration::from_millis(160)).await;
    let mut ov = eval_with_result(&app, &tab_id, overflow_script(), 4000).await;
    if let Some(obj) = ov.as_object_mut() {
        obj.insert("ok".to_string(), json!(true));
        if let Some(w) = parsed_w {
            obj.insert("width".to_string(), json!(w as u64));
        } else {
            obj.insert("width".to_string(), json!("auto"));
        }
    }
    ov
}

#[tauri::command]
async fn download_media(
    app: AppHandle,
    _tab_id: String,
    url: String,
    filename: Option<String>,
) -> Value {
    let dl_state = app.state::<Arc<DownloadsState>>().inner().clone();
    let pt = app.state::<Arc<PowerToolsState>>();
    let turbo = pt.turbo_downloads_enabled.read().map(|g| *g).unwrap_or(true);
    downloads::start_http_download(app, dl_state, url, filename, turbo).await
}

#[tauri::command]
async fn turbo_download(app: AppHandle, url: String, filename: Option<String>) -> Value {
    let dl_state = app.state::<Arc<DownloadsState>>().inner().clone();
    downloads::start_http_download(app, dl_state, url, filename, true).await
}

#[tauri::command]
async fn download_with_ytdlp(
    app: AppHandle,
    url: String,
    title: Option<String>,
    quality: Option<String>,
) -> Value {
    let dl_state = app.state::<Arc<DownloadsState>>().inner().clone();
    downloads::download_with_ytdlp(app, dl_state, url, title, quality).await
}

#[tauri::command]
fn download_action(app: AppHandle, id: String, action: String) {
    let dl_state = app.state::<Arc<DownloadsState>>();
    dl_state.set_action(&id, &action);
}

#[tauri::command]
fn open_download_file(app: AppHandle, id: String, filename: Option<String>) -> Value {
    let dl_state = app.state::<Arc<DownloadsState>>();
    match dl_state.resolve_path(&id, filename.as_deref()) {
        Some(path) => match downloads::open_path_in_os(&path, false) {
            Ok(_) => json!({ "ok": true }),
            Err(e) => json!({ "ok": false, "error": e }),
        },
        None => json!({ "ok": false, "error": "Archivo no encontrado" }),
    }
}

#[tauri::command]
fn show_download_in_folder(app: AppHandle, id: String, filename: Option<String>) -> Value {
    let dl_state = app.state::<Arc<DownloadsState>>();
    if let Some(path) = dl_state.resolve_path(&id, filename.as_deref()) {
        if downloads::open_path_in_os(&path, true).is_ok() {
            return json!({ "ok": true, "mode": "file" });
        }
    }
    match downloads::open_path_in_os(&downloads::downloads_dir(), false) {
        Ok(_) => json!({ "ok": true, "mode": "folder" }),
        Err(e) => json!({ "ok": false, "error": e }),
    }
}

#[tauri::command]
fn open_downloads_folder() -> Value {
    match downloads::open_path_in_os(&downloads::downloads_dir(), false) {
        Ok(_) => json!({ "ok": true }),
        Err(e) => json!({ "ok": false, "error": e }),
    }
}

#[tauri::command]
async fn detect_browsers() -> Value {
    let list = tokio::task::spawn_blocking(browser_import::detect_browsers)
        .await
        .unwrap_or_default();
    serde_json::to_value(list).unwrap_or_else(|_| json!([]))
}

#[tauri::command]
async fn import_browser_data(options: ImportOptions) -> Value {
    tokio::task::spawn_blocking(move || browser_import::import_browser_data(options))
        .await
        .unwrap_or_else(|e| json!({ "ok": false, "error": e.to_string() }))
}

#[tauri::command]
fn get_network_region(app: AppHandle) -> Value {
    let reg = app.state::<Arc<RegionState>>();
    serde_json::to_value(reg.snapshot()).unwrap_or_else(|_| json!({}))
}

#[tauri::command]
async fn refresh_network_region(app: AppHandle) -> Value {
    let proxy = app.state::<Arc<TabsState>>().current_proxy();
    let detected = region::detect_region_by_ip(proxy).await;
    let reg = app.state::<Arc<RegionState>>();
    let applied = reg.apply_detected(detected);
    let val = serde_json::to_value(&applied).unwrap_or_else(|_| json!({}));
    let _ = app.emit("rustnet:region-updated", val.clone());
    val
}

#[tauri::command]
async fn set_network_region_override(app: AppHandle, mode: String) -> Value {
    let reg = app.state::<Arc<RegionState>>();
    let next = if mode.trim().is_empty() || mode.eq_ignore_ascii_case("auto") {
        let _ = reg.set_manual_mode("auto");
        let proxy = app.state::<Arc<TabsState>>().current_proxy();
        let detected = region::detect_region_by_ip(proxy).await;
        reg.apply_detected(detected)
    } else {
        reg.set_manual_mode(&mode)
    };
    let val = serde_json::to_value(&next).unwrap_or_else(|_| json!({}));
    let _ = app.emit("rustnet:region-updated", val.clone());
    val
}

#[tauri::command]
fn clear_google_lang_cookies(app: AppHandle) -> Value {
    let tabs_state = app.state::<Arc<TabsState>>();
    let labels: Vec<String> = tabs_state
        .tabs
        .read()
        .map(|m| m.values().map(|t| t.label.clone()).collect())
        .unwrap_or_default();
    let reg = app.state::<Arc<RegionState>>().snapshot();
    for lbl in labels {
        if let Some(wv) = app.get_webview(&lbl) {
            if let Ok(u) = wv.url() {
                let h = u.host_str().unwrap_or("").to_lowercase();
                if h.contains("google.") || h.contains("gmail.") {
                    let _ = wv.eval("document.cookie.split(';').forEach(c=>{const n=c.split('=')[0].trim();if(/^(PREF|NID|SOCS|__Secure-)/.test(n)){document.cookie=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=.google.com';document.cookie=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';}});");
                    if let Some(rewritten) = region::normalize_google_url(&u.to_string(), &reg, true) {
                        if let Ok(ru) = url::Url::parse(&rewritten) {
                            let _ = wv.navigate(ru);
                        }
                    } else {
                        let _ = wv.reload();
                    }
                }
            }
        }
    }
    json!({ "ok": true })
}

#[tauri::command]
fn get_bootstrap_prefs() -> Value {
    let data_dir = dirs::data_local_dir()
        .or_else(dirs::config_dir)
        .unwrap_or_else(|| std::path::PathBuf::from("."))
        .join("dev.rustnet.browser");
    let file_path = data_dir.join("rustnet-bootstrap.json");
    match std::fs::read_to_string(&file_path) {
        Ok(raw) => serde_json::from_str::<Value>(&raw).unwrap_or(Value::Null),
        Err(_) => Value::Null,
    }
}

#[tauri::command]
async fn google_oauth_desktop(firebase_config: Value) -> Value {
    oauth::run_google_oauth_loopback(firebase_config).await
}

#[tauri::command]
async fn autofill_credentials(
    app: AppHandle,
    tab_id: String,
    username: String,
    password: String,
) -> Value {
    let u_json = serde_json::to_string(&username).unwrap_or_else(|_| "\"\"".to_string());
    let p_json = serde_json::to_string(&password).unwrap_or_else(|_| "\"\"".to_string());
    let js = format!(
        r#"(() => {{
  const uVal = {u_json};
  const pVal = {p_json};
  const isVisible = (el) => {{
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const st = el.ownerDocument.defaultView.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
  }};
  const collectInputs = (root, out, depth) => {{
    if (!root || depth > 4) return;
    try {{
      root.querySelectorAll('input').forEach((el) => out.push(el));
      root.querySelectorAll('*').forEach((el) => {{
        if (el.shadowRoot) collectInputs(el.shadowRoot, out, depth + 1);
      }});
      root.querySelectorAll('iframe').forEach((fr) => {{
        try {{
          if (fr.contentDocument) collectInputs(fr.contentDocument, out, depth + 1);
        }} catch {{}}
      }});
    }} catch {{}}
  }};
  const setNativeValue = (el, val) => {{
    try {{
      const win = el.ownerDocument.defaultView || window;
      el.focus();
      const prev = el.value;
      const proto = win.HTMLInputElement && win.HTMLInputElement.prototype;
      const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
      if (desc && desc.set) desc.set.call(el, val);
      else el.value = val;
      if (el._valueTracker) el._valueTracker.setValue(prev);
      el.dispatchEvent(new Event('input', {{ bubbles: true }}));
      el.dispatchEvent(new Event('change', {{ bubbles: true }}));
      el.dispatchEvent(new KeyboardEvent('keyup', {{ bubbles: true, key: 'Enter' }}));
      el.dispatchEvent(new Event('blur', {{ bubbles: true }}));
      return true;
    }} catch {{ return false; }}
  }};
  const isUserCandidate = (el) => {{
    if (!el || el.disabled || el.readOnly) return false;
    const t = (el.type || 'text').toLowerCase();
    if (!['text', 'email', 'tel'].includes(t)) return false;
    const sig = [
      el.getAttribute('autocomplete') || '',
      el.name || '',
      el.id || '',
      el.placeholder || '',
      el.getAttribute('aria-label') || '',
    ].join(' ').toLowerCase();
    if (/(search|buscar|filter|filtro|coupon|cup[oó]n|code|c[oó]digo|otp|2fa)/.test(sig)) return false;
    return t === 'email' || /(user|email|mail|correo|login|account|cuenta|identifier|nick|alias|usuario)/.test(sig) || t === 'text';
  }};
  const all = [];
  collectInputs(document, all, 0);
  const visible = all.filter(isVisible);
  const passEl = visible.find((el) => (el.type || '').toLowerCase() === 'password') || null;
  let filledPass = false;
  let filledUser = false;
  if (passEl && pVal) {{
    filledPass = setNativeValue(passEl, pVal);
  }}
  const candidates = visible.filter((el) => el !== passEl && isUserCandidate(el));
  let userEl = null;
  if (passEl) {{
    const form = passEl.closest('form');
    const inForm = form ? candidates.filter((c) => form.contains(c)) : [];
    const pool = inForm.length > 0 ? inForm : candidates;
    userEl = pool.find((c) => (c.getAttribute('autocomplete') || '').toLowerCase().includes('username') || (c.type || '').toLowerCase() === 'email')
      || pool.find((c) => {{
        try {{ return (c.compareDocumentPosition(passEl) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0; }} catch {{ return false; }}
      }})
      || pool[0]
      || null;
  }} else {{
    userEl = candidates.find((c) => {{
      const s = ((c.getAttribute('autocomplete') || '') + ' ' + (c.name || '') + ' ' + (c.placeholder || '')).toLowerCase();
      return /(email|mail|correo|user|usuario|login|identifier)/.test(s);
    }}) || candidates[0] || null;
  }}
  if (userEl && uVal && uVal !== '(sin usuario)') {{
    filledUser = setNativeValue(userEl, uVal);
  }}
  return {{ ok: filledUser || filledPass, filledUser, filledPass }};
}})()"#
    );
    eval_with_result(&app, &tab_id, &js, 3500).await
}

#[tauri::command]
async fn inject_autofill_suggestions(
    app: AppHandle,
    tab_id: String,
    entries: Vec<Value>,
) -> Value {
    let label = TabsState::label_for(&tab_id);
    let wv = match app.get_webview(&label) {
        Some(w) => w,
        None => return json!({ "ok": false }),
    };

    let entries_json = serde_json::to_string(&entries.into_iter().take(8).collect::<Vec<_>>())
        .unwrap_or_else(|_| "[]".to_string());

    let js = format!(
        r#"(() => {{
  const host = (location.hostname || '').toLowerCase();
  const isGoogleSearch = host === 'google.com' || /^www\.google\.[a-z.]+$/.test(host) || host === 'recaptcha.net' || host.endsWith('.recaptcha.net') || host === 'gstatic.com' || host.endsWith('.gstatic.com');
  if (isGoogleSearch) return;
  const BAR_ID = 'rustnet-autofill-bar';
  const list = {entries_json};
  window.__rnAutofillEntries = Array.isArray(list) ? list : [];
  window.__rnAutofillHost = host;
  const oldBar = document.getElementById(BAR_ID);
  if (!window.__rnAutofillEntries.length) {{
    if (oldBar) oldBar.remove();
    return;
  }}
  const isVisible = (el) => {{
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const st = window.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
  }};
  const collectInputs = (root, out, depth) => {{
    if (!root || depth > 4) return;
    try {{
      root.querySelectorAll('input').forEach((el) => out.push(el));
      root.querySelectorAll('*').forEach((el) => {{
        if (el.shadowRoot) collectInputs(el.shadowRoot, out, depth + 1);
      }});
    }} catch {{}}
  }};
  const setNativeValue = (el, val) => {{
    try {{
      el.focus();
      const prev = el.value;
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      if (desc && desc.set) desc.set.call(el, val);
      else el.value = val;
      if (el._valueTracker) el._valueTracker.setValue(prev);
      el.dispatchEvent(new Event('input', {{ bubbles: true }}));
      el.dispatchEvent(new Event('change', {{ bubbles: true }}));
      el.dispatchEvent(new KeyboardEvent('keyup', {{ bubbles: true, key: 'a' }}));
      el.dispatchEvent(new Event('blur', {{ bubbles: true }}));
      return true;
    }} catch {{ return false; }}
  }};
  const fillWith = (entry) => {{
    const all = [];
    collectInputs(document, all, 0);
    const vis = all.filter(isVisible);
    const passEl = vis.find((el) => (el.type || '').toLowerCase() === 'password') || null;
    if (passEl && entry.secret) setNativeValue(passEl, String(entry.secret));
    const userCands = vis.filter((el) => {{
      if (el === passEl || el.disabled || el.readOnly) return false;
      const t = (el.type || 'text').toLowerCase();
      if (!['text', 'email', 'tel'].includes(t)) return false;
      const sig = ((el.name || '') + ' ' + (el.id || '') + ' ' + (el.placeholder || '') + ' ' + (el.getAttribute('autocomplete') || '')).toLowerCase();
      return !/(search|buscar|filter|filtro|otp|2fa|c[oó]digo|code)/.test(sig);
    }});
    let userEl = null;
    if (passEl) {{
      const form = passEl.closest('form');
      const pool = form ? userCands.filter((c) => form.contains(c)) : userCands;
      const searchPool = pool.length ? pool : userCands;
      userEl = searchPool.find((c) => (c.type || '').toLowerCase() === 'email' || (c.getAttribute('autocomplete') || '').toLowerCase().includes('username'))
        || searchPool.find((c) => {{ try {{ return (c.compareDocumentPosition(passEl) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0; }} catch {{ return false; }} }})
        || searchPool[0] || null;
    }} else {{
      userEl = userCands[0] || null;
    }}
    if (userEl && entry.username && entry.username !== '(sin usuario)') {{
      setNativeValue(userEl, String(entry.username));
    }}
    const bar = document.getElementById(BAR_ID);
    if (bar) bar.remove();
  }};
  const renderBar = () => {{
    if (window.__rnAutofillHost !== (location.hostname || '').toLowerCase()) {{
      const b = document.getElementById(BAR_ID);
      if (b) b.remove();
      return;
    }}
    const items = window.__rnAutofillEntries || [];
    if (!items.length || window.__rnAutofillDismissedFor === location.href) return;
    const all = [];
    collectInputs(document, all, 0);
    const hasPass = all.some((el) => (el.type || '').toLowerCase() === 'password' && isVisible(el));
    if (!hasPass) {{
      const b = document.getElementById(BAR_ID);
      if (b) b.remove();
      return;
    }}
    if (document.getElementById(BAR_ID)) return;
    const bar = document.createElement('div');
    bar.id = BAR_ID;
    bar.style.cssText = 'position:fixed;top:14px;right:14px;z-index:2147483647;max-width:300px;background:#111827;color:#f8fafc;border:1px solid #334155;border-radius:12px;padding:10px 12px;box-shadow:0 16px 40px rgba(0,0,0,0.45);font-family:system-ui,-apple-system,sans-serif;font-size:12.5px;';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;';
    const title = document.createElement('span');
    title.textContent = 'Claves guardadas · RustNet';
    title.style.cssText = 'font-weight:700;font-size:12px;color:#38bdf8;';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.style.cssText = 'background:transparent;border:0;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 2px;';
    closeBtn.onclick = () => {{ window.__rnAutofillDismissedFor = location.href; bar.remove(); }};
    head.appendChild(title);
    head.appendChild(closeBtn);
    bar.appendChild(head);
    items.slice(0, 4).forEach((entry) => {{
      const row = document.createElement('button');
      row.type = 'button';
      row.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;background:#1e293b;border:1px solid #334155;border-radius:8px;padding:7px 9px;margin-top:5px;color:#f8fafc;cursor:pointer;';
      const meta = document.createElement('div');
      meta.style.cssText = 'min-width:0;flex:1;';
      const u = document.createElement('div');
      u.textContent = String(entry.username || '(sin usuario)');
      u.style.cssText = 'font-weight:600;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      const d = document.createElement('div');
      d.textContent = String(entry.domain || host);
      d.style.cssText = 'font-size:10.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      meta.appendChild(u);
      meta.appendChild(d);
      const act = document.createElement('span');
      act.textContent = 'Rellenar';
      act.style.cssText = 'font-size:11px;font-weight:700;color:#0f172a;background:#38bdf8;border-radius:6px;padding:3px 8px;flex-shrink:0;';
      row.appendChild(meta);
      row.appendChild(act);
      row.onclick = () => fillWith(entry);
      bar.appendChild(row);
    }});
    document.documentElement.appendChild(bar);
  }};
  if (!window.__rnAutofillWatcherStarted) {{
    window.__rnAutofillWatcherStarted = true;
    const obs = new MutationObserver(() => {{
      if (window.__rnAutofillTimer) return;
      window.__rnAutofillTimer = setTimeout(() => {{ window.__rnAutofillTimer = 0; renderBar(); }}, 250);
    }});
    if (document.documentElement) obs.observe(document.documentElement, {{ childList: true, subtree: true }});
    document.addEventListener('focusin', () => setTimeout(renderBar, 120), true);
  }}
  renderBar();
}})()"#
    );
    let _ = wv.eval(&js);
    json!({ "ok": true })
}

pub fn run() {
    let data_dir = dirs::data_local_dir()
        .or_else(dirs::config_dir)
        .unwrap_or_else(|| std::path::PathBuf::from("."))
        .join("dev.rustnet.browser");
    let _ = std::fs::create_dir_all(&data_dir);

    let tabs_state = Arc::new(TabsState::new(data_dir.clone()));
    let adblock_state = Arc::new(AdblockState::new(data_dir.clone()));
    let power_state = Arc::new(PowerToolsState::load(data_dir.clone()));
    let downloads_state = Arc::new(DownloadsState::new(data_dir.clone()));
    let region_state = Arc::new(RegionState::load(data_dir.join("rustnet-region.json")));

    tauri::Builder::default()
        .manage(tabs_state.clone())
        .manage(adblock_state.clone())
        .manage(power_state)
        .manage(downloads_state)
        .manage(region_state.clone())
        .invoke_handler(tauri::generate_handler![
            open_url,
            sync_tab,
            set_overlay_open,
            set_chrome_height,
            close_tab,
            go_back,
            go_forward,
            reload_tab,
            set_shields,
            set_site_safety,
            set_turbo_downloads,
            set_lang,
            window_minimize,
            window_maximize,
            window_close,
            start_dragging,
            get_drm_status,
            set_tab_muted,
            toggle_pip,
            suspend_tab,
            export_pdf,
            capture_screenshot,
            set_split_view,
            get_network_log,
            clear_network_log,
            get_block_log,
            clear_block_log,
            get_power_config,
            save_custom_rules,
            save_user_scripts,
            save_site_overrides,
            save_doh,
            get_site_storage,
            delete_cookie,
            set_local_storage,
            delete_local_storage,
            clear_site_data,
            get_unpacked_extensions,
            pick_unpacked_extension,
            remove_unpacked_extension,
            set_proxy,
            test_proxy,
            toggle_reader_mode,
            run_audit,
            set_viewport_width,
            download_media,
            turbo_download,
            download_with_ytdlp,
            download_action,
            open_download_file,
            show_download_in_folder,
            open_downloads_folder,
            detect_browsers,
            import_browser_data,
            get_network_region,
            refresh_network_region,
            set_network_region_override,
            clear_google_lang_cookies,
            get_bootstrap_prefs,
            google_oauth_desktop,
            autofill_credentials,
            inject_autofill_suggestions,
        ])
        .setup(move |app| {
            let main_win = WindowBuilder::new(app, "main")
                .title("RustNet Browser")
                .inner_size(1320.0, 860.0)
                .min_inner_size(900.0, 620.0)
                .decorations(false)
                .center()
                .build()?;

            let scale = main_win.scale_factor().unwrap_or(1.0);
            let phys = main_win.inner_size()?;
            let logical = phys.to_logical::<f64>(scale);

            let chrome_builder =
                WebviewBuilder::new("chrome", WebviewUrl::App("index.html".into())).auto_resize();
            main_win.add_child(
                chrome_builder,
                LogicalPosition::new(0.0, 0.0),
                LogicalSize::new(logical.width, logical.height),
            )?;

            let app_resize = app.handle().clone();
            main_win.on_window_event(move |ev| match ev {
                WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => {
                    layout_webviews(&app_resize);
                }
                _ => {}
            });

            // Background hosts blocklist sync (70k+ domains)
            let ab_bg = adblock_state.clone();
            tauri::async_runtime::spawn(async move {
                ab_bg.sync_remote_hosts().await;
            });

            // Background IP/country detection to keep Google/Gmail matched to user's network region
            let app_reg = app.handle().clone();
            let reg_bg = region_state.clone();
            let ts_bg = tabs_state.clone();
            tauri::async_runtime::spawn(async move {
                let detected = region::detect_region_by_ip(ts_bg.current_proxy()).await;
                let applied = reg_bg.apply_detected(detected);
                if let Ok(val) = serde_json::to_value(&applied) {
                    let _ = app_reg.emit("rustnet:region-updated", val);
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running RustNet Browser");
}
