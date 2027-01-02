use crate::adblock::{AdblockState, AUDIT_BOOTSTRAP_JS, AUDIT_ENGINE_JS, CONTENT_SHIELD_JS, GLOBAL_AD_CSS, OVERFLOW_CHECK_JS, YOUTUBE_AD_CSS};
use crate::downloads::{downloads_dir, DownloadsState};
use crate::power_tools::PowerToolsState;
use crate::region::{build_region_init_js, normalize_google_url, RegionState};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, WebviewBuilder};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Position, Rect, Size, WebviewUrl,
};
use tokio::sync::oneshot;
use url::Url;

pub const DEFAULT_CHROME_HEIGHT: f64 = 84.0;
const SPLIT_LABEL: &str = "split-right";

#[derive(Clone)]
pub struct TabMeta {
    pub label: String,
    pub tab_id: String,
    pub is_private: bool,
    pub shields_enabled: bool,
    pub blocked: u64,
    pub url: String,
    pub muted: bool,
}

#[derive(Clone)]
pub struct SplitState {
    pub enabled: bool,
    pub url: String,
    pub ratio: f64,
}

pub struct TabsState {
    pub tabs: RwLock<HashMap<String, TabMeta>>,
    pub active_tab_id: RwLock<Option<String>>,
    pub visible: RwLock<bool>,
    pub overlay_open: RwLock<bool>,
    pub chrome_height: RwLock<f64>,
    pub viewport_width: RwLock<Option<f64>>,
    pub split: RwLock<SplitState>,
    pub proxy_url: RwLock<Option<String>>,
    pub pending_evals: RwLock<HashMap<String, oneshot::Sender<Value>>>,
    pub eval_chunks: RwLock<HashMap<String, Vec<Option<String>>>>,
    pub data_dir: PathBuf,
}

impl TabsState {
    pub fn new(data_dir: PathBuf) -> Self {
        Self {
            tabs: RwLock::new(HashMap::new()),
            active_tab_id: RwLock::new(None),
            visible: RwLock::new(false),
            overlay_open: RwLock::new(false),
            chrome_height: RwLock::new(DEFAULT_CHROME_HEIGHT),
            viewport_width: RwLock::new(None),
            split: RwLock::new(SplitState {
                enabled: false,
                url: "https://developer.mozilla.org".to_string(),
                ratio: 0.5,
            }),
            proxy_url: RwLock::new(None),
            pending_evals: RwLock::new(HashMap::new()),
            eval_chunks: RwLock::new(HashMap::new()),
            data_dir,
        }
    }

    pub fn label_for(tab_id: &str) -> String {
        let safe: String = tab_id
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
            .collect();
        format!("tab-{}", safe)
    }

    pub fn current_proxy(&self) -> Option<String> {
        self.proxy_url.read().ok().and_then(|g| g.clone())
    }
}

/// Computes and applies exact DPI-scaled bounds for chrome, active tab, and optional split view.
pub fn layout_webviews(app: &AppHandle) {
    let window = match app.get_window("main") {
        Some(w) => w,
        None => return,
    };
    let scale = window.scale_factor().unwrap_or(1.0);
    let phys = match window.inner_size() {
        Ok(s) => s,
        Err(_) => return,
    };
    let logical = phys.to_logical::<f64>(scale);
    let w = logical.width.max(100.0);
    let h = logical.height.max(100.0);

    // Chrome always spans full window so popovers & overlays render freely on top
    if let Some(chrome) = app.get_webview("chrome") {
        let _ = chrome.set_bounds(Rect {
            position: Position::Logical(LogicalPosition::new(0.0, 0.0)),
            size: Size::Logical(LogicalSize::new(w, h)),
        });
    }

    let tabs_state = app.state::<Arc<TabsState>>();
    let chrome_h = tabs_state
        .chrome_height
        .read()
        .map(|g| *g)
        .unwrap_or(DEFAULT_CHROME_HEIGHT)
        .clamp(48.0, 180.0);
    let content_h = (h - chrome_h).max(1.0);
    let is_visible = tabs_state.visible.read().map(|g| *g).unwrap_or(false);
    let overlay_open = tabs_state.overlay_open.read().map(|g| *g).unwrap_or(false);
    let active_id = tabs_state.active_tab_id.read().ok().and_then(|g| g.clone());
    let viewport_w = tabs_state.viewport_width.read().ok().and_then(|g| *g);
    let split = tabs_state
        .split
        .read()
        .map(|g| g.clone())
        .unwrap_or(SplitState {
            enabled: false,
            url: "https://developer.mozilla.org".to_string(),
            ratio: 0.5,
        });

    let show_content = is_visible && !overlay_open;
    let left_w = if split.enabled && show_content {
        (w * split.ratio.clamp(0.3, 0.7)).round()
    } else {
        w
    };

    let (target_x, target_w) = match viewport_w {
        Some(vw) if !split.enabled && vw > 0.0 && vw < left_w => (((left_w - vw) / 2.0).max(0.0), vw),
        _ => (0.0, left_w),
    };

    let labels: Vec<(String, String)> = tabs_state
        .tabs
        .read()
        .map(|m| m.values().map(|t| (t.tab_id.clone(), t.label.clone())).collect())
        .unwrap_or_default();

    for (tid, lbl) in labels {
        if let Some(wv) = app.get_webview(&lbl) {
            if show_content && active_id.as_deref() == Some(tid.as_str()) {
                let _ = wv.set_bounds(Rect {
                    position: Position::Logical(LogicalPosition::new(target_x, chrome_h)),
                    size: Size::Logical(LogicalSize::new(target_w.max(1.0), content_h)),
                });
                let _ = wv.show();
            } else {
                let _ = wv.hide();
            }
        }
    }

    if let Some(split_wv) = app.get_webview(SPLIT_LABEL) {
        if show_content && split.enabled {
            let right_w = (w - left_w).max(1.0);
            let _ = split_wv.set_bounds(Rect {
                position: Position::Logical(LogicalPosition::new(left_w, chrome_h)),
                size: Size::Logical(LogicalSize::new(right_w, content_h)),
            });
            let _ = split_wv.show();
        } else {
            let _ = split_wv.hide();
        }
    }
}

/// Builds the full initialization script injected into every child web tab before page scripts run.
/// Includes:
///  1. Regional navigator.language/languages spoof + Google/Gmail RU redirect guard
///  2. Subtle automation flag hiding (preserving native WebView2 Edge UA & Client Hints for Gmail login)
///  3. Subresource adblock wrappers for fetch, XHR, sendBeacon, script/iframe src
///  4. Shared global + YouTube cosmetic CSS & content-shield.js + audit-bootstrap.js
///  5. UserScripts & Forced Dark Mode overrides
///  6. Chunked document.title IPC result return helper (`window.__rnReturn`)
fn build_tab_init_script(app: &AppHandle, shields_enabled: bool) -> String {
    let region_state = app.state::<Arc<RegionState>>();
    let adblock_state = app.state::<Arc<AdblockState>>();
    let power_state = app.state::<Arc<PowerToolsState>>();

    let region = region_state.snapshot();
    let region_js = build_region_init_js(&region);
    let domains_json = adblock_state.domains_json_array();
    let global_css_json = serde_json::to_string(GLOBAL_AD_CSS).unwrap_or_else(|_| "\"\"".to_string());
    let yt_css_json = serde_json::to_string(YOUTUBE_AD_CSS).unwrap_or_else(|_| "\"\"".to_string());
    let userscripts_js = power_state.user_scripts_js();
    let safety_enabled = power_state
        .site_safety_enabled
        .read()
        .map(|g| *g)
        .unwrap_or(true);

    format!(
        r#"{region_js}
(() => {{
  // Native WebView2 already sets navigator.webdriver = false via --disable-blink-features=AutomationControlled;
  // do NOT override Navigator.prototype.webdriver in JS or Google BotGuard flags it as tampered.

  // Chunked CSP-proof result return bridge via document.title (intercepted & stripped by Rust)
  window.__rnReturn = (reqId, payloadObj) => {{
    try {{
      const origTitle = document.title;
      const raw = JSON.stringify(payloadObj);
      const chunkSize = 1800;
      const total = Math.max(1, Math.ceil(raw.length / chunkSize));
      for (let i = 0; i < total; i++) {{
        const part = raw.slice(i * chunkSize, (i + 1) * chunkSize);
        document.title = '__RN_MSG__:' + reqId + ':' + i + ':' + total + ':' + part;
      }}
      setTimeout(() => {{ try {{ if (document.title.startsWith('__RN_MSG__:')) document.title = origTitle; }} catch {{}} }}, 40);
    }} catch (e) {{}}
  }};

  window.__rustnetShieldsEnabled = {shields_enabled};
  window.__rustnetSafetyEnabled = {safety_enabled};
  const hostNow = (location.hostname || '').toLowerCase();
  const isYT = hostNow === 'youtube.com' || hostNow.endsWith('.youtube.com') || hostNow.endsWith('.youtube-nocookie.com');
  const isGoogleCore = hostNow === 'google.com' || /^www\.google\.[a-z.]+$/.test(hostNow) || /^accounts\.google\.[a-z.]+$/.test(hostNow) || hostNow === 'mail.google.com' || hostNow === 'recaptcha.net' || hostNow.endsWith('.recaptcha.net') || hostNow === 'gstatic.com' || hostNow.endsWith('.gstatic.com');
  window.__rustnetAdCssText = isGoogleCore ? '' : ({global_css_json} + (isYT ? ('\n' + {yt_css_json}) : ''));

  // Subresource Adblock Interceptor (fetch, XHR, sendBeacon)
  const AD_DOMAINS = new Set({domains_json});
  const AD_PATH_RE = /(\/youtubei\/v1\/player\/ad_break|\/pagead\/|\/api\/stats\/ads|\/api\/stats\/atr|\/get_midroll_info|\/ptracking|\/adserver\/|\/adservice\/|\/adsystem\/|\/prebid[\w.-]*\.js|\/gpt\/pubads|\/show_ads\.js|\/adsbygoogle\.js|\/popunder[\w.-]*\.js|\/pop\.php|\/afu\.php|\/apu\.php|\/ntfc\.php|\/aclib\.js|\/in-page[-_]?push|\/vignette[\w.-]*\.js|\/interstitial[\w.-]*\.js|\/doubleclick\.net|\/googlesyndication\.com|\/vast[\w.-]*\.xml|\/vpaid[\w.-]*\.js|\/adclick|\/adview)/i;
  const SAFE_RE = /(^|\.)(primevideo\.com|primevideo\.tv|amazonvideo\.com|media-amazon\.com|disneyplus\.com|netflix\.com|nflxvideo\.net|max\.com|hbomax\.com|starplus\.com|paramountplus\.com|hulu\.com|tv\.apple\.com|crunchyroll\.com|open\.spotify\.com|scdn\.co|gstatic\.com|googleusercontent\.com|recaptcha\.net|hcaptcha\.com|firebaseapp\.com|mail\.google\.com|accounts\.youtube\.com|myaccount\.google\.com|apis\.google\.com|waa-pa\.googleapis\.com|signaler-pa\.googleapis\.com|peoplestack-pa\.googleapis\.com|notifications-pa\.googleapis\.com|gmail\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|firestore\.googleapis\.com)$/i;

  const isAdHost = (h) => {{
    let cur = (h || '').toLowerCase().replace(/\.$/, '');
    while (cur) {{
      if (AD_DOMAINS.has(cur)) return true;
      const dot = cur.indexOf('.');
      if (dot === -1) break;
      cur = cur.slice(dot + 1);
    }}
    return false;
  }};

  const shouldBlockSub = (rawUrl) => {{
    if (!window.__rustnetShieldsEnabled || !rawUrl) return false;
    try {{
      const u = new URL(String(rawUrl), location.href);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
      const h = u.hostname.toLowerCase();
      if (SAFE_RE.test(h) && !h.includes('amazon-adsystem')) return false;
      if (h.startsWith('accounts.google.') || h.startsWith('www.google.')) return false;
      if (isAdHost(h) || AD_PATH_RE.test(u.href)) return true;
    }} catch {{}}
    return false;
  }};

  let rnBlockedSent = 0;
  const notifyBlocked = () => {{
    rnBlockedSent += 1;
    try {{
      const prev = document.title;
      document.title = '__RN_BLK__:' + rnBlockedSent;
      setTimeout(() => {{ try {{ if (document.title.startsWith('__RN_BLK__:')) document.title = prev; }} catch {{}} }}, 30);
    }} catch {{}}
  }};

  if (!isGoogleCore) {{
    try {{
      const origFetch = window.fetch;
      if (typeof origFetch === 'function') {{
        window.fetch = function (input, init) {{
          const u = typeof input === 'string' ? input : (input && input.url ? input.url : '');
          if (shouldBlockSub(u)) {{
            notifyBlocked();
            return Promise.resolve(new Response('', {{ status: 204, statusText: 'Blocked by RustNet Shields' }}));
          }}
          return origFetch.call(this, input, init);
        }};
      }}
    }} catch (e) {{}}

    try {{
      const origOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function (method, url) {{
        if (shouldBlockSub(url)) {{
          notifyBlocked();
          this.__rnBlocked = true;
          return origOpen.call(this, method, 'data:text/plain;charset=utf-8,', false);
        }}
        return origOpen.apply(this, arguments);
      }};
    }} catch (e) {{}}

    try {{
      if (typeof navigator.sendBeacon === 'function') {{
        const origBeacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = function (url, data) {{
          if (shouldBlockSub(url)) {{
            notifyBlocked();
            return true;
          }}
          return origBeacon(url, data);
        }};
      }}
    }} catch (e) {{}}
  }}
}})();
{AUDIT_BOOTSTRAP_JS}
{CONTENT_SHIELD_JS}
{userscripts_js}
"#,
    )
}

fn handle_title_ipc(app: &AppHandle, tab_id: &str, raw_title: String) -> bool {
    // 1. Subresource block counter pulse
    if let Some(rest) = raw_title.strip_prefix("__RN_BLK__:") {
        if let Ok(n) = rest.trim().parse::<u64>() {
            let tabs_state = app.state::<Arc<TabsState>>();
            if let Ok(mut map) = tabs_state.tabs.write() {
                if let Some(meta) = map.get_mut(tab_id) {
                    if n > meta.blocked {
                        meta.blocked = n;
                    } else {
                        meta.blocked += 1;
                    }
                    let count = meta.blocked;
                    let _ = app.emit("rustnet:blocked-count", json!({ "tabId": tab_id, "count": count }));
                }
            };
        }
        return true;
    }

    // 2. Chunked eval result message: __RN_MSG__:<reqId>:<idx>:<total>:<chunk>
    if let Some(rest) = raw_title.strip_prefix("__RN_MSG__:") {
        let mut parts = rest.splitn(4, ':');
        let req_id = match parts.next() {
            Some(x) => x.to_string(),
            None => return true,
        };
        let idx: usize = match parts.next().and_then(|s| s.parse::<usize>().ok()) {
            Some(x) => x,
            None => return true,
        };
        let total: usize = match parts.next().and_then(|s| s.parse::<usize>().ok()) {
            Some(x) => x.max(1),
            None => return true,
        };
        let chunk = parts.next().unwrap_or("").to_string();

        let tabs_state = app.state::<Arc<TabsState>>();
        let assembled = if let Ok(mut map) = tabs_state.eval_chunks.write() {
            let slots = map
                .entry(req_id.clone())
                .or_insert_with(|| vec![None; total]);
            if idx < slots.len() {
                slots[idx] = Some(chunk);
            }
            if slots.iter().all(|s| s.is_some()) {
                let full: String = slots
                    .iter()
                    .filter_map(|s| s.as_deref())
                    .collect::<Vec<_>>()
                    .join("");
                map.remove(&req_id);
                Some(full)
            } else {
                None
            }
        } else {
            None
        };

        if let Some(full_json) = assembled {
            let parsed = serde_json::from_str::<Value>(&full_json)
                .unwrap_or_else(|_| json!({ "ok": false, "error": "Invalid JSON response" }));
            if let Ok(mut pending) = tabs_state.pending_evals.write() {
                if let Some(tx) = pending.remove(&req_id) {
                    let _ = tx.send(parsed);
                }
            };
        }
        return true;
    }

    false
}

pub async fn eval_with_result(app: &AppHandle, tab_id: &str, js_returning_expr: &str, timeout_ms: u64) -> Value {
    let label = TabsState::label_for(tab_id);
    let wv = match app.get_webview(&label) {
        Some(w) => w,
        None => return json!({ "ok": false, "error": "Pestaña no disponible" }),
    };

    let req_id = format!(
        "r{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(1)
    );
    let (tx, rx) = oneshot::channel::<Value>();
    let tabs_state = app.state::<Arc<TabsState>>();
    if let Ok(mut map) = tabs_state.pending_evals.write() {
        map.insert(req_id.clone(), tx);
    }

    let clean_expr = js_returning_expr.trim().trim_end_matches(';');
    let wrapper = format!(
        r#"(() => {{
  try {{
    const __res = ({clean_expr});
    if (window.__rnReturn) window.__rnReturn("{req_id}", __res);
  }} catch (e) {{
    if (window.__rnReturn) window.__rnReturn("{req_id}", {{ ok: false, error: String(e && e.message || e) }});
  }}
}})();"#,
    );

    if let Err(e) = wv.eval(&wrapper) {
        if let Ok(mut map) = tabs_state.pending_evals.write() {
            map.remove(&req_id);
        }
        return json!({ "ok": false, "error": e.to_string() });
    }

    match tokio::time::timeout(Duration::from_millis(timeout_ms), rx).await {
        Ok(Ok(val)) => val,
        _ => {
            if let Ok(mut map) = tabs_state.pending_evals.write() {
                map.remove(&req_id);
            }
            json!({ "ok": false, "error": "Tiempo de espera agotado al inspeccionar la página" })
        }
    }
}

/// Opens or navigates a child Webview tab (MUST run in an async command to avoid Windows WebView2 deadlocks).
pub async fn open_or_navigate_tab(
    app: &AppHandle,
    tab_id: String,
    raw_url: String,
    is_private: bool,
    profile_id: Option<String>,
) -> Result<(), String> {
    let region_state = app.state::<Arc<RegionState>>();
    let region = region_state.snapshot();
    let effective_url = normalize_google_url(&raw_url, &region, true).unwrap_or(raw_url);

    let parsed = Url::parse(&effective_url).map_err(|e| format!("URL inválida: {}", e))?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Solo se admiten direcciones http/https".to_string());
    }

    let tabs_state = app.state::<Arc<TabsState>>();
    let label = TabsState::label_for(&tab_id);

    {
        if let Ok(mut active) = tabs_state.active_tab_id.write() {
            *active = Some(tab_id.clone());
        }
        if let Ok(mut vis) = tabs_state.visible.write() {
            *vis = true;
        };
    }

    if let Some(existing) = app.get_webview(&label) {
        if let Ok(mut map) = tabs_state.tabs.write() {
            if let Some(meta) = map.get_mut(&tab_id) {
                meta.url = parsed.to_string();
                meta.blocked = 0;
            }
        }
        let _ = existing.navigate(parsed);
        layout_webviews(app);
        return Ok(());
    }

    let window = app.get_window("main").ok_or("Ventana principal no encontrada")?;
    let init_js = build_tab_init_script(app, true);
    let proxy_opt = tabs_state.current_proxy();

    let mut builder = WebviewBuilder::new(&label, WebviewUrl::External(parsed.clone()))
        .incognito(is_private)
        .initialization_script(&init_js);

    // Separate persistent WebView2 profile folder per custom profile (when not incognito)
    if !is_private {
        let safe_prof = profile_id
            .as_deref()
            .unwrap_or("default")
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
            .collect::<String>();
        let prof_dir = tabs_state.data_dir.join("profiles").join(safe_prof);
        let _ = std::fs::create_dir_all(&prof_dir);
        builder = builder.data_directory(prof_dir);
    }

    if let Some(proxy_str) = proxy_opt {
        if let Ok(pu) = Url::parse(&proxy_str) {
            builder = builder.proxy_url(pu);
        }
    }

    let app_nav = app.clone();
    let tid_nav = tab_id.clone();
    builder = builder.on_navigation(move |next_url| {
        let u_str = next_url.to_string();
        if !u_str.starts_with("http://") && !u_str.starts_with("https://") {
            return true;
        }
        // Rewrite google.ru / ?hl=ru automatically
        let r_state = app_nav.state::<Arc<RegionState>>();
        let reg = r_state.snapshot();
        if let Some(rewritten) = normalize_google_url(&u_str, &reg, false) {
            let lbl = TabsState::label_for(&tid_nav);
            if let Some(wv) = app_nav.get_webview(&lbl) {
                if let Ok(ru) = Url::parse(&rewritten) {
                    let _ = wv.navigate(ru);
                    return false;
                }
            }
        }
        // Check ad/popunder domain blocking on cross-site redirects
        let t_state = app_nav.state::<Arc<TabsState>>();
        let shields_on = t_state
            .tabs
            .read()
            .ok()
            .and_then(|m| m.get(&tid_nav).map(|t| t.shields_enabled))
            .unwrap_or(true);
        if shields_on {
            let ab = app_nav.state::<Arc<AdblockState>>();
            let pt = app_nav.state::<Arc<PowerToolsState>>();
            let custom_rules = pt.enabled_rule_strings();
            if ab.should_block_navigation(&u_str, &custom_rules) {
                if let Ok(mut m) = t_state.tabs.write() {
                    if let Some(meta) = m.get_mut(&tid_nav) {
                        meta.blocked += 1;
                        let count = meta.blocked;
                        let _ = app_nav.emit(
                            "rustnet:blocked-count",
                            json!({ "tabId": tid_nav, "count": count }),
                        );
                    }
                }
                pt.push_block_log(json!({
                    "id": format!("blk-{}", SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0)),
                    "tabId": tid_nav,
                    "host": next_url.host_str().unwrap_or(""),
                    "url": u_str,
                    "rule": "adblock-nav",
                    "type": "navigation",
                    "timestamp": chrono::Local::now().format("%H:%M:%S").to_string(),
                }));
                return false;
            }
        }
        true
    });

    let app_win = app.clone();
    let tid_win = tab_id.clone();
    builder = builder.on_new_window(move |target_url, _features| {
        let u_str = target_url.to_string();
        if u_str.starts_with("http://") || u_str.starts_with("https://") {
            let t_state = app_win.state::<Arc<TabsState>>();
            let (shields_on, is_priv) = t_state
                .tabs
                .read()
                .ok()
                .and_then(|m| m.get(&tid_win).map(|t| (t.shields_enabled, t.is_private)))
                .unwrap_or((true, is_private));

            if shields_on {
                let ab = app_win.state::<Arc<AdblockState>>();
                let pt = app_win.state::<Arc<PowerToolsState>>();
                if ab.should_block_navigation(&u_str, &pt.enabled_rule_strings()) {
                    if let Ok(mut m) = t_state.tabs.write() {
                        if let Some(meta) = m.get_mut(&tid_win) {
                            meta.blocked += 1;
                            let _ = app_win.emit(
                                "rustnet:blocked-count",
                                json!({ "tabId": tid_win, "count": meta.blocked }),
                            );
                        }
                    }
                    return NewWindowResponse::Deny;
                }
            }
            let _ = app_win.emit(
                "rustnet:open-url-in-new-tab",
                json!({ "url": u_str, "isPrivate": is_priv }),
            );
        }
        NewWindowResponse::Deny
    });

    let app_load = app.clone();
    let tid_load = tab_id.clone();
    builder = builder.on_page_load(move |wv, payload| {
        let url_str = payload.url().to_string();
        let is_started = matches!(payload.event(), PageLoadEvent::Started);
        let t_state = app_load.state::<Arc<TabsState>>();
        let blocked = if let Ok(mut m) = t_state.tabs.write() {
            if let Some(meta) = m.get_mut(&tid_load) {
                meta.url = url_str.clone();
                if is_started {
                    meta.blocked = 0;
                }
                meta.blocked
            } else {
                0
            }
        } else {
            0
        };
        if !is_started {
            let skip_eval = Url::parse(&url_str)
                .ok()
                .and_then(|u| u.host_str().map(|h| h.to_ascii_lowercase()))
                .map(|h| {
                    h == "google.com"
                        || h.starts_with("www.google.")
                        || h.starts_with("accounts.google.")
                        || h == "mail.google.com"
                        || h == "recaptcha.net"
                        || h.ends_with(".recaptcha.net")
                        || h == "gstatic.com"
                        || h.ends_with(".gstatic.com")
                })
                .unwrap_or(false);
            if !skip_eval {
                let _ = wv.eval("if(window.__rustnetShieldsEnabled&&window.__rustnetAdCssText&&document.documentElement&&!document.getElementById('rustnet-ad-css')){const s=document.createElement('style');s.id='rustnet-ad-css';s.textContent=window.__rustnetAdCssText;(document.head||document.documentElement).appendChild(s);}");
            }
        }
        let _ = app_load.emit(
            "rustnet:tab-updated",
            json!({
                "tabId": tid_load,
                "url": url_str,
                "loading": is_started,
                "blocked": blocked,
                "canGoBack": true,
                "canGoForward": true,
            }),
        );
    });

    let app_title = app.clone();
    let tid_title = tab_id.clone();
    builder = builder.on_document_title_changed(move |_wv, title| {
        if handle_title_ipc(&app_title, &tid_title, title.clone()) {
            return;
        }
        let _ = app_title.emit(
            "rustnet:tab-updated",
            json!({
                "tabId": tid_title,
                "title": title,
            }),
        );
    });

    let app_dl = app.clone();
    builder = builder.on_download(move |_wv, event| match event {
        DownloadEvent::Requested { url, destination } => {
            let dl_dir = downloads_dir();
            let _ = std::fs::create_dir_all(&dl_dir);
            let fname = destination
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("download.bin")
                .to_string();
            let final_dest = dl_dir.join(&fname);
            *destination = final_dest.clone();
            let id = format!(
                "dl-wv-{}",
                SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .map(|d| d.as_millis())
                    .unwrap_or(1)
            );
            let dl_state = app_dl.state::<Arc<DownloadsState>>();
            dl_state.remember_path(&id, final_dest.clone());
            let _ = app_dl.emit(
                "rustnet:download-update",
                json!({
                    "id": id,
                    "filename": fname,
                    "url": url.to_string(),
                    "domain": url.host_str().unwrap_or("download"),
                    "totalMb": 0.0,
                    "downloadedMb": 0.0,
                    "status": "downloading",
                    "savePath": final_dest.to_string_lossy().to_string(),
                }),
            );
            true
        }
        DownloadEvent::Finished { url, path, success } => {
            let fname = path
                .as_ref()
                .and_then(|p| p.file_name())
                .and_then(|s| s.to_str())
                .unwrap_or("download.bin")
                .to_string();
            let id = format!(
                "dl-wv-fin-{}",
                SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .map(|d| d.as_millis())
                    .unwrap_or(1)
            );
            if let Some(ref p) = path {
                let dl_state = app_dl.state::<Arc<DownloadsState>>();
                dl_state.remember_path(&id, p.clone());
            }
            let _ = app_dl.emit(
                "rustnet:download-update",
                json!({
                    "id": id,
                    "filename": fname,
                    "url": url.to_string(),
                    "domain": url.host_str().unwrap_or("download"),
                    "totalMb": 1.0,
                    "downloadedMb": if success { 1.0 } else { 0.0 },
                    "status": if success { "completed" } else { "cancelled" },
                    "savePath": path.as_ref().map(|p| p.to_string_lossy().to_string()),
                }),
            );
            true
        }
        _ => true,
    });

    let scale = window.scale_factor().unwrap_or(1.0);
    let phys = window.inner_size().unwrap_or(tauri::PhysicalSize::new(1320, 860));
    let logical = phys.to_logical::<f64>(scale);
    let chrome_h = tabs_state
        .chrome_height
        .read()
        .map(|g| *g)
        .unwrap_or(DEFAULT_CHROME_HEIGHT);

    window
        .add_child(
            builder,
            LogicalPosition::new(0.0, chrome_h),
            LogicalSize::new(logical.width.max(100.0), (logical.height - chrome_h).max(100.0)),
        )
        .map_err(|e| format!("No se pudo crear la pestaña web: {}", e))?;

    if let Ok(mut map) = tabs_state.tabs.write() {
        map.insert(
            tab_id.clone(),
            TabMeta {
                label,
                tab_id,
                is_private,
                shields_enabled: true,
                blocked: 0,
                url: parsed.to_string(),
                muted: false,
            },
        );
    }

    layout_webviews(app);
    Ok(())
}

pub async fn configure_split_view(
    app: &AppHandle,
    enabled: bool,
    raw_url: Option<String>,
    ratio: Option<f64>,
) -> Value {
    let tabs_state = app.state::<Arc<TabsState>>();
    let next_state = if let Ok(mut s) = tabs_state.split.write() {
        s.enabled = enabled;
        if let Some(u) = raw_url {
            if u.starts_with("http://") || u.starts_with("https://") {
                s.url = u;
            }
        }
        if let Some(r) = ratio {
            s.ratio = r.clamp(0.3, 0.7);
        }
        s.clone()
    } else {
        return json!({ "ok": false, "enabled": false, "url": "", "ratio": 0.5 });
    };

    if enabled {
        let target = Url::parse(&next_state.url)
            .unwrap_or_else(|_| Url::parse("https://developer.mozilla.org").unwrap());
        if let Some(existing) = app.get_webview(SPLIT_LABEL) {
            let _ = existing.navigate(target);
        } else if let Some(window) = app.get_window("main") {
            let init_js = build_tab_init_script(app, true);
            let builder = WebviewBuilder::new(SPLIT_LABEL, WebviewUrl::External(target))
                .initialization_script(&init_js);
            let scale = window.scale_factor().unwrap_or(1.0);
            let phys = window.inner_size().unwrap_or(tauri::PhysicalSize::new(1320, 860));
            let logical = phys.to_logical::<f64>(scale);
            let chrome_h = tabs_state.chrome_height.read().map(|g| *g).unwrap_or(DEFAULT_CHROME_HEIGHT);
            let half = (logical.width * next_state.ratio).max(200.0);
            let _ = window.add_child(
                builder,
                LogicalPosition::new(half, chrome_h),
                LogicalSize::new((logical.width - half).max(100.0), (logical.height - chrome_h).max(100.0)),
            );
        }
    }

    layout_webviews(app);
    json!({
        "ok": true,
        "enabled": next_state.enabled,
        "url": next_state.url,
        "ratio": next_state.ratio,
    })
}

pub fn reader_mode_script(is_dark: bool, exit_label: &str, no_content_label: &str) -> String {
    let bg = if is_dark { "#0F131D" } else { "#FAF7F2" };
    let fg = if is_dark { "#E8ECF4" } else { "#1F2430" };
    let exit_j = serde_json::to_string(exit_label).unwrap_or_else(|_| "\"Salir de lectura\"".to_string());
    let no_j = serde_json::to_string(no_content_label).unwrap_or_else(|_| "\"Sin contenido legible\"".to_string());
    format!(
        r#"(() => {{
  const ID = 'rustnet-reader-overlay';
  const ex = document.getElementById(ID);
  if (ex) {{ ex.remove(); document.documentElement.style.overflow = ''; return {{ ok: true, active: false }}; }}
  const root = document.querySelector('article, main, [role="main"]') || document.body;
  const blocks = [];
  root.querySelectorAll('h1,h2,h3,p,blockquote,pre,li').forEach(el => {{
    const tx = (el.innerText || '').trim();
    if (tx.length < 20 && !/^H[1-3]$/.test(el.tagName)) return;
    if (blocks.length < 180) blocks.push({{ tag: el.tagName, text: tx }});
  }});
  if (blocks.length < 2) return {{ ok: false, active: false, reason: {no_j} }};
  const ov = document.createElement('div');
  ov.id = ID;
  ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;overflow-y:auto;padding:36px 24px 96px;font-family:Georgia,serif;line-height:1.72;background:{bg};color:{fg};';
  const btn = document.createElement('button');
  btn.textContent = {exit_j};
  btn.style.cssText = 'position:fixed;top:16px;right:20px;z-index:2;padding:8px 16px;border-radius:999px;border:none;background:#2563EB;color:#fff;font-family:system-ui,sans-serif;font-weight:600;font-size:13px;cursor:pointer;';
  btn.onclick = () => {{ ov.remove(); document.documentElement.style.overflow = ''; }};
  ov.appendChild(btn);
  const wrap = document.createElement('div');
  wrap.style.cssText = 'max-width:740px;margin:20px auto 0;';
  const h = document.createElement('h1');
  h.textContent = document.title || '';
  h.style.cssText = 'font-size:28px;line-height:1.25;margin-bottom:24px;font-family:system-ui,sans-serif;';
  wrap.appendChild(h);
  blocks.forEach(b => {{
    const n = document.createElement(b.tag === 'LI' ? 'p' : b.tag.toLowerCase());
    n.textContent = b.text;
    n.style.cssText = /^H[1-3]$/.test(b.tag) ? 'font-family:system-ui,sans-serif;margin:26px 0 10px;' : 'margin:0 0 16px;font-size:18px;';
    wrap.appendChild(n);
  }});
  ov.appendChild(wrap);
  document.documentElement.appendChild(ov);
  document.documentElement.style.overflow = 'hidden';
  return {{ ok: true, active: true }};
}})()"#,
    )
}

pub fn audit_script() -> &'static str {
    AUDIT_ENGINE_JS
}

pub fn overflow_script() -> &'static str {
    OVERFLOW_CHECK_JS
}
