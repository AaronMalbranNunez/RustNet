export interface EncryptedVaultPayload {
  v: 1;
  iv: string;
  ct: string;
}

export interface PlainVaultSecret {
  domain: string;
  username: string;
  secret: string;
  sourceBrowser?: string;
}

const VERIFIER_PLAINTEXT = 'rustnet-vault-v1-ok';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSaltB64(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

export async function deriveVaultKey(passphrase: string, saltB64: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const saltBytes = fromBase64(saltB64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 120000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultObject(key: CryptoKey, data: PlainVaultSecret): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const enc = new TextEncoder();
  const encoded = enc.encode(JSON.stringify(data));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );
  const payload: EncryptedVaultPayload = {
    v: 1,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(payload);
}

export async function decryptVaultObject(key: CryptoKey, cipherPayload: string): Promise<PlainVaultSecret | null> {
  try {
    const parsed = JSON.parse(cipherPayload) as EncryptedVaultPayload;
    if (!parsed || parsed.v !== 1 || !parsed.iv || !parsed.ct) return null;
    const iv = fromBase64(parsed.iv);
    const ct = fromBase64(parsed.ct);
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      key,
      ct.buffer as ArrayBuffer
    );
    const dec = new TextDecoder();
    const obj = JSON.parse(dec.decode(plainBuffer)) as PlainVaultSecret;
    if (!obj || typeof obj.domain !== 'string') return null;
    return obj;
  } catch {
    return null;
  }
}

export async function createVaultVerifier(key: CryptoKey): Promise<string> {
  return encryptVaultObject(key, {
    domain: VERIFIER_PLAINTEXT,
    username: VERIFIER_PLAINTEXT,
    secret: VERIFIER_PLAINTEXT,
  });
}

export async function verifyVaultKey(key: CryptoKey, verifierPayload: string): Promise<boolean> {
  const res = await decryptVaultObject(key, verifierPayload);
  return Boolean(res && res.domain === VERIFIER_PLAINTEXT && res.secret === VERIFIER_PLAINTEXT);
}
