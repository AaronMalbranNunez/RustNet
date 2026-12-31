use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::net::ToSocketAddrs;
use std::path::PathBuf;
use std::sync::RwLock;
use std::time::{Duration, Instant};

pub const FORCED_DARK_CSS: &str = r#"
html {
  filter: invert(0.92) hue-rotate(180deg) !important;
  background: #111318 !important;
}
img, video, picture, canvas, svg, iframe, [style*="background-image"] {
  filter: invert(1) hue-rotate(180deg) !important;
}
"#;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PowerConfig {
    #[serde(default)]
    pub custom_rules: Vec<Value>,
    #[serde(default)]
    pub user_scripts: Vec<Value>,
    #[serde(default)]
    pub site_overrides: Vec<Value>,
    #[serde(default)]
    pub doh: Value,
    #[serde(default)]
    pub unpacked_extensions: Vec<Value>,
}

pub struct PowerToolsState {
    pub config_path: PathBuf,
    pub config: RwLock<PowerConfig>,
    pub network_logs: RwLock<HashMap<String, Vec<Value>>>,
    pub block_log: RwLock<Vec<Value>>,
    pub site_safety_enabled: RwLock<bool>,
    pub turbo_downloads_enabled: RwLock<bool>,
    pub lang: RwLock<String>,
}

impl PowerToolsState {
    pub fn load(data_dir: PathBuf) -> Self {
        let config_path = data_dir.join("rustnet-power-tools.json");
        let mut cfg = PowerConfig {
            custom_rules: vec![],
            user_scripts: vec![],
            site_overrides: vec![],
            doh: serde_json::json!({ "provider": "default", "customUrl": "" }),
            unpacked_extensions: vec![],
        };
        if let Ok(raw) = fs::read_to_string(&config_path) {
            if let Ok(parsed) = serde_json::from_str::<PowerConfig>(&raw) {
                cfg = parsed;
                if cfg.doh.is_null() {
                    cfg.doh = serde_json::json!({ "provider": "default", "customUrl": "" });
                }
            }
        }
        Self {
            config_path,
            config: RwLock::new(cfg),
            network_logs: RwLock::new(HashMap::new()),
            block_log: RwLock::new(Vec::new()),
            site_safety_enabled: RwLock::new(true),
            turbo_downloads_enabled: RwLock::new(true),
            lang: RwLock::new("es".to_string()),
        }
    }

    pub fn save(&self) {
        if let Ok(cfg) = self.config.read() {
            if let Some(parent) = self.config_path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            if let Ok(json) = serde_json::to_string_pretty(&*cfg) {
                let _ = fs::write(&self.config_path, json);
            }
        }
    }

    pub fn snapshot(&self) -> PowerConfig {
        self.config.read().map(|c| c.clone()).unwrap_or_default()
    }

    pub fn enabled_rule_strings(&self) -> Vec<String> {
        let mut out = Vec::new();
        if let Ok(cfg) = self.config.read() {
            for item in &cfg.custom_rules {
                let enabled = item.get("enabled").and_then(|v| v.as_bool()).unwrap_or(false);
                if enabled {
                    if let Some(rule) = item.get("rule").and_then(|v| v.as_str()) {
                        out.push(rule.to_string());
                    }
                }
            }
        }
        out
    }

    pub fn push_block_log(&self, entry: Value) {
        if let Ok(mut list) = self.block_log.write() {
            list.insert(0, entry);
            if list.len() > 150 {
                list.truncate(150);
            }
        }
    }

    pub fn user_scripts_js(&self) -> String {
        let cfg = self.snapshot();
        let scripts_json = serde_json::to_string(&cfg.user_scripts).unwrap_or_else(|_| "[]".to_string());
        let overrides_json = serde_json::to_string(&cfg.site_overrides).unwrap_or_else(|_| "[]".to_string());
        let dark_css_json = serde_json::to_string(FORCED_DARK_CSS).unwrap_or_else(|_| "\"\"".to_string());

        format!(
            r#"(() => {{
  try {{
    const host = (location.hostname || '').toLowerCase();
    const matchDomain = (pat) => {{
      const p = String(pat || '').trim().toLowerCase().replace(/^\*\./, '');
      if (!p) return false;
      if (p === '*' || p === 'all') return true;
      return host === p || host.endsWith('.' + p);
    }};
    const darkCss = {dark_css_json};
    const injectDark = () => {{
      if (document.getElementById('rustnet-force-dark')) return;
      const st = document.createElement('style');
      st.id = 'rustnet-force-dark';
      st.textContent = darkCss;
      (document.head || document.documentElement).appendChild(st);
    }};
    const overrides = {overrides_json};
    for (const ov of overrides) {{
      if (ov && ov.forcedDarkMode && matchDomain(ov.domain)) injectDark();
    }}
    const scripts = {scripts_json};
    const applyScripts = () => {{
      for (const s of scripts) {{
        if (!s || !s.enabled || !matchDomain(s.domain)) continue;
        if (s.darkModeForce) injectDark();
        if (s.css) {{
          const id = 'rustnet-us-css-' + (s.id || 'x');
          if (!document.getElementById(id)) {{
            const st = document.createElement('style');
            st.id = id;
            st.textContent = String(s.css);
            (document.head || document.documentElement).appendChild(st);
          }}
        }}
        if (s.js) {{
          try {{ (new Function(String(s.js)))(); }} catch (e) {{}}
        }}
      }}
    }};
    if (document.readyState === 'loading') {{
      document.addEventListener('DOMContentLoaded', applyScripts, {{ once: true }});
    }} else {{
      applyScripts();
    }}
  }} catch (e) {{}}
}})();"#,
        )
    }
}

pub fn test_proxy_tcp(host: &str, port: u16) -> Result<u128, String> {
    let addr_str = format!("{}:{}", host.trim(), port);
    let mut addrs = addr_str
        .to_socket_addrs()
        .map_err(|e| format!("Host inválido: {}", e))?;
    let addr = addrs.next().ok_or_else(|| "No se pudo resolver el host".to_string())?;
    let start = Instant::now();
    std::net::TcpStream::connect_timeout(&addr, Duration::from_secs(4))
        .map_err(|e| format!("No alcanzable: {}", e))?;
    Ok(start.elapsed().as_millis().max(1))
}
