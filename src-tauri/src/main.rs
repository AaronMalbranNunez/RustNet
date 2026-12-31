#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Configure WebView2 flags before Tauri initializes Chromium/Edge runtime.
    // Preserves native Edge Widevine DRM & authentic browser Client Hints (critical for Gmail login).
    let saved_region = rustnet_browser_lib::region::read_startup_region_args();
    let existing = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();
    let mut parts: Vec<String> = Vec::new();
    if !existing.trim().is_empty() {
        parts.push(existing.trim().to_string());
    }
    if !existing.contains("AutomationControlled") {
        parts.push("--disable-blink-features=AutomationControlled".to_string());
    }
    if !existing.contains("autoplay-policy") {
        parts.push("--autoplay-policy=no-user-gesture-required".to_string());
    }
    if let Some((hl, accept_lang)) = saved_region {
        if !existing.contains("--lang=") {
            parts.push(format!("--lang={}", hl));
        }
        if !existing.contains("--accept-lang=") {
            parts.push(format!("--accept-lang={}", accept_lang));
        }
    }
    std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", parts.join(" "));

    rustnet_browser_lib::run();
}
