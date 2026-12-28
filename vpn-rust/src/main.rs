use std::env;
use std::io;
use std::net::{Ipv4Addr, Ipv6Addr, SocketAddr};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

const DEFAULT_BIND: &str = "127.0.0.1:1080";

async fn handle_client(mut client: TcpStream) -> io::Result<()> {
    // SOCKS5 Greeting: [VER, NMETHODS, METHODS...]
    let mut header = [0u8; 2];
    client.read_exact(&mut header).await?;
    if header[0] != 0x05 {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "Expected SOCKS5"));
    }
    let mut methods = vec![0u8; header[1] as usize];
    client.read_exact(&mut methods).await?;

    // Reply: no authentication required (0x00)
    client.write_all(&[0x05, 0x00]).await?;

    // Request: [VER, CMD, RSV, ATYP, DST.ADDR, DST.PORT]
    let mut req = [0u8; 4];
    client.read_exact(&mut req).await?;
    if req[0] != 0x05 || req[1] != 0x01 {
        // Only CONNECT (0x01) is supported
        client.write_all(&[0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]).await?;
        return Err(io::Error::new(io::ErrorKind::Unsupported, "Only CONNECT supported"));
    }

    let target = match req[3] {
        0x01 => {
            let mut addr = [0u8; 4];
            client.read_exact(&mut addr).await?;
            let port = client.read_u16().await?;
            SocketAddr::from((Ipv4Addr::from(addr), port)).to_string()
        }
        0x03 => {
            let len = client.read_u8().await? as usize;
            let mut domain = vec![0u8; len];
            client.read_exact(&mut domain).await?;
            let port = client.read_u16().await?;
            let host = String::from_utf8(domain)
                .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "Invalid UTF-8 domain"))?;
            format!("{host}:{port}")
        }
        0x04 => {
            let mut addr = [0u8; 16];
            client.read_exact(&mut addr).await?;
            let port = client.read_u16().await?;
            SocketAddr::from((Ipv6Addr::from(addr), port)).to_string()
        }
        _ => {
            client.write_all(&[0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0]).await?;
            return Err(io::Error::new(io::ErrorKind::InvalidData, "Unsupported ATYP"));
        }
    };

    match TcpStream::connect(&target).await {
        Ok(mut upstream) => {
            client.write_all(&[0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]).await?;
            let _ = tokio::io::copy_bidirectional(&mut client, &mut upstream).await;
            Ok(())
        }
        Err(err) => {
            let _ = client.write_all(&[0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0]).await;
            Err(err)
        }
    }
}

#[tokio::main]
async fn main() -> io::Result<()> {
    let bind_addr = env::var("RUSTNET_VPN_BIND").unwrap_or_else(|_| DEFAULT_BIND.to_string());
    let listener = TcpListener::bind(&bind_addr).await?;
    println!("RustNet VPN/SOCKS5 daemon listening on socks5://{bind_addr}");

    loop {
        let (stream, peer) = listener.accept().await?;
        tokio::spawn(async move {
            if let Err(err) = handle_client(stream).await {
                eprintln!("[{peer}] closed: {err}");
            }
        });
    }
}
