use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use std::sync::RwLock;
use std::time::{Duration, SystemTime};
use url::Url;

pub const BUILTIN_DOMAINS_TXT: &str = include_str!("../generated/adblock-domains.txt");
pub const GLOBAL_AD_CSS: &str = include_str!("../generated/global-ad.css");
pub const YOUTUBE_AD_CSS: &str = include_str!("../generated/youtube-ad.css");
pub const CONTENT_SHIELD_JS: &str = include_str!("../generated/content-shield.js");
pub const AUDIT_BOOTSTRAP_JS: &str = include_str!("../generated/audit-bootstrap.js");
pub const AUDIT_ENGINE_JS: &str = include_str!("../generated/audit-engine.js");
pub const OVERFLOW_CHECK_JS: &str = include_str!("../generated/overflow-check.js");

pub struct AdblockState {
    pub builtin_domains: HashSet<String>,
    pub remote_domains: RwLock<HashSet<String>>,
    pub cache_path: PathBuf,
}

impl AdblockState {
    pub fn new(data_dir: PathBuf) -> Self {
        let mut builtin_domains = HashSet::new();
        for line in BUILTIN_DOMAINS_TXT.lines() {
            let d = line.trim().to_lowercase();
            if !d.is_empty() {
                builtin_domains.insert(d);
            }
        }
        let cache_path = data_dir.join("rustnet-hosts.txt");
        let mut remote_domains = HashSet::new();
        if let Ok(raw) = fs::read_to_string(&cache_path) {
            for line in raw.lines() {
                let d = line.trim().to_lowercase();
                if !d.is_empty() {
                    remote_domains.insert(d);
                }
            }
        }
        Self {
            builtin_domains,
            remote_domains: RwLock::new(remote_domains),
            cache_path,
        }
    }

    pub fn is_safe_host(host: &str) -> bool {
        let h = host.to_lowercase();
        let safe_suffixes = [
            "primevideo.com",
            "primevideo.tv",
            "amazonvideo.com",
            "media-amazon.com",
            "ssl-images-amazon.com",
            "images-amazon.com",
            "aiv-cdn.net",
            "aiv-delivery.net",
            "pv-cdn.net",
            "disneyplus.com",
            "bamgrid.com",
            "dssott.com",
            "disneystreaming.com",
            "netflix.com",
            "nflxvideo.net",
            "nflxext.com",
            "nflxso.net",
            "nflximg.net",
            "max.com",
            "hbomax.com",
            "warnermediacdn.com",
            "starplus.com",
            "paramountplus.com",
            "hulu.com",
            "hulustream.com",
            "tv.apple.com",
            "crunchyroll.com",
            "open.spotify.com",
            "scdn.co",
            "gstatic.com",
            "googleusercontent.com",
            "recaptcha.net",
            "hcaptcha.com",
            "firebaseapp.com",
            "mail.google.com",
            "accounts.youtube.com",
            "myaccount.google.com",
            "play.google.com",
            "ogs.google.com",
            "apis.google.com",
            "waa-pa.googleapis.com",
            "signaler-pa.googleapis.com",
            "peoplestack-pa.googleapis.com",
            "notifications-pa.googleapis.com",
            "gmail.googleapis.com",
            "identitytoolkit.googleapis.com",
            "securetoken.googleapis.com",
            "firestore.googleapis.com",
        ];
        if h.contains("amazon-adsystem") || h.contains("aaxads") {
            return false;
        }
        if h.starts_with("accounts.google.") || h.starts_with("www.google.") {
            return true;
        }
        safe_suffixes.iter().any(|s| h == *s || h.ends_with(&format!(".{}", s)))
    }

    pub fn matches_domain(&self, raw_host: &str) -> bool {
        let mut h = raw_host.trim().trim_end_matches('.').to_lowercase();
        let remote = self.remote_domains.read().ok();
        while !h.is_empty() {
            if self.builtin_domains.contains(&h) {
                return true;
            }
            if let Some(ref set) = remote {
                if set.contains(&h) {
                    return true;
                }
            }
            match h.find('.') {
                Some(idx) => h = h[idx + 1..].to_string(),
                None => break,
            }
        }
        false
    }

    pub fn should_block_navigation(&self, raw_url: &str, custom_rules: &[String]) -> bool {
        let parsed = match Url::parse(raw_url) {
            Ok(u) => u,
            Err(_) => return false,
        };
        let host = match parsed.host_str() {
            Some(h) => h.to_lowercase(),
            None => return false,
        };
        if Self::is_safe_host(&host) {
            return false;
        }
        // Check custom allow/block rules first
        for raw_rule in custom_rules {
            let r = raw_rule.trim().to_lowercase();
            if r.is_empty() || r.starts_with('!') || r.starts_with('#') {
                continue;
            }
            if let Some(allow) = r.strip_prefix("@@||") {
                let d = allow.trim_end_matches('^').trim_end_matches('/');
                if !d.is_empty() && (host == d || host.ends_with(&format!(".{}", d))) {
                    return false;
                }
            } else if let Some(blk) = r.strip_prefix("||") {
                let d = blk.trim_end_matches('^').trim_end_matches('/');
                if !d.is_empty() && (host == d || host.ends_with(&format!(".{}", d))) {
                    return true;
                }
            } else if raw_url.to_lowercase().contains(&r) {
                return true;
            }
        }
        self.matches_domain(&host)
    }

    pub fn domains_json_array(&self) -> String {
        let list: Vec<&str> = self.builtin_domains.iter().map(|s| s.as_str()).collect();
        serde_json::to_string(&list).unwrap_or_else(|_| "[]".to_string())
    }

    pub async fn sync_remote_hosts(&self) {
        let cache_fresh = fs::metadata(&self.cache_path)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| SystemTime::now().duration_since(t).ok())
            .map(|age| age < Duration::from_secs(24 * 3600))
            .unwrap_or(false);

        if cache_fresh {
            if let Ok(set) = self.remote_domains.read() {
                if set.len() > 1000 {
                    return;
                }
            }
        }

        let client = match reqwest::Client::builder()
            .timeout(Duration::from_secs(18))
            .user_agent("RustNet-Browser/1.0")
            .build()
        {
            Ok(c) => c,
            Err(_) => return,
        };

        let sources = [
            "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext",
            "https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts",
        ];

        let mut merged = HashSet::new();
        for url in sources {
            if let Ok(resp) = client.get(url).send().await {
                if resp.status().is_success() {
                    if let Ok(body) = resp.text().await {
                        for line in body.lines().take(150_000) {
                            let trimmed = line.trim();
                            if trimmed.is_empty() || trimmed.starts_with('#') {
                                continue;
                            }
                            let mut parts = trimmed.split_whitespace();
                            let ip = match parts.next() {
                                Some(x) => x,
                                None => continue,
                            };
                            if ip != "0.0.0.0" && ip != "127.0.0.1" {
                                continue;
                            }
                            if let Some(dom) = parts.next() {
                                let d = dom.trim_end_matches('.').to_lowercase();
                                if d != "localhost" && d.contains('.') && !Self::is_safe_host(&d) {
                                    merged.insert(d);
                                }
                            }
                        }
                    }
                }
            }
        }

        if merged.len() > 500 {
            if let Some(parent) = self.cache_path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let joined = merged.iter().cloned().collect::<Vec<_>>().join("\n");
            let _ = fs::write(&self.cache_path, joined);
            if let Ok(mut w) = self.remote_domains.write() {
                w.extend(merged);
            }
        }
    }
}
