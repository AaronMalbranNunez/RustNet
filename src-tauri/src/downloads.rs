use futures_util::StreamExt;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tokio::io::AsyncWriteExt;
use url::Url;

const STATE_RUNNING: u8 = 0;
const STATE_PAUSED: u8 = 1;
const STATE_CANCELLED: u8 = 2;

pub struct DownloadsState {
    pub controls: RwLock<HashMap<String, Arc<AtomicU8>>>,
    pub paths: RwLock<HashMap<String, PathBuf>>,
    pub data_dir: PathBuf,
}

impl DownloadsState {
    pub fn new(data_dir: PathBuf) -> Self {
        Self {
            controls: RwLock::new(HashMap::new()),
            paths: RwLock::new(HashMap::new()),
            data_dir,
        }
    }

    pub fn set_action(&self, id: &str, action: &str) {
        if let Ok(map) = self.controls.read() {
            if let Some(flag) = map.get(id) {
                match action {
                    "pause" => flag.store(STATE_PAUSED, Ordering::SeqCst),
                    "resume" => flag.store(STATE_RUNNING, Ordering::SeqCst),
                    "cancel" => flag.store(STATE_CANCELLED, Ordering::SeqCst),
                    _ => {}
                }
            }
        }
    }

    pub fn remember_path(&self, id: &str, path: PathBuf) {
        if let Ok(mut map) = self.paths.write() {
            map.insert(id.to_string(), path);
        }
    }

    pub fn resolve_path(&self, id: &str, filename: Option<&str>) -> Option<PathBuf> {
        if let Ok(map) = self.paths.read() {
            if let Some(p) = map.get(id) {
                if p.exists() {
                    return Some(p.clone());
                }
            }
        }
        if let Some(name) = filename {
            let candidate = downloads_dir().join(sanitize_filename(name));
            if candidate.exists() {
                return Some(candidate);
            }
        }
        None
    }
}

pub fn downloads_dir() -> PathBuf {
    dirs::download_dir()
        .or_else(|| dirs::home_dir().map(|h| h.join("Downloads")))
        .unwrap_or_else(|| PathBuf::from("."))
}

pub fn sanitize_filename(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "rustnet-download".to_string()
    } else {
        trimmed.chars().take(180).collect()
    }
}

fn unique_dest(dir: &Path, filename: &str) -> PathBuf {
    let base = sanitize_filename(filename);
    let candidate = dir.join(&base);
    if !candidate.exists() {
        return candidate;
    }
    let path_obj = Path::new(&base);
    let stem = path_obj
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("download");
    let ext = path_obj
        .extension()
        .and_then(|s| s.to_str())
        .map(|e| format!(".{}", e))
        .unwrap_or_default();
    for i in 1..999 {
        let p = dir.join(format!("{} ({}){}", stem, i, ext));
        if !p.exists() {
            return p;
        }
    }
    dir.join(format!(
        "{}-{}{}",
        stem,
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(1),
        ext
    ))
}

fn infer_filename(raw_url: &str, preferred: Option<&str>) -> String {
    if let Some(p) = preferred {
        if !p.trim().is_empty() {
            return sanitize_filename(p);
        }
    }
    if let Ok(u) = Url::parse(raw_url) {
        if let Some(seg) = u.path_segments().and_then(|s| s.last()) {
            if !seg.is_empty() {
                return sanitize_filename(seg);
            }
        }
    }
    "download.bin".to_string()
}

fn domain_of(raw_url: &str) -> String {
    Url::parse(raw_url)
        .ok()
        .and_then(|u| u.host_str().map(|s| s.to_string()))
        .unwrap_or_else(|| "download".to_string())
}

fn round1(bytes: u64) -> f64 {
    ((bytes as f64 / 1_048_576.0) * 10.0).round() / 10.0
}

fn emit_dl(
    app: &AppHandle,
    id: &str,
    filename: &str,
    url: &str,
    domain: &str,
    total_bytes: u64,
    dl_bytes: u64,
    speed_mbps: f64,
    status: &str,
    save_path: Option<&Path>,
) {
    let mut payload = json!({
        "id": id,
        "filename": filename,
        "url": url,
        "domain": domain,
        "totalMb": round1(total_bytes),
        "downloadedMb": round1(dl_bytes),
        "speedMbps": (speed_mbps * 10.0).round() / 10.0,
        "status": status,
    });
    if let Some(p) = save_path {
        payload["savePath"] = Value::String(p.to_string_lossy().to_string());
    }
    let _ = app.emit("rustnet:download-update", payload);
}

pub async fn start_http_download(
    app: AppHandle,
    state: Arc<DownloadsState>,
    url: String,
    preferred_name: Option<String>,
    turbo_parallel: bool,
) -> Value {
    let dir = downloads_dir();
    let _ = std::fs::create_dir_all(&dir);
    let fname = infer_filename(&url, preferred_name.as_deref());
    let dest = unique_dest(&dir, &fname);
    let final_name = dest
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or(&fname)
        .to_string();
    let domain = domain_of(&url);
    let id = format!(
        "dl-{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(1)
    );
    let ctrl = Arc::new(AtomicU8::new(STATE_RUNNING));
    if let Ok(mut map) = state.controls.write() {
        map.insert(id.clone(), ctrl.clone());
    }
    state.remember_path(&id, dest.clone());

    let client = match reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
        .timeout(Duration::from_secs(600))
        .build()
    {
        Ok(c) => c,
        Err(e) => return json!({ "ok": false, "error": e.to_string() }),
    };

    let (accept_ranges, content_len) = if turbo_parallel {
        if let Ok(head) = client.head(&url).send().await {
            let ar = head
                .headers()
                .get("accept-ranges")
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_lowercase().contains("bytes"))
                .unwrap_or(false);
            let len = head
                .headers()
                .get("content-length")
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u64>().ok())
                .unwrap_or(0);
            (ar, len)
        } else {
            (false, 0)
        }
    } else {
        (false, 0)
    };

    let use_parallel = turbo_parallel && accept_ranges && content_len >= 2 * 1024 * 1024;
    let id_ret = id.clone();
    let final_name_ret = final_name.clone();

    emit_dl(
        &app,
        &id,
        &final_name,
        &url,
        &domain,
        content_len,
        0,
        0.0,
        "downloading",
        Some(&dest),
    );

    let app_bg = app.clone();
    let state_bg = state.clone();
    let url_bg = url.clone();
    let dest_bg = dest.clone();

    tokio::spawn(async move {
        let ok = if use_parallel {
            download_parallel(
                &client,
                &app_bg,
                &id,
                &final_name,
                &url_bg,
                &domain,
                &dest_bg,
                content_len,
                &ctrl,
            )
            .await
        } else {
            download_single(
                &client,
                &app_bg,
                &id,
                &final_name,
                &url_bg,
                &domain,
                &dest_bg,
                &ctrl,
            )
            .await
        };

        if let Ok(mut map) = state_bg.controls.write() {
            map.remove(&id);
        }

        if ctrl.load(Ordering::SeqCst) == STATE_CANCELLED {
            let _ = tokio::fs::remove_file(&dest_bg).await;
            emit_dl(&app_bg, &id, &final_name, &url_bg, &domain, content_len, 0, 0.0, "cancelled", None);
        } else if !ok {
            emit_dl(&app_bg, &id, &final_name, &url_bg, &domain, content_len, 0, 0.0, "cancelled", None);
        }
    });

    json!({
        "ok": true,
        "id": id_ret,
        "filename": final_name_ret,
        "parallel": use_parallel,
        "connections": if use_parallel { 4 } else { 1 },
    })
}

async fn download_single(
    client: &reqwest::Client,
    app: &AppHandle,
    id: &str,
    filename: &str,
    url: &str,
    domain: &str,
    dest: &Path,
    ctrl: &Arc<AtomicU8>,
) -> bool {
    let resp = match client.get(url).send().await {
        Ok(r) if r.status().is_success() => r,
        _ => return false,
    };
    let total = resp.content_length().unwrap_or(0);
    let mut file = match tokio::fs::File::create(dest).await {
        Ok(f) => f,
        Err(_) => return false,
    };

    let mut stream = resp.bytes_stream();
    let mut received: u64 = 0;
    let started = Instant::now();
    let mut last_emit = Instant::now();

    while let Some(chunk_res) = stream.next().await {
        loop {
            match ctrl.load(Ordering::SeqCst) {
                STATE_CANCELLED => return false,
                STATE_PAUSED => {
                    emit_dl(app, id, filename, url, domain, total, received, 0.0, "paused", Some(dest));
                    tokio::time::sleep(Duration::from_millis(250)).await;
                }
                _ => break,
            }
        }
        let chunk = match chunk_res {
            Ok(c) => c,
            Err(_) => return false,
        };
        if file.write_all(&chunk).await.is_err() {
            return false;
        }
        received += chunk.len() as u64;
        if last_emit.elapsed() >= Duration::from_millis(350) {
            let secs = started.elapsed().as_secs_f64().max(0.05);
            let speed = (received as f64 / 1_048_576.0) / secs;
            emit_dl(app, id, filename, url, domain, total.max(received), received, speed, "downloading", Some(dest));
            last_emit = Instant::now();
        }
    }
    let _ = file.flush().await;
    emit_dl(app, id, filename, url, domain, total.max(received), received, 0.0, "completed", Some(dest));
    true
}

async fn download_parallel(
    client: &reqwest::Client,
    app: &AppHandle,
    id: &str,
    filename: &str,
    url: &str,
    domain: &str,
    dest: &Path,
    total: u64,
    ctrl: &Arc<AtomicU8>,
) -> bool {
    let conns: u64 = 4;
    let chunk_size = total / conns;
    let progress = Arc::new(std::sync::atomic::AtomicU64::new(0));
    let mut handles = Vec::new();
    let mut part_paths = Vec::new();

    for i in 0..conns {
        let start = i * chunk_size;
        let end = if i == conns - 1 {
            total - 1
        } else {
            (i + 1) * chunk_size - 1
        };
        let part_path = PathBuf::from(format!("{}.part{}", dest.display(), i));
        part_paths.push(part_path.clone());
        let client_c = client.clone();
        let url_c = url.to_string();
        let ctrl_c = ctrl.clone();
        let prog_c = progress.clone();

        handles.push(tokio::spawn(async move {
            let resp = match client_c
                .get(&url_c)
                .header("Range", format!("bytes={}-{}", start, end))
                .send()
                .await
            {
                Ok(r) if r.status().is_success() || r.status().as_u16() == 206 => r,
                _ => return false,
            };
            let mut f = match tokio::fs::File::create(&part_path).await {
                Ok(f) => f,
                Err(_) => return false,
            };
            let mut stream = resp.bytes_stream();
            while let Some(chunk_res) = stream.next().await {
                loop {
                    match ctrl_c.load(Ordering::SeqCst) {
                        STATE_CANCELLED => return false,
                        STATE_PAUSED => tokio::time::sleep(Duration::from_millis(250)).await,
                        _ => break,
                    }
                }
                let chunk = match chunk_res {
                    Ok(c) => c,
                    Err(_) => return false,
                };
                if f.write_all(&chunk).await.is_err() {
                    return false;
                }
                prog_c.fetch_add(chunk.len() as u64, Ordering::Relaxed);
            }
            f.flush().await.is_ok()
        }));
    }

    let started = Instant::now();
    loop {
        if ctrl.load(Ordering::SeqCst) == STATE_CANCELLED {
            break;
        }
        let all_done = handles.iter().all(|h| h.is_finished());
        let done_bytes = progress.load(Ordering::Relaxed);
        let secs = started.elapsed().as_secs_f64().max(0.05);
        let speed = (done_bytes as f64 / 1_048_576.0) / secs;
        let st = if ctrl.load(Ordering::SeqCst) == STATE_PAUSED {
            "paused"
        } else {
            "downloading"
        };
        emit_dl(app, id, filename, url, domain, total, done_bytes, speed, st, Some(dest));
        if all_done {
            break;
        }
        tokio::time::sleep(Duration::from_millis(350)).await;
    }

    let mut all_ok = true;
    for h in handles {
        match h.await {
            Ok(true) => {}
            _ => all_ok = false,
        }
    }

    if !all_ok || ctrl.load(Ordering::SeqCst) == STATE_CANCELLED {
        for p in &part_paths {
            let _ = tokio::fs::remove_file(p).await;
        }
        return false;
    }

    let mut out = match tokio::fs::File::create(dest).await {
        Ok(f) => f,
        Err(_) => return false,
    };
    for p in &part_paths {
        if let Ok(bytes) = tokio::fs::read(p).await {
            if out.write_all(&bytes).await.is_err() {
                return false;
            }
        }
        let _ = tokio::fs::remove_file(p).await;
    }
    let _ = out.flush().await;
    emit_dl(app, id, filename, url, domain, total, total, 0.0, "completed", Some(dest));
    true
}

fn emit_dl_with_error(
    app: &AppHandle,
    id: &str,
    filename: &str,
    url: &str,
    domain: &str,
    total_bytes: u64,
    dl_bytes: u64,
    speed_mbps: f64,
    status: &str,
    save_path: Option<&Path>,
    error: Option<&str>,
) {
    let mut payload = json!({
        "id": id,
        "filename": filename,
        "url": url,
        "domain": domain,
        "totalMb": round1(total_bytes),
        "downloadedMb": round1(dl_bytes),
        "speedMbps": (speed_mbps * 10.0).round() / 10.0,
        "status": status,
    });
    if let Some(p) = save_path {
        payload["savePath"] = Value::String(p.to_string_lossy().to_string());
    }
    if let Some(e) = error {
        if !e.trim().is_empty() {
            payload["error"] = Value::String(e.trim().to_string());
        }
    }
    let _ = app.emit("rustnet:download-update", payload);
}

fn find_in_path(name: &str) -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    let out = {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("where.exe")
            .arg(name)
            .creation_flags(0x0800_0000)
            .output()
            .ok()?
    };
    #[cfg(not(target_os = "windows"))]
    let out = std::process::Command::new("which")
        .arg(name)
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let first = String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty())?
        .to_string();
    let p = PathBuf::from(first);
    if p.exists() { Some(p) } else { None }
}

fn locate_ffmpeg(tools_dir: &Path) -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    let local = tools_dir.join("ffmpeg.exe");
    #[cfg(not(target_os = "windows"))]
    let local = tools_dir.join("ffmpeg");
    if local.exists() {
        return Some(local);
    }
    find_in_path("ffmpeg")
}

fn parse_size_to_bytes(val: &str, unit: &str) -> u64 {
    let n = val.trim().replace(',', ".").parse::<f64>().unwrap_or(0.0);
    let mult = match unit.trim() {
        "B" => 1.0,
        "KiB" | "KB" => 1024.0,
        "MiB" | "MB" => 1_048_576.0,
        "GiB" | "GB" => 1_073_741_824.0,
        _ => 1_048_576.0,
    };
    (n * mult).max(0.0) as u64
}

fn parse_ytdlp_progress_line(line: &str) -> Option<(u64, u64, f64)> {
    // Example: "[download]  42.3% of   18.50MiB at    3.20MiB/s ETA 00:03"
    // Example: "[download]  12.5% of ~  40.00MiB at  850.23KiB/s ETA 00:41"
    let rest = line.trim().strip_prefix("[download]")?.trim();
    let pct_idx = rest.find('%')?;
    let pct = rest[..pct_idx].trim().parse::<f64>().ok()?;
    let after_of = rest.split(" of ").nth(1)?;
    let cleaned = after_of.trim_start_matches('~').trim();
    let size_tok = cleaned.split_whitespace().next()?;
    let (num_s, unit_s) = split_num_unit(size_tok)?;
    let total = parse_size_to_bytes(num_s, unit_s);
    let dl = ((total as f64) * (pct.clamp(0.0, 100.0) / 100.0)) as u64;
    let speed = if let Some(at_part) = rest.split(" at ").nth(1) {
        let sp_tok = at_part.split_whitespace().next().unwrap_or("");
        let sp_clean = sp_tok.trim_end_matches("/s");
        if let Some((sn, su)) = split_num_unit(sp_clean) {
            parse_size_to_bytes(sn, su) as f64 / 1_048_576.0
        } else {
            0.0
        }
    } else {
        0.0
    };
    Some((total, dl, speed))
}

fn split_num_unit(tok: &str) -> Option<(&str, &str)> {
    let idx = tok.find(|c: char| !c.is_ascii_digit() && c != '.' && c != ',')?;
    if idx == 0 {
        return None;
    }
    Some((&tok[..idx], &tok[idx..]))
}

fn parse_ytdlp_dest_path(line: &str) -> Option<PathBuf> {
    let trimmed = line.trim();
    if let Some(rest) = trimmed.strip_prefix("[Merger] Merging formats into \"") {
        let end = rest.rfind('"')?;
        return Some(PathBuf::from(&rest[..end]));
    }
    if let Some(rest) = trimmed.strip_prefix("[ExtractAudio] Destination:") {
        return Some(PathBuf::from(rest.trim()));
    }
    if let Some(rest) = trimmed.strip_prefix("[download] Destination:") {
        return Some(PathBuf::from(rest.trim()));
    }
    if let Some(rest) = trimmed.strip_prefix("[download]") {
        if let Some(pos) = rest.rfind(" has already been downloaded") {
            return Some(PathBuf::from(rest[..pos].trim()));
        }
    }
    None
}

fn friendly_ytdlp_error(raw: &str) -> String {
    let low = raw.to_lowercase();
    if low.contains("ffmpeg is not installed") || low.contains("merging of multiple formats") {
        return "Falta ffmpeg para unir 1080p (instala con: winget install Gyan.FFmpeg) o elige 720p/Auto.".to_string();
    }
    if low.contains("http error 403") || low.contains("sign in to confirm") || low.contains("bot") {
        return "YouTube bloqueó la descarga temporalmente. Actualiza yt-dlp o prueba otra calidad.".to_string();
    }
    if low.contains("requested format is not available") {
        return "Esa calidad no está disponible para este video. Prueba Auto o 720p.".to_string();
    }
    if low.contains("video unavailable") || low.contains("private video") {
        return "Video no disponible o privado en YouTube.".to_string();
    }
    let clean = raw
        .trim()
        .trim_start_matches("ERROR:")
        .trim();
    if clean.is_empty() {
        "No se pudo descargar el video con yt-dlp.".to_string()
    } else {
        clean.chars().take(180).collect()
    }
}

pub async fn download_with_ytdlp(
    app: AppHandle,
    state: Arc<DownloadsState>,
    url: String,
    title: Option<String>,
    quality: Option<String>,
) -> Value {
    let tools_dir = state.data_dir.join("tools");
    let _ = std::fs::create_dir_all(&tools_dir);

    #[cfg(target_os = "windows")]
    let local_bin = tools_dir.join("yt-dlp.exe");
    #[cfg(not(target_os = "windows"))]
    let local_bin = tools_dir.join("yt-dlp");

    // 1. Prefer local bundled copy, then system PATH, else download latest binary
    let mut bin_path = if local_bin.exists() {
        Some(local_bin.clone())
    } else {
        find_in_path("yt-dlp")
    };

    if bin_path.is_none() {
        #[cfg(target_os = "windows")]
        let dl_url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe";
        #[cfg(target_os = "macos")]
        let dl_url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos";
        #[cfg(target_os = "linux")]
        let dl_url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp";

        let client = reqwest::Client::builder()
            .user_agent("RustNet-Browser/1.0")
            .timeout(Duration::from_secs(90))
            .build();
        if let Ok(c) = client {
            if let Ok(resp) = c.get(dl_url).send().await {
                if resp.status().is_success() {
                    if let Ok(bytes) = resp.bytes().await {
                        if std::fs::write(&local_bin, &bytes).is_ok() {
                            #[cfg(unix)]
                            {
                                use std::os::unix::fs::PermissionsExt;
                                let _ = std::fs::set_permissions(
                                    &local_bin,
                                    std::fs::Permissions::from_mode(0o755),
                                );
                            }
                            bin_path = Some(local_bin.clone());
                        }
                    }
                }
            }
        }
    }

    let bin_path = match bin_path {
        Some(p) => p,
        None => {
            return json!({
                "ok": false,
                "missingYtDlp": true,
                "installCommand": "winget install yt-dlp.yt-dlp",
                "error": "No se pudo descargar yt-dlp automáticamente. Instálalo con: winget install yt-dlp.yt-dlp"
            });
        }
    };

    let ffmpeg_opt = locate_ffmpeg(&tools_dir);
    let has_ffmpeg = ffmpeg_opt.is_some();

    let q = quality.as_deref().unwrap_or("best");
    let dir = downloads_dir();
    let _ = std::fs::create_dir_all(&dir);
    let id = format!(
        "yt-{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(1)
    );
    let safe_title = sanitize_filename(title.as_deref().unwrap_or("video"));
    let display_name = if q == "audio" {
        format!("{}.m4a", safe_title.trim_end_matches(".mp4").trim_end_matches(".m4a"))
    } else if safe_title.to_lowercase().ends_with(".mp4") {
        safe_title
    } else {
        format!("{}.mp4", safe_title)
    };
    let domain = domain_of(&url);

    let ctrl = Arc::new(AtomicU8::new(STATE_RUNNING));
    if let Ok(mut map) = state.controls.write() {
        map.insert(id.clone(), ctrl.clone());
    }
    state.remember_path(&id, dir.clone());

    let mut args = vec![
        "--no-playlist".to_string(),
        "--newline".to_string(),
        "--progress".to_string(),
        "--windows-filenames".to_string(),
        "--no-mtime".to_string(),
        "-o".to_string(),
        dir.join("%(title).120s.%(ext)s").to_string_lossy().to_string(),
    ];

    if let Some(ref ff) = ffmpeg_opt {
        if let Some(ff_dir) = ff.parent() {
            args.push("--ffmpeg-location".to_string());
            args.push(ff_dir.to_string_lossy().to_string());
        }
    }

    if has_ffmpeg {
        match q {
            "audio" => {
                args.push("-f".to_string());
                args.push("bestaudio[ext=m4a]/bestaudio".to_string());
            }
            "1080" => {
                args.push("-f".to_string());
                args.push("bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=1080]+bestaudio/best[height<=1080]/best".to_string());
                args.push("--merge-output-format".to_string());
                args.push("mp4".to_string());
            }
            "720" => {
                args.push("-f".to_string());
                args.push("bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=720]+bestaudio/best[height<=720]/best".to_string());
                args.push("--merge-output-format".to_string());
                args.push("mp4".to_string());
            }
            "480" => {
                args.push("-f".to_string());
                args.push("bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=480]+bestaudio/best[height<=480]/best".to_string());
                args.push("--merge-output-format".to_string());
                args.push("mp4".to_string());
            }
            "360" => {
                args.push("-f".to_string());
                args.push("bestvideo[height<=360][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=360]+bestaudio/best[height<=360]/best".to_string());
                args.push("--merge-output-format".to_string());
                args.push("mp4".to_string());
            }
            _ => {
                args.push("-f".to_string());
                args.push("bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best".to_string());
                args.push("--merge-output-format".to_string());
                args.push("mp4".to_string());
            }
        }
    } else {
        // Without ffmpeg, never request video+audio merge (yt-dlp fails with exit 1!).
        // Request the best single-file progressive stream instead.
        let fmt = match q {
            "audio" => "bestaudio[ext=m4a]/bestaudio/best",
            "1080" => "best[height<=1080][ext=mp4]/best[height<=1080]/best[ext=mp4]/best",
            "720" => "best[height<=720][ext=mp4]/best[height<=720]/best[ext=mp4]/best",
            "480" => "best[height<=480][ext=mp4]/best[height<=480]/best[ext=mp4]/best",
            "360" => "best[height<=360][ext=mp4]/best[height<=360]/best[ext=mp4]/best",
            _ => "best[ext=mp4]/best",
        };
        args.push("-f".to_string());
        args.push(fmt.to_string());
    }
    args.push(url.clone());

    emit_dl_with_error(&app, &id, &display_name, &url, &domain, 0, 0, 0.0, "downloading", Some(&dir), None);

    let id_bg = id.clone();
    let app_bg = app.clone();
    let disp_bg = display_name.clone();
    let url_bg = url.clone();
    let bin_bg = bin_path.clone();
    let state_bg = state.clone();
    let dir_bg = dir.clone();

    tokio::spawn(async move {
        use tokio::io::{AsyncBufReadExt, BufReader};

        let mut cmd = tokio::process::Command::new(&bin_bg);
        cmd.args(&args)
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped());
        #[cfg(target_os = "windows")]
        {
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }

        let mut child = match cmd.spawn() {
            Ok(c) => c,
            Err(e) => {
                if let Ok(mut map) = state_bg.controls.write() {
                    map.remove(&id_bg);
                }
                emit_dl_with_error(
                    &app_bg,
                    &id_bg,
                    &disp_bg,
                    &url_bg,
                    &domain,
                    0,
                    0,
                    0.0,
                    "cancelled",
                    Some(&dir_bg),
                    Some(&format!("No se pudo iniciar yt-dlp: {}", e)),
                );
                return;
            }
        };

        let mut out_lines = child.stdout.take().map(|s| BufReader::new(s).lines());
        let mut err_lines = child.stderr.take().map(|s| BufReader::new(s).lines());
        let mut last_err = String::new();
        let mut last_dest = dir_bg.clone();
        let mut last_total: u64 = 0;
        let mut last_dl: u64 = 0;
        let mut last_emit = Instant::now();
        let mut cancelled = false;

        loop {
            if ctrl.load(Ordering::SeqCst) == STATE_CANCELLED {
                cancelled = true;
                let _ = child.kill().await;
                break;
            }

            tokio::select! {
                _ = tokio::time::sleep(Duration::from_millis(250)) => {}
                res = async {
                    match out_lines.as_mut() {
                        Some(r) => r.next_line().await,
                        None => Ok(None),
                    }
                }, if out_lines.is_some() => {
                    match res {
                        Ok(Some(line)) => {
                            if let Some(p) = parse_ytdlp_dest_path(&line) {
                                last_dest = p.clone();
                                state_bg.remember_path(&id_bg, p);
                            }
                            if let Some((tot, dl, spd)) = parse_ytdlp_progress_line(&line) {
                                last_total = tot;
                                last_dl = dl;
                                if last_emit.elapsed() >= Duration::from_millis(260) {
                                    emit_dl_with_error(&app_bg, &id_bg, &disp_bg, &url_bg, &domain, tot, dl, spd, "downloading", Some(&last_dest), None);
                                    last_emit = Instant::now();
                                }
                            }
                        }
                        _ => { out_lines = None; }
                    }
                }
                res = async {
                    match err_lines.as_mut() {
                        Some(r) => r.next_line().await,
                        None => Ok(None),
                    }
                }, if err_lines.is_some() => {
                    match res {
                        Ok(Some(line)) => {
                            let t = line.trim();
                            if !t.is_empty() {
                                if t.starts_with("ERROR:") || last_err.is_empty() {
                                    last_err = t.to_string();
                                }
                            }
                        }
                        _ => { err_lines = None; }
                    }
                }
            }

            if out_lines.is_none() && err_lines.is_none() {
                break;
            }
        }

        let status_ok = if cancelled {
            false
        } else {
            child.wait().await.map(|s| s.success()).unwrap_or(false)
        };

        if let Ok(mut map) = state_bg.controls.write() {
            map.remove(&id_bg);
        }

        if status_ok {
            let final_mb = last_total.max(last_dl).max(1);
            emit_dl_with_error(
                &app_bg,
                &id_bg,
                &disp_bg,
                &url_bg,
                &domain,
                final_mb,
                final_mb,
                0.0,
                "completed",
                Some(&last_dest),
                None,
            );
        } else {
            let err_msg = if cancelled {
                "Descarga cancelada".to_string()
            } else {
                friendly_ytdlp_error(&last_err)
            };
            emit_dl_with_error(
                &app_bg,
                &id_bg,
                &disp_bg,
                &url_bg,
                &domain,
                last_total,
                last_dl,
                0.0,
                "cancelled",
                Some(&last_dest),
                Some(&err_msg),
            );
        }
    });

    json!({
        "ok": true,
        "id": id,
        "filename": display_name,
        "hasFfmpeg": has_ffmpeg,
    })
}

pub fn open_path_in_os(target: &Path, reveal_in_folder: bool) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        if reveal_in_folder {
            std::process::Command::new("explorer.exe")
                .arg(format!("/select,{}", target.display()))
                .creation_flags(0x0800_0000)
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            std::process::Command::new("cmd")
                .args(["/C", "start", "", &target.to_string_lossy()])
                .creation_flags(0x0800_0000)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        let mut cmd = std::process::Command::new("open");
        if reveal_in_folder {
            cmd.arg("-R");
        }
        cmd.arg(target);
        cmd.spawn().map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        let open_target = if reveal_in_folder {
            target.parent().unwrap_or(target)
        } else {
            target
        };
        std::process::Command::new("xdg-open")
            .arg(open_target)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
}

pub fn open_url_in_system_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", url])
            .creation_flags(0x0800_0000)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
}
