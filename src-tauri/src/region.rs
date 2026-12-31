use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::RwLock;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkRegionState {
    pub country_code: String,
    pub country_name: String,
    pub accept_language: String,
    pub navigator_languages: Vec<String>,
    pub hl: String,
    pub gl: String,
    pub google_domain: String,
    pub ui_lang: String,
    pub mode: String, // "auto" or ISO-2 country code
    pub ip: String,
    pub source: String, // "ip" | "timezone" | "manual" | "fallback"
    pub detected_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct PersistedRegionConfig {
    pub mode: String,
    pub last_region: Option<NetworkRegionState>,
}

pub struct RegionState {
    pub current: RwLock<NetworkRegionState>,
    pub mode: RwLock<String>,
    pub config_path: PathBuf,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn region_tuple(code: &str) -> Option<(&'static str, &'static str, &'static str, &'static [&'static str], &'static str, &'static str, &'static str, &'static str)> {
    match code {
        "AR" => Some(("AR", "Argentina", "es-AR,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-AR", "es-419", "es", "en"], "es-419", "AR", "www.google.com.ar", "es")),
        "ES" => Some(("ES", "España", "es-ES,es;q=0.9,en;q=0.8", &["es-ES", "es", "en"], "es", "ES", "www.google.es", "es")),
        "MX" => Some(("MX", "México", "es-MX,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-MX", "es-419", "es", "en"], "es-419", "MX", "www.google.com.mx", "es")),
        "CO" => Some(("CO", "Colombia", "es-CO,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-CO", "es-419", "es", "en"], "es-419", "CO", "www.google.com.co", "es")),
        "CL" => Some(("CL", "Chile", "es-CL,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-CL", "es-419", "es", "en"], "es-419", "CL", "www.google.cl", "es")),
        "PE" => Some(("PE", "Perú", "es-PE,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-PE", "es-419", "es", "en"], "es-419", "PE", "www.google.com.pe", "es")),
        "UY" => Some(("UY", "Uruguay", "es-UY,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-UY", "es-419", "es", "en"], "es-419", "UY", "www.google.com.uy", "es")),
        "VE" => Some(("VE", "Venezuela", "es-VE,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-VE", "es-419", "es", "en"], "es-419", "VE", "www.google.co.ve", "es")),
        "EC" => Some(("EC", "Ecuador", "es-EC,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-EC", "es-419", "es", "en"], "es-419", "EC", "www.google.com.ec", "es")),
        "BO" => Some(("BO", "Bolivia", "es-BO,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-BO", "es-419", "es", "en"], "es-419", "BO", "www.google.com.bo", "es")),
        "PY" => Some(("PY", "Paraguay", "es-PY,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-PY", "es-419", "es", "en"], "es-419", "PY", "www.google.com.py", "es")),
        "CR" => Some(("CR", "Costa Rica", "es-CR,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-CR", "es-419", "es", "en"], "es-419", "CR", "www.google.co.cr", "es")),
        "PA" => Some(("PA", "Panamá", "es-PA,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-PA", "es-419", "es", "en"], "es-419", "PA", "www.google.com.pa", "es")),
        "DO" => Some(("DO", "República Dominicana", "es-DO,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-DO", "es-419", "es", "en"], "es-419", "DO", "www.google.com.do", "es")),
        "GT" => Some(("GT", "Guatemala", "es-GT,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-GT", "es-419", "es", "en"], "es-419", "GT", "www.google.com.gt", "es")),
        "HN" => Some(("HN", "Honduras", "es-HN,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-HN", "es-419", "es", "en"], "es-419", "HN", "www.google.hn", "es")),
        "SV" => Some(("SV", "El Salvador", "es-SV,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-SV", "es-419", "es", "en"], "es-419", "SV", "www.google.com.sv", "es")),
        "NI" => Some(("NI", "Nicaragua", "es-NI,es-419;q=0.9,es;q=0.8,en;q=0.7", &["es-NI", "es-419", "es", "en"], "es-419", "NI", "www.google.com.ni", "es")),
        "PR" => Some(("PR", "Puerto Rico", "es-PR,es-419;q=0.9,en-US;q=0.8,en;q=0.7", &["es-PR", "es-419", "en-US", "en"], "es-419", "PR", "www.google.com.pr", "es")),
        "US" => Some(("US", "United States", "en-US,en;q=0.9,es;q=0.6", &["en-US", "en"], "en", "US", "www.google.com", "en")),
        "GB" => Some(("GB", "United Kingdom", "en-GB,en;q=0.9", &["en-GB", "en"], "en-GB", "GB", "www.google.co.uk", "en")),
        "CA" => Some(("CA", "Canada", "en-CA,en;q=0.9,fr-CA;q=0.7", &["en-CA", "en", "fr-CA"], "en", "CA", "www.google.ca", "en")),
        "AU" => Some(("AU", "Australia", "en-AU,en;q=0.9", &["en-AU", "en"], "en", "AU", "www.google.com.au", "en")),
        "BR" => Some(("BR", "Brasil", "pt-BR,pt;q=0.9,en;q=0.8", &["pt-BR", "pt", "en"], "pt-BR", "BR", "www.google.com.br", "pt")),
        "PT" => Some(("PT", "Portugal", "pt-PT,pt;q=0.9,en;q=0.8", &["pt-PT", "pt", "en"], "pt-PT", "PT", "www.google.pt", "pt")),
        "FR" => Some(("FR", "France", "fr-FR,fr;q=0.9,en;q=0.8", &["fr-FR", "fr", "en"], "fr", "FR", "www.google.fr", "fr")),
        "DE" => Some(("DE", "Deutschland", "de-DE,de;q=0.9,en;q=0.8", &["de-DE", "de", "en"], "de", "DE", "www.google.de", "en")),
        "IT" => Some(("IT", "Italia", "it-IT,it;q=0.9,en;q=0.8", &["it-IT", "it", "en"], "it", "IT", "www.google.it", "en")),
        "JP" => Some(("JP", "Japan", "ja-JP,ja;q=0.9,en;q=0.8", &["ja-JP", "ja", "en"], "ja", "JP", "www.google.co.jp", "en")),
        "RU" => Some(("RU", "Russia", "ru-RU,ru;q=0.9,en;q=0.7", &["ru-RU", "ru", "en"], "ru", "RU", "www.google.ru", "en")),
        _ => None,
    }
}

pub fn profile_for_country(raw_code: &str, fallback_name: Option<&str>, mode: &str, ip: &str, source: &str) -> NetworkRegionState {
    let code = raw_code.trim().to_uppercase();
    if let Some((cc, name, accept, langs, hl, gl, domain, ui)) = region_tuple(&code) {
        return NetworkRegionState {
            country_code: cc.to_string(),
            country_name: name.to_string(),
            accept_language: accept.to_string(),
            navigator_languages: langs.iter().map(|s| s.to_string()).collect(),
            hl: hl.to_string(),
            gl: gl.to_string(),
            google_domain: domain.to_string(),
            ui_lang: ui.to_string(),
            mode: mode.to_string(),
            ip: ip.to_string(),
            source: source.to_string(),
            detected_at: now_ms(),
        };
    }

    let cc = if code.len() == 2 && code.chars().all(|c| c.is_ascii_alphabetic()) {
        code
    } else {
        "AR".to_string()
    };

    NetworkRegionState {
        country_code: cc.clone(),
        country_name: fallback_name.unwrap_or(&cc).to_string(),
        accept_language: "es-419,es;q=0.9,en;q=0.8".to_string(),
        navigator_languages: vec!["es-419".to_string(), "es".to_string(), "en".to_string()],
        hl: "es-419".to_string(),
        gl: cc,
        google_domain: "www.google.com".to_string(),
        ui_lang: "es".to_string(),
        mode: mode.to_string(),
        ip: ip.to_string(),
        source: source.to_string(),
        detected_at: now_ms(),
    }
}

pub fn default_config_path() -> PathBuf {
    dirs::data_local_dir()
        .or_else(dirs::config_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("dev.rustnet.browser")
        .join("rustnet-region.json")
}

/// Reads persisted region before Tauri creates WebView2 so `--lang` & `--accept-lang` apply on first navigation.
pub fn read_startup_region_args() -> Option<(String, String)> {
    let path = default_config_path();
    let raw = fs::read_to_string(path).ok()?;
    let cfg: PersistedRegionConfig = serde_json::from_str(&raw).ok()?;
    if !cfg.mode.is_empty() && cfg.mode != "auto" {
        let p = profile_for_country(&cfg.mode, None, &cfg.mode, "", "manual");
        return Some((p.hl, p.accept_language.replace(';', ",")));
    }
    if let Some(last) = cfg.last_region {
        return Some((last.hl, last.accept_language.replace(';', ",")));
    }
    None
}

impl RegionState {
    pub fn load(config_path: PathBuf) -> Self {
        let mut mode = "auto".to_string();
        let mut initial = profile_for_country("AR", None, "auto", "", "fallback");

        if let Ok(raw) = fs::read_to_string(&config_path) {
            if let Ok(cfg) = serde_json::from_str::<PersistedRegionConfig>(&raw) {
                if !cfg.mode.is_empty() {
                    mode = cfg.mode.clone();
                }
                if mode != "auto" {
                    initial = profile_for_country(&mode, None, &mode, "", "manual");
                } else if let Some(last) = cfg.last_region {
                    initial = last;
                }
            }
        }

        Self {
            current: RwLock::new(initial),
            mode: RwLock::new(mode),
            config_path,
        }
    }

    pub fn snapshot(&self) -> NetworkRegionState {
        self.current.read().map(|g| g.clone()).unwrap_or_else(|_| {
            profile_for_country("AR", None, "auto", "", "fallback")
        })
    }

    pub fn get_mode(&self) -> String {
        self.mode.read().map(|g| g.clone()).unwrap_or_else(|_| "auto".to_string())
    }

    pub fn persist(&self) {
        let mode = self.get_mode();
        let last = self.snapshot();
        let cfg = PersistedRegionConfig {
            mode,
            last_region: Some(last),
        };
        if let Some(parent) = self.config_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(json) = serde_json::to_string_pretty(&cfg) {
            let _ = fs::write(&self.config_path, json);
        }
    }

    pub fn set_manual_mode(&self, raw_mode: &str) -> NetworkRegionState {
        let clean = raw_mode.trim();
        if clean.is_empty() || clean.eq_ignore_ascii_case("auto") {
            if let Ok(mut m) = self.mode.write() {
                *m = "auto".to_string();
            }
            let mut cur = self.snapshot();
            cur.mode = "auto".to_string();
            if let Ok(mut c) = self.current.write() {
                *c = cur.clone();
            }
            self.persist();
            return cur;
        }
        let code = clean.to_uppercase();
        let next = profile_for_country(&code, None, &code, "", "manual");
        if let Ok(mut m) = self.mode.write() {
            *m = code;
        }
        if let Ok(mut c) = self.current.write() {
            *c = next.clone();
        }
        self.persist();
        next
    }

    pub fn apply_detected(&self, detected: NetworkRegionState) -> NetworkRegionState {
        let mode = self.get_mode();
        if mode != "auto" {
            return self.snapshot();
        }
        if let Ok(mut c) = self.current.write() {
            *c = detected.clone();
        }
        self.persist();
        detected
    }
}

pub async fn detect_region_by_ip(proxy_url: Option<String>) -> NetworkRegionState {
    let mut builder = reqwest::Client::builder()
        .timeout(Duration::from_secs(5))
        .user_agent("RustNet-Browser/1.0");
    if let Some(p) = proxy_url {
        if let Ok(proxy) = reqwest::Proxy::all(&p) {
            builder = builder.proxy(proxy);
        }
    }
    let client = match builder.build() {
        Ok(c) => c,
        Err(_) => return profile_for_country("AR", None, "auto", "", "fallback"),
    };

    // 1. Cloudflare trace
    if let Ok(resp) = client.get("https://www.cloudflare.com/cdn-cgi/trace").send().await {
        if resp.status().is_success() {
            if let Ok(txt) = resp.text().await {
                let mut loc = None;
                let mut ip = String::new();
                for line in txt.lines() {
                    if let Some(v) = line.strip_prefix("loc=") {
                        let c = v.trim().to_uppercase();
                        if c.len() == 2 {
                            loc = Some(c);
                        }
                    } else if let Some(v) = line.strip_prefix("ip=") {
                        ip = v.trim().to_string();
                    }
                }
                if let Some(cc) = loc {
                    return profile_for_country(&cc, None, "auto", &ip, "ip");
                }
            }
        }
    }

    // 2. ipwho.is JSON
    if let Ok(resp) = client.get("https://ipwho.is/").send().await {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<serde_json::Value>().await {
                let success = val.get("success").and_then(|v| v.as_bool()).unwrap_or(true);
                if success {
                    if let Some(cc) = val.get("country_code").and_then(|v| v.as_str()) {
                        let ip = val.get("ip").and_then(|v| v.as_str()).unwrap_or("");
                        let cname = val.get("country").and_then(|v| v.as_str());
                        return profile_for_country(cc, cname, "auto", ip, "ip");
                    }
                }
            }
        }
    }

    // 3. ipapi.co fallback
    if let Ok(resp) = client.get("https://ipapi.co/json/").send().await {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<serde_json::Value>().await {
                if let Some(cc) = val.get("country_code").and_then(|v| v.as_str()) {
                    let ip = val.get("ip").and_then(|v| v.as_str()).unwrap_or("");
                    let cname = val.get("country_name").and_then(|v| v.as_str());
                    return profile_for_country(cc, cname, "auto", ip, "ip");
                }
            }
        }
    }

    profile_for_country("AR", None, "auto", "", "fallback")
}

/// Rewrites `google.ru`, `mail.google.ru`, `accounts.google.ru`, and `?hl=ru` to match detected/selected region.
pub fn normalize_google_url(raw_url: &str, region: &NetworkRegionState, force_mail_hl: bool) -> Option<String> {
    let mut parsed = Url::parse(raw_url).ok()?;
    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return None;
    }

    let host = parsed.host_str()?.to_lowercase();
    let is_foreign_ru = region.country_code != "RU";
    let mut changed = false;

    if is_foreign_ru && (host == "google.ru" || host == "www.google.ru") {
        let _ = parsed.set_host(Some(&region.google_domain));
        changed = true;
    } else if is_foreign_ru && host == "mail.google.ru" {
        let _ = parsed.set_host(Some("mail.google.com"));
        changed = true;
    } else if is_foreign_ru && host == "accounts.google.ru" {
        let _ = parsed.set_host(Some("accounts.google.com"));
        changed = true;
    }

    let updated_host = parsed.host_str()?.to_lowercase();
    let is_google_site = updated_host == "mail.google.com"
        || updated_host == "gmail.com"
        || updated_host == "www.gmail.com"
        || updated_host.starts_with("accounts.google.")
        || updated_host.starts_with("www.google.")
        || updated_host == "google.com";

    if is_google_site {
        let mut pairs: Vec<(String, String)> = parsed
            .query_pairs()
            .map(|(k, v)| (k.into_owned(), v.into_owned()))
            .collect();
        let mut has_hl = false;
        let mut has_gl = false;
        for (k, v) in pairs.iter_mut() {
            if k == "hl" {
                has_hl = true;
                let lv = v.to_lowercase();
                if is_foreign_ru && (lv == "ru" || lv.starts_with("ru-")) {
                    *v = region.hl.clone();
                    changed = true;
                }
            } else if k == "gl" {
                has_gl = true;
            }
        }
        if force_mail_hl
            && !has_hl
            && (updated_host == "mail.google.com"
                || updated_host == "gmail.com"
                || updated_host == "www.gmail.com")
        {
            pairs.push(("hl".to_string(), region.hl.clone()));
            changed = true;
        }
        if (updated_host.starts_with("www.google.") || updated_host == "google.com")
            && parsed.path().starts_with("/search")
        {
            if !has_hl {
                pairs.push(("hl".to_string(), region.hl.clone()));
                changed = true;
            }
            if !has_gl {
                pairs.push(("gl".to_string(), region.gl.clone()));
                changed = true;
            }
        }
        if changed {
            parsed.query_pairs_mut().clear().extend_pairs(pairs);
        }
    }

    if changed {
        Some(parsed.to_string())
    } else {
        None
    }
}

pub fn build_region_init_js(region: &NetworkRegionState) -> String {
    let langs_json = serde_json::to_string(&region.navigator_languages).unwrap_or_else(|_| "[\"es-419\",\"es\",\"en\"]".to_string());
    let primary = region.navigator_languages.first().cloned().unwrap_or_else(|| region.hl.clone());
    let primary_json = serde_json::to_string(&primary).unwrap_or_else(|_| "\"es-419\"".to_string());
    let hl_json = serde_json::to_string(&region.hl).unwrap_or_else(|_| "\"es-419\"".to_string());
    let domain_json = serde_json::to_string(&region.google_domain).unwrap_or_else(|_| "\"www.google.com\"".to_string());
    let cc_json = serde_json::to_string(&region.country_code).unwrap_or_else(|_| "\"AR\"".to_string());

    format!(
        r#"(() => {{
  try {{
    const langs = Object.freeze({langs_json});
    const lang = {primary_json};
    Object.defineProperty(Navigator.prototype, 'language', {{ get: () => lang, configurable: true }});
    Object.defineProperty(Navigator.prototype, 'languages', {{ get: () => langs, configurable: true }});
    // Rewrite google.ru / ?hl=ru client-side immediately if any redirect hits Russian locale
    const h = (location.hostname || '').toLowerCase();
    const cc = {cc_json};
    if (cc !== 'RU') {{
      if (h === 'google.ru' || h === 'www.google.ru') {{
        location.replace(location.href.replace(/^https?:\/\/(www\.)?google\.ru/i, 'https://' + {domain_json}));
        return;
      }}
      if (h === 'mail.google.ru' || h === 'accounts.google.ru') {{
        location.replace(location.href.replace(/\.google\.ru/i, '.google.com'));
        return;
      }}
      const isGoogle = h === 'mail.google.com' || h === 'gmail.com' || h.startsWith('accounts.google.') || h.startsWith('www.google.') || h === 'google.com';
      if (isGoogle) {{
        const u = new URL(location.href);
        const hl = (u.searchParams.get('hl') || '').toLowerCase();
        if (hl === 'ru' || hl.startsWith('ru-')) {{
          u.searchParams.set('hl', {hl_json});
          location.replace(u.toString());
        }}
      }}
    }}
  }} catch (e) {{}}
}})();"#,
    )
}
