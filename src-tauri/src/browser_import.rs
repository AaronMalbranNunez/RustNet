use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use chrono::{DateTime, Local, TimeZone};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileCounts {
    pub passwords: usize,
    pub history: usize,
    pub bookmarks: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedBrowserProfile {
    pub id: String,
    pub browser_id: String,
    pub browser_name: String,
    pub profile_folder: String,
    pub profile_name: String,
    pub kind: String, // "chromium" | "firefox"
    pub counts: ProfileCounts,
    #[serde(skip_serializing)]
    pub profile_dir: String,
    #[serde(skip_serializing)]
    pub user_data_dir: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportOptions {
    pub profile_id: String,
    pub passwords: bool,
    pub history: bool,
    pub bookmarks: bool,
}

struct BrowserDef {
    id: &'static str,
    name: &'static str,
    user_data_dir: PathBuf,
    single_profile: bool,
}

fn chromium_defs() -> Vec<BrowserDef> {
    let mut defs = Vec::new();
    #[cfg(target_os = "windows")]
    {
        let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_default();
        let roaming = std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_default();
        defs.push(BrowserDef {
            id: "chrome",
            name: "Google Chrome",
            user_data_dir: local.join("Google").join("Chrome").join("User Data"),
            single_profile: false,
        });
        defs.push(BrowserDef {
            id: "brave",
            name: "Brave Browser",
            user_data_dir: local.join("BraveSoftware").join("Brave-Browser").join("User Data"),
            single_profile: false,
        });
        defs.push(BrowserDef {
            id: "edge",
            name: "Microsoft Edge",
            user_data_dir: local.join("Microsoft").join("Edge").join("User Data"),
            single_profile: false,
        });
        defs.push(BrowserDef {
            id: "opera",
            name: "Opera",
            user_data_dir: roaming.join("Opera Software").join("Opera Stable"),
            single_profile: true,
        });
        defs.push(BrowserDef {
            id: "opera-gx",
            name: "Opera GX",
            user_data_dir: roaming.join("Opera Software").join("Opera GX Stable"),
            single_profile: true,
        });
        defs.push(BrowserDef {
            id: "vivaldi",
            name: "Vivaldi",
            user_data_dir: local.join("Vivaldi").join("User Data"),
            single_profile: false,
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Some(home) = dirs::home_dir() {
            #[cfg(target_os = "macos")]
            {
                let sup = home.join("Library").join("Application Support");
                defs.push(BrowserDef { id: "chrome", name: "Google Chrome", user_data_dir: sup.join("Google").join("Chrome"), single_profile: false });
                defs.push(BrowserDef { id: "brave", name: "Brave Browser", user_data_dir: sup.join("BraveSoftware").join("Brave-Browser"), single_profile: false });
                defs.push(BrowserDef { id: "edge", name: "Microsoft Edge", user_data_dir: sup.join("Microsoft Edge"), single_profile: false });
                defs.push(BrowserDef { id: "vivaldi", name: "Vivaldi", user_data_dir: sup.join("Vivaldi"), single_profile: false });
            }
            #[cfg(target_os = "linux")]
            {
                let cfg = home.join(".config");
                defs.push(BrowserDef { id: "chrome", name: "Google Chrome", user_data_dir: cfg.join("google-chrome"), single_profile: false });
                defs.push(BrowserDef { id: "chromium", name: "Chromium", user_data_dir: cfg.join("chromium"), single_profile: false });
                defs.push(BrowserDef { id: "brave", name: "Brave Browser", user_data_dir: cfg.join("BraveSoftware").join("Brave-Browser"), single_profile: false });
                defs.push(BrowserDef { id: "edge", name: "Microsoft Edge", user_data_dir: cfg.join("microsoft-edge"), single_profile: false });
                defs.push(BrowserDef { id: "vivaldi", name: "Vivaldi", user_data_dir: cfg.join("vivaldi"), single_profile: false });
            }
        }
    }
    defs
}

fn firefox_base_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        return std::env::var_os("APPDATA")
            .map(|p| PathBuf::from(p).join("Mozilla").join("Firefox"));
    }
    #[cfg(target_os = "macos")]
    {
        return dirs::home_dir()
            .map(|h| h.join("Library").join("Application Support").join("Firefox"));
    }
    #[cfg(target_os = "linux")]
    {
        return dirs::home_dir().map(|h| h.join(".mozilla").join("firefox"));
    }
}

fn read_json(path: &Path) -> Option<Value> {
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

fn with_sqlite_snapshot<T, F>(db_path: &Path, f: F) -> Option<T>
where
    F: FnOnce(&Connection) -> rusqlite::Result<T>,
{
    if !db_path.exists() {
        return None;
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp_dir = std::env::temp_dir().join(format!("rustnet-imp-{}", stamp));
    fs::create_dir_all(&tmp_dir).ok()?;
    let fname = db_path.file_name()?;
    let dest = tmp_dir.join(fname);

    let copy_ok = fs::copy(db_path, &dest).is_ok();
    if !copy_ok {
        let _ = fs::remove_dir_all(&tmp_dir);
        return None;
    }
    for suffix in ["-wal", "-shm"] {
        let sidecar = PathBuf::from(format!("{}{}", db_path.display(), suffix));
        if sidecar.exists() {
            let side_dest = PathBuf::from(format!("{}{}", dest.display(), suffix));
            let _ = fs::copy(sidecar, side_dest);
        }
    }

    let result = Connection::open(&dest).ok().and_then(|conn| f(&conn).ok());
    let _ = fs::remove_dir_all(&tmp_dir);
    result
}

fn count_bookmarks_json(path: &Path) -> usize {
    let data = match read_json(path) {
        Some(v) => v,
        None => return 0,
    };
    fn walk(node: &Value, count: &mut usize) {
        if node.get("type").and_then(|v| v.as_str()) == Some("url") && node.get("url").is_some() {
            *count += 1;
        }
        if let Some(children) = node.get("children").and_then(|v| v.as_array()) {
            for c in children {
                walk(c, count);
            }
        }
    }
    let mut total = 0;
    if let Some(roots) = data.get("roots").and_then(|v| v.as_object()) {
        for root in roots.values() {
            walk(root, &mut total);
        }
    }
    total
}

fn extract_bookmarks_json(path: &Path) -> Vec<Value> {
    let data = match read_json(path) {
        Some(v) => v,
        None => return vec![],
    };
    fn walk(node: &Value, folder: &str, out: &mut Vec<Value>) {
        if out.len() >= 400 {
            return;
        }
        if node.get("type").and_then(|v| v.as_str()) == Some("url") {
            if let Some(u) = node.get("url").and_then(|v| v.as_str()) {
                let ut = u.trim();
                if ut.starts_with("http://") || ut.starts_with("https://") {
                    let title = node
                        .get("name")
                        .and_then(|v| v.as_str())
                        .map(|s| s.trim())
                        .filter(|s| !s.is_empty())
                        .unwrap_or(ut);
                    out.push(json!({
                        "title": title,
                        "url": ut,
                        "folder": if folder.is_empty() { "Importados" } else { folder },
                        "icon": "star",
                    }));
                }
            }
        }
        if let Some(children) = node.get("children").and_then(|v| v.as_array()) {
            let next_folder = if node.get("type").and_then(|v| v.as_str()) == Some("folder") {
                node.get("name").and_then(|v| v.as_str()).unwrap_or(folder)
            } else {
                folder
            };
            for c in children {
                walk(c, next_folder, out);
            }
        }
    }
    let mut list = Vec::new();
    if let Some(roots) = data.get("roots").and_then(|v| v.as_object()) {
        for (name, root) in roots {
            let label = if name == "bookmark_bar" {
                "Barra de favoritos"
            } else {
                "Importados"
            };
            walk(root, label, &mut list);
        }
    }
    list
}

#[cfg(target_os = "windows")]
fn dpapi_unprotect(encrypted: &[u8]) -> Option<Vec<u8>> {
    use std::ptr;

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptUnprotectData(
            data_in: *const DataBlob,
            description: *mut *mut u16,
            optional_entropy: *const DataBlob,
            reserved: *mut core::ffi::c_void,
            prompt_struct: *mut core::ffi::c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(mem: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
    }

    if encrypted.is_empty() {
        return None;
    }

    let in_blob = DataBlob {
        cb_data: encrypted.len() as u32,
        pb_data: encrypted.as_ptr() as *mut u8,
    };
    let mut out_blob = DataBlob {
        cb_data: 0,
        pb_data: ptr::null_mut(),
    };

    let ok = unsafe {
        CryptUnprotectData(
            &in_blob,
            ptr::null_mut(),
            ptr::null(),
            ptr::null_mut(),
            ptr::null_mut(),
            0,
            &mut out_blob,
        )
    };

    if ok == 0 || out_blob.pb_data.is_null() {
        return None;
    }

    let decrypted = unsafe {
        std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
    };
    unsafe {
        LocalFree(out_blob.pb_data as *mut core::ffi::c_void);
    }
    Some(decrypted)
}

#[cfg(not(target_os = "windows"))]
fn dpapi_unprotect(_encrypted: &[u8]) -> Option<Vec<u8>> {
    None
}

fn get_chromium_master_key(user_data_dir: &Path) -> Option<Vec<u8>> {
    let local_state = read_json(&user_data_dir.join("Local State"))?;
    let b64 = local_state
        .get("os_crypt")
        .and_then(|v| v.get("encrypted_key"))
        .and_then(|v| v.as_str())?;
    let raw = B64.decode(b64).ok()?;
    if raw.len() > 5 && &raw[..5] == b"DPAPI" {
        return dpapi_unprotect(&raw[5..]);
    }
    None
}

enum DecryptResult {
    Ok(String),
    Empty,
    AppBound,
    Failed,
}

fn decrypt_chromium_password(blob: &[u8], master_key: Option<&[u8]>) -> DecryptResult {
    if blob.is_empty() {
        return DecryptResult::Empty;
    }
    if blob.len() >= 3 && &blob[..3] == b"v20" {
        // Chrome 127+ App-Bound Encryption requires Chrome's elevation service
        return DecryptResult::AppBound;
    }
    if blob.len() > 31 && (&blob[..3] == b"v10" || &blob[..3] == b"v11") {
        if let Some(key) = master_key {
            if key.len() == 32 {
                if let Ok(cipher) = Aes256Gcm::new_from_slice(key) {
                    let nonce = Nonce::from_slice(&blob[3..15]);
                    if let Ok(pt) = cipher.decrypt(nonce, &blob[15..]) {
                        if let Ok(s) = String::from_utf8(pt) {
                            return DecryptResult::Ok(s);
                        }
                    }
                }
            }
        }
        return DecryptResult::Failed;
    }
    if let Some(legacy) = dpapi_unprotect(blob) {
        if let Ok(s) = String::from_utf8(legacy) {
            return DecryptResult::Ok(s);
        }
    }
    DecryptResult::Failed
}

fn format_webkit_time(micros: i64) -> String {
    if micros <= 0 {
        return "00:00".to_string();
    }
    let epoch_diff_ms: i64 = 11_644_473_600_000;
    let unix_ms = (micros / 1000) - epoch_diff_ms;
    if unix_ms <= 0 {
        return "00:00".to_string();
    }
    if let Some(dt) = Local.timestamp_millis_opt(unix_ms).single() {
        let d: DateTime<Local> = dt;
        return d.format("%H:%M").to_string();
    }
    "00:00".to_string()
}

fn inspect_chromium_profile(
    def: &BrowserDef,
    folder: &str,
    display_name: &str,
    profile_dir: &Path,
) -> Option<DetectedBrowserProfile> {
    let bm_count = count_bookmarks_json(&profile_dir.join("Bookmarks"));
    let hist_count = with_sqlite_snapshot(&profile_dir.join("History"), |conn| {
        conn.query_row("SELECT COUNT(*) FROM urls", [], |r| r.get::<_, i64>(0))
    })
    .unwrap_or(0) as usize;
    let pw_count = with_sqlite_snapshot(&profile_dir.join("Login Data"), |conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM logins WHERE blacklisted_by_user = 0",
            [],
            |r| r.get::<_, i64>(0),
        )
    })
    .unwrap_or(0) as usize;

    if bm_count == 0 && hist_count == 0 && pw_count == 0 {
        return None;
    }

    Some(DetectedBrowserProfile {
        id: format!("{}:{}", def.id, folder),
        browser_id: def.id.to_string(),
        browser_name: def.name.to_string(),
        profile_folder: folder.to_string(),
        profile_name: display_name.to_string(),
        kind: "chromium".to_string(),
        counts: ProfileCounts {
            passwords: pw_count,
            history: hist_count,
            bookmarks: bm_count,
        },
        profile_dir: profile_dir.to_string_lossy().to_string(),
        user_data_dir: def.user_data_dir.to_string_lossy().to_string(),
    })
}

fn inspect_firefox_profiles() -> Vec<DetectedBrowserProfile> {
    let base = match firefox_base_dir() {
        Some(b) if b.exists() => b,
        _ => return vec![],
    };
    let mut dirs_to_check: Vec<(String, PathBuf)> = Vec::new();
    let profiles_root = base.join("Profiles");
    if profiles_root.exists() {
        if let Ok(rd) = fs::read_dir(&profiles_root) {
            for ent in rd.flatten() {
                if ent.path().is_dir() {
                    dirs_to_check.push((ent.file_name().to_string_lossy().to_string(), ent.path()));
                }
            }
        }
    } else if let Ok(rd) = fs::read_dir(&base) {
        for ent in rd.flatten() {
            if ent.path().is_dir() && ent.path().join("places.sqlite").exists() {
                dirs_to_check.push((ent.file_name().to_string_lossy().to_string(), ent.path()));
            }
        }
    }

    let mut out = Vec::new();
    for (folder, dir) in dirs_to_check {
        let (h_count, b_count) = with_sqlite_snapshot(&dir.join("places.sqlite"), |conn| {
            let h: i64 = conn
                .query_row("SELECT COUNT(*) FROM moz_places", [], |r| r.get(0))
                .unwrap_or(0);
            let b: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM moz_bookmarks WHERE type = 1",
                    [],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            Ok((h as usize, b as usize))
        })
        .unwrap_or((0, 0));

        let pw_count = read_json(&dir.join("logins.json"))
            .and_then(|v| v.get("logins").and_then(|a| a.as_array()).map(|a| a.len()))
            .unwrap_or(0);

        if h_count == 0 && b_count == 0 && pw_count == 0 {
            continue;
        }
        let clean_name = folder
            .split_once('.')
            .map(|(_, rest)| rest)
            .filter(|s| !s.is_empty())
            .unwrap_or("Default")
            .to_string();

        out.push(DetectedBrowserProfile {
            id: format!("firefox:{}", folder),
            browser_id: "firefox".to_string(),
            browser_name: "Mozilla Firefox".to_string(),
            profile_folder: folder,
            profile_name: clean_name,
            kind: "firefox".to_string(),
            counts: ProfileCounts {
                passwords: pw_count,
                history: h_count,
                bookmarks: b_count,
            },
            profile_dir: dir.to_string_lossy().to_string(),
            user_data_dir: base.to_string_lossy().to_string(),
        });
    }
    out
}

pub fn detect_browsers() -> Vec<DetectedBrowserProfile> {
    let mut detected = Vec::new();
    for def in chromium_defs() {
        if !def.user_data_dir.exists() {
            continue;
        }
        if def.single_profile {
            if let Some(p) = inspect_chromium_profile(&def, "Default", "Principal", &def.user_data_dir) {
                detected.push(p);
            }
            continue;
        }
        let local_state = read_json(&def.user_data_dir.join("Local State"));
        let info_cache = local_state
            .as_ref()
            .and_then(|v| v.get("profile"))
            .and_then(|v| v.get("info_cache"))
            .and_then(|v| v.as_object());

        let entries = match fs::read_dir(&def.user_data_dir) {
            Ok(e) => e,
            Err(_) => continue,
        };
        for ent in entries.flatten() {
            if !ent.path().is_dir() {
                continue;
            }
            let name = ent.file_name().to_string_lossy().to_string();
            let is_profile = name == "Default"
                || (name.starts_with("Profile ")
                    && name["Profile ".len()..].chars().all(|c| c.is_ascii_digit()));
            if !is_profile {
                continue;
            }
            let cached_name = info_cache
                .and_then(|m| m.get(&name))
                .and_then(|v| v.get("name").or_else(|| v.get("gaia_name")))
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let display_name = cached_name
                .or_else(|| {
                    read_json(&ent.path().join("Preferences"))
                        .and_then(|v| v.get("profile").and_then(|p| p.get("name")).and_then(|s| s.as_str()).map(|s| s.to_string()))
                })
                .unwrap_or_else(|| {
                    if name == "Default" {
                        "Principal".to_string()
                    } else {
                        name.clone()
                    }
                });
            if let Some(p) = inspect_chromium_profile(&def, &name, &display_name, &ent.path()) {
                detected.push(p);
            }
        }
    }
    detected.extend(inspect_firefox_profiles());
    detected
}

pub fn import_browser_data(options: ImportOptions) -> Value {
    let profiles = detect_browsers();
    let target = match profiles.into_iter().find(|p| p.id == options.profile_id) {
        Some(p) => p,
        None => {
            return json!({
                "ok": false,
                "error": "Perfil de navegador no encontrado en este equipo."
            });
        }
    };

    let profile_dir = PathBuf::from(&target.profile_dir);
    let user_data_dir = PathBuf::from(&target.user_data_dir);
    let now_tag = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let mut bookmarks: Vec<Value> = Vec::new();
    let mut history: Vec<Value> = Vec::new();
    let mut passwords: Vec<Value> = Vec::new();
    let mut app_bound_count: usize = 0;
    let mut undecryptable_count: usize = 0;

    if target.kind == "chromium" {
        if options.bookmarks {
            bookmarks = extract_bookmarks_json(&profile_dir.join("Bookmarks"));
        }
        if options.history {
            if let Some(rows) = with_sqlite_snapshot(&profile_dir.join("History"), |conn| {
                let mut stmt = conn.prepare(
                    "SELECT url, title, last_visit_time FROM urls WHERE hidden = 0 ORDER BY last_visit_time DESC LIMIT 120",
                )?;
                let iter = stmt.query_map([], |row| {
                    Ok((
                        row.get::<_, String>(0).unwrap_or_default(),
                        row.get::<_, String>(1).unwrap_or_default(),
                        row.get::<_, i64>(2).unwrap_or(0),
                    ))
                })?;
                Ok(iter.flatten().collect::<Vec<_>>())
            }) {
                for (idx, (u, title, ts)) in rows.into_iter().enumerate() {
                    let ut = u.trim();
                    if !ut.starts_with("http://") && !ut.starts_with("https://") {
                        continue;
                    }
                    let t = if title.trim().is_empty() { ut } else { title.trim() };
                    history.push(json!({
                        "id": format!("imp_hist_{}_{}", now_tag, idx),
                        "time": format_webkit_time(ts),
                        "title": t,
                        "url": ut,
                        "route": "web",
                    }));
                }
            }
        }
        if options.passwords {
            let master_key = get_chromium_master_key(&user_data_dir);
            if let Some(rows) = with_sqlite_snapshot(&profile_dir.join("Login Data"), |conn| {
                let mut stmt = conn.prepare(
                    "SELECT origin_url, action_url, username_value, password_value FROM logins WHERE blacklisted_by_user = 0 LIMIT 1000",
                )?;
                let iter = stmt.query_map([], |row| {
                    Ok((
                        row.get::<_, String>(0).unwrap_or_default(),
                        row.get::<_, String>(1).unwrap_or_default(),
                        row.get::<_, String>(2).unwrap_or_default(),
                        row.get::<_, Vec<u8>>(3).unwrap_or_default(),
                    ))
                })?;
                Ok(iter.flatten().collect::<Vec<_>>())
            }) {
                for (idx, (origin, action, user, blob)) in rows.into_iter().enumerate() {
                    let raw_url = if !origin.trim().is_empty() {
                        origin.trim()
                    } else {
                        action.trim()
                    };
                    if raw_url.is_empty() {
                        continue;
                    }
                    let domain = if let Some(after_at) = raw_url.strip_prefix("android://").and_then(|s| s.split_once('@')).map(|(_, r)| r) {
                        let pkg = after_at.split('/').next().unwrap_or("");
                        let meaningful = pkg
                            .split('.')
                            .map(|p| p.to_lowercase())
                            .find(|p| p.len() >= 2 && !matches!(p.as_str(), "com" | "org" | "net" | "io" | "tv" | "app" | "android" | "mobile" | "client" | "prod" | "www"));
                        meaningful.map(|m| format!("{}.com", m)).unwrap_or_else(|| pkg.to_string())
                    } else {
                        Url::parse(raw_url)
                            .ok()
                            .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_string()))
                            .unwrap_or_else(|| raw_url.to_string())
                    };

                    match decrypt_chromium_password(&blob, master_key.as_deref()) {
                        DecryptResult::Ok(secret) if !secret.is_empty() => {
                            let uname = if user.trim().is_empty() {
                                "(sin usuario)".to_string()
                            } else {
                                user.trim().to_string()
                            };
                            passwords.push(json!({
                                "id": format!("imp_pw_{}_{}_{}", target.browser_id, now_tag, idx),
                                "domain": domain,
                                "username": uname,
                                "secret": secret,
                                "sourceBrowser": target.browser_name,
                            }));
                        }
                        DecryptResult::AppBound => app_bound_count += 1,
                        DecryptResult::Failed => undecryptable_count += 1,
                        _ => {}
                    }
                }
            }
        }
    } else if target.kind == "firefox" {
        let places = profile_dir.join("places.sqlite");
        if options.bookmarks {
            if let Some(rows) = with_sqlite_snapshot(&places, |conn| {
                let mut stmt = conn.prepare(
                    "SELECT b.title, p.url FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id WHERE b.type = 1 LIMIT 300",
                )?;
                let iter = stmt.query_map([], |row| {
                    Ok((
                        row.get::<_, String>(0).unwrap_or_default(),
                        row.get::<_, String>(1).unwrap_or_default(),
                    ))
                })?;
                Ok(iter.flatten().collect::<Vec<_>>())
            }) {
                for (title, u) in rows {
                    let ut = u.trim();
                    if !ut.starts_with("http://") && !ut.starts_with("https://") {
                        continue;
                    }
                    let t = if title.trim().is_empty() { ut } else { title.trim() };
                    bookmarks.push(json!({
                        "title": t,
                        "url": ut,
                        "folder": "Firefox",
                        "icon": "star",
                    }));
                }
            }
        }
        if options.history {
            if let Some(rows) = with_sqlite_snapshot(&places, |conn| {
                let mut stmt = conn.prepare(
                    "SELECT url, title, last_visit_date FROM moz_places WHERE hidden = 0 ORDER BY last_visit_date DESC LIMIT 120",
                )?;
                let iter = stmt.query_map([], |row| {
                    Ok((
                        row.get::<_, String>(0).unwrap_or_default(),
                        row.get::<_, String>(1).unwrap_or_default(),
                        row.get::<_, i64>(2).unwrap_or(0),
                    ))
                })?;
                Ok(iter.flatten().collect::<Vec<_>>())
            }) {
                for (idx, (u, title, ts_micro)) in rows.into_iter().enumerate() {
                    let ut = u.trim();
                    if !ut.starts_with("http://") && !ut.starts_with("https://") {
                        continue;
                    }
                    let time_str = Local
                        .timestamp_millis_opt(ts_micro / 1000)
                        .single()
                        .map(|d| d.format("%H:%M").to_string())
                        .unwrap_or_else(|| "00:00".to_string());
                    let t = if title.trim().is_empty() { ut } else { title.trim() };
                    history.push(json!({
                        "id": format!("imp_ff_hist_{}_{}", now_tag, idx),
                        "time": time_str,
                        "title": t,
                        "url": ut,
                        "route": "web",
                    }));
                }
            }
        }
        if options.passwords && target.counts.passwords > 0 {
            undecryptable_count = target.counts.passwords;
        }
    }

    json!({
        "ok": true,
        "browserName": target.browser_name,
        "profileName": target.profile_name,
        "bookmarks": bookmarks,
        "history": history,
        "passwords": passwords,
        "appBoundCount": app_bound_count,
        "undecryptableCount": undecryptable_count,
    })
}
