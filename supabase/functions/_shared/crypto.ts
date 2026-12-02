// Šifrování API klíčů: AES-256-GCM, tajný klíč jen v proměnné prostředí serverové funkce.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function importSecret(secretB64: string): Promise<CryptoKey> {
  if (!secretB64) throw new Error('Chybí KEY_ENCRYPTION_SECRET');
  const raw = unb64(secretB64);
  if (raw.length !== 32) throw new Error('KEY_ENCRYPTION_SECRET musí mít 32 bajtů (base64)');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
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
