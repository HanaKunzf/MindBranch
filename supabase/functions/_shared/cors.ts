// CORS hlavičky – povolené jsou jen adresy aplikace (APP_ORIGIN, čárkou oddělené).
export function corsHeaders(env: Record<string, string | undefined>, origin: string | null): Record<string, string> {
  const allowed = (env.APP_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = origin && (allowed.includes(origin) || allowed.includes('*'));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : allowed[0] || 'null',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
}
