// Souhlas s připojením aplikace (OAuth 2.1 přes Supabase Auth) – např. Claude jako MCP klient.
// Supabase sem přesměruje s ?authorization_id=…; uživatel musí být přihlášený (stejná relace jako v aplikaci).
// Nic se nepovolí bez kliknutí na tlačítko. Adresa, kam se po povolení vrátí, je vidět předem.
(() => {
  const box = document.getElementById('box');
  const cfg = window.MINDMAPA_CONFIG || {};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const show = (html) => { box.innerHTML = html; };
  const aid = new URLSearchParams(location.search).get('authorization_id') || '';
  const NEXT = 'mb.oauthNext';
  if (!/^[\w-]{8,200}$/.test(aid) || !cfg.supabaseUrl || !window.supabase) { show('<p>Odkaz pro připojení aplikace je neplatný. Spusť připojení znovu z aplikace, kterou připojuješ (např. Claude).</p>'); return; }
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  // Návratová adresa přichází ze Supabase (registrovaná u klienta); pro jistotu nikdy javascript:, data: ani file:.
  const go = (url) => { try { const u = new URL(url); if (!/^(javascript|data|vbscript|file|blob):$/i.test(u.protocol)) { location.replace(u.href); return; } } catch (_) { } show('<p>Neplatná návratová adresa.</p>'); };
  const login = () => {
    try { sessionStorage.setItem(NEXT, location.pathname + location.search); } catch (_) { }
    show('<p>Nejdřív se přihlas do MindBranch. Po přihlášení se sem aplikace vrátí sama.</p><p><a class="btn pri" href="./?prihlaseni">Přihlásit se</a></p>');
  };
  (async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return login();
    // Účet s 2FA musí mít ověřený kód i v této relaci, jinak by token pro aplikaci neprošel ochranou dat.
    try { const { data: l } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (l && l.nextLevel === 'aal2' && l.currentLevel !== 'aal2') return login(); } catch (_) { }
    const { data, error } = await sb.auth.oauth.getAuthorizationDetails(aid, { skipBrowserRedirect: true });
    if (error) { show(`<p>Žádost o připojení se nepodařilo načíst (${esc(error.message)}). Mohla vypršet – spusť připojení znovu.</p>`); return; }
    if (data && data.redirect_url && !data.authorization_id) return go(data.redirect_url); // už jednou povoleno
    const c = data.client || {}; let host = '';
    try { host = new URL(data.redirect_uri).host; } catch (_) { host = data.redirect_uri || ''; }
    show(`<div class="card" style="margin:0 0 18px">
      <h3 style="margin:0 0 6px">${esc(c.name || 'Neznámá aplikace')}</h3>
      <p style="margin:0 0 6px">chce přístup k tvému účtu <b>${esc(data.user?.email || session.user.email)}</b>.</p>
      <p class="meta" style="margin:0">Po povolení se vrátíš na: <b>${esc(host)}</b>${c.uri ? ` · web aplikace: ${esc(c.uri)}` : ''}</p></div>
      <h3>Co aplikace bude moct</h3>
      <ul>
        <li><b>Číst všechny tvoje mapy</b> a mapy, které ti někdo sdílí – názvy, texty karet, termíny, štítky, názvy příloh.</li>
        <li><b>Upravovat mapy</b>, které vlastníš nebo smíš upravovat: přidávat, měnit, přesouvat a mazat témata, zakládat nové mapy.</li>
        <li>Nemůže: číst <b>zamčené mapy</b>, stahovat soubory příloh, měnit sdílení, heslo, e-mail ani nastavení účtu, mazat celé mapy.</li>
      </ul>
      <p class="meta">Každou změnu, kterou aplikace udělá, uvidíš hned v mapě a jde vrátit (požádej aplikaci o vrácení změny). Přístup kdykoli odebereš v <b>Můj účet → Připojené aplikace</b>.</p>
      <p class="meta">Povol jen aplikaci, kterou právě připojuješ. Pokud připojení nespouštíš ty, klikni na <b>Nepovolit</b>.</p>
      <div class="cta" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button class="btn pri" id="ok" type="button">Povolit přístup</button><button class="btn" id="no" type="button">Nepovolit</button></div>
      <p id="st" class="meta" style="margin-top:14px" role="status"></p>`);
    const act = async (approve) => {
      const b1 = document.getElementById('ok'), b2 = document.getElementById('no'); b1.disabled = b2.disabled = true;
      document.getElementById('st').textContent = approve ? 'Povoluji…' : 'Ruším…';
      const r = approve ? await sb.auth.oauth.approveAuthorization(aid, { skipBrowserRedirect: true }) : await sb.auth.oauth.denyAuthorization(aid, { skipBrowserRedirect: true });
      if (r.error || !r.data?.redirect_url) { document.getElementById('st').textContent = 'Nepodařilo se: ' + (r.error?.message || 'chybí návratová adresa'); b1.disabled = b2.disabled = false; return; }
      go(r.data.redirect_url);
    };
    document.getElementById('ok').onclick = () => act(true);
    document.getElementById('no').onclick = () => act(false);
  })().catch((e) => show(`<p>Něco se pokazilo: ${esc(e?.message || e)}</p>`));
})();
