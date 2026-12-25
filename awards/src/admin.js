// Director's desk. Signing in uses the existing MSR account system; the database only accepts writes from the ADMIN role.
import { PREVIEW } from './data.js';
const h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k === 'on' ? Object.entries(a.on).forEach(([n, f]) => e.addEventListener(n, f)) : k in e && k !== 'list' ? (e[k] = a[k]) : e.setAttribute(k, a[k]); e.append(...c.flat().filter((x) => x != null)); return e; };

export async function openAdmin(app) {
  if (document.getElementById('desk')) { document.getElementById('desk').remove(); document.body.classList.remove('directing'); app.stage.resize(); return; }
  const D = app.D, desk = h('aside', { id: 'desk' }), local = {}; let sb = null, live = false, sel = app.state.award || D.awards[0].id, winners = local, note = '';
  desk.setAttribute('aria-label', 'Director controls'); document.body.append(desk); document.body.classList.add('directing'); app.stage.resize();
  if (PREVIEW) { note = 'Preview: rehearsal on this device only. Nothing is saved or sent.'; draw(); return; }
  const { createClient } = await import('./supabase.js'); const C = window.MSR_CONFIG; sb = createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true } });
  await gate();
  async function gate(msg) {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return signIn(msg);
    const { data: ok } = await sb.rpc('is_admin'); if (!ok) return signIn('This account is not an MSR admin.');
    const { data, error } = await sb.from('msr_awards_winners').select('award_id,winner'); if (error) return signIn('Awards tables could not be read: ' + error.message);
    winners = Object.fromEntries(data.map((r) => [r.award_id, r.winner])); draw();
  }
  function signIn(msg) {
    const em = h('input', { type: 'email', id: 'd-em', autocomplete: 'username', required: true }), pw = h('input', { type: 'password', id: 'd-pw', autocomplete: 'current-password', required: true }), er = h('p', { className: 'd-note' }, msg || '');
    er.setAttribute('role', 'alert');
    desk.replaceChildren(h('h2', {}, 'Director'), h('form', { on: { submit: async (e) => { e.preventDefault(); er.textContent = ''; const { error } = await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value }); if (error) er.textContent = error.message; else gate(); } } }, h('label', { htmlFor: 'd-em' }, 'Email', em), h('label', { htmlFor: 'd-pw' }, 'Password', pw), h('button', { className: 'd-main', type: 'submit' }, 'Sign in')), er, h('p', { className: 'd-note' }, 'Use your MSR admin account. If you use Google, sign in on msrmongolia.com first, then reload this page.'));
  }
  function pick0(id) { return winners[id] || app.top(D.awards.find((x) => x.id === id)); } // the highest figure is suggested until someone chooses
  async function send(s) { app.go(s, { rehearsal: !live, winner: s.award && pick0(s.award) }); draw(); if (live) { const { error } = await sb.from('msr_awards_state').update({ phase: s.phase, award_id: s.award || null, nominee: s.i ?? -1, live: true, updated_at: new Date().toISOString() }).eq('id', 1); if (error) fail(error); } }
  function fail(e) { note = 'Not sent: ' + e.message; draw(); }
  async function reveal() {
    const w = pick0(sel); if (!w) { note = 'Choose the winner first.'; return draw(); }
    if (live && !winners[sel]) { const { error } = await sb.from('msr_awards_winners').upsert({ award_id: sel, winner: w }); if (error) return fail(error); winners[sel] = w; }
    if (live) { const { error } = await sb.rpc('msr_awards_reveal', { p_award: sel }); if (error) return fail(error); D.winners[sel] = w; }
    note = live ? 'Published: ' + w : 'Rehearsal only: not published.'; send({ phase: 'winner', award: sel });
  }
  async function undo() { const { error } = await sb.rpc('msr_awards_unreveal', { p_award: sel }); if (error) return fail(error); delete D.winners[sel]; note = 'The result is private again.'; send({ phase: 'award', award: sel }); }
  function draw() {
    const a = D.awards.find((x) => x.id === sel), S = app.state, on = (p) => S.award === sel && S.phase === p, btn = (t, f, o = {}) => h('button', { type: 'button', className: o.c || '', disabled: !!o.d, on: { click: f } }, t);
    const W = pick0(sel), seq = app.sequence(a, W), last = app.top(a) ? seq.length - 1 : seq.length, cur = S.award === sel && S.phase === 'nominee' ? seq.indexOf(a.nominees[S.i]) : -1, nomAt = (p) => a.nominees.indexOf(seq[p]);
    const pick = h('select', { id: 'd-win', on: { change: async (e) => { const v = e.target.value; if (v) winners[sel] = v; else delete winners[sel]; if (sb) { const r = v ? await sb.from('msr_awards_winners').upsert({ award_id: sel, winner: v }) : await sb.from('msr_awards_winners').delete().eq('award_id', sel); if (r.error) return fail(r.error); note = 'Winner saved privately.'; } draw(); } } }, h('option', { value: '' }, app.top(a) ? 'Highest figure: ' + app.top(a) : 'Not chosen'), a.nominees.map((n) => h('option', { value: n, selected: winners[sel] === n }, n)));
    const hold = btn('Hold to reveal winner', () => {}, { c: 'd-reveal', d: !W }); let tm; const start = (e) => { if (e.type === 'keydown' && (e.repeat || !['Enter', ' '].includes(e.key))) return; hold.classList.add('holding'); tm = setTimeout(reveal, 900); }, stop = () => { clearTimeout(tm); hold.classList.remove('holding'); };
    ['pointerdown', 'keydown'].forEach((n) => hold.addEventListener(n, start)); ['pointerup', 'pointerleave', 'keyup', 'blur'].forEach((n) => hold.addEventListener(n, stop));
    const nom = h('textarea', { id: 'd-nom', rows: 5 }); nom.value = a.nominees.join('\n');
    desk.replaceChildren(
      h('header', {}, h('h2', {}, 'Director'), btn('Close', () => openAdmin(app), { c: 'd-x' })),
      h('label', { className: 'd-live' + (live ? ' on' : '') }, h('input', { type: 'checkbox', checked: live, disabled: !sb, on: { change: (e) => { live = e.target.checked; note = live ? 'Live: every cue goes to OBS and the public page.' : 'Rehearsal: cues stay on this screen.'; if (!live) sb.from('msr_awards_state').update({ live: false }).eq('id', 1).then(() => {}); draw(); } } }), live ? 'Live to OBS and public page' : 'Rehearsal'),
      h('p', { className: 'd-note' }, note), h('div', { className: 'd-row' }, btn('Opening', () => send({ phase: 'opening' }), { c: S.phase === 'opening' ? 'on' : '' }), btn('Hall of Fame', () => send({ phase: 'hall' }), { c: S.phase === 'hall' ? 'on' : '' })),
      h('ol', { className: 'd-list' }, D.awards.map((x) => h('li', {}, h('button', { type: 'button', className: x.id === sel ? 'on' : '', on: { click: () => { sel = x.id; draw(); } } }, h('span', {}, x.title), h('em', {}, D.winners[x.id] ? 'Revealed' : pick0(x.id) ? 'Ready' : x.nominees.length ? x.nominees.length + ' nominees' : 'No nominees'))))),
      h('h3', {}, a.title), h('div', { className: 'd-row' }, btn('Title', () => send({ phase: 'award', award: sel }), { c: on('award') ? 'on' : '' }), btn('Line-up', () => send({ phase: 'lineup', award: sel }), { c: on('lineup') ? 'on' : '', d: !a.nominees.length })),
      h('div', { className: 'd-row' }, btn('Previous', () => send({ phase: 'nominee', award: sel, i: nomAt(Math.max(0, cur - 1)) }), { d: cur <= 0 }), btn(cur < 0 ? 'First nominee' : 'Next', () => send({ phase: 'nominee', award: sel, i: nomAt(cur + 1) }), { d: cur + 1 >= last })),
      h('label', { htmlFor: 'd-win' }, 'Winner', pick), h('div', { className: 'd-row' }, btn('Suspense', () => send({ phase: 'suspense', award: sel }), { c: on('suspense') ? 'on' : '', d: !a.nominees.length }), hold),
      D.winners[sel] && sb ? btn('Take this result back', undo, { c: 'd-x' }) : null,
      sb ? h('details', {}, h('summary', {}, 'Edit nominees'), h('label', { htmlFor: 'd-nom' }, 'One name per line', nom), btn('Save nominees', async () => { const L = [...new Set(nom.value.split('\n').map((s) => s.trim()).filter(Boolean))]; let r = await sb.rpc('msr_awards_set_nominees', { p_award: sel, p_nicks: L }); if (r.error) return fail(r.error); a.nominees = L; if (winners[sel] && !L.includes(winners[sel])) delete winners[sel]; note = 'Nominees saved.'; app.recast(); draw(); })) : null);
  }
  app.onDirector = draw;
}
