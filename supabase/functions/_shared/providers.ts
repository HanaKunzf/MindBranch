// Volání AI poskytovatelů. Klíč se nikdy nevrací ani neloguje.
export type Provider = 'anthropic' | 'openai' | 'gemini' | 'mistral' | 'compatible';
export const PROVIDERS: Provider[] = ['anthropic', 'openai', 'gemini', 'mistral', 'compatible'];
export const TRANSCRIBE_PROVIDERS: Provider[] = ['openai', 'gemini'];
export type Fetch = typeof fetch;
export interface Cfg { provider: Provider; model: string; baseUrl?: string | null; key: string }
export interface Result { text: string; inputTokens: number | null; outputTokens: number | null }

export class ProviderError extends Error {
  status: number;
  constructor(message: string, status = 502) { super(message); this.status = status; }
}

const strip = (msg: string, key: string) => (key && key.length > 6 ? msg.split(key).join('••••') : msg).slice(0, 400);

async function call(f: Fetch, url: string, init: RequestInit, key: string, timeoutMs = 120000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  let res: Response;
  try { res = await f(url, { ...init, signal: ctl.signal }); }
  catch (e) { throw new ProviderError((e as Error)?.name === 'AbortError' ? 'Poskytovatel AI neodpověděl včas.' : 'Poskytovatele AI se nepodařilo kontaktovat.'); }
  finally { clearTimeout(t); }
  let body: any = null; const raw = await res.text();
  try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
  if (!res.ok) {
    const m = body?.error?.message || body?.message || body?.error || raw || `HTTP ${res.status}`;
    const status = res.status === 401 || res.status === 403 ? 400 : res.status === 429 ? 429 : 502;
    const prefix = res.status === 401 || res.status === 403 ? 'Klíč byl odmítnut: ' : res.status === 429 ? 'Limit u poskytovatele: ' : 'Chyba poskytovatele: ';
    throw new ProviderError(prefix + strip(typeof m === 'string' ? m : JSON.stringify(m), key), status);
  }
  return body;
}

// SSRF ochrana pro vlastní adresu (OpenAI-kompatibilní)
export function checkBaseUrl(u: string | null | undefined): string {
  if (!u) throw new ProviderError('Chybí adresa API.', 400);
  let url: URL;
  try { url = new URL(u); } catch { throw new ProviderError('Neplatná adresa API.', 400); }
  if (url.protocol !== 'https:') throw new ProviderError('Adresa API musí začínat https://', 400);
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h === 'metadata.google.internal' ||
      /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':') || h.startsWith('[')) {
    throw new ProviderError('Adresa API musí být veřejná doménová adresa (ne IP ani interní síť).', 400);
  }
  return url.toString().replace(/\/+$/, '');
}

export async function chat(cfg: Cfg, prompt: string, maxTokens: number, f: Fetch = fetch): Promise<Result> {
  const { provider, model, key } = cfg;
  if (provider === 'anthropic') {
    const j = await call(f, 'https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }] }),
    }, key);
    return { text: (j?.content || []).map((c: any) => c?.text || '').join(''), inputTokens: j?.usage?.input_tokens ?? null, outputTokens: j?.usage?.output_tokens ?? null };
  }
  if (provider === 'gemini') {
    const j = await call(f, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } }),
    }, key);
    return { text: geminiText(j), inputTokens: j?.usageMetadata?.promptTokenCount ?? null, outputTokens: j?.usageMetadata?.candidatesTokenCount ?? null };
  }
  const base = provider === 'openai' ? 'https://api.openai.com/v1' : provider === 'mistral' ? 'https://api.mistral.ai/v1' : checkBaseUrl(cfg.baseUrl);
  const body: Record<string, unknown> = { model, messages: [{ role: 'user', content: prompt }] };
  body[provider === 'openai' ? 'max_completion_tokens' : 'max_tokens'] = maxTokens;
  const j = await call(f, `${base}/chat/completions`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }, key);
  const c = j?.choices?.[0]?.message?.content;
  return { text: typeof c === 'string' ? c : Array.isArray(c) ? c.map((x: any) => x?.text || '').join('') : '', inputTokens: j?.usage?.prompt_tokens ?? null, outputTokens: j?.usage?.completion_tokens ?? null };
}

const geminiText = (j: any) => (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || '').join('');
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

export const TRANSCRIBE_LIMIT: Record<string, number> = { openai: 25 * 1024 * 1024, gemini: 18 * 1024 * 1024 };

export async function transcribe(cfg: Cfg, bytes: Uint8Array, mime: string, filename: string, f: Fetch = fetch): Promise<Result> {
  const lim = TRANSCRIBE_LIMIT[cfg.provider];
  if (!lim) throw new ProviderError('Přepis podporuje jen OpenAI nebo Gemini.', 400);
  if (bytes.length > lim) throw new ProviderError(`Soubor je pro ${cfg.provider === 'openai' ? 'OpenAI' : 'Gemini'} příliš velký (max ${Math.round(lim / 1048576)} MB).`, 400);
  if (cfg.provider === 'openai') {
    const fd = new FormData();
    fd.append('file', new Blob([bytes as BlobPart], { type: mime }), filename);
    fd.append('model', cfg.model);
    fd.append('response_format', 'json');
    const j = await call(f, 'https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${cfg.key}` }, body: fd }, cfg.key, 300000);
    return { text: String(j?.text || ''), inputTokens: j?.usage?.input_tokens ?? null, outputTokens: j?.usage?.output_tokens ?? null };
  }
  const j = await call(f, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': cfg.key, 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [
      { inline_data: { mime_type: mime, data: b64(bytes) } },
      { text: 'Přepiš doslovně veškerou řeč z této nahrávky v původním jazyce. Vrať jen přepis, bez komentářů. U videa přidej na konec krátký odstavec „Obraz:“ s podstatnými informacemi, které jsou vidět, ale nezazní.' },
    ] }] }),
  }, cfg.key, 300000);
  return { text: geminiText(j), inputTokens: j?.usageMetadata?.promptTokenCount ?? null, outputTokens: j?.usageMetadata?.candidatesTokenCount ?? null };
}
