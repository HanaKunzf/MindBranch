// Stránka pro schválení / zamítnutí žádosti o pozvánku (odkaz z e-mailu správkyni).
// Token je v části za # – neposílá se v odkazech ani do logů serveru. Nic se nestane bez kliknutí na tlačítko.
(() => {
  const box = document.getElementById('box');
  const cfg = window.MINDMAPA_CONFIG || {};
  const token = (location.hash.match(/t=([A-Za-z0-9_-]+)/) || [])[1] || '';
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const call = async (action) => {
    const r = await fetch(cfg.supabaseUrl.replace(/\/+$/, '') + '/functions/v1/public/decide-invite', {
      method: 'POST', headers: { 'content-type': 'application/json', apikey: cfg.supabaseAnonKey || '' }, body: JSON.stringify({ token, action }),
    });
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || 'Nepovedlo se.'); e.data = j; throw e; } return j;
  };
  const show = (html) => { box.innerHTML = html; };
  const card = (r) => `<div class="card" style="margin:0 0 18px"><h3 style="margin:0 0 4px">${esc(r.name || '(bez jména)')}</h3><p style="margin:0 0 8px;color:var(--muted)">${esc(r.email)} · ${new Date(r.created_at).toLocaleString('cs-CZ')}</p>${r.note ? `<p style="margin:0;white-space:pre-wrap">${esc(r.note)}</p>` : ''}</div>`;
  if (!token || !cfg.supabaseUrl) { show('<p>Odkaz je neplatný. Žádosti najdeš v aplikaci v <b>Uživatelé a pozvánky</b>.</p>'); return; }
  call('peek').then((r) => {
    if (r.status !== 'pending') { show(card(r) + `<p><b>${r.status === 'approved' ? 'Žádost už je schválená, pozvánka odešla.' : 'Žádost už byla zamítnuta.'}</b></p>`); return; }
    show(card(r) + '<div class="cta" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri" id="ok">Schválit a poslat pozvánku</button><button class="btn" id="no">Zamítnout</button></div><p id="st" class="meta" style="margin-top:14px"></p>');
    const go = async (action) => {
      document.getElementById('ok').disabled = document.getElementById('no').disabled = true;
      document.getElementById('st').textContent = 'Pracuji…';
      try { const x = await call(action); show(card(r) + `<p><b>${x.status === 'approved' ? `Hotovo – pozvánka odešla na ${esc(x.email)}.` : 'Žádost zamítnuta.'}</b></p><p><a href="./?prihlaseni">Otevřít MindBranch</a></p>`); }
      catch (e) { document.getElementById('st').textContent = e.message; }
    };
    document.getElementById('ok').onclick = () => go('approve');
    document.getElementById('no').onclick = () => go('reject');
  }).catch((e) => show(`<p>${esc(e.message)}</p>`));
})();
