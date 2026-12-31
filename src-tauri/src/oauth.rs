use serde_json::{json, Value};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

static NONCE_COUNTER: AtomicU64 = AtomicU64::new(1);

fn make_state_token() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(1);
    let pid = std::process::id();
    let seq = NONCE_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("rn-{}-{}-{}", pid, nanos, seq)
}

async fn read_http_request(stream: &mut TcpStream) -> Option<(String, String, String)> {
    let mut buf = Vec::with_capacity(4096);
    let mut tmp = [0u8; 4096];
    let mut header_end: Option<usize> = None;
    let mut content_length: usize = 0;

    loop {
        let n = tokio::time::timeout(Duration::from_secs(10), stream.read(&mut tmp))
            .await
            .ok()?
            .ok()?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&tmp[..n]);
        if buf.len() > 65_536 {
            return None;
        }
        if header_end.is_none() {
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                header_end = Some(pos + 4);
                let head = String::from_utf8_lossy(&buf[..pos]);
                for line in head.lines().skip(1) {
                    if let Some((k, v)) = line.split_once(':') {
                        if k.trim().eq_ignore_ascii_case("content-length") {
                            content_length = v.trim().parse::<usize>().unwrap_or(0).min(32_768);
                        }
                    }
                }
            }
        }
        if let Some(hend) = header_end {
            if buf.len() >= hend + content_length {
                break;
            }
        }
    }

    let hend = header_end?;
    let head = String::from_utf8_lossy(&buf[..hend - 4]).to_string();
    let first = head.lines().next()?;
    let mut parts = first.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.to_string();
    let body_end = (hend + content_length).min(buf.len());
    let body = String::from_utf8_lossy(&buf[hend..body_end]).to_string();
    Some((method, path, body))
}

async fn write_response(stream: &mut TcpStream, status: &str, content_type: &str, body: &str) {
    let resp = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: {content_type}\r\n\
         Content-Length: {}\r\n\
         Cache-Control: no-store\r\n\
         Connection: close\r\n\r\n\
         {body}",
        body.len()
    );
    let _ = stream.write_all(resp.as_bytes()).await;
    let _ = stream.flush().await;
}

fn build_auth_page(firebase_cfg_json: &str, state: &str) -> String {
    let state_json = serde_json::to_string(state).unwrap_or_else(|_| "\"\"".to_string());
    format!(
        r#"<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Iniciar sesión en RustNet Browser</title>
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: #090d16; color: #f1f5f9; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    padding: 20px;
  }}
  .card {{
    width: 100%; max-width: 430px; background: #131b2b; border: 1px solid #2d3e5c;
    border-radius: 18px; padding: 28px; box-shadow: 0 24px 64px rgba(0,0,0,.55); text-align: center;
  }}
  .badge {{
    display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .04em;
    color: #22d3ee; background: rgba(34,211,238,.12); border: 1px solid rgba(34,211,238,.35);
    padding: 4px 10px; border-radius: 999px; margin-bottom: 14px;
  }}
  h1 {{ font-size: 21px; margin: 0 0 8px; }}
  p {{ font-size: 13.5px; color: #94a3b8; line-height: 1.5; margin: 0 0 20px; }}
  button {{
    width: 100%; height: 44px; border: 0; border-radius: 12px; cursor: pointer;
    background: #22d3ee; color: #041419; font-weight: 700; font-size: 14px;
    transition: transform .1s ease, filter .15s ease;
  }}
  button:hover {{ filter: brightness(1.08); }}
  button:active {{ transform: scale(.99); }}
  button:disabled {{ opacity: .6; cursor: wait; }}
  .status {{ margin-top: 14px; font-size: 12.5px; color: #cbd5e1; min-height: 18px; }}
  .err {{ color: #fda4af; }}
  .ok {{ color: #6ee7b7; }}
</style>
</head>
<body>
  <div class="card">
    <div class="badge">RustNet Browser · PC</div>
    <h1>Conectar cuenta de Google</h1>
    <p>Se usa tu navegador del sistema para iniciar sesión de forma segura y sincronizar tu cuenta con RustNet.</p>
    <button id="btn">Continuar con Google</button>
    <div id="msg" class="status"></div>
  </div>
  <script type="module">
    import {{ initializeApp }} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
    import {{ getAuth, GoogleAuthProvider, signInWithPopup }} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

    const config = {firebase_cfg_json};
    const state = {state_json};
    const btn = document.getElementById('btn');
    const msg = document.getElementById('msg');

    const app = initializeApp(config);
    const auth = getAuth(app);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({{ prompt: 'select_account' }});

    btn.addEventListener('click', async () => {{
      btn.disabled = true;
      msg.className = 'status';
      msg.textContent = 'Abriendo selector de Google...';
      try {{
        const res = await signInWithPopup(auth, provider);
        const cred = GoogleAuthProvider.credentialFromResult(res);
        const payload = {{
          state,
          idToken: cred?.idToken || '',
          accessToken: cred?.accessToken || '',
        }};
        if (!payload.idToken && !payload.accessToken) {{
          throw new Error('Google no devolvió un token de acceso válido.');
        }}
        const cb = await fetch('/callback', {{
          method: 'POST',
          headers: {{ 'Content-Type': 'application/json' }},
          body: JSON.stringify(payload),
        }});
        if (!cb.ok) throw new Error('No se pudo completar el enlace con RustNet.');
        msg.className = 'status ok';
        msg.textContent = '¡Listo! Ya puedes cerrar esta pestaña y volver a RustNet Browser.';
        btn.textContent = 'Conectado ✓';
      }} catch (err) {{
        btn.disabled = false;
        msg.className = 'status err';
        const code = err?.code || '';
        if (code === 'auth/popup-blocked') {{
          msg.textContent = 'Tu navegador bloqueó la ventana emergente. Permite popups para localhost y vuelve a pulsar.';
        }} else if (code === 'auth/unauthorized-domain') {{
          msg.textContent = 'Agrega "localhost" en Firebase Console → Authentication → Settings → Authorized domains.';
        }} else if (code === 'auth/popup-closed-by-user') {{
          msg.textContent = 'Cerraste la ventana de Google antes de terminar.';
        }} else {{
          msg.textContent = err?.message || 'Error iniciando sesión con Google.';
        }}
      }}
    }});
  </script>
</body>
</html>"#
    )
}

pub async fn run_google_oauth_loopback(firebase_config: Value) -> Value {
    let listener = match TcpListener::bind("127.0.0.1:0").await {
        Ok(l) => l,
        Err(e) => {
            return json!({
                "ok": false,
                "error": format!("No se pudo abrir puerto local para OAuth: {}", e)
            });
        }
    };
    let port = match listener.local_addr() {
        Ok(a) => a.port(),
        Err(e) => {
            return json!({
                "ok": false,
                "error": format!("No se pudo leer puerto local: {}", e)
            });
        }
    };

    let state = make_state_token();
    let cfg_json = serde_json::to_string(&firebase_config).unwrap_or_else(|_| "{}".to_string());
    let auth_html = build_auth_page(&cfg_json, &state);
    let auth_url = format!("http://localhost:{port}/auth?s={state}");

    if let Err(e) = crate::downloads::open_url_in_system_browser(&auth_url) {
        return json!({
            "ok": false,
            "error": format!("No se pudo abrir el navegador del sistema: {}", e)
        });
    }

    let deadline = tokio::time::Instant::now() + Duration::from_secs(180);
    loop {
        let remaining = deadline.saturating_duration_since(tokio::time::Instant::now());
        if remaining.is_zero() {
            return json!({
                "ok": false,
                "error": "Tiempo de espera agotado al iniciar sesión con Google."
            });
        }

        let accept_res = tokio::time::timeout(remaining, listener.accept()).await;
        let (mut stream, _) = match accept_res {
            Ok(Ok(pair)) => pair,
            Ok(Err(_)) => continue,
            Err(_) => {
                return json!({
                    "ok": false,
                    "error": "Tiempo de espera agotado al iniciar sesión con Google."
                });
            }
        };

        let Some((method, path, body)) = read_http_request(&mut stream).await else {
            continue;
        };

        if method == "GET" && path.starts_with("/auth") {
            let expected_q = format!("s={state}");
            if !path.contains(&expected_q) {
                write_response(&mut stream, "403 Forbidden", "text/plain; charset=utf-8", "Estado inválido").await;
                continue;
            }
            write_response(&mut stream, "200 OK", "text/html; charset=utf-8", &auth_html).await;
            continue;
        }

        if method == "GET" && path == "/favicon.ico" {
            write_response(&mut stream, "204 No Content", "text/plain", "").await;
            continue;
        }

        if method == "POST" && path == "/callback" {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let got_state = parsed.get("state").and_then(|v| v.as_str()).unwrap_or("");
            if got_state != state {
                write_response(&mut stream, "403 Forbidden", "application/json", r#"{"ok":false}"#).await;
                continue;
            }
            let id_token = parsed.get("idToken").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let access_token = parsed.get("accessToken").and_then(|v| v.as_str()).unwrap_or("").to_string();
            if id_token.is_empty() && access_token.is_empty() {
                write_response(&mut stream, "400 Bad Request", "application/json", r#"{"ok":false}"#).await;
                continue;
            }
            write_response(&mut stream, "200 OK", "application/json", r#"{"ok":true}"#).await;
            return json!({
                "ok": true,
                "idToken": id_token,
                "accessToken": access_token,
            });
        }

        write_response(&mut stream, "404 Not Found", "text/plain; charset=utf-8", "Not found").await;
    }
}
