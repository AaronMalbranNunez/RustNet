package dev.rustnet.browser;

import android.annotation.SuppressLint;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

public class MainActivity extends BridgeActivity {
    private static final Pattern AD_PATH_RE = Pattern.compile(
            "(/youtubei/v1/player/ad_break|/pagead/|/api/stats/ads|/api/stats/atr|/get_midroll_info|/ptracking|/adserver/|/adservice/|/adsystem/|/prebid[\\w.-]*\\.js|/gpt/pubads|/show_ads\\.js|/adsbygoogle\\.js|/popunder[\\w.-]*\\.js|/pop\\.js\\?|/pop\\.php|/afu\\.php|/apu\\.php|/ntfc\\.php|/tag\\.min\\.js|/pfe/current/|/400/\\d+|/401/\\d+|/500/\\d+|/aclib\\.js|/invoke\\.js|/atoptions|/script/pop|/in-page[-_]?push|/inpage|/vignette[\\w.-]*\\.js|/interstitial[\\w.-]*\\.js|/push[-_.]?notif|/i18n/pixel|/doubleclick\\.net|/googlesyndication\\.com|/youtubei/v1/log_event|/banners?/|/publicidad/|/vast[\\w.-]*\\.xml|/vpaid[\\w.-]*\\.js|/rtb/|/adclick|/adview)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern AD_QUERY_RE = Pattern.compile(
            "[?&](zoneid|zone_id|zone|zid|idzone|spot_id|widget_id|popunder|clickid|click_id|subid|sub_id|offer_id|aff_id|campaign_id|creative_id|ad_id|adzone|pubid|bannerid|b_id)=",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern AD_SUBDOMAIN_RE = Pattern.compile(
            "^(ads?|adserver|adservice|adsystem|pagead\\d*|pop|popunder|push|inpage|rotator|delivery|trk|tracker|telemetry|analytics|pixel|events?|beacon|syndication|rtb|clicks?|go|out|track|cdn-ads|banners?)\\.",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DRM_SAFE_HOST_RE = Pattern.compile(
            "(^|\\.)(primevideo\\.com|primevideo\\.tv|amazonvideo\\.com|media-amazon\\.com|ssl-images-amazon\\.com|images-amazon\\.com|aiv-cdn\\.net|aiv-delivery\\.net|pv-cdn\\.net|a2z\\.com|disneyplus\\.com|bamgrid\\.com|dssott\\.com|disneystreaming\\.com|netflix\\.com|nflxvideo\\.net|nflxext\\.com|nflxso\\.net|nflximg\\.net|max\\.com|hbomax\\.com|warnermediacdn\\.com|starplus\\.com|paramountplus\\.com|hulu\\.com|hulustream\\.com|tv\\.apple\\.com|crunchyroll\\.com|vrv\\.co|open\\.spotify\\.com|scdn\\.co)$",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern VIDEO_URL_RE = Pattern.compile(
            "\\.(mp4|webm|m4v|mov|ogv|mkv|m3u8|mpd)(\\?|#|$)|/videoplayback(\\?|/|$)|/hls/|/playlist\\.(m3u8|mpd)|/master\\.(m3u8|mpd)|mime=video|mime%3Dvideo",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern SEGMENT_RE = Pattern.compile("\\.(ts|m4s|vtt|srt|key)(\\?|#|$)", Pattern.CASE_INSENSITIVE);
    private static final Pattern YT_HOST_RE = Pattern.compile("(^|\\.)(youtube\\.com|youtube-nocookie\\.com)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern AUDIO_RE = Pattern.compile("mime(=|%3D)audio", Pattern.CASE_INSENSITIVE);
    private static final Pattern SABR_RE = Pattern.compile("[?&]sabr=1(&|$)", Pattern.CASE_INSENSITIVE);
    private static final Pattern YT_VID_PATH_RE = Pattern.compile("^/(shorts|embed|live)/([a-zA-Z0-9_-]{6,})");

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Map<String, TabEntry> tabViews = new HashMap<>();
    private final Map<Long, DownloadMeta> activeDownloads = new ConcurrentHashMap<>();
    private final Set<String> adDomains = ConcurrentHashMap.newKeySet();
    private final Set<String> remoteAdDomains = ConcurrentHashMap.newKeySet();

    private FrameLayout rootOverlayContainer;
    private FrameLayout fullscreenContainer;
    private View customFullscreenView = null;
    private WebChromeClient.CustomViewCallback customFullscreenCallback = null;
    private String activeTabId = null;
    private boolean viewVisible = false;
    private boolean overlayOpen = false;
    private boolean siteSafetyEnabled = true;
    private int chromeHeightPx = 0;
    private Integer viewportWidthDp = null;

    private String globalAdCss = "";
    private String youtubeAdCss = "";
    private String auditBootstrapJs = "";
    private String auditEngineJs = "";
    private String overflowCheckJs = "";
    private String contentShieldJs = "";
    private boolean pollScheduled = false;
    private String regionCountryCode = "AR";
    private String regionHl = "es-419";
    private String regionGl = "AR";
    private String regionGoogleDomain = "www.google.com.ar";
    private String regionAcceptLanguage = "es-AR,es-419;q=0.9,es;q=0.8,en;q=0.7";

    private static class TabEntry {
        final String id;
        final WebView webView;
        final boolean isPrivate;
        boolean shieldsEnabled = true;
        int blocked = 0;
        String url = "";
        String lastYtVideoId = "";
        boolean readerActive = false;
        long lastPopupAt = 0L;
        long lastLightCssAt = 0L;
        final LinkedHashMap<String, JSONObject> detectedMedia = new LinkedHashMap<>();

        TabEntry(String id, WebView webView, boolean isPrivate) {
            this.id = id;
            this.webView = webView;
            this.isPrivate = isPrivate;
        }
    }

    private static class DownloadMeta {
        final String id;
        final String filename;
        final String url;
        final String domain;

        DownloadMeta(String id, String filename, String url, String domain) {
            this.id = id;
            this.filename = filename;
            this.url = url;
            this.domain = domain;
        }
    }

    private final BroadcastReceiver downloadCompleteReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            long dlId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
            if (dlId != -1L && activeDownloads.containsKey(dlId)) {
                reportDownloadStatus(dlId, true);
            }
        }
    };

    private final Runnable downloadPollRunnable = new Runnable() {
        @Override
        public void run() {
            if (activeDownloads.isEmpty()) {
                pollScheduled = false;
                return;
            }
            for (Long dlId : new HashSet<>(activeDownloads.keySet())) {
                reportDownloadStatus(dlId, false);
            }
            if (!activeDownloads.isEmpty()) {
                mainHandler.postDelayed(this, 800);
            } else {
                pollScheduled = false;
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        loadRustNetAssets();

        chromeHeightPx = dpToPx(86);

        // Transparent overlay container sitting on top of Capacitor's WebView, positioned below React chrome
        rootOverlayContainer = new FrameLayout(this);
        rootOverlayContainer.setBackgroundColor(Color.TRANSPARENT);
        addContentView(
                rootOverlayContainer,
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                )
        );

        attachBridgeToCapacitor();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(
                    downloadCompleteReceiver,
                    new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
                    Context.RECEIVER_EXPORTED
            );
        } else {
            registerReceiver(
                    downloadCompleteReceiver,
                    new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
            );
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (customFullscreenView != null) {
                    exitCustomFullscreen();
                    return;
                }
                if (activeTabId != null && viewVisible && tabViews.containsKey(activeTabId)) {
                    TabEntry entry = tabViews.get(activeTabId);
                    if (entry != null && entry.webView.canGoBack()) {
                        entry.webView.goBack();
                        return;
                    }
                    viewVisible = false;
                    layoutActiveView();
                    try {
                        JSONObject payload = new JSONObject();
                        payload.put("tabId", activeTabId);
                        emitToRenderer("rustnet:exit-web-view", payload);
                    } catch (Exception ignored) {
                    }
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    @Override
    public void onDestroy() {
        exitCustomFullscreen();
        try {
            unregisterReceiver(downloadCompleteReceiver);
        } catch (Exception ignored) {
        }
        mainHandler.removeCallbacksAndMessages(null);
        for (TabEntry entry : tabViews.values()) {
            try {
                entry.webView.destroy();
            } catch (Exception ignored) {
            }
        }
        tabViews.clear();
        super.onDestroy();
    }

    private void loadRustNetAssets() {
        try (BufferedReader br = new BufferedReader(new InputStreamReader(getAssets().open("rustnet/adblock-domains.txt"), StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                String d = line.trim().toLowerCase();
                if (!d.isEmpty()) adDomains.add(d);
            }
        } catch (Exception ignored) {
        }
        globalAdCss = readAsset("rustnet/global-ad.css");
        youtubeAdCss = readAsset("rustnet/youtube-ad.css");
        auditBootstrapJs = readAsset("rustnet/audit-bootstrap.js");
        auditEngineJs = readAsset("rustnet/audit-engine.js");
        overflowCheckJs = readAsset("rustnet/overflow-check.js");
        contentShieldJs = readAsset("rustnet/content-shield.js");

        // Load cached remote hosts list (70k+ domains) and refresh in background every 24h
        new Thread(this::loadAndSyncRemoteHosts, "rustnet-hosts-sync").start();
    }

    private void loadAndSyncRemoteHosts() {
        java.io.File cacheFile = new java.io.File(getFilesDir(), "rustnet-hosts.txt");
        if (cacheFile.exists()) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(new java.io.FileInputStream(cacheFile), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    String d = line.trim().toLowerCase();
                    if (!d.isEmpty()) remoteAdDomains.add(d);
                }
            } catch (Exception ignored) {
            }
        }
        long oneDayMs = 24L * 60L * 60L * 1000L;
        if (remoteAdDomains.size() > 1000 && (System.currentTimeMillis() - cacheFile.lastModified()) < oneDayMs) {
            return;
        }
        String[] urls = new String[] {
                "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext",
                "https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts"
        };
        Set<String> merged = new HashSet<>();
        for (String u : urls) {
            try {
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                conn.setConnectTimeout(12000);
                conn.setReadTimeout(15000);
                conn.setRequestProperty("User-Agent", "RustNetBrowser/1.0");
                if (conn.getResponseCode() == 200) {
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        int count = 0;
                        while ((line = br.readLine()) != null && count < 150000) {
                            String trimmed = line.trim();
                            if (trimmed.isEmpty() || trimmed.startsWith("#")) continue;
                            String[] parts = trimmed.split("\\s+");
                            if (parts.length < 2) continue;
                            if (!"0.0.0.0".equals(parts[0]) && !"127.0.0.1".equals(parts[0])) continue;
                            String dom = parts[1].toLowerCase().replaceAll("\\.$", "");
                            if (dom.isEmpty() || "localhost".equals(dom) || !dom.contains(".")) continue;
                            merged.add(dom);
                            count++;
                        }
                    }
                }
                conn.disconnect();
            } catch (Exception ignored) {
            }
        }
        if (merged.size() > 500) {
            remoteAdDomains.addAll(merged);
            try (java.io.BufferedWriter bw = new java.io.BufferedWriter(new java.io.OutputStreamWriter(new java.io.FileOutputStream(cacheFile), StandardCharsets.UTF_8))) {
                for (String d : merged) {
                    bw.write(d);
                    bw.newLine();
                }
            } catch (Exception ignored) {
            }
        }
    }

    private String readAsset(String assetPath) {
        StringBuilder sb = new StringBuilder();
        try (InputStream is = getAssets().open(assetPath);
             BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line).append('\n');
            }
        } catch (Exception ignored) {
        }
        return sb.toString();
    }

    @SuppressLint("JavascriptInterface")
    private void attachBridgeToCapacitor() {
        if (bridge == null || bridge.getWebView() == null) return;
        WebView capView = bridge.getWebView();
        capView.getSettings().setJavaScriptEnabled(true);
        capView.addJavascriptInterface(new RustNetJsBridge(), "RustNetAndroid");

        // Re-inject the shim on page loads so window.rustnetDesktop is always available
        WebViewClient originalClient = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            originalClient = capView.getWebViewClient();
        }
        final WebViewClient baseClient = originalClient;
        capView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (baseClient != null) baseClient.onPageStarted(view, url, favicon);
                injectBridgeShim(view);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (baseClient != null) baseClient.onPageFinished(view, url);
                injectBridgeShim(view);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (baseClient != null) return baseClient.shouldInterceptRequest(view, request);
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (baseClient != null) return baseClient.shouldOverrideUrlLoading(view, request);
                return super.shouldOverrideUrlLoading(view, request);
            }
        });
        injectBridgeShim(capView);
    }

    private void injectBridgeShim(WebView capView) {
        String shim = "(() => {"
                + "if (window.rustnetDesktop && window.rustnetDesktop.isAndroid) return;"
                + "const listeners = {};"
                + "const pending = new Map();"
                + "let seq = 1;"
                + "const on = (ch, cb) => {"
                + "  listeners[ch] = listeners[ch] || [];"
                + "  listeners[ch].push(cb);"
                + "  return () => { listeners[ch] = (listeners[ch] || []).filter(fn => fn !== cb); };"
                + "};"
                + "window.__rnEmit = (ch, payload) => {"
                + "  (listeners[ch] || []).forEach(fn => { try { fn(payload); } catch {} });"
                + "};"
                + "window.__rnResolve = (reqId, result) => {"
                + "  const p = pending.get(reqId);"
                + "  if (p) { pending.delete(reqId); p.resolve(result); }"
                + "};"
                + "const invoke = (fnName, args) => new Promise((resolve) => {"
                + "  const id = 'rn-' + (seq++);"
                + "  pending.set(id, { resolve });"
                + "  try { window.RustNetAndroid[fnName](id, ...args); } catch (e) { pending.delete(id); resolve({ ok: false, error: String(e) }); }"
                + "});"
                + "window.rustnetDesktop = {"
                + "  isDesktop: true,"
                + "  isAndroid: true,"
                + "  openUrl: (tabId, url, isPrivate) => window.RustNetAndroid.openUrl(tabId, url, Boolean(isPrivate)),"
                + "  syncTab: (tabId, visible, pauseMedia) => window.RustNetAndroid.syncTab(tabId, Boolean(visible), Boolean(pauseMedia)),"
                + "  setOverlayOpen: (open) => window.RustNetAndroid.setOverlayOpen(Boolean(open)),"
                + "  setChromeHeight: (px) => window.RustNetAndroid.setChromeHeight(Math.round(Number(px) || 86)),"
                + "  closeTab: (tabId) => window.RustNetAndroid.closeTab(tabId),"
                + "  goBack: (tabId) => window.RustNetAndroid.goBack(tabId),"
                + "  goForward: (tabId) => window.RustNetAndroid.goForward(tabId),"
                + "  reload: (tabId) => window.RustNetAndroid.reload(tabId),"
                + "  setShields: (tabId, enabled) => window.RustNetAndroid.setShields(tabId, Boolean(enabled)),"
                + "  setSiteSafety: (enabled) => window.RustNetAndroid.setSiteSafety(Boolean(enabled)),"
                + "  setRegionConfig: (cfg) => { if (cfg && window.RustNetAndroid.setRegionConfig) window.RustNetAndroid.setRegionConfig(String(cfg.countryCode||'AR'), String(cfg.hl||'es-419'), String(cfg.gl||'AR'), String(cfg.googleDomain||'www.google.com'), String(cfg.acceptLanguage||'es-419,es;q=0.9,en;q=0.8')); },"
                + "  setProxy: () => Promise.resolve({ ok: false, active: false, error: 'Proxy local solo disponible en escritorio' }),"
                + "  testProxy: () => Promise.resolve({ ok: false, error: 'Solo disponible en escritorio' }),"
                + "  minimizeWindow: () => {},"
                + "  maximizeWindow: () => {},"
                + "  closeWindow: () => {},"
                + "  toggleReaderMode: (tabId, isDark, labels) => invoke('toggleReaderMode', [tabId, Boolean(isDark), JSON.stringify(labels || {})]),"
                + "  runAudit: (tabId) => invoke('runAudit', [tabId]),"
                + "  setViewportWidth: (tabId, width) => invoke('setViewportWidth', [tabId, String(width)]),"
                + "  downloadMedia: (tabId, url, filename) => invoke('downloadMedia', [tabId, url, String(filename || '')]),"
                + "  showDownloadInFolder: (id, filename) => invoke('openDownloadsFolder', []),"
                + "  openDownloadsFolder: () => invoke('openDownloadsFolder', []),"
                + "  downloadAction: (id, action) => window.RustNetAndroid.downloadAction(String(id || ''), String(action || '')),"
                + "  onTabUpdated: (cb) => on('rustnet:tab-updated', cb),"
                + "  onBlockedCount: (cb) => on('rustnet:blocked-count', cb),"
                + "  onOpenUrlInNewTab: (cb) => on('rustnet:open-url-in-new-tab', cb),"
                + "  onExitWebView: (cb) => on('rustnet:exit-web-view', cb),"
                + "  onDownloadUpdate: (cb) => on('rustnet:download-update', cb),"
                + "};"
                + "})();";
        mainHandler.post(() -> capView.evaluateJavascript(shim, null));
    }

    private void emitToRenderer(String channel, JSONObject payload) {
        if (bridge == null || bridge.getWebView() == null) return;
        String js = "window.__rnEmit && window.__rnEmit(" + JSONObject.quote(channel) + "," + payload.toString() + ");";
        mainHandler.post(() -> bridge.getWebView().evaluateJavascript(js, null));
    }

    private void resolvePromise(String reqId, JSONObject result) {
        if (bridge == null || bridge.getWebView() == null) return;
        String js = "window.__rnResolve && window.__rnResolve(" + JSONObject.quote(reqId) + "," + result.toString() + ");";
        mainHandler.post(() -> bridge.getWebView().evaluateJavascript(js, null));
    }

    private int dpToPx(int dp) {
        return Math.round(dp * getResources().getDisplayMetrics().density);
    }

    private void setImmersiveMode(boolean enable) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                if (enable) {
                    controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    controller.setSystemBarsBehavior(
                            WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    );
                } else {
                    controller.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                }
            }
        } else {
            applyLegacyImmersiveMode(enable);
        }
    }

    @SuppressWarnings("deprecation")
    private void applyLegacyImmersiveMode(boolean enable) {
        View decor = getWindow().getDecorView();
        if (enable) {
            decor.setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            );
        } else {
            decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    private void enterCustomFullscreen(View view) {
        ViewGroup decorRoot = (ViewGroup) getWindow().getDecorView();
        if (fullscreenContainer == null) {
            fullscreenContainer = new FrameLayout(this);
            fullscreenContainer.setBackgroundColor(Color.BLACK);
            fullscreenContainer.setClickable(true);
        }
        if (fullscreenContainer.getParent() == null) {
            decorRoot.addView(
                    fullscreenContainer,
                    new ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                    )
            );
        }
        fullscreenContainer.removeAllViews();
        fullscreenContainer.addView(
                view,
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                )
        );
        fullscreenContainer.setVisibility(View.VISIBLE);
        fullscreenContainer.bringToFront();
        setImmersiveMode(true);
    }

    private void exitCustomFullscreen() {
        if (fullscreenContainer != null) {
            fullscreenContainer.removeAllViews();
            fullscreenContainer.setVisibility(View.GONE);
            ViewGroup parent = (ViewGroup) fullscreenContainer.getParent();
            if (parent != null) parent.removeView(fullscreenContainer);
        }
        customFullscreenView = null;
        if (customFullscreenCallback != null) {
            WebChromeClient.CustomViewCallback cb = customFullscreenCallback;
            customFullscreenCallback = null;
            try {
                cb.onCustomViewHidden();
            } catch (Exception ignored) {
            }
        }
        setImmersiveMode(false);
        layoutActiveView();
    }

    private void layoutActiveView() {
        mainHandler.post(() -> {
            if (customFullscreenView != null) {
                return;
            }
            int topPx = Math.max(0, chromeHeightPx);
            int widthMode = ViewGroup.LayoutParams.MATCH_PARENT;
            if (viewportWidthDp != null && viewportWidthDp > 0) {
                int maxW = rootOverlayContainer.getWidth();
                int targetPx = dpToPx(viewportWidthDp);
                widthMode = maxW > 0 ? Math.min(targetPx, maxW) : targetPx;
            }
            for (Map.Entry<String, TabEntry> e : tabViews.entrySet()) {
                boolean show = e.getKey().equals(activeTabId) && viewVisible && !overlayOpen;
                WebView wv = e.getValue().webView;
                if (show) {
                    FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                            widthMode,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            Gravity.CENTER_HORIZONTAL
                    );
                    lp.topMargin = topPx;
                    wv.setLayoutParams(lp);
                    wv.setVisibility(View.VISIBLE);
                    wv.bringToFront();
                } else {
                    wv.setVisibility(View.GONE);
                }
            }
        });
    }

    private void pauseMediaInTab(String tabId) {
        TabEntry entry = tabViews.get(tabId);
        if (entry == null) return;
        mainHandler.post(() -> entry.webView.evaluateJavascript(
                "document.querySelectorAll('video, audio').forEach(m => { try { m.pause(); } catch {} });",
                null
        ));
    }

    @SuppressLint("SetJavaScriptEnabled")
    private TabEntry getOrCreateTab(String tabId, boolean isPrivate) {
        TabEntry existing = tabViews.get(tabId);
        if (existing != null) return existing;

        WebView wv = new WebView(this);
        wv.setBackgroundColor(Color.parseColor("#0B0E17"));
        wv.setVisibility(View.GONE);

        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(!isPrivate);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        if (isPrivate) {
            s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            s.setSaveFormData(false);
        }

        String cleanUa = s.getUserAgentString().replace("; wv", "").replace("Version/4.0 ", "");
        s.setUserAgentString(cleanUa);

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, !isPrivate);

        TabEntry entry = new TabEntry(tabId, wv, isPrivate);

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                entry.url = url != null ? url : "";
                entry.blocked = 0;
                entry.readerActive = false;
                String nextYt = extractYouTubeId(entry.url);
                if (!nextYt.equals(entry.lastYtVideoId)) {
                    entry.detectedMedia.clear();
                    entry.lastYtVideoId = nextYt;
                }
                injectPageShields(entry);
                emitTabState(entry, true);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                entry.url = url != null ? url : entry.url;
                injectPageShields(entry);
                emitTabState(entry, false);
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                if (url != null && isYouTubeHost(url)) {
                    String nextYt = extractYouTubeId(url);
                    if (!nextYt.equals(entry.lastYtVideoId)) {
                        entry.detectedMedia.clear();
                        entry.lastYtVideoId = nextYt;
                    }
                }
                entry.url = url != null ? url : entry.url;
                emitTabState(entry, false);
            }

            @Override
            public void onLoadResource(WebView view, String url) {
                super.onLoadResource(view, url);
                if (entry.shieldsEnabled && url != null && url.startsWith("http")) {
                    // Re-inject lazily if the page cleared <head> during SPA or early load
                    injectPageShieldsLight(entry);
                }
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String reqUrl = request.getUrl() != null ? request.getUrl().toString() : "";
                if (reqUrl.startsWith("http://") || reqUrl.startsWith("https://")) {
                    Map<String, String> hdrs = request.getRequestHeaders();
                    String ref = hdrs != null ? (hdrs.get("Referer") != null ? hdrs.get("Referer") : hdrs.get("referer")) : null;
                    String pageCtx = (ref != null && !ref.isEmpty()) ? ref : entry.url;
                    if (entry.shieldsEnabled && !request.isForMainFrame() && shouldBlockUrl(reqUrl, pageCtx)) {
                        entry.blocked += 1;
                        try {
                            JSONObject b = new JSONObject();
                            b.put("tabId", entry.id);
                            b.put("count", entry.blocked);
                            emitToRenderer("rustnet:blocked-count", b);
                        } catch (Exception ignored) {
                        }
                        return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
                    }
                    if (VIDEO_URL_RE.matcher(reqUrl).find() && !SEGMENT_RE.matcher(reqUrl).find()) {
                        recordDetectedVideo(entry, reqUrl);
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                if (!scheme.equals("http") && !scheme.equals("https")) return true;
                String nextUrl = uri.toString();
                String rewritten = normalizeGoogleUrlForRegion(nextUrl, false);
                if (rewritten != null && !rewritten.equals(nextUrl)) {
                    Map<String, String> hdrs = new HashMap<>();
                    hdrs.put("Accept-Language", regionAcceptLanguage);
                    view.loadUrl(rewritten, hdrs);
                    return true;
                }
                if (entry.shieldsEnabled && matchesAdDomain(uri.getHost() != null ? uri.getHost() : "") && !isSameSite(nextUrl, entry.url)) {
                    entry.blocked += 1;
                    try {
                        JSONObject b = new JSONObject();
                        b.put("tabId", entry.id);
                        b.put("count", entry.blocked);
                        emitToRenderer("rustnet:blocked-count", b);
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return false;
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onReceivedTitle(WebView view, String title) {
                try {
                    JSONObject payload = new JSONObject();
                    payload.put("tabId", entry.id);
                    payload.put("title", title != null ? title : entry.url);
                    emitToRenderer("rustnet:tab-updated", payload);
                } catch (Exception ignored) {
                }
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                WebView.HitTestResult hit = view.getHitTestResult();
                String popupUrl = hit != null ? hit.getExtra() : null;
                long now = System.currentTimeMillis();
                if (popupUrl != null && (popupUrl.startsWith("http://") || popupUrl.startsWith("https://"))) {
                    boolean cross = !isSameSite(popupUrl, entry.url);
                    boolean burst = cross && entry.lastPopupAt > 0 && (now - entry.lastPopupAt) < 1800;
                    if (entry.shieldsEnabled && (shouldBlockUrl(popupUrl, entry.url) || burst || !isUserGesture)) {
                        entry.lastPopupAt = now;
                        entry.blocked += 1;
                        try {
                            JSONObject b = new JSONObject();
                            b.put("tabId", entry.id);
                            b.put("count", entry.blocked);
                            emitToRenderer("rustnet:blocked-count", b);
                        } catch (Exception ignored) {
                        }
                        return false;
                    }
                } else if (!isUserGesture) {
                    return false;
                }

                if (resultMsg != null && resultMsg.obj instanceof WebView.WebViewTransport) {
                    WebView popupWeb = new WebView(MainActivity.this);
                    WebSettings ps = popupWeb.getSettings();
                    ps.setJavaScriptEnabled(true);
                    ps.setDomStorageEnabled(true);
                    ps.setUserAgentString(s.getUserAgentString());
                    CookieManager.getInstance().setAcceptCookie(true);
                    CookieManager.getInstance().setAcceptThirdPartyCookies(popupWeb, !entry.isPrivate);

                    final android.app.Dialog popupDialog = new android.app.Dialog(MainActivity.this, android.R.style.Theme_DeviceDefault_NoActionBar);
                    popupDialog.setContentView(popupWeb);
                    popupWeb.setWebViewClient(new WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                            String u = req.getUrl() != null ? req.getUrl().toString() : "";
                            if (entry.shieldsEnabled && shouldBlockUrl(u, entry.url)) {
                                popupDialog.dismiss();
                                return true;
                            }
                            return false;
                        }
                    });
                    popupWeb.setWebChromeClient(new WebChromeClient() {
                        @Override
                        public void onCloseWindow(WebView window) {
                            try {
                                popupDialog.dismiss();
                                window.destroy();
                            } catch (Exception ignored) {
                            }
                        }
                    });
                    popupDialog.setOnDismissListener(d -> {
                        try {
                            popupWeb.destroy();
                        } catch (Exception ignored) {
                        }
                    });
                    popupDialog.show();
                    WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                    transport.setWebView(popupWeb);
                    resultMsg.sendToTarget();
                    entry.lastPopupAt = now;
                    return true;
                }

                if (popupUrl != null && (popupUrl.startsWith("http://") || popupUrl.startsWith("https://"))) {
                    entry.lastPopupAt = now;
                    try {
                        JSONObject p = new JSONObject();
                        p.put("url", popupUrl);
                        p.put("isPrivate", entry.isPrivate);
                        emitToRenderer("rustnet:open-url-in-new-tab", p);
                    } catch (Exception ignored) {
                    }
                }
                return false;
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customFullscreenView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customFullscreenView = view;
                customFullscreenCallback = callback;
                mainHandler.post(() -> enterCustomFullscreen(view));
            }

            @Override
            public void onHideCustomView() {
                mainHandler.post(() -> exitCustomFullscreen());
            }
        });

        wv.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            String filename = URLUtil.guessFileName(url, contentDisposition, mimeType);
            enqueueDownload(url, filename, entry.url, userAgent);
        });

        rootOverlayContainer.addView(wv);
        tabViews.put(tabId, entry);
        return entry;
    }

    private void emitTabState(TabEntry entry, boolean loading) {
        mainHandler.post(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("tabId", entry.id);
                payload.put("url", entry.url);
                payload.put("title", entry.webView.getTitle() != null && !entry.webView.getTitle().isEmpty() ? entry.webView.getTitle() : entry.url);
                payload.put("canGoBack", entry.webView.canGoBack());
                payload.put("canGoForward", entry.webView.canGoForward());
                payload.put("loading", loading);
                payload.put("blocked", entry.blocked);
                payload.put("readerActive", entry.readerActive);
                emitToRenderer("rustnet:tab-updated", payload);
            } catch (Exception ignored) {
            }
        });
    }

    private void injectPageShieldsLight(TabEntry entry) {
        if (!entry.shieldsEnabled) return;
        long now = System.currentTimeMillis();
        if (now - entry.lastLightCssAt < 1200L) return;
        entry.lastLightCssAt = now;
        mainHandler.post(() -> {
            String js = "(() => { if (!window.__rustnetShieldsEnabled || !window.__rustnetAdCssText) return; if (!document.getElementById('rustnet-ad-css')) { const st = document.createElement('style'); st.id = 'rustnet-ad-css'; st.textContent = window.__rustnetAdCssText; (document.head || document.documentElement).appendChild(st); } })();";
            entry.webView.evaluateJavascript(js, null);
        });
    }

    private void injectPageShields(TabEntry entry) {
        String css = entry.shieldsEnabled
                ? (globalAdCss + (isYouTubeHost(entry.url) ? ("\n" + youtubeAdCss) : ""))
                : "";
        String quotedCss = JSONObject.quote(css);
        String flag = "window.__rustnetShieldsEnabled=" + (entry.shieldsEnabled ? "true" : "false")
                + ";window.__rustnetSafetyEnabled=" + (siteSafetyEnabled ? "true" : "false")
                + ";window.__rustnetAdCssText=" + quotedCss + ";";
        String cssInject = "(() => {"
                + flag
                + "const id='rustnet-ad-css';"
                + "let st=document.getElementById(id);"
                + (entry.shieldsEnabled
                    ? "if(!st){st=document.createElement('style');st.id=id;(document.head||document.documentElement).appendChild(st);}st.textContent=window.__rustnetAdCssText;"
                    : "if(st)st.remove();")
                + "})();";
        String regionSpoofJs = "(() => { try {"
                + "const lang=" + JSONObject.quote(regionHl) + ";"
                + "const langs=Object.freeze([" + JSONObject.quote(regionHl) + ",'es','en']);"
                + "Object.defineProperty(Navigator.prototype,'language',{get:()=>lang,configurable:true});"
                + "Object.defineProperty(Navigator.prototype,'languages',{get:()=>langs,configurable:true});"
                + "} catch(e){} })();";
        mainHandler.post(() -> {
            entry.webView.evaluateJavascript(regionSpoofJs, null);
            entry.webView.evaluateJavascript(cssInject, null);
            if (!auditBootstrapJs.isEmpty()) entry.webView.evaluateJavascript(auditBootstrapJs, null);
            if (!contentShieldJs.isEmpty()) entry.webView.evaluateJavascript(contentShieldJs, null);
        });
    }

    private String normalizeGoogleUrlForRegion(String rawUrl, boolean forceMailHl) {
        try {
            Uri uri = Uri.parse(rawUrl);
            String host = uri.getHost();
            if (host == null) return null;
            String lower = host.toLowerCase();
            boolean isForeignRu = !"RU".equalsIgnoreCase(regionCountryCode);
            boolean changed = false;
            String nextHost = host;
            if (isForeignRu && (lower.equals("google.ru") || lower.equals("www.google.ru"))) {
                nextHost = regionGoogleDomain != null && !regionGoogleDomain.isEmpty() ? regionGoogleDomain : "www.google.com";
                changed = true;
            } else if (isForeignRu && lower.equals("mail.google.ru")) {
                nextHost = "mail.google.com";
                changed = true;
            } else if (isForeignRu && lower.equals("accounts.google.ru")) {
                nextHost = "accounts.google.com";
                changed = true;
            }
            String updatedLower = nextHost.toLowerCase();
            boolean isGoogle = updatedLower.equals("mail.google.com") || updatedLower.equals("gmail.com")
                    || updatedLower.equals("www.gmail.com") || updatedLower.startsWith("accounts.google.")
                    || updatedLower.startsWith("www.google.") || updatedLower.equals("google.com");
            if (!isGoogle && !changed) return null;
            Uri.Builder b = uri.buildUpon().authority(nextHost);
            String curHl = uri.getQueryParameter("hl");
            boolean needReplaceHl = (isForeignRu && curHl != null && (curHl.equalsIgnoreCase("ru") || curHl.toLowerCase().startsWith("ru-")))
                    || (forceMailHl && (curHl == null || curHl.isEmpty())
                        && (updatedLower.equals("mail.google.com") || updatedLower.equals("gmail.com") || updatedLower.equals("www.gmail.com")));
            if (needReplaceHl) {
                b.clearQuery();
                for (String k : uri.getQueryParameterNames()) {
                    if ("hl".equals(k)) continue;
                    b.appendQueryParameter(k, uri.getQueryParameter(k));
                }
                b.appendQueryParameter("hl", regionHl);
                changed = true;
            }
            return changed ? b.build().toString() : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    private boolean isYouTubeHost(String rawUrl) {
        try {
            String host = URI.create(rawUrl).getHost();
            return host != null && YT_HOST_RE.matcher(host).find();
        } catch (Exception e) {
            return false;
        }
    }

    private String extractYouTubeId(String rawUrl) {
        try {
            Uri u = Uri.parse(rawUrl);
            String v = u.getQueryParameter("v");
            if (v != null && !v.isEmpty()) return v;
            String path = u.getPath() != null ? u.getPath() : "";
            java.util.regex.Matcher m = YT_VID_PATH_RE.matcher(path);
            if (m.find()) return m.group(2);
        } catch (Exception ignored) {
        }
        return "";
    }

    private boolean isSameSite(String urlA, String urlB) {
        try {
            String a = URI.create(urlA).getHost();
            String b = URI.create(urlB).getHost();
            if (a == null || b == null) return false;
            a = a.toLowerCase();
            b = b.toLowerCase();
            if (a.equals(b)) return true;
            String[] pa = a.split("\\.");
            String[] pb = b.split("\\.");
            if (pa.length >= 2 && pb.length >= 2) {
                return (pa[pa.length - 2] + "." + pa[pa.length - 1])
                        .equals(pb[pb.length - 2] + "." + pb[pb.length - 1]);
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private boolean matchesAdDomain(String host) {
        String h = host.toLowerCase().replaceAll("\\.$", "");
        while (!h.isEmpty()) {
            if (adDomains.contains(h) || remoteAdDomains.contains(h)) return true;
            int dot = h.indexOf('.');
            if (dot == -1) break;
            h = h.substring(dot + 1);
        }
        return false;
    }

    private boolean shouldBlockUrl(String rawUrl, String pageUrl) {
        try {
            URI uri = URI.create(rawUrl);
            String host = uri.getHost();
            if (host == null) return false;
            String lowerHost = host.toLowerCase();
            // Protect official DRM streaming video hosts and core auth/search scripts
            if (DRM_SAFE_HOST_RE.matcher(lowerHost).find() && !lowerHost.contains("amazon-adsystem") && !lowerHost.contains("aaxads")) {
                return false;
            }
            if (lowerHost.endsWith("gstatic.com")
                    || lowerHost.endsWith("googleusercontent.com")
                    || lowerHost.endsWith("recaptcha.net")
                    || lowerHost.endsWith("hcaptcha.com")
                    || lowerHost.endsWith("firebaseapp.com")
                    || lowerHost.equals("mail.google.com")
                    || lowerHost.equals("accounts.youtube.com")
                    || lowerHost.equals("myaccount.google.com")
                    || lowerHost.equals("play.google.com")
                    || lowerHost.equals("ogs.google.com")
                    || lowerHost.equals("apis.google.com")
                    || lowerHost.startsWith("accounts.google.")
                    || lowerHost.startsWith("www.google.")
                    || lowerHost.equals("waa-pa.googleapis.com")
                    || lowerHost.equals("signaler-pa.googleapis.com")
                    || lowerHost.equals("peoplestack-pa.googleapis.com")
                    || lowerHost.equals("notifications-pa.googleapis.com")
                    || lowerHost.equals("gmail.googleapis.com")
                    || lowerHost.equals("identitytoolkit.googleapis.com")
                    || lowerHost.equals("securetoken.googleapis.com")
                    || lowerHost.equals("firestore.googleapis.com")) {
                return false;
            }
            if (matchesAdDomain(lowerHost)) return true;
            if (AD_PATH_RE.matcher(rawUrl).find()) return true;
            if (pageUrl != null && !pageUrl.isEmpty() && !isSameSite(rawUrl, pageUrl)) {
                if (AD_SUBDOMAIN_RE.matcher(lowerHost).find() || AD_QUERY_RE.matcher(rawUrl).find()) {
                    return true;
                }
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private void recordDetectedVideo(TabEntry entry, String rawUrl) {
        if (rawUrl.contains("googlevideo.com") && AUDIO_RE.matcher(rawUrl).find()) return;
        String cleanUrl = rawUrl;
        boolean isSabr = SABR_RE.matcher(rawUrl).find();
        try {
            Uri u = Uri.parse(rawUrl);
            String host = u.getHost() != null ? u.getHost() : "";
            if (host.endsWith("googlevideo.com") && rawUrl.contains("videoplayback")) {
                Uri.Builder b = u.buildUpon().clearQuery();
                for (String key : u.getQueryParameterNames()) {
                    if ("range".equals(key) || "rn".equals(key) || "rbuf".equals(key) || "ump".equals(key)) continue;
                    b.appendQueryParameter(key, u.getQueryParameter(key));
                }
                cleanUrl = b.build().toString();
            }
        } catch (Exception ignored) {
        }
        if (entry.detectedMedia.containsKey(cleanUrl) || entry.detectedMedia.size() >= 45) return;
        try {
            JSONObject obj = new JSONObject();
            obj.put("kind", "video");
            obj.put("url", cleanUrl);
            String fmt = isSabr ? "SABR" : (cleanUrl.contains(".m3u8") ? "M3U8" : cleanUrl.contains(".webm") ? "WEBM" : "MP4");
            obj.put("format", fmt);
            obj.put("source", cleanUrl.contains("googlevideo.com") ? "youtube" : "network");
            obj.put("filename", isSabr ? "youtube-stream-sabr" : (cleanUrl.contains("googlevideo.com") ? "youtube-stream.mp4" : "video." + fmt.toLowerCase()));
            obj.put("isEmbed", false);
            if (isSabr) {
                obj.put("note", "Flujo cifrado/segmentado de YouTube (SABR). Copiá el enlace YOUTUBE principal.");
            }
            entry.detectedMedia.put(cleanUrl, obj);
        } catch (Exception ignored) {
        }
    }

    private long enqueueDownload(String url, String filename, String referer, String userAgent) {
        try {
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) return -1L;
            String safeName = (filename == null || filename.trim().isEmpty()) ? URLUtil.guessFileName(url, null, null) : filename.trim();
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setTitle(safeName);
            req.setDescription("RustNet Browser");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName);
            String ref = url.contains("googlevideo.com") ? "https://www.youtube.com/" : referer;
            if (ref != null && !ref.isEmpty()) req.addRequestHeader("Referer", ref);
            if (userAgent != null && !userAgent.isEmpty()) req.addRequestHeader("User-Agent", userAgent);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null && !cookie.isEmpty()) req.addRequestHeader("Cookie", cookie);

            long dlId = dm.enqueue(req);
            String domain = "download";
            try {
                String h = URI.create(url).getHost();
                if (h != null) domain = h;
            } catch (Exception ignored) {
            }
            String uiId = "dl-and-" + dlId;
            activeDownloads.put(dlId, new DownloadMeta(uiId, safeName, url, domain));
            reportDownloadStatus(dlId, false);
            if (!pollScheduled) {
                pollScheduled = true;
                mainHandler.postDelayed(downloadPollRunnable, 700);
            }
            return dlId;
        } catch (Exception e) {
            return -1L;
        }
    }

    private void reportDownloadStatus(long dlId, boolean fromBroadcast) {
        DownloadMeta meta = activeDownloads.get(dlId);
        if (meta == null) return;
        DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        if (dm == null) return;
        try (Cursor c = dm.query(new DownloadManager.Query().setFilterById(dlId))) {
            if (c != null && c.moveToFirst()) {
                int statusIdx = c.getColumnIndex(DownloadManager.COLUMN_STATUS);
                int bytesIdx = c.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
                int totalIdx = c.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES);
                int status = statusIdx >= 0 ? c.getInt(statusIdx) : DownloadManager.STATUS_RUNNING;
                long downloaded = bytesIdx >= 0 ? c.getLong(bytesIdx) : 0L;
                long total = totalIdx >= 0 ? c.getLong(totalIdx) : 0L;

                double totalMb = total > 0 ? Math.max(0.1, Math.round((total / 1048576.0) * 10.0) / 10.0) : 1.0;
                double dlMb = Math.round((downloaded / 1048576.0) * 10.0) / 10.0;
                String st = "downloading";
                if (status == DownloadManager.STATUS_PAUSED) st = "paused";
                else if (status == DownloadManager.STATUS_SUCCESSFUL || (fromBroadcast && status != DownloadManager.STATUS_FAILED)) {
                    st = "completed";
                    dlMb = totalMb;
                    activeDownloads.remove(dlId);
                } else if (status == DownloadManager.STATUS_FAILED) {
                    st = "cancelled";
                    activeDownloads.remove(dlId);
                }

                JSONObject payload = new JSONObject();
                payload.put("id", meta.id);
                payload.put("filename", meta.filename);
                payload.put("url", meta.url);
                payload.put("domain", meta.domain);
                payload.put("totalMb", totalMb);
                payload.put("downloadedMb", dlMb);
                payload.put("status", st);
                emitToRenderer("rustnet:download-update", payload);
            }
        } catch (Exception ignored) {
        }
    }

    private String unquoteJsResult(String raw) {
        if (raw == null || raw.equals("null")) return "";
        try {
            return new JSONArray("[" + raw + "]").getString(0);
        } catch (Exception e) {
            return raw;
        }
    }

    public class RustNetJsBridge {
        @JavascriptInterface
        public void openUrl(String tabId, String url, boolean isPrivate) {
            if (url == null || (!url.startsWith("http://") && !url.startsWith("https://"))) return;
            mainHandler.post(() -> {
                activeTabId = tabId;
                viewVisible = true;
                TabEntry entry = getOrCreateTab(tabId, isPrivate);
                String rewritten = normalizeGoogleUrlForRegion(url, true);
                String finalUrl = rewritten != null ? rewritten : url;
                entry.url = finalUrl;
                Map<String, String> hdrs = new HashMap<>();
                hdrs.put("Accept-Language", regionAcceptLanguage);
                entry.webView.loadUrl(finalUrl, hdrs);
                layoutActiveView();
            });
        }

        @JavascriptInterface
        public void setRegionConfig(String countryCode, String hl, String gl, String googleDomain, String acceptLanguage) {
            if (countryCode != null && !countryCode.isEmpty()) regionCountryCode = countryCode;
            if (hl != null && !hl.isEmpty()) regionHl = hl;
            if (gl != null && !gl.isEmpty()) regionGl = gl;
            if (googleDomain != null && !googleDomain.isEmpty()) regionGoogleDomain = googleDomain;
            if (acceptLanguage != null && !acceptLanguage.isEmpty()) regionAcceptLanguage = acceptLanguage;
        }

        @JavascriptInterface
        public void syncTab(String tabId, boolean visible, boolean pauseMedia) {
            mainHandler.post(() -> {
                if (pauseMedia) pauseMediaInTab(tabId);
                activeTabId = tabId;
                viewVisible = visible && tabViews.containsKey(tabId);
                layoutActiveView();
            });
        }

        @JavascriptInterface
        public void setOverlayOpen(boolean open) {
            mainHandler.post(() -> {
                overlayOpen = open;
                layoutActiveView();
            });
        }

        @JavascriptInterface
        public void setChromeHeight(int dp) {
            mainHandler.post(() -> {
                int px = dpToPx(Math.max(56, dp));
                if (px != chromeHeightPx) {
                    chromeHeightPx = px;
                    layoutActiveView();
                }
            });
        }

        @JavascriptInterface
        public void closeTab(String tabId) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.remove(tabId);
                if (entry == null) return;
                rootOverlayContainer.removeView(entry.webView);
                if (entry.isPrivate) {
                    entry.webView.clearCache(true);
                    entry.webView.clearHistory();
                    CookieManager.getInstance().removeSessionCookies(null);
                }
                entry.webView.destroy();
                if (tabId.equals(activeTabId)) {
                    activeTabId = null;
                    viewVisible = false;
                }
                layoutActiveView();
            });
        }

        @JavascriptInterface
        public void goBack(String tabId) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.get(tabId);
                if (entry == null) return;
                if (entry.webView.canGoBack()) {
                    entry.webView.goBack();
                } else {
                    viewVisible = false;
                    layoutActiveView();
                    try {
                        JSONObject p = new JSONObject();
                        p.put("tabId", tabId);
                        emitToRenderer("rustnet:exit-web-view", p);
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void goForward(String tabId) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.get(tabId);
                if (entry != null && entry.webView.canGoForward()) entry.webView.goForward();
            });
        }

        @JavascriptInterface
        public void reload(String tabId) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.get(tabId);
                if (entry != null) entry.webView.reload();
            });
        }

        @JavascriptInterface
        public void setShields(String tabId, boolean enabled) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.get(tabId);
                if (entry != null) {
                    entry.shieldsEnabled = enabled;
                    injectPageShields(entry);
                }
            });
        }

        @JavascriptInterface
        public void setSiteSafety(boolean enabled) {
            mainHandler.post(() -> {
                siteSafetyEnabled = enabled;
                for (TabEntry entry : tabViews.values()) {
                    entry.webView.evaluateJavascript(
                            "window.__rustnetSafetyEnabled=" + (siteSafetyEnabled ? "true" : "false") + ";",
                            null
                    );
                }
            });
        }

        @JavascriptInterface
        public void toggleReaderMode(String reqId, String tabId, boolean isDark, String labelsJson) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.get(tabId);
                JSONObject res = new JSONObject();
                if (entry == null) {
                    try {
                        res.put("ok", false);
                        res.put("active", false);
                    } catch (Exception ignored) {
                    }
                    resolvePromise(reqId, res);
                    return;
                }
                String script = "(() => {"
                        + "const OVERLAY='rustnet-reader-overlay';"
                        + "const ex=document.getElementById(OVERLAY);"
                        + "if(ex){ex.remove();document.documentElement.style.overflow='';return {ok:true,active:false};}"
                        + "const root=document.querySelector('article, main, [role=\"main\"]')||document.body;"
                        + "const blocks=[];"
                        + "root.querySelectorAll('h1,h2,h3,p,blockquote,pre,li').forEach(el=>{"
                        + "  const tx=(el.innerText||'').trim();"
                        + "  if(tx.length<20&&!/^H[1-3]$/.test(el.tagName))return;"
                        + "  if(blocks.length<160)blocks.push({tag:el.tagName,text:tx});"
                        + "});"
                        + "if(blocks.length<2)return {ok:false,active:false,reason:'No se detectó un artículo legible'};"
                        + "const ov=document.createElement('div');ov.id=OVERLAY;"
                        + "ov.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow-y:auto;padding:24px 18px 80px;font-family:Georgia,serif;line-height:1.7;background:" + (isDark ? "#0F131D" : "#FAF7F2") + ";color:" + (isDark ? "#E8ECF4" : "#1F2430") + ";';"
                        + "const btn=document.createElement('button');btn.textContent='Salir de lectura';"
                        + "btn.style.cssText='position:fixed;top:14px;right:14px;z-index:2;padding:8px 14px;border-radius:999px;border:none;background:#2563EB;color:#fff;font-family:sans-serif;font-weight:600;font-size:13px;';"
                        + "btn.onclick=()=>{ov.remove();document.documentElement.style.overflow='';};"
                        + "ov.appendChild(btn);"
                        + "const wrap=document.createElement('div');wrap.style.cssText='max-width:720px;margin:28px auto 0;';"
                        + "const h=document.createElement('h1');h.textContent=document.title||'';h.style.cssText='font-size:26px;line-height:1.25;margin-bottom:20px;font-family:sans-serif;';wrap.appendChild(h);"
                        + "blocks.forEach(b=>{const n=document.createElement(b.tag==='LI'?'p':b.tag.toLowerCase());n.textContent=b.text;n.style.cssText=/^H[1-3]$/.test(b.tag)?'font-family:sans-serif;margin:22px 0 8px;':'margin:0 0 14px;font-size:17px;';wrap.appendChild(n);});"
                        + "ov.appendChild(wrap);document.documentElement.appendChild(ov);document.documentElement.style.overflow='hidden';"
                        + "return {ok:true,active:true};"
                        + "})();";
                entry.webView.evaluateJavascript(script, (raw) -> {
                    try {
                        JSONObject r = new JSONObject(raw);
                        entry.readerActive = r.optBoolean("active", false);
                        resolvePromise(reqId, r);
                    } catch (Exception e) {
                        JSONObject err = new JSONObject();
                        try {
                            err.put("ok", false);
                            err.put("active", false);
                        } catch (Exception ignored) {
                        }
                        resolvePromise(reqId, err);
                    }
                });
            });
        }

        @JavascriptInterface
        public void runAudit(String reqId, String tabId) {
            mainHandler.post(() -> {
                TabEntry entry = tabViews.get(tabId);
                if (entry == null || auditEngineJs.isEmpty()) {
                    JSONObject err = new JSONObject();
                    try {
                        err.put("ok", false);
                        err.put("error", "Pestaña no disponible");
                    } catch (Exception ignored) {
                    }
                    resolvePromise(reqId, err);
                    return;
                }
                entry.webView.evaluateJavascript(auditEngineJs, (raw) -> {
                    try {
                        JSONObject report = new JSONObject(raw);
                        if (!entry.detectedMedia.isEmpty()) {
                            JSONObject media = report.optJSONObject("media");
                            if (media == null) {
                                media = new JSONObject();
                                report.put("media", media);
                            }
                            JSONArray videos = media.optJSONArray("videos");
                            if (videos == null) {
                                videos = new JSONArray();
                                media.put("videos", videos);
                            }
                            Set<String> seen = new HashSet<>();
                            boolean hasYt = false;
                            for (int i = 0; i < videos.length(); i++) {
                                JSONObject v = videos.optJSONObject(i);
                                if (v != null) {
                                    seen.add(v.optString("url"));
                                    if ("youtube".equals(v.optString("source")) || "YOUTUBE".equals(v.optString("format"))) {
                                        hasYt = true;
                                    }
                                }
                            }
                            for (JSONObject item : entry.detectedMedia.values()) {
                                String u = item.optString("url");
                                if (seen.contains(u)) continue;
                                if (hasYt && "SABR".equals(item.optString("format"))) continue;
                                videos.put(item);
                                seen.add(u);
                            }
                        }
                        JSONObject ok = new JSONObject();
                        ok.put("ok", true);
                        ok.put("report", report);
                        resolvePromise(reqId, ok);
                    } catch (Exception e) {
                        JSONObject err = new JSONObject();
                        try {
                            err.put("ok", false);
                            err.put("error", String.valueOf(e.getMessage()));
                        } catch (Exception ignored) {
                        }
                        resolvePromise(reqId, err);
                    }
                });
            });
        }

        @JavascriptInterface
        public void setViewportWidth(String reqId, String tabId, String widthStr) {
            mainHandler.post(() -> {
                if ("375".equals(widthStr) || "768".equals(widthStr) || "1280".equals(widthStr)) {
                    viewportWidthDp = Integer.parseInt(widthStr);
                } else {
                    viewportWidthDp = null;
                }
                layoutActiveView();
                TabEntry entry = tabViews.get(tabId);
                if (entry == null || overflowCheckJs.isEmpty()) {
                    JSONObject r = new JSONObject();
                    try {
                        r.put("ok", true);
                        r.put("width", viewportWidthDp == null ? "auto" : viewportWidthDp);
                        r.put("innerWidth", 0);
                        r.put("scrollWidth", 0);
                        r.put("overflow", new JSONArray());
                    } catch (Exception ignored) {
                    }
                    resolvePromise(reqId, r);
                    return;
                }
                mainHandler.postDelayed(() -> entry.webView.evaluateJavascript(overflowCheckJs, (raw) -> {
                    try {
                        JSONObject ov = new JSONObject(raw);
                        ov.put("ok", true);
                        ov.put("width", viewportWidthDp == null ? "auto" : viewportWidthDp);
                        resolvePromise(reqId, ov);
                    } catch (Exception e) {
                        JSONObject r = new JSONObject();
                        try {
                            r.put("ok", false);
                            r.put("width", viewportWidthDp == null ? "auto" : viewportWidthDp);
                            r.put("innerWidth", 0);
                            r.put("scrollWidth", 0);
                            r.put("overflow", new JSONArray());
                        } catch (Exception ignored) {
                        }
                        resolvePromise(reqId, r);
                    }
                }), 180);
            });
        }

        @JavascriptInterface
        public void downloadMedia(String reqId, String tabId, String url, String filename) {
            mainHandler.post(() -> {
                JSONObject res = new JSONObject();
                TabEntry entry = tabViews.get(tabId);
                String ref = entry != null ? entry.url : "";
                String ua = entry != null ? entry.webView.getSettings().getUserAgentString() : "";
                long id = enqueueDownload(url, filename, ref, ua);
                try {
                    res.put("ok", id != -1L);
                    if (id == -1L) res.put("error", "No se pudo iniciar la descarga en Android");
                } catch (Exception ignored) {
                }
                resolvePromise(reqId, res);
            });
        }

        @JavascriptInterface
        public void openDownloadsFolder(String reqId) {
            mainHandler.post(() -> {
                JSONObject res = new JSONObject();
                try {
                    Intent intent = new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                    res.put("ok", true);
                    res.put("mode", "folder");
                } catch (Exception e) {
                    try {
                        res.put("ok", false);
                        res.put("error", "No se pudo abrir la carpeta de Descargas");
                    } catch (Exception ignored) {
                    }
                }
                resolvePromise(reqId, res);
            });
        }

        @JavascriptInterface
        public void downloadAction(String id, String action) {
            if ("cancel".equals(action) && id != null && id.startsWith("dl-and-")) {
                try {
                    long dlId = Long.parseLong(id.substring("dl-and-".length()));
                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) dm.remove(dlId);
                    activeDownloads.remove(dlId);
                } catch (Exception ignored) {
                }
            }
        }
    }
}
