import gsap from 'gsap';
import { Stage } from './stage.js';
import { loadData, refresh, logoFor, db, PREVIEW } from './data.js';
import { KINDS } from './hero.js';
import { play, setSound, soundOn } from './sound.js';

const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), OBS = Q.has('obs'), root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !OBS, low = !OBS && !Q.has('high') && (matchMedia('(pointer: coarse)').matches || innerWidth < 820 || (navigator.hardwareConcurrency || 8) < 4 || Q.has('low'));
root.classList.toggle('obs', OBS);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const app = window.MSR_AWARDS = { gsap, state: { phase: 'opening' }, D: null, stage: null };
const wait = (s) => new Promise((r) => setTimeout(r, reduced ? Math.min(s, 0.3) * 1000 : s * 1000));
let token = 0, hallI = 0, hush = 0;
const award = (id) => app.D.awards.find((a) => a.id === id);
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// ---------- lettering
function split(node, text) { node.textContent = ''; node.setAttribute('aria-label', text); const w = el('span', 'split'); w.setAttribute('aria-hidden', 'true'); [...text].forEach((ch) => { const o = el('span'), i = el('i', null, ch === ' ' ? '\u00a0' : ch); o.append(i); w.append(o); }); node.append(w); return w.querySelectorAll('i'); }
function rise(node, text, o = {}) { const L = split(node, text); gsap.fromTo(L, { yPercent: 110 }, { yPercent: 0, duration: reduced ? 0 : 0.85, ease: 'power4.out', stagger: reduced ? 0 : Math.min(0.045, 0.5 / L.length), ...o }); }
const fadeUp = (n, delay = 0) => gsap.fromTo(n, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: reduced ? 0 : 0.7, delay: reduced ? 0 : delay, ease: 'power2.out' });
function fit(node, max) { node.style.fontSize = ''; const w = node.querySelector('.split')?.scrollWidth || node.scrollWidth, lim = max || node.parentElement.clientWidth; if (w > lim) node.style.fontSize = parseFloat(getComputedStyle(node).fontSize) * lim / w * 0.98 + 'px'; }
async function dip(fn, hold = 0.05) { await gsap.to('#veil', { opacity: 1, duration: reduced ? 0 : 0.34, ease: 'power2.in' }); await fn(); await wait(hold); gsap.to('#veil', { opacity: 0, duration: reduced ? 0 : 0.75, ease: 'power2.out' }); }
const panel = (name) => { document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== name; }); root.dataset.phase = app.state.phase; };

// ---------- person block: name, team, statistics
async function person(host, nick, a, big) {
  const p = a.kind !== 'person' ? app.D.players[nick] : null, set = window.MSR_AWARDS_STATS?.[a.id], own = set?.rows[nick]; host.replaceChildren();
  const name = el(big ? 'h1' : 'h2', 'name'), card = el('div', 'card'), pic = el('div', 'pic'), body = el('div', 'info'); host.append(name, card); card.append(pic, body); gsap.set(card, { autoAlpha: 0 });
  rise(name, nick, { delay: 0.12 }); fit(name);
  const art = a.kind === 'player' && pictureOf(nick), logo = p?.team && await logoFor(p);
  if (art) { const i = el('img', 'agent'); i.alt = ''; i.src = 'models/cutouts/' + art + '-front.webp'; i.onerror = () => { pic.classList.add('bare'); i.remove(); }; pic.append(i); } else pic.classList.add('bare');
  if (logo) { const i = logo.cloneNode(); i.alt = ''; i.className = 'crest'; pic.append(i); }
  if (!art && !logo) { pic.append(el('span', 'initial', nick[0].toUpperCase())); }
  if (p?.team && a.kind !== 'team') body.append(el('p', 'team', p.team)); else if (a.kind === 'person') body.append(el('p', 'team', a.title.replace(/ of the .*/, '')));
  const adj = own && set.adjust, rows = own ? (adj ? [[adj.label, score(a, nick), ...own[0].slice(2)], ...own] : own) : (p?.stats ? [['Rating', p.stats.rating, 2], ['K/D', p.stats.kd, 2], ['Kills per round', p.stats.kpr, 2], ['Maps', p.stats.maps, 0]] : null);
  if (rows) {
    const dl = el('dl', 'stats');
    rows.forEach(([k, v, dp = 0, pre = '', suf = ''], i) => { const num = typeof v === 'number', show = (n) => pre + n.toFixed(dp) + suf, d = el('div', (i ? '' : 'lead ') + (num || v.length < 7 ? '' : v.length > 13 ? 'wide' : 'mid')), dd = el('dd', null, num ? show(v) : v); d.append(el('dt', null, k), dd); dl.append(d); if (num && !reduced) { const o = { n: 0 }; gsap.to(o, { n: v, duration: 1.1, delay: 0.45 + i * 0.12, ease: 'power2.out', onUpdate: () => { dd.textContent = show(o.n); }, onComplete: () => { dd.textContent = show(v); } }); } });
    body.append(dl, el('p', 'source', own ? set.source + (adj ? '. Adjusted for maps played' : '') : app.D.cfg.season.join(' and ')));
  } else body.append(el('p', 'source', a.kind === 'player' ? 'Season statistics not available' : a.line));
  if (reduced) gsap.set(card, { autoAlpha: 1 }); else { gsap.fromTo(card, { autoAlpha: 0, rotationY: -78, x: -60, transformPerspective: 1100 }, { autoAlpha: 1, rotationY: 0, x: 0, duration: 1.0, delay: 0.55, ease: 'power3.out' }); play('step'); }
  return p;
}
const SOLO = { smoke: ['ArmPort', 'rifle'], silhouette: ['ArmReady', 'sniper'], turn: ['ArmPort', 'smg'], champion: ['ArmPort', 'rifle'], victory: ['ArmReady', 'rifle'], chamber: ['ArmPort', 'rifle'] };
// no two neighbours arrive the same way, and the last one always comes out as the champion
function kindFor(a, nick) { const q = app.sequence(a), k = q.indexOf(nick), n = q.length; if (a.kind === 'person') return 'champion'; if (n > 3 && k === n - 1) return 'champion'; const o = ['smoke', 'turn', 'chamber', 'victory', 'silhouette']; return o[(k + app.D.awards.indexOf(a)) % o.length]; }
const soloFor = async (a, i, kind) => app.stage.solo(agentsFor(a)[i], { headset: a.id === 'caster', gun: a.kind === 'player' ? { arm: SOLO[kind][0], kind: SOLO[kind][1] } : null });
function wallFor(p, text) { const S = app.stage; if (!p?.logo) return S.drawWall({ text: '' }); logoFor(p).then((logo) => S.drawWall({ text: '', logo })); }

// every nominee keeps one character through the whole show, and no two in the same award share one
const POOL = ['wraith', 'corsair', 'aegis', 'dune', 'ranger', 'granite', 'marshal', 'moss', 'vector', 'harbor', 'warden', 'ridge', 'sentinel'];
const flat = () => !!app.D.cfg.cutouts?.stage;
const pictureOf = (n) => { const c = app.D.cfg.cutouts; return c && (c.players?.[n] || c.ids[app.D.awards.flatMap((a) => a.nominees).indexOf(n) % c.ids.length]); };
function assign() {
  const fixed = flat() ? app.D.cfg.cutouts.players || {} : app.D.cfg.agents || {}, pool = flat() ? app.D.cfg.cutouts.ids : POOL, awards = app.D.awards.filter((a) => a.kind === 'player'), names = [...new Set(awards.flatMap((a) => a.nominees))], count = (n) => awards.filter((a) => a.nominees.includes(n)).length; names.sort((x, y) => count(y) - count(x)); let best = null, low = 1e9, seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 400 && low; t++) { const M = { ...fixed }, used = {}; let bad = 0; for (const n of names) { if (M[n]) continue; const near = new Set(awards.filter((a) => a.nominees.includes(n)).flatMap((a) => a.nominees.map((x) => M[x]))), free = pool.filter((x) => !near.has(x)), from = free.length ? free : [...pool]; if (!free.length) bad++; from.sort((x, y) => (used[x] || 0) - (used[y] || 0) || rnd() - 0.5); M[n] = from[0]; used[from[0]] = (used[from[0]] || 0) + 1; } if (bad < low) { low = bad; best = M; } }
  return best;
}
function agentsFor(a) { app.agentOf ||= assign(); if (a.id === 'caster') { const c = ['ranger', 'vector', 'ridge', 'harbor', 'marshal', 'sentinel']; return a.nominees.map((n, i) => app.D.cfg.agents?.[n] || c[i % c.length]); } const pool = flat() && a.kind !== 'person' ? app.D.cfg.cutouts.ids : POOL; return a.nominees.slice(0, 14).map((n, i) => (a.kind === 'player' && app.agentOf[n]) || pool[i % pool.length]); }
const POSES = { coach: ['Think', 'Cross', 'Hips', 'Idle1'], igl: ['Cross', 'Think', 'Hips', 'Idle2'] }, teamFlag = async (n, size) => ({ logo: await logoFor(app.D.players[n]), tag: app.D.players[n]?.team || n, size });
const GUNS = [['ArmPort', 'rifle'], ['ArmReady', 'rifle'], ['ArmRest', 'smg'], ['ArmPort', 'smg'], ['ArmReady', 'sniper'], ['ArmRest', 'rifle']].map(([arm, kind]) => ({ arm, kind })), SHOULDER = [{ arm: 'ArmRest', kind: 'smg' }, { arm: 'ArmRest', kind: 'rifle' }];
const ensureCast = async (a) => app.stage.cast(agentsFor(a), a.kind === 'team' ? { flat: flat(), key: a.id, guns: SHOULDER, flags: await Promise.all(a.nominees.map((n) => teamFlag(n))) } : { flat: flat() && a.kind === 'player', headset: a.id === 'caster', poses: POSES[a.id], guns: a.kind === 'player' ? GUNS : null, key: a.id }), warm = (a) => { if (!flat() || a.kind === 'person') agentsFor(a).forEach((id) => app.stage.agent(id)); };
// Presentation order. Once a result is out, on the director's desk and in rehearsal: lowest map-adjusted score first, the winner last with the trophy.
// On the public page before the reveal it stays alphabetical, so the order gives nothing away.
const score = (a, n) => { const S = window.MSR_AWARDS_STATS[a.id], r = S.rows[n], j = S.adjust; if (!j) return r[0][1]; const m = String(r.find((x) => x[0] === 'Maps')[1]).match(/\d+/g).reduce((t, x) => t + +x, 0); return (m * r[0][1] + j.maps * j.average) / (m + j.maps); };
const ranked = (a) => { const r = Object.keys(window.MSR_AWARDS_STATS?.[a.id]?.rows || {}).filter((n) => a.nominees.includes(n)); return r.length === a.nominees.length ? r.sort((x, y) => score(a, y) - score(a, x)) : null; };
app.top = (a) => ranked(a)?.[0]; app.countdown = (a) => PREVIEW || !!app.D.winners[a.id] || !!document.getElementById('desk');
app.sequence = (a, win) => { const r = app.countdown(a) && ranked(a), w = win || app.D.winners[a.id] || (r && r[0]); if (!r) return a.nominees; return [...r.filter((n) => n !== w).reverse(), ...(w ? [w] : [])]; };
function place(a, nick) { const r = ranked(a), S = window.MSR_AWARDS_STATS?.[a.id]; if (!r || !(app.countdown(a) || app.D.state?.live)) return null; const v = (n) => score(a, n), k = 1 + r.filter((n) => v(n) > v(nick)).length, m = k % 100; return k + (m > 10 && m < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] || 'th') + ' by ' + (S.adjust?.label.toLowerCase() || 'points'); }
async function crown(a) { const w = app.D.winners[a.id], o = w ? {} : { rehearsal: true, winner: app.top(a) }; app.go({ phase: 'suspense', award: a.id }, { then: () => app.go({ phase: 'winner', award: a.id }, o) }); }
app.recast = () => { app.agentOf = null; index(); };

// ---------- the ceremony
const ARRIVE = [[-3.2, 3.2, 8.4], [4.4, 0.8, 7.0], [0, 6.6, 5.2], [-5.2, 1.1, 3.4], [0.4, 0.7, 12.5]];
app.go = async function go(s, opt = {}) {
  const me = ++token, S = app.stage, prev = app.state, a = s.award && award(s.award), live = () => me === token; app.state = { ...s }; app.opt = opt;
  if ((s.phase !== 'opening' && s.phase !== 'hall' && !a) || !S.trophy) return; S.confetti(false); sync(); S.set.look(s.phase === 'opening' ? 'opening' : a ? a.id : 'player', 1.2);
  const same = prev.award === s.award, wasArena = S.place !== 'hall';
  if (s.phase === 'opening') return dip(() => { if (!live()) return; S.leave(); S.set.mode('show'); S.setPlace('arena'); S.showCast(false); S.setTrophy('player'); S.trophyTo(0, 0.2, 0, 0.78); S.drawWall({ text: '' }); S.cue('opening', 0); panel('opening'); S.view.p.set(0, 1.0, 19); S.shot('opening', 4.5, 'power2.out'); rise($('#t1'), 'MSR AWARDS', { delay: 0.35 }); rise($('#t2'), '2026', { delay: 0.6 }); fadeUp('#o-sub', 0.9); });
  if (s.phase === 'award') { warm(a); return dip(() => { if (!live()) return; S.leave(); S.set.mode('show'); S.setPlace('arena'); S.showCast(false); S.setTrophy(a.id); S.trophyTo(0, 0.2, 0); S.drawWall({ text: '' }); S.cue('award', 0); panel('award'); S.view.p.set(...ARRIVE[S.set.cur.cam]); play('swell'); S.shot('award', 3, 'power3.out'); $('#a-n').textContent = 'MSR Awards 2026'; title($('#a-t'), a.title); $('#a-l').textContent = a.line; fadeUp('#a-l', 0.8); awardFoot(a); }); }
  if (s.phase === 'lineup') return dip(async () => { if (!live()) return; S.setPlace('arena'); await ensureCast(a); if (!live()) return; S.leave(); S.set.mode('line'); S.platforms(true); S.showCast(true); S.trophyTo(0, -4, 0); S.drawWall({ text: a.title.toUpperCase(), high: a.kind === 'team' }); S.cue('lineup', 0); panel('lineup'); S.view.p.set(-3.4, 1.25, 7.4); S.shot('lineup', 3.4, 'power2.inOut'); $('#l-t').textContent = a.title; tags(a); });
  if (s.phase === 'nominee') {
    const nick = a.nominees[s.i]; if (!nick) return; const label = () => { $('#n-c').textContent = a.title + ', ' + (place(a, nick) || 'Nominee ' + (s.i + 1) + ' of ' + a.nominees.length); };
    if (a.kind !== 'team' && !flat()) return dip(async () => {
      const kind = kindFor(a, nick), ready = await soloFor(a, s.i, kind); if (!ready || !live()) return; S.setPlace('arena'); S.platforms(false); S.trophyTo(0, -4, 0); S.drawWall({ text: '' }); panel('nominee'); $('#n-c').textContent = ''; $('#n-p').replaceChildren(); gsap.set('.side[data-panel=nominee]', { '--shade': 0 });
      const show = () => { if (!live()) return; label(); gsap.to('.side[data-panel=nominee]', { '--shade': 1, duration: 0.8 }); person($('#n-p'), nick, a); S.shot(s.i % 2 ? 'nomineeB' : 'nominee', reduced ? 0 : 1.5, 'power2.inOut'); };
      const tl = S.enter(kind, { quick: opt.quick, sound: play }); if (tl) tl.call(show, null, 'card'); else show();
    });
    const cont = same && (prev.phase === 'nominee' || prev.phase === 'lineup') && wasArena;
    const set = async () => { await (S.actors.length && cont ? null : ensureCast(a)); if (!live()) return; S.leave(); gsap.set('.side[data-panel=nominee]', { '--shade': 1 }); S.set.mode('line'); S.platforms(true); S.showCast(true); S.trophyTo(0, -4, 0); S.cue('nominee', cont ? 1.2 : 0); S.focus(s.i); panel('nominee'); label(); person($('#n-p'), nick, a); wallFor(null); S.shot(a.kind === 'team' ? 'bearer' : s.i % 2 ? 'nomineeB' : 'nominee', cont ? 2.1 : 2.6); };
    return cont ? set() : dip(async () => { if (live()) { S.setPlace('arena'); await set(); } });
  }
  if (s.phase === 'suspense') { const from = prev.phase; await ensureCast(a); if (!live()) return; if (from === 'nominee' && a.kind !== 'team') { await gsap.to('#veil', { opacity: 1, duration: reduced ? 0 : 0.3 }); if (!live()) return; gsap.to('#veil', { opacity: 0, duration: 0.9 }); } S.leave(); S.set.mode('show'); S.platforms(true); play('swell'); S.showCast(true); panel('suspense'); S.setPlace('arena'); S.setTrophy(a.id); S.cue('suspense', 1.6); S.drawWall({ text: '' }); S.actors.forEach((x) => S._place(x, x.home)); S.trophyTo(0, -3, 0); S.trophyTo(0, 0.2, 0, 0.6, 5); S.shot('suspense', 4.5); $('#s-t').textContent = a.title; rise($('#s-l'), 'And the award goes to', { delay: 0.6 }); return; }
  if (s.phase === 'winner') {
    const official = app.D.winners[a.id], name = opt.rehearsal ? opt.winner : official; if (!name) return app.go({ phase: 'award', award: a.id });
    if (prev.phase !== 'suspense' || !same) { S.setPlace('arena'); S.setTrophy(a.id); }
    S.cue('dark', 0.5); await gsap.to('#veil', { opacity: 1, duration: reduced ? 0 : 0.5 }); if (!live()) return; await wait(0.9); if (!live()) return;
    const i = Math.max(0, a.nominees.indexOf(name)), team = a.kind === 'team'; const flag = team && await teamFlag(name, { w: 1.05, h: 0.7, pole: 2.8, r: 0.017 }); await (!team && !flat() ? soloFor(a, i, 'victory') : team ? S.cast(flat() ? app.D.cfg.cutouts.ids.slice(0, 5) : ['wraith', 'corsair', 'aegis', 'dune', 'granite'], { flat: flat(), key: 'win' + name, guns: [SHOULDER[1], GUNS[0], GUNS[1], GUNS[3], GUNS[4]], flags: [flag, null, null, null, null] }) : ensureCast(a)); if (!live()) return; if (team) S.banners(S.flagTex[0]); if (team || flat()) { S.leave(); S.set.mode('open'); S.set.door.open = 1; S.set.burst.v = 0.5; S.set.rays.visible = true; S.set.rays.position.x = 0; gsap.fromTo(S.set.rayMat.uniforms.v, { value: 1.6 }, { value: 0.4, duration: 3.4 }); S.showCast(true); S.winner(i, team); } else S.crown(); play('win'); S.trophyTo(team ? 0 : S.portrait ? -0.5 : -0.5, 0, team ? 2.7 : 1.5, team ? 0.2 : 0.44); panel('winner'); S.cue('winner', 0); S.view.p.set(0.2, 0.7, 9.4); S.shot(team ? 'team' : 'winner', 4.2, 'power3.out');
    $('#w-a').textContent = a.title; $('#w-r').hidden = !opt.rehearsal; rise($('#w-k'), 'Winner', { delay: 0.15 }); const later = team || reduced ? 0 : 1.1; $('#w-p').replaceChildren(); wait(later).then(() => live() && person($('#w-p'), name, a, true)).then((p) => live() && wallFor(team ? null : p));
    gsap.fromTo('#flash', { opacity: reduced ? 0 : 0.85 }, { opacity: 0, duration: 1.3, ease: 'power2.out' }); gsap.to('#veil', { opacity: 0, duration: 0.12 }); S.confetti(true); return;
  }
  if (s.phase === 'hall') return dip(() => { if (!live()) return; S.leave(); S.set.mode('show'); S.buildHall(app.D.awards.map((x) => x.id)); S.setPlace('hall'); panel('hall'); const shown = app.D.awards.findIndex((x) => app.D.winners[x.id]); hall(s.i >= 0 ? s.i : Math.max(0, shown), true); });
};
function title(node, text) { const two = text.match(/^(.*?)( of the Season| of the Year| Player)$/); node.replaceChildren(); node.setAttribute('aria-label', text); const A = el('span', 'l1'), B = el('span', 'l2'); node.append(A, B); rise(A, two ? two[1] : text, { delay: 0.3 }); if (two) rise(B, two[2].trim(), { delay: 0.5 }); fit(A, node.clientWidth); [A, B].forEach((x) => x.removeAttribute('aria-label')); }
function tags(a) { const h = $('#tags'); h.replaceChildren(...a.nominees.map((n) => el('li', null, a.kind === 'team' ? app.D.players[n]?.team || n : n))); gsap.fromTo('#tags li', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, stagger: 0.07, delay: 0.6 }); }
function awardFoot(a) { const n = a.nominees.length, f = $('#a-f'); f.replaceChildren(); if (OBS) return; if (n) { const b = el('button', 'cta', 'Meet the ' + n + ' nominees'); b.onclick = () => app.go({ phase: 'lineup', award: a.id }); f.append(b); } else f.append(el('p', 'soon', 'Nominees to be announced')); if (app.D.winners[a.id]) { const b = el('button', 'plain', 'Watch the reveal'); b.onclick = () => crown(a); f.append(b); } fadeUp(f, 1); }
function hall(i, instant) { hallI = i = (i + app.D.awards.length) % app.D.awards.length; const a = app.D.awards[i], w = app.D.winners[a.id], p = w && app.D.players[w]; app.stage.hallFocus(i, instant); $('#h-a').textContent = a.title; const n = $('#h-w'); n.style.fontSize = ''; if (w) { rise(n, w); fit(n); $('#h-t').textContent = a.kind === 'team' ? '' : p?.team || ''; } else { n.textContent = 'Not yet awarded'; n.removeAttribute('aria-label'); $('#h-t').textContent = 'Winners are revealed on ' + nice(app.D.cfg.ceremonyDate); } n.classList.toggle('open', !w); $('#h-n').textContent = (i + 1) + ' of ' + app.D.awards.length; }

// ---------- controls
function step(d) {
  if (app.state.phase === 'suspense' && d > 0) return app.opt?.then?.();
  if (app.state.phase === 'opening') return d > 0 && app.go({ phase: 'award', award: app.D.awards[0].id });
  const s = app.state, a = s.award && award(s.award), all = app.D.awards; if (s.phase === 'hall') return hall(hallI + d); if (!a) return d > 0 && app.go({ phase: 'award', award: all[0].id });
  const k = all.indexOf(a), seq = app.sequence(a), n = seq.length, end = app.countdown(a) && ranked(a) ? n - 1 : n, show = (p) => app.go({ phase: 'nominee', award: a.id, i: a.nominees.indexOf(seq[p]) });
  const at = s.phase === 'nominee' ? seq.indexOf(a.nominees[s.i]) : s.phase === 'lineup' ? -1 : s.phase === 'award' ? -2 : n, to = at + d, other = (x) => app.go({ phase: 'award', award: all[(k + x + all.length) % all.length].id });
  if (at === n) return d > 0 ? other(1) : app.go({ phase: 'lineup', award: a.id });
  if (to < -2) return other(-1); if (to === -2) return app.go({ phase: 'award', award: a.id }); if (!n) return other(1); if (to === -1) return app.go({ phase: 'lineup', award: a.id });
  if (to < end) return show(to); if (end < n) return crown(a); other(1);
}
function sync() { document.querySelectorAll('#index button').forEach((b) => b.setAttribute('aria-current', b.dataset.id === app.state.award ? 'true' : 'false')); $('#steps').hidden = OBS || app.state.phase === 'opening' || (app.state.phase === 'suspense' && !app.opt?.then); $('#b-next').textContent = app.state.phase === 'suspense' ? 'Reveal the winner' : 'Next'; app.onDirector?.(); }
function index() { $('#index ol').replaceChildren(...app.D.awards.map((a) => { const li = el('li'), b = el('button'); b.dataset.id = a.id; b.append(el('span', null, a.title), el('em', null, app.D.winners[a.id] || (a.nominees.length ? a.nominees.length + ' nominees' : 'To be announced'))); b.onclick = () => { menu(false); app.go({ phase: 'award', award: a.id }); }; li.append(b); return li; })); }
function menu(v) { const m = $('#index'); m.classList.toggle('open', v); m.inert = !v; $('#b-menu').setAttribute('aria-expanded', v); if (v) m.querySelector('button').focus(); else if (m.contains(document.activeElement)) $('#b-menu').focus(); }
const full = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.());

async function director() { (await import('./admin.js')).openAdmin(app); }
function follow() { // public page and OBS follow the director
  if (PREVIEW) return; let rev = ''; const tick = async () => { try { if (OBS || !document.hidden) { await refresh(app.D); const s = app.D.state, k = s && [s.phase, s.award_id, s.nominee, s.updated_at].join('|'); if (s?.live && k !== rev && (OBS || !hush) && !document.getElementById('desk')) app.go({ phase: s.phase, award: s.award_id, i: s.nominee }); if (k !== rev) index(); rev = k; $('#b-live').hidden = OBS || !s?.live || !hush; } } catch { /* keep the last picture on screen */ } setTimeout(tick, OBS ? 1000 : app.D.state?.live ? 3000 : 15000); }; tick();
}

(async function boot() {
  const bar = $('#load i'); let S;
  try { S = app.stage = new Stage($('#gl'), { low, obs: OBS, reduced }); } catch (e) { root.classList.add('nogl'); }
  app.D = await loadData(); index(); $('#o-date').textContent = nice(app.D.cfg.ceremonyDate);
  if (!S) { $('#load').remove(); panel('opening'); $('#t1').textContent = 'MSR AWARDS'; $('#t2').textContent = '2026'; $('#fallback').append(...app.D.awards.map((a) => { const s = el('section'); s.append(el('h2', null, a.title), el('p', null, app.D.winners[a.id] ? 'Winner: ' + app.D.winners[a.id] : a.nominees.length ? a.nominees.join(', ') : 'Nominees to be announced')); return s; })); return; }
  await Promise.all([S.load('models/', (p) => { bar.style.transform = `scaleX(${p})`; }), document.fonts.load('40px "League Gothic"'), document.fonts.load('italic 600 20px "Cormorant Garamond"')]);
  const loop = () => { S.render(); labels(); }, labels = app.labels = () => { if (app.state.phase === 'lineup' && !S.portrait) { const li = $('#tags').children; S.labelPoints().forEach(([x, y], i) => { if (li[i]) li[i].style.transform = `translate(${x * S.w}px,${y * S.h}px) translate(-50%,-100%)`; }); } }; S.renderer.setAnimationLoop(loop); app.frame = loop;
  $('#load').classList.add('done'); setTimeout(() => $('#load').remove(), 900); app.go({ phase: 'opening' });
  if (!OBS) {
    const mine = (f) => (...x) => { hush = 1; f(...x); };
    $('#b-start').onclick = mine(() => app.go({ phase: 'award', award: app.D.awards[0].id })); $('#b-hall').onclick = $('#m-hall').onclick = mine(() => { menu(false); app.go({ phase: 'hall' }); }); $('#b-menu').onclick = mine(() => menu(!$('#index').classList.contains('open'))); $('#m-x').onclick = () => menu(false);
    $('#b-next').onclick = mine(() => step(1)); $('#b-prev').onclick = mine(() => step(-1)); $('#b-full').onclick = full; $('#home').onclick = mine(() => app.go({ phase: 'opening' })); $('#b-live').onclick = () => { hush = 0; const s = app.D.state; if (s) app.go({ phase: s.phase, award: s.award_id, i: s.nominee }); $('#b-live').hidden = true; };
    addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key; if (k === 'ArrowRight') { hush = 1; step(1); } else if (k === 'ArrowLeft') { hush = 1; step(-1); } else if (k === ' ' || k === 'PageDown' || k === 'ArrowDown' || (k === 'Enter' && e.target === document.body)) { if (k === ' ' && e.target.tagName === 'BUTTON') return; e.preventDefault(); hush = 1; step(1); } else if (k === 'PageUp' || k === 'ArrowUp') { e.preventDefault(); hush = 1; step(-1); } else if (k === 'm') sound(); else if (k === 'f') full(); else if (k === 'Escape') menu(false); else if (k === 'h') root.classList.toggle('clean'); });
    let wheel = 0, lock = 0; addEventListener('wheel', (e) => { if (e.ctrlKey || e.target.closest?.('#index,#desk')) return; const now = performance.now(); if (now < lock) return; if (now - lock > 700) wheel = 0; wheel += e.deltaY; if (Math.abs(wheel) > 60) { const d = Math.sign(wheel); wheel = 0; lock = now + 1100; hush = 1; step(d); } }, { passive: true });
    const sound = () => { setSound(!soundOn()); $('#b-sound').textContent = soundOn() ? 'Sound on' : 'Sound off'; $('#b-sound').setAttribute('aria-pressed', soundOn()); }; $('#b-sound').onclick = sound; $('#m-print').onclick = async () => { menu(false); (await import('./programme.js')).printProgramme(app, { score, ranked, logoFor, pictureOf, nice }); };
    let x0 = null, y0 = 0; $('#gl').addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; }); $('#gl').addEventListener('pointerup', (e) => { if (x0 !== null) { const dx = e.clientX - x0, dy = e.clientY - y0, D = Math.abs(dx) > Math.abs(dy) ? dx : dy; if (Math.abs(D) > 60) { hush = 1; step(D < 0 ? 1 : -1); } } x0 = null; });
    if (Q.has('admin')) director(); $('#b-dir').hidden = !PREVIEW; $('#b-dir').onclick = director;
  }
  follow(); addEventListener('resize', () => { document.querySelectorAll('.name').forEach((n) => fit(n)); });
})();
