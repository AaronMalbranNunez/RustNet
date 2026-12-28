# RustNet VPN / Proxy en Rust

Este directorio incluye un demonio ligero escrito en **Rust** (`tokio`) que implementa un túnel proxy **SOCKS5** real (RFC 1928) compatible con la configuración **VPN / Proxy (Rust)** de **RustNet Browser**.

## Cómo ejecutarlo en tu PC

1. Instala Rust si aún no lo tienes: https://rustup.rs
2. Abre una terminal dentro de esta carpeta `vpn-rust` y ejecuta:

```bash
cargo run --release
```

Verás:

```
RustNet VPN/SOCKS5 daemon listening on socks5://127.0.0.1:1080
```

3. En **RustNet Browser** (app de escritorio `.exe`), ve a:
   **Configuración → Privacidad y Escudos → Red y VPN (Rust)**
   - Protocolo: `SOCKS5`
   - Host: `127.0.0.1`
   - Puerto: `1080`
   - Pulsa **Probar conexión** y activa el interruptor.

## Importante (seguridad y cambio de IP)

- Si lo corres en **tu propia PC** (`127.0.0.1:1080`), el navegador enruta todo el tráfico TCP/DNS a través del proceso en Rust, pero **tu IP pública sigue siendo la de tu internet local**.
- Para **cambiar tu IP pública y cifrar el túnel fuera de casa**, necesitas ejecutarlo en un **servidor VPS remoto** detrás de WireGuard o SSH (`ssh -D 1080 usuario@tu-servidor`) o integrarlo con `boringtun` (WireGuard en Rust).
- **No expongas este puerto sin autenticación en una IP pública abierta.** Úsalo solo en `127.0.0.1` o dentro de una red privada WireGuard.
