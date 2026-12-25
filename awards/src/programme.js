// A still version of the ceremony for paper or PDF: cover, then one landscape page per award with its nominees and figures.
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
export function buildProgramme(app, { score, ranked, nice }) {
  document.getElementById('sheet')?.remove(); const D = app.D, root = el('div'); root.id = 'sheet'; const page = (...c) => { const s = el('section'); s.append(...c); root.append(s); return s; };
  const cover = page(el('h1', null, 'MSR Awards 2026'), el('p', 'big', 'Winners revealed on ' + nice(D.cfg.ceremonyDate)), el('p', null, D.awards.length + ' awards. Mongolian Standoff Ranks, msrmongolia.com')); cover.classList.add('cover');
  const open = D.awards.filter((a) => !a.nominees.length);
  for (const a of D.awards.filter((a) => a.nominees.length)) {
    const S = window.MSR_AWARDS_STATS?.[a.id], w = D.winners[a.id], s = page(el('h2', null, a.title), el('p', 'big', a.line)), names = (w && ranked(a)) || a.nominees;
    {
      const t = el('table'), head = el('tr'), own = names.every((n) => S?.rows[n]), cols = own ? [...(S.adjust ? [S.adjust.label] : []), ...S.rows[names[0]].map((r) => r[0])] : []; [a.kind === 'team' ? 'Team' : 'Nominee', a.kind === 'player' ? 'Team' : '', ...cols].forEach((c) => head.append(el('th', null, c))); const h = el('thead'), b = el('tbody'); h.append(head); t.append(h, b);
      for (const n of names) { const r = el('tr'); r.append(el('td', null, a.kind === 'team' ? D.players[n]?.team || n : n), el('td', null, a.kind === 'player' ? D.players[n]?.team || '' : '')); if (own) { const R = S.rows[n], f = ([, v, dp = 0, pre = '', suf = '']) => (typeof v === 'number' ? pre + v.toFixed(dp) + suf : v); if (S.adjust) r.append(el('td', null, f(['', score(a, n), ...R[0].slice(2)]))); R.forEach((x) => r.append(el('td', null, f(x)))); } b.append(r); }
      s.append(t); if (own) s.append(el('p', null, S.source + (S.adjust ? '. The score is adjusted for the number of maps played.' : '')));
    }
    const f = el('p', 'foot'); f.append(el('span', null, w ? 'Winner: ' + w : 'Winner: to be revealed'), el('span', null, 'MSR Awards 2026')); s.append(f);
  }
  if (open.length) { const s = page(el('h2', null, 'Nominees to be announced')); open.forEach((a) => { s.append(el('p', 'big', a.title), el('p', null, a.line)); }); }
  document.body.append(root); return root;
}
export function printProgramme(app, tools) { buildProgramme(app, tools); addEventListener('afterprint', () => document.getElementById('sheet')?.remove(), { once: true }); setTimeout(() => window.print(), 60); }
