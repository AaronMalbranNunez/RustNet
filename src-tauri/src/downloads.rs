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

    let id_ret = id.clone();
    let final_name_ret = final_name.clone();

    emit_dl(
        &app,
        &id,
        &final_name,
        &url,
        &domain,
        0,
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
        let res = download_single(
            &client,
            &app_bg,
            &id,
            &final_name,
            &url_bg,
            &domain,
            &dest_bg,
            &ctrl,
        )
        .await;

        if let Ok(mut map) = state_bg.controls.write() {
            map.remove(&id);
        }

        if ctrl.load(Ordering::SeqCst) == STATE_CANCELLED {
            let _ = tokio::fs::remove_file(&dest_bg).await;
            emit_dl(&app_bg, &id, &final_name, &url_bg, &domain, 0, 0, 0.0, "cancelled", None);
        } else if let Err(msg) = res {
            let _ = tokio::fs::remove_file(&dest_bg).await;
            emit_dl_with_error(
                &app_bg,
                &id,
                &final_name,
                &url_bg,
                &domain,
                0,
                0,
                0.0,
                "cancelled",
                None,
                Some(&msg),
            );
        }
    });

    json!({
        "ok": true,
        "id": id_ret,
        "filename": final_name_ret,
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
) -> Result<(), String> {
    let resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Error de red: {}", e))?;
    if !resp.status().is_success() {
        return Err(format!("El servidor respondió HTTP {}", resp.status().as_u16()));
    }
    let total = resp.content_length().unwrap_or(0);
    let mut file = tokio::fs::File::create(dest)
        .await
        .map_err(|e| format!("No se pudo crear el archivo: {}", e))?;

    let mut stream = resp.bytes_stream();
    let mut received: u64 = 0;
    let started = Instant::now();
    let mut last_emit = Instant::now();

    while let Some(chunk_res) = stream.next().await {
        loop {
            match ctrl.load(Ordering::SeqCst) {
                STATE_CANCELLED => return Err("Cancelado".to_string()),
                STATE_PAUSED => {
                    emit_dl(app, id, filename, url, domain, total, received, 0.0, "paused", Some(dest));
                    tokio::time::sleep(Duration::from_millis(250)).await;
                }
                _ => break,
            }
        }
        let chunk = chunk_res.map_err(|e| format!("Descarga interrumpida: {}", e))?;
        file.write_all(&chunk)
            .await
            .map_err(|e| format!("Error escribiendo archivo: {}", e))?;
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
    Ok(())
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

fn friendly_ytdlp_error(raw: &str, has_ffmpeg: bool, quality: &str) -> String {
    let low = raw.to_lowercase();
    if low.contains("ffmpeg is not installed") || low.contains("merging of multiple formats") {
        return "Falta ffmpeg para unir video y audio (instala con: winget install Gyan.FFmpeg) o elige 720p.".to_string();
    }
    if low.contains("http error 403") || low.contains("sign in to confirm") || low.contains("bot") {
        return "YouTube bloqueó la descarga temporalmente (403/bot). Intenta de nuevo en unos minutos o actualiza yt-dlp.".to_string();
    }
    if low.contains("requested format is not available") || low.contains("only images are available") {
        if !has_ffmpeg {
            return "YouTube no ofreció un archivo único directo para este video. Instala ffmpeg (winget install Gyan.FFmpeg) para combinar video+audio.".to_string();
        }
        if quality == "best" || quality == "auto" {
            return "YouTube no devolvió formatos descargables (puede requerir Deno/Node.js o actualizar yt-dlp).".to_string();
        }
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

fn should_retry_ytdlp(raw: &str) -> bool {
    let low = raw.to_lowercase();
    low.contains("requested format is not available")
        || low.contains("only images are available")
        || low.contains("http error 403")
        || low.contains("sabr")
        || low.contains("nsig")
        || low.contains("signature")
        || low.contains("challenge")
}

fn build_ytdlp_args(
    url: &str,
    dir: &Path,
    ffmpeg_opt: Option<&Path>,
    q: &str,
    player_client: Option<&str>,
    fallback_mode: bool,
) -> Vec<String> {
    let has_ffmpeg = ffmpeg_opt.is_some();
    let mut args = vec![
        "--no-playlist".to_string(),
        "--newline".to_string(),
        "--progress".to_string(),
        "--windows-filenames".to_string(),
        "--no-mtime".to_string(),
        "-o".to_string(),
        dir.join("%(title).120s.%(ext)s").to_string_lossy().to_string(),
    ];

    if let Some(client_spec) = player_client {
        args.push("--extractor-args".to_string());
        args.push(format!("youtube:player_client={}", client_spec));
    }

    if let Some(ff) = ffmpeg_opt {
        if let Some(ff_dir) = ff.parent() {
            args.push("--ffmpeg-location".to_string());
            args.push(ff_dir.to_string_lossy().to_string());
        }
    }

    if has_ffmpeg {
        if fallback_mode {
            let fmt = match q {
                "audio" => "bestaudio/best",
                "1080" => "bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b",
                "720" => "bv*[height<=720]+ba/b[height<=720]/bv*+ba/b",
                "480" => "bv*[height<=480]+ba/b[height<=480]/bv*+ba/b",
                "360" => "bv*[height<=360]+ba/b[height<=360]/bv*+ba/b",
                _ => "bv*+ba/b",
            };
            args.push("-f".to_string());
            args.push(fmt.to_string());
        } else {
            match q {
                "audio" => {
                    args.push("-f".to_string());
                    args.push("bestaudio[ext=m4a]/bestaudio/b".to_string());
                }
                "1080" => {
                    args.push("-f".to_string());
                    args.push("bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=1080]+bestaudio/best[height<=1080]/bv*+ba/b".to_string());
                    args.push("--merge-output-format".to_string());
                    args.push("mp4".to_string());
                }
                "720" => {
                    args.push("-f".to_string());
                    args.push("bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=720]+bestaudio/best[height<=720]/bv*+ba/b".to_string());
                    args.push("--merge-output-format".to_string());
                    args.push("mp4".to_string());
                }
                "480" => {
                    args.push("-f".to_string());
                    args.push("bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=480]+bestaudio/best[height<=480]/bv*+ba/b".to_string());
                    args.push("--merge-output-format".to_string());
                    args.push("mp4".to_string());
                }
                "360" => {
                    args.push("-f".to_string());
                    args.push("bestvideo[height<=360][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=360]+bestaudio/best[height<=360]/bv*+ba/b".to_string());
                    args.push("--merge-output-format".to_string());
                    args.push("mp4".to_string());
                }
                _ => {
                    args.push("-f".to_string());
                    args.push("bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/b".to_string());
                    args.push("--merge-output-format".to_string());
                    args.push("mp4".to_string());
                }
            }
        }
    } else {
        // Without ffmpeg, never request video+audio merge (yt-dlp fails with exit 1!).
        // Request the best single-file progressive stream with safe fallbacks.
        let fmt = if fallback_mode {
            match q {
                "audio" => "bestaudio/best/b",
                _ => "best[ext=mp4]/best/18/b",
            }
        } else {
            match q {
                "audio" => "bestaudio[ext=m4a]/bestaudio/best/b",
                "1080" => "best[height<=1080][ext=mp4]/best[height<=1080]/best[ext=mp4]/best/b",
                "720" => "best[height<=720][ext=mp4]/best[height<=720]/best[ext=mp4]/best/b",
                "480" => "best[height<=480][ext=mp4]/best[height<=480]/best[ext=mp4]/best/b",
                "360" => "best[height<=360][ext=mp4]/best[height<=360]/best[ext=mp4]/best/b",
                _ => "best[ext=mp4]/best/b",
            }
        };
        args.push("-f".to_string());
        args.push(fmt.to_string());
    }
    args.push(url.to_string());
    args
}

async fn run_ytdlp_attempt(
    bin: &Path,
    args: &[String],
    app: &AppHandle,
    state: &Arc<DownloadsState>,
    id: &str,
    display_name: &str,
    url: &str,
    domain: &str,
    dir: &Path,
    ctrl: &Arc<AtomicU8>,
) -> (bool, bool, String, PathBuf, u64, u64) {
    use tokio::io::{AsyncBufReadExt, BufReader};

    let mut cmd = tokio::process::Command::new(bin);
    cmd.args(args)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            return (
                false,
                false,
                format!("No se pudo iniciar yt-dlp: {}", e),
                dir.to_path_buf(),
                0,
                0,
            );
        }
    };

    let mut out_lines = child.stdout.take().map(|s| BufReader::new(s).lines());
    let mut err_lines = child.stderr.take().map(|s| BufReader::new(s).lines());
    let mut last_err = String::new();
    let mut last_dest = dir.to_path_buf();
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
                            state.remember_path(id, p);
                        }
                        if let Some((tot, dl, spd)) = parse_ytdlp_progress_line(&line) {
                            last_total = tot;
                            last_dl = dl;
                            if last_emit.elapsed() >= Duration::from_millis(260) {
                                emit_dl_with_error(app, id, display_name, url, domain, tot, dl, spd, "downloading", Some(&last_dest), None);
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

    let ok = if cancelled {
        false
    } else {
        child.wait().await.map(|s| s.success()).unwrap_or(false)
    };

    (ok, cancelled, last_err, last_dest, last_total, last_dl)
}

async fn try_update_local_ytdlp(bin: &Path) {
    let mut cmd = tokio::process::Command::new(bin);
    cmd.arg("-U")
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x0800_0000);
    }
    let _ = tokio::time::timeout(Duration::from_secs(25), cmd.status()).await;
}

fn is_file_older_than_days(path: &Path, days: u64) -> bool {
    let Ok(meta) = std::fs::metadata(path) else {
        return false;
    };
    let Ok(modified) = meta.modified() else {
        return false;
    };
    let Ok(elapsed) = modified.elapsed() else {
        return false;
    };
    elapsed > Duration::from_secs(days * 86_400)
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
    let is_local = local_bin.exists();
    let mut bin_path = if is_local {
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

    let q = quality.as_deref().unwrap_or("best").to_string();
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
    let is_youtube = domain.contains("youtube.com") || domain.contains("youtu.be");

    let ctrl = Arc::new(AtomicU8::new(STATE_RUNNING));
    if let Ok(mut map) = state.controls.write() {
        map.insert(id.clone(), ctrl.clone());
    }
    state.remember_path(&id, dir.clone());

    emit_dl_with_error(&app, &id, &display_name, &url, &domain, 0, 0, 0.0, "downloading", Some(&dir), None);

    let id_bg = id.clone();
    let app_bg = app.clone();
    let disp_bg = display_name.clone();
    let url_bg = url.clone();
    let bin_bg = bin_path.clone();
    let state_bg = state.clone();
    let dir_bg = dir.clone();
    let local_bin_bg = local_bin.clone();
    let q_bg = q.clone();

    tokio::spawn(async move {
        if is_local && is_file_older_than_days(&local_bin_bg, 7) {
            try_update_local_ytdlp(&local_bin_bg).await;
        }

        let ff_ref = ffmpeg_opt.as_deref();
        let initial_args = build_ytdlp_args(&url_bg, &dir_bg, ff_ref, &q_bg, None, false);
        let (mut ok, mut cancelled, mut last_err, mut last_dest, mut last_total, mut last_dl) =
            run_ytdlp_attempt(
                &bin_bg,
                &initial_args,
                &app_bg,
                &state_bg,
                &id_bg,
                &disp_bg,
                &url_bg,
                &domain,
                &dir_bg,
                &ctrl,
            )
            .await;

        // Automatic fallback retries for YouTube SABR / format-unavailable / 403 errors
        if !ok && !cancelled && is_youtube && should_retry_ytdlp(&last_err) {
            if is_local {
                try_update_local_ytdlp(&local_bin_bg).await;
            }
            for client_spec in ["android", "tv,web_safari,mweb"] {
                if ctrl.load(Ordering::SeqCst) == STATE_CANCELLED {
                    cancelled = true;
                    break;
                }
                let retry_args = build_ytdlp_args(
                    &url_bg,
                    &dir_bg,
                    ff_ref,
                    &q_bg,
                    Some(client_spec),
                    true,
                );
                let res = run_ytdlp_attempt(
                    &bin_bg,
                    &retry_args,
                    &app_bg,
                    &state_bg,
                    &id_bg,
                    &disp_bg,
                    &url_bg,
                    &domain,
                    &dir_bg,
                    &ctrl,
                )
                .await;
                ok = res.0;
                cancelled = res.1;
                if !res.2.is_empty() {
                    last_err = res.2;
                }
                last_dest = res.3;
                last_total = res.4;
                last_dl = res.5;
                if ok || cancelled {
                    break;
                }
            }
        }

        if let Ok(mut map) = state_bg.controls.write() {
            map.remove(&id_bg);
        }

        if ok {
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
                friendly_ytdlp_error(&last_err, has_ffmpeg, &q_bg)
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
