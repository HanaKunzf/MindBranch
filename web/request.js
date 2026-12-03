// Formulář „Požádat o pozvánku“ na stránce O aplikaci.
(() => {
  const f = document.getElementById('reqForm'); if (!f) return;
  const msg = document.getElementById('reqMsg');
  const say = (t, cls) => { msg.textContent = t; msg.className = 'full msg ' + (cls || ''); };
  const cfg = window.MINDMAPA_CONFIG || {};
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    if (!String(d.name || '').trim()) return say('Vyplň jméno.', 'err');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())) return say('Zadej platný e-mail.', 'err');
    if (!cfg.supabaseUrl) return say('Formulář teď nefunguje. Zkus to prosím později.', 'err');
    const btn = f.querySelector('button'); btn.disabled = true; say('Odesílám…');
    try {
      const r = await fetch(cfg.supabaseUrl.replace(/\/+$/, '') + '/functions/v1/public/request-invite', {
        method: 'POST', headers: { 'content-type': 'application/json', apikey: cfg.supabaseAnonKey || '' }, body: JSON.stringify(d),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Žádost se nepodařilo odeslat.');
      f.outerHTML = '<div class="done"><h3 style="margin:0 0 6px">Díky, žádost dorazila ✓</h3><p style="margin:0;color:var(--muted)">Jakmile ji schválíme, přijde ti na ' +
        String(d.email).replace(/[<>&"]/g, '') + ' e-mail s pozvánkou. Zkontroluj případně i spam.</p></div>';
    } catch (err) { btn.disabled = false; say(err.message || 'Žádost se nepodařilo odeslat.', 'err'); }
  });
})();
