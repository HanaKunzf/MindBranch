// Šifrování API klíčů: AES-256-GCM, tajný klíč jen v proměnné prostředí serverové funkce.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Tajemství: buď 32 bajtů v base64 (openssl rand -base64 32), nebo libovolné náhodné heslo
// o délce aspoň 32 znaků – z něj se klíč odvodí přes SHA-256.
export async function importSecret(secret: string): Promise<CryptoKey> {
  const s = (secret || '').trim();
  if (!s) throw new Error('Chybí KEY_ENCRYPTION_SECRET');
  let raw: Uint8Array | null = null;
  if (/^[A-Za-z0-9+/]{43}=$/.test(s)) { try { const r = unb64(s); if (r.length === 32) raw = r; } catch { raw = null; } }
  if (!raw) {
    if (s.length < 32) throw new Error('KEY_ENCRYPTION_SECRET musí mít aspoň 32 znaků');
    raw = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  }
  return crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

// userId je "associated data": šifra jednoho uživatele nejde podstrčit jinému
export async function encryptKey(key: CryptoKey, plain: string, userId: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(userId) }, key, enc.encode(plain)));
  return { cipher: b64(ct), iv: b64(iv) };
}

export async function decryptKey(key: CryptoKey, cipher: string, iv: string, userId: string): Promise<string> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: enc.encode(userId) }, key, unb64(cipher));
  return dec.decode(pt);
}
