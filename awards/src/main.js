import gsap from 'gsap';
import { Stage } from './stage.js';
import { loadData, refresh, logoFor, posterFor, db, PREVIEW } from './data.js';
import { store, clock } from './store.js';
import { film, FILM } from './film.js';
import { play, setSound, soundOn } from './sound.js';

const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), root = document.documentElement, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const OBS = Q.has('obs'), VIEW = OBS || Q.has('view'); // a clean picture: no buttons, follows the presenter
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !OBS, want = Q.get('quality') || store.pref('quality') || 'auto', weak = matchMedia('(pointer: coarse)').matches || innerWidth < 820 || (navigator.hardwareConcurrency || 8) < 4;
const low = want === 'laptop' || Q.has('low') || (want !== 'full' && !Q.has('high') && !OBS && weak);
root.classList.toggle('obs', VIEW);
const app = window.MSR_AWARDS = { gsap, store, clock, play, state: { phase: 'boot' }, D: null, stage: null, quality: low ? 'laptop' : 'full', want, FILM };
const wait = (s) => new Promise((r) => gsap.delayedCall(reduced ? Math.min(s, 0.3) : s, r));
const award = (id) => app.D.awards.find((a) => a.id === id), nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let token = 0, hush = 0;

// ---------- lettering
function split(node, text) { node.textContent = ''; node.setAttribute('aria-label', text); const w = el('span', 'split'); w.setAttribute('aria-hidden', 'true'); [...text].forEach((ch) => { const o = el('span'), i = el('i', null, ch === ' ' ? '\u00a0' : ch); o.append(i); w.append(o); }); node.append(w); return w.querySelectorAll('i'); }
function rise(node, text, o = {}) { const L = split(node, text); gsap.fromTo(L, { yPercent: 110 }, { yPercent: 0, duration: reduced ? 0 : 0.85, ease: 'power4.out', stagger: reduced ? 0 : Math.min(0.045, 0.5 / L.length), ...o }); }
const fadeUp = (n, delay = 0) => gsap.fromTo(n, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: reduced ? 0 : 0.7, delay: reduced ? 0 : delay, ease: 'power2.out' });
function fit(node, max) { node.style.fontSize = ''; const w = node.querySelector('.split')?.scrollWidth || node.scrollWidth, lim = max || node.parentElement.clientWidth; if (w > lim) node.style.fontSize = parseFloat(getComputedStyle(node).fontSize) * lim / w * 0.98 + 'px'; }
async function dip(fn, up = 0.75) { // a later step takes the curtain over, so an earlier one must not touch it again
  const me = token; await gsap.to('#veil', { opacity: 1, duration: reduced ? 0 : 0.34, ease: 'power2.in', overwrite: true }); if (me !== token) return; await fn(); if (me !== token) return; await wait(0.05); if (me === token) gsap.to('#veil', { opacity: 0, duration: reduced ? 0 : up, ease: 'power2.out', overwrite: true }); }
const panel = (name) => { document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== name; }); root.dataset.phase = app.state.phase; };
const lines = (t) => { const m = t.toUpperCase().match(/^(.*?) (OF THE (?:SEASON|YEAR)|PLAYER)$/); return m ? [m[1], m[2]] : [t.toUpperCase()]; };

// ---------- who is who: every nominee keeps one character through the whole show, and no two in the same award share one
const POOL = ['wraith', 'corsair', 'dune', 'ranger', 'granite', 'marshal', 'moss', 'vector', 'harbor', 'warden', 'ridge', 'falcon', 'onyx', 'aegis', 'sentinel'], hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function assign() {
  const fixed = app.D.cfg.agents || {}, awards = app.D.awards.filter((a) => a.kind === 'player'), names = [...new Set(awards.flatMap((a) => a.nominees))], count = (n) => awards.filter((a) => a.nominees.includes(n)).length; names.sort((x, y) => count(y) - count(x)); let best = null, least = 1e9, seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 400 && least; t++) { const M = { ...fixed }, used = {}; let bad = 0; for (const n of names) { if (M[n]) continue; const near = new Set(awards.filter((a) => a.nominees.includes(n)).flatMap((a) => a.nominees.map((x) => M[x]))), free = POOL.filter((x) => !near.has(x)), from = free.length ? free : [...POOL]; if (!free.length) bad++; from.sort((x, y) => (used[x] || 0) + (x === 'aegis' || x === 'sentinel' ? 2 : 0) - (used[y] || 0) - (y === 'aegis' || y === 'sentinel' ? 2 : 0) || rnd() - 0.5); M[n] = from[0]; used[from[0]] = (used[from[0]] || 0) + 1; } if (bad < least) { least = bad; best = M; } }
  return best;
}
const CAST = ['ranger', 'vector', 'ridge', 'harbor', 'marshal', 'corsair'], KIT = [['ArmPort', 'rifle'], ['ArmReady', 'rifle'], ['ArmRest', 'smg'], ['ArmPort', 'smg'], ['ArmReady', 'sniper'], ['ArmRest', 'rifle']], POSES = { caster: ['Cross', 'Idle1', 'Hips', 'Idle2', 'Think'], coach: ['Think', 'Cross', 'Hips', 'Idle1'] };
function figure(a, nick) { app.agentOf ||= assign(); const i = a.nominees.indexOf(nick), k = hash(nick); if (a.kind === 'person') return { id: app.D.cfg.agents?.[nick] || CAST[Math.max(0, i) % CAST.length], headset: a.id === 'caster', pose: (POSES[a.id] || POSES.coach)[Math.max(0, i) % 4], finish: k % 3 }; const g = KIT[(k + i) % KIT.length]; return { id: app.agentOf[nick] || POOL[k % POOL.length], gun: { arm: g[0], kind: g[1] }, finish: k % 3 }; }
const castFor = (a) => app.stage.cast(a.nominees.map((n) => figure(a, n)), a.id + '|' + a.nominees.join());
const roster = (name) => app.D.rosters?.[name]?.players || [];
const pictureOf = (n) => { const c = app.D.cfg.cutouts; return c && (c.players?.[n] || c.ids[app.D.awards.flatMap((a) => a.nominees).indexOf(n) % c.ids.length]); };

// Order of appearance. For the presenter: lowest map-adjusted score first. On the public page before the result it stays alphabetical, so the order gives nothing away.
const score = (a, n) => { const S = window.MSR_AWARDS_STATS[a.id], r = S.rows[n], j = S.adjust; if (!j) return r[0][1]; const m = String(r.find((x) => x[0] === 'Maps')[1]).match(/\d+/g).reduce((t, x) => t + +x, 0); return (m * r[0][1] + j.maps * j.average) / (m + j.maps); };
const ranked = (a) => { const r = Object.keys(window.MSR_AWARDS_STATS?.[a.id]?.rows || {}).filter((n) => a.nominees.includes(n)); return r.length === a.nominees.length ? r.sort((x, y) => score(a, y) - score(a, x)) : null; };
app.top = (a) => { const r = ranked(a); return r?.length ? { name: r[0], label: window.MSR_AWARDS_STATS[a.id].adjust?.label || 'points', value: score(a, r[0]) } : null; };
app.sequence = (a) => { const r = (PREVIEW || app.D.state?.live || app.presenting) && ranked(a); return r ? r.slice().reverse() : a.nominees; };

// ---------- player card
async function person(host, nick, a, big) {
  const p = a.kind !== 'person' ? app.D.players[nick] : null, set = window.MSR_AWARDS_STATS?.[a.id], own = set?.rows[nick], shown = a.kind === 'team' ? p?.team || nick : nick; host.replaceChildren();
  const name = el(big ? 'h1' : 'h2', 'name'), card = el('div', 'card'), pic = el('div', 'pic'), body = el('div', 'info'); host.append(name, card); card.append(pic, body); gsap.set(card, { autoAlpha: 0 }); rise(name, shown, { delay: 0.12 }); fit(name);
  const art = a.kind === 'player' && pictureOf(nick), logo = p?.team && await logoFor(p);
  if (art) { const i = el('img', 'agent'); i.alt = ''; i.src = 'models/cutouts/' + art + '-front.webp'; i.onerror = () => { pic.classList.add('bare'); i.remove(); }; pic.append(i); } else pic.classList.add('bare');
  if (logo) { const i = logo.cloneNode(); i.alt = ''; i.className = 'crest'; pic.append(i); } if (!art && !logo) pic.append(el('span', 'initial', shown[0].toUpperCase()));
  if (a.kind === 'team') { if (shown !== nick) body.append(el('p', 'team', nick)); } else body.append(el('p', 'team', p?.team || a.title.replace(/ of the .*/, '')));
  const adj = own && set.adjust, rows = own ? (adj ? [[adj.label, score(a, nick), ...own[0].slice(2)], ...own] : own) : (p?.stats ? [['Rating', p.stats.rating, 2], ['K/D', p.stats.kd, 2], ['Kills per round', p.stats.kpr, 2], ['Maps', p.stats.maps, 0]] : null);
  if (rows) {
    const dl = el('dl', 'stats'); rows.forEach(([k, v, dp = 0, pre = '', suf = ''], i) => { const num = typeof v === 'number', show = (n) => pre + n.toFixed(dp) + suf, d = el('div', (i ? '' : 'lead ') + (num || v.length < 7 ? '' : v.length > 13 ? 'wide' : 'mid')), dd = el('dd', null, num ? show(v) : v); d.append(el('dt', null, k), dd); dl.append(d); if (num && !reduced) { const o = { n: 0 }; gsap.to(o, { n: v, duration: 1.1, delay: 0.45 + i * 0.12, ease: 'power2.out', onUpdate: () => { dd.textContent = show(o.n); }, onComplete: () => { dd.textContent = show(v); } }); } });
    body.append(dl, el('p', 'source', own ? set.source + (adj ? '. Adjusted for maps played' : '') : app.D.cfg.season.join(' and ')));
  } else body.append(el('p', 'source', a.kind === 'player' ? 'Season statistics not available' : a.line));
  if (reduced) gsap.set(card, { autoAlpha: 1 }); else { gsap.fromTo(card, { autoAlpha: 0, rotationY: -78, x: -60, transformPerspective: 1100 }, { autoAlpha: 1, rotationY: 0, x: 0, duration: 1.0, delay: 0.55, ease: 'power3.out' }); play('step'); }
  return p;
}

// ---------- the giant screens
let reelCall = null, reelAt = 0;
async function reel(first = true) { // every award in turn: name, trophy, poster
  reelCall?.kill(); const S = app.stage, L = S.led, A = app.D.awards, n = A.length + 1, k = reelAt++ % n, a = k ? A[k - 1] : null, o = { fade: first ? 0.3 : 0.7 }; reelCall = gsap.delayedCall(9, () => reel(false));
  if (!a) { if (app.state.phase !== 'countdown' && app.state.phase !== 'hall') L.main.draw(() => {}, o); else L.words(L.main, 'MSR AWARDS 2026', app.state.phase === 'countdown' ? 'The ceremony begins soon' : 'Mongolian Standoff Ranks', o); const p = await posterFor('msr-awards'); L.picture(L.left, p, o); L.picture(L.right, p, o); return; }
  const kind = a.nominees.length ? a.nominees.length + ' nominees' : 'Nominees to be announced', poster = await posterFor(a.id); if (!reelCall) return; L.words(L.main, a.title.toUpperCase(), kind, o); L.trophy(L.left, S.pic[a.id], a.title.toUpperCase(), o); if (poster) L.picture(L.right, poster, o); else if (a.kind === 'team') { const g = await Promise.all(a.nominees.map((x) => logoFor(app.D.players[x]))); if (reelCall) L.logos(L.right, g, o); } else L.words(L.right, a.title.toUpperCase(), kind, o);
}
const stopReel = () => { reelCall?.kill(); reelCall = null; };

// ---------- the table of champions
async function plate(a, animate) { // winner's nameplate, and the winner behind it
  const w = app.D.winners[a.id]; if (!w) return app.stage.table.free(a.id); const team = a.kind === 'team', p = a.kind === 'person' ? null : app.D.players[w], f = team ? { id: POOL[2], finish: 0 } : figure(a, w); return app.stage.table.crown(a.id, { name: team ? p?.team || w : w, logo: p ? await logoFor(p) : null, agent: f.id, finish: f.finish, headset: f.headset, animate });
}
const plates = (skip) => Promise.all(app.D.awards.filter((a) => a.id !== skip).map((a) => plate(a, false)));

// ---------- the ceremony
let tourCall = null, tourAt = 0, calls = [];
const later = (t, f) => { const c = gsap.delayedCall(reduced ? Math.min(t, 0.2) : t, f); calls.push(c); return c; };
function reset() { calls.forEach((c) => c.kill()); calls = []; tourCall?.kill(); tourCall = null; stopReel(); app.film?.kill(); app.film = null; const S = app.stage; S.confetti(false); S.leave(); S.clock.g.visible = false; S.untitle(); S.show([]); S.table.beams(0, 0.3); S.giant(null); S.table.slots.forEach((s) => { gsap.killTweensOf(s); s.lift = s.spin = 0; }); gsap.set('.side', { '--shade': 1 }); $('#tags').replaceChildren(); }
app.go = async function go(s, opt = {}) {
  const me = ++token, S = app.stage, prev = app.state, a = s.award && award(s.award), live = () => me === token; if ((!a && !['opening', 'countdown', 'film', 'hall', 'finale'].includes(s.phase)) || !S.table.slots.length) return; app.state = { ...s }; app.opt = opt; sync();
  const id = a?.id, slot = a && S.table.by[a.id], won = a && app.D.winners[a.id], team = a?.kind === 'team', fresh = opt.now ? 0.01 : 0.75; S.led.ribbonText?.(a ? a.title.toUpperCase() + '  MSR AWARDS 2026' : s.phase === 'finale' ? 'CELEBRATING GREATNESS' : 'MSR AWARDS 2026');

  if (s.phase === 'countdown') return dip(async () => { if (!live()) return; reset(); S.look('opening'); await plates(); S.clock.g.visible = true; S.clock.set(clock.text(clock.left(app.clock))); S.light('clock', 0); reel(); panel('countdown'); tourAt = 0; S.tour(0, true); const next = () => { tourCall = gsap.delayedCall(16, () => { S.tour(++tourAt); next(); }); }; next(); }, fresh);
  if (s.phase === 'film') { reset(); panel('film'); S.look('opening'); await plates(); if (!live()) return; S.led.blank(0.2); const fromClock = prev.phase === 'countdown'; if (!fromClock) await gsap.to('#veil', { opacity: 1, duration: reduced ? 0 : 0.3, overwrite: true }); if (!live()) return; gsap.to('#veil', { opacity: 0, duration: 0.2, overwrite: true }); if (reduced) return app.go({ phase: 'opening' }); const tl = app.film = film(S, { sound: play, clock: fromClock || opt.clock }); reelAt = 0; tl.call(() => reel(), null, tl.duration() - 6.2).call(() => { if (live()) { app.state = { phase: 'opening' }; sync(); panel('opening'); fadeUp('#o-sub', 0.1); app.onFilmEnd?.(); } }, null, tl.duration() - 0.05); return; }
  if (s.phase === 'opening') return dip(async () => { if (!live()) return; reset(); S.look('opening'); await plates(); S.light('opening', 0); S.titleMain(0.25); reelAt = 0; reel(); panel('opening'); S._camTo({ p: [0, 2.2, 23], t: [0, 3.6, -2], fov: 36, pf: 1.45 }, 0); S.shot('opening', opt.now ? 0 : 4.5, 'power2.out'); fadeUp('#o-sub', 0.9); }, fresh);

  if (s.phase === 'award') return dip(async () => {
    if (!live()) return; const k = app.D.awards.indexOf(a), before = app.D.awards[k - 1], walk = !opt.now && before && prev.award === before.id && app.D.winners[before.id]; reset(); S.look(id); await plates(walk ? before.id : null); if (!live()) return; S.light('award', 0); if (walk) plate(before, true); else if (before && !app.D.winners[before.id]) S.table.free(before.id);
    const head = (t) => { S.aimAt(id, 1.1); S.title(lines(a.title), { x: slot.x, y: won ? 3.16 : 2.86, z: -3.35, w: S.portrait ? 1.9 : 3.3, h: S.portrait ? [0.3, 0.22] : lines(a.title).length > 1 ? [0.3, 0.18] : [0.42], gap: 1.2, delay: t + 0.6 }); gsap.fromTo(slot, { spin: 0 }, { spin: Math.PI * 2, duration: 7, ease: 'sine.inOut', delay: t }); gsap.fromTo(slot, { lift: 0 }, { lift: 0.1, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: 1, delay: t }); };
    if (walk) { S.near(before.id, { d: 0, dist: 3.6, up: 2.25 }); later(2.7, () => { S.near(id, { d: 3.6, dist: 4.1, up: won ? 2.55 : 2.3 }); head(2.0); play('swell'); }); } else { S.near(id, { d: 0, dist: 7.2, up: 2.7, off: [-2.4, 2.2, -0.4, 2.8, 0.2][S.cur.cam] }); S.near(id, { d: opt.now ? 0 : 4.6, dist: 4.1, up: won ? 2.55 : 2.3, ease: 'power2.out' }); head(opt.now ? 0 : 0.5); play('swell'); }
    const L = S.led, kind = a.nominees.length ? a.nominees.length + ' nominees' : 'Nominees to be announced'; L.words(L.main, a.title.toUpperCase(), 'MSR Awards 2026'); L.trophy(L.left, S.pic[id], a.title.toUpperCase()); posterFor(id).then((p) => live() && (p ? L.picture(L.right, p) : L.words(L.right, a.title.toUpperCase(), kind)));
    panel('award'); $('#a-t').textContent = a.title; $('#a-l').textContent = a.line; fadeUp('#a-l', walk ? 5 : 1.6); foot(a, walk ? 5.3 : 1.9); if (!team && a.nominees.length) later(1.2, () => castFor(a));
  }, fresh);

  if (s.phase === 'nominee') {
    const nick = a.nominees[s.i]; if (!nick) return; const seq = app.sequence(a), at = seq.indexOf(nick), label = () => { $('#n-c').textContent = a.title + ', nominee ' + (at + 1) + ' of ' + seq.length; }, L = S.led, p = a.kind === 'person' ? null : app.D.players[nick], shown = team ? p?.team || nick : nick;
    const screens = async () => { const g = p ? await logoFor(p) : null; if (!live()) return; L.name(L.main, shown, g, a.title); L.trophy(L.left, S.pic[id], a.title.toUpperCase()); L.name(L.right, shown, g, p && !team ? p.team : null); };
    if (team) { // the flags, one at a time, each in its own light
      const cont = prev.award === id && prev.phase === 'nominee' && !opt.now, set = async () => { if (!cont) { reset(); S.look(id); await plates(id); S.table.rest(id); if (!live()) return; S.light('flags', 0); } gsap.killTweensOf(S.L.table); S.flagLight(0.42, 0.7, s.i); S.flagShot(s.i, cont ? 1.9 : 0); play('swell'); screens(); panel('nominee'); label(); person($('#n-p'), nick, a); }; if (cont) gsap.to('#veil', { opacity: 0, duration: 0.3, overwrite: true }); return cont ? set() : dip(set, fresh);
    }
    return dip(async () => {
      const kind = kindFor(a, at, seq.length), side = at % 2 ? 1 : -1, f = figure(a, nick), G = GUN[kind]; await castFor(a); if (!live()) return; reset(); const hero = await S.solo({ ...f, gun: f.gun && { arm: G[0], kind: f.gun.kind === 'smg' && kind === 'silhouette' ? 'sniper' : f.gun.kind } }, side); if (!hero || !live()) return; S.look(id, 0.4); await plates(id); S.table.rest(id); S.light('nominee', 0); S.show(seq.slice(0, at).map((n) => a.nominees.indexOf(n))); L.blank(0.2); panel('nominee'); $('#n-c').textContent = ''; $('#n-p').replaceChildren(); gsap.set('.side[data-panel=nominee]', { '--shade': 0 });
      const show = () => { if (!live()) return; label(); screens(); gsap.to('.side[data-panel=nominee]', { '--shade': 1, duration: 0.8 }); person($('#n-p'), nick, a); S.shot(at % 2 ? 'nomineeB' : 'nominee', opt.now ? 0 : 1.5, 'power2.inOut'); }, tl = S.enter(kind, { quick: opt.quick, sound: play }); if (!tl) return show(); tl.call(show, null, 'card'); if (opt.now) S.finish();
    }, fresh);
  }
  if (s.phase === 'lineup') return dip(async () => {
    if (!live()) return; reset(); S.look(id); await plates(id); S.table.rest(id); const L = S.led; panel('lineup'); $('#l-t').textContent = a.title; const names = a.nominees.map((n) => (team ? app.D.players[n]?.team || n : n));
    if (team) { const on = new Set(), seq = app.sequence(a); S.light('flags', 0); S._camTo({ p: [0, 1.3, 9.4], t: [0, 4.2, -6.6], fov: 44 }, 0); S.shot('flags', opt.now ? 0 : 1.3 * seq.length + 1, 'sine.inOut'); const logos = await Promise.all(seq.map((n) => logoFor(app.D.players[n]))); if (!live()) return; L.blank(0.1); tags(names, 0); seq.forEach((n, k) => { const i = a.nominees.indexOf(n), f = () => { on.add(i); S.flagLight(0.4, 0.35, on); L.name(L.main, app.D.players[n]?.team || n, logos[k], 'Team of the Year', { fade: 0.2 }); play('tick'); $('#tags').children[i]?.classList.add('on'); }; if (opt.now || reduced) f(); else later(0.9 + k * 1.3, f); }); later(1.4 + seq.length * 1.3, () => { S.flagLight(0.34, 1.2); L.words(L.main, 'TEAM OF THE YEAR', seq.length + ' nominated teams'); L.logos(L.left, logos.slice(0, 5)); L.logos(L.right, logos.slice(5)); }); return; }
    if (!(await castFor(a)) || !live()) return; S.show(a.nominees.map((_, i) => i)); S.light('lineup', 0); L.words(L.main, a.title.toUpperCase(), 'The nominees'); L.trophy(L.left, S.pic[id], a.title.toUpperCase()); posterFor(id).then((p) => live() && p && L.picture(L.right, p)); S._camTo({ p: [-5.6, 1.3, 9.6], t: [0, 1.6, 0.4], fov: 38, pf: 1.7 }, 0); S.shot('lineup', opt.now ? 0 : 4.2, 'power2.inOut'); tags(names, 1.6);
  }, fresh);

  if (s.phase === 'suspense') return dip(async () => {
    if (!live()) return; if (!team && a.nominees.length) await castFor(a); if (!live()) return; reset(); S.look(id); await plates(id); S.show(team ? [] : a.nominees.map((_, i) => i)); S.table.rest(id); S.table.hide(id, false); S.light('suspense', 0.8); S.stand(S.makeTrophy(id, 0.15), true); S.led.line(S.led.main, 'And the award goes to'); S.led.trophy(S.led.left, S.pic[id], a.title.toUpperCase()); S.led.trophy(S.led.right, S.pic[id], a.title.toUpperCase()); S._camTo({ p: [0, 1.3, 12.4], t: [0, 2.2, 0], fov: 36, pf: 1.6 }, 0); S.shot(team ? 'opening' : 'suspense', 6, 'sine.inOut'); panel('suspense'); $('#s-t').textContent = a.title; rise($('#s-l'), 'And the award goes to', { delay: 0.5 }); [0.3, 1.4, 2.5, 3.5, 4.4].forEach((t) => later(t, () => play('heart')));
    if (team) { let k = 0; const roam = () => { S.flagLight(0.4, 0.22, new Set([k * 7 % 10, (k * 3 + 4) % 10])); k++; if (live()) later(0.42, roam); }; roam(); }
  }, fresh);
  if (s.phase === 'winner') {
    if (!won) return app.go({ phase: 'award', award: id }); const p = a.kind === 'person' ? null : app.D.players[won], shown = team ? p?.team || won : won, logo = p ? await logoFor(p) : null, crew = team ? roster(won) : []; if (!live()) return; await gsap.to('#veil', { opacity: 1, duration: reduced ? 0 : 0.45, overwrite: true }); if (!live()) return; reset(); S.look(id, 0.3); await plates(id); S.table.free(id); S.table.hide(id, false); S.light('dark', 0); panel('winner'); $('#w-a').textContent = a.title; $('#w-r').hidden = !PREVIEW; $('#w-k').textContent = ''; $('#w-p').replaceChildren(); $('#w-a').parentElement.style.visibility = 'hidden'; gsap.set('.side[data-panel=winner]', { '--shade': 0 });
    let tl; if (team) { const list = (crew.length ? crew : ['']).slice(0, 9).map((n, i) => { const g = KIT[i % KIT.length]; return { id: POOL[(hash(won) + i) % 13], gun: i ? { arm: 'ArmRest', kind: g[1] } : { arm: 'ArmRest', kind: 'rifle' }, finish: i % 3 }; }); const T = await S.squad(list); if (!T || !live()) return; S.giant(a.nominees.indexOf(won)); S.flagLight(0.1, 0.1); tl = S.champions(id, { sound: play }); } else { if (a.nominees.length) await castFor(a); const f = figure(a, won), h = await S.solo({ ...f, gun: f.gun && { arm: 'ArmPort', kind: f.gun.kind } }, -1); if (!h || !live()) return; S.show(a.nominees.map((n, i) => i).filter((i) => a.nominees[i] !== won)); tl = S.crown(id, { sound: play }); }
    S.led.power(1, 0.1); S.led.name(S.led.main, shown, logo, a.title, { fade: 0 }); S.led.name(S.led.left, shown, logo, null, { fade: 0 }); S.led.trophy(S.led.right, S.pic[id], a.title.toUpperCase(), { fade: 0 }); S.flagLight(team ? 0.14 : 0.08, 1);
    const show = () => { if (!live()) return; gsap.to('.side[data-panel=winner]', { '--shade': 1, duration: 0.8 }); $('#w-a').parentElement.style.visibility = ''; rise($('#w-k'), 'Winner'); person($('#w-p'), won, a, true); const v = S.view; gsap.to(v, { sx: S.portrait ? 0 : 0.2, sy: S.portrait ? (team ? 0.12 : 0.17) : 0, duration: 1.6, ease: 'power2.inOut' }); if (team) tags(crew, 0.6); };
    if (!tl) show(); else { tl.call(show, null, 'card'); if (opt.now) S.finish(); } gsap.to('#veil', { opacity: 0, duration: 0.15, overwrite: true }); return;
  }
  if (s.phase === 'hall') return hall(s.i ?? Math.max(0, app.D.awards.findIndex((x) => app.D.winners[x.id])), prev.phase !== 'hall', live);
  if (s.phase === 'finale') return dip(async () => {
    if (!live()) return; reset(); S.look('opening'); await plates(); const T = app.D.awards.find((x) => x.kind === 'team'), w = app.D.winners[T.id], p = w && app.D.players[w], slotT = S.table.by[T.id]; if (w) { const list = roster(w).slice(0, 9).map((n, i) => ({ id: POOL[(hash(w) + i) % 13], gun: { arm: 'ArmRest', kind: KIT[i % KIT.length][1] }, finish: i % 3 })); if (list.length) { const q = await S.squad(list); if (!q || !live()) return; S.pose(S.makeTrophy(T.id, 0.15)); if (slotT.agent) slotT.agent.root.visible = false; } }
    S.light('finale', 0); if (w) { const i = T.nominees.indexOf(w); S.flagSet.forEach((f, k) => { gsap.killTweensOf([f.mat, f.cone.k]); f.mat.emissiveIntensity = k === i ? 0.7 : 0.26; f.cone.o.visible = k === i; f.cone.k.value = k === i ? 0.7 : 0; }); } S.crowd(1); const L = S.led, g = p ? await logoFor(p) : null; if (!live()) return; L.words(L.main, 'CELEBRATING GREATNESS', 'MSR Awards 2026'); const poster = await posterFor('msr-awards'); if (g) { L.name(L.left, p.team || w, g, 'Team of the Year'); L.name(L.right, p.team || w, g, 'Team of the Year'); } else { L.picture(L.left, poster); L.picture(L.right, poster); } S._camTo({ p: [0, 1.6, 7.6], t: [0, 2.2, -3], fov: 46, pf: 1.45 }, 0); S.shot('finale', opt.now ? 0 : 9, 'power2.inOut'); S.confetti(true); play('cheer'); later(12, () => live() && S.confetti(true)); panel('finale'); rise($('#f-a'), 'MSR AWARDS 2026', { delay: 0.8 }); rise($('#f-b'), 'Celebrating Greatness', { delay: 1.3 });
  }, fresh);
};
const GUN = { smoke: ['ArmPort'], silhouette: ['ArmReady'], turn: ['ArmPort'], champion: ['ArmPort'], victory: ['ArmReady'], chamber: ['ArmPort'] }; // the pose each entrance starts from
function kindFor(a, k, n) { if (a.kind === 'person') return 'champion'; if (n > 3 && k === n - 1) return 'champion'; const o = ['smoke', 'turn', 'chamber', 'victory', 'silhouette']; return o[(k + app.D.awards.indexOf(a)) % o.length]; }
async function hall(i, cut, live) {
  const S = app.stage, A = app.D.awards; i = (i + A.length) % A.length; app.state.i = i; const a = A[i], w = app.D.winners[a.id], p = w && app.D.players[w], set = () => { S.near(a.id, { d: cut ? 0 : 1.6, dist: 3.9, up: 2.2, sx: S.portrait ? 0 : 0.17, sy: 0.14 }); S.table.beams(0, 0.3); S.table.beam(i, 0.5, 0.6); panel('hall'); $('#h-n').textContent = i + 1 + ' of ' + A.length; $('#h-a').textContent = a.title; const n = $('#h-w'); n.style.fontSize = ''; if (w) { rise(n, a.kind === 'team' ? p?.team || w : w); fit(n); $('#h-t').textContent = a.kind === 'player' ? p?.team || '' : ''; } else { n.textContent = 'Not yet awarded'; n.removeAttribute('aria-label'); $('#h-t').textContent = 'Winners are revealed on ' + nice(app.D.cfg.ceremonyDate); } n.classList.toggle('open', !w); };
  if (!cut) { gsap.to('#veil', { opacity: 0, duration: 0.3, overwrite: true }); return set(); } return dip(async () => { if (!live()) return; reset(); S.look('player'); await plates(); if (!live()) return; S.light('table', 0); reel(); set(); });
}
function tags(names, delay) { const h = $('#tags'); h.replaceChildren(...names.map((n) => el('li', null, n))); if (delay) gsap.fromTo('#tags li', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, stagger: 0.06, delay }); }
function foot(a, d) { const n = a.nominees.length, f = $('#a-f'); f.replaceChildren(); if (VIEW) return; if (n) { const b = el('button', 'cta', 'Meet the ' + n + ' nominees'); b.onclick = () => { hush = 1; step(1); }; f.append(b); } else f.append(el('p', 'soon', 'Nominees to be announced')); if (app.D.winners[a.id]) { const b = el('button', 'plain', 'See the winner'); b.onclick = () => { hush = 1; app.move({ phase: 'winner', award: a.id }); }; f.append(b); } fadeUp(f, d); }

// ---------- moving through the show. The presenter's moves are saved and sent, everyone else only moves their own picture
app.move = (s, o) => { if (app.presenting) return app.send(s, o); return app.go(s, o); };
function step(d) {
  const s = app.state, all = app.D.awards, a = s.award && award(s.award), mv = app.move; if (s.phase === 'countdown') return; if (s.phase === 'film') return app.skip(); if (s.phase === 'opening') return d > 0 && mv({ phase: 'award', award: all[0].id }); if (s.phase === 'hall') return mv({ phase: 'hall', i: (s.i + d + all.length) % all.length }); if (s.phase === 'finale') return d < 0 && mv({ phase: 'award', award: all.at(-1).id });
  const k = all.indexOf(a), seq = app.sequence(a), n = seq.length, show = (p) => mv({ phase: 'nominee', award: a.id, i: a.nominees.indexOf(seq[p]) }), at = { award: -1, lineup: n, suspense: n + 1, winner: n + 1 }[s.phase] ?? seq.indexOf(a.nominees[s.i]), to = at + d, over = app.D.winners[a.id];
  if (s.phase === 'suspense' && d > 0) return; if (!n && d > 0) return app.next(1); if (to < -1) return k ? mv({ phase: 'award', award: all[k - 1].id }) : mv({ phase: 'opening' }); if (to === -1) return mv({ phase: 'award', award: a.id }); if (to < n) return show(to); if (to === n) return mv({ phase: 'lineup', award: a.id }); if (to === n + 1) { if (over) return mv({ phase: 'winner', award: a.id }); if (app.presenting) return app.ask?.('Choose the winner, confirm, then press Reveal Winner.'); return app.next(1); } app.next(1);
}
app.step = step; app.next = (d) => { const all = app.D.awards, a = app.state.award && award(app.state.award), k = a ? all.indexOf(a) + d : d > 0 ? 0 : all.length - 1; if (k < 0) return app.move({ phase: 'opening' }); if (k >= all.length) return app.move({ phase: app.D.winners[all.at(-1).id] ? 'finale' : 'hall' }); return app.move({ phase: 'award', award: all[k].id }); };
app.skip = () => { const S = app.stage; if (app.film) { app.film.seek(app.film.duration(), false); return true; } if (S.tl) return S.finish(); return false; };
app.replay = () => app.move({ ...app.state }, { again: true });
function sync() { document.querySelectorAll('#index button[data-id]').forEach((b) => b.setAttribute('aria-current', b.dataset.id === app.state.award ? 'true' : 'false')); $('#steps').hidden = VIEW || ['opening', 'countdown', 'film', 'boot'].includes(app.state.phase); app.onDirector?.(); }
function index() { $('#index ol').replaceChildren(...app.D.awards.map((a) => { const li = el('li'), b = el('button'); b.dataset.id = a.id; b.append(el('span', null, a.title), el('em', null, app.D.winners[a.id] || (a.nominees.length ? a.nominees.length + ' nominees' : 'To be announced'))); b.onclick = () => { hush = 1; menu(false); app.move({ phase: 'award', award: a.id }); }; li.append(b); return li; })); }
app.index = index; app.recast = () => { app.agentOf = null; index(); };
function menu(v) { const m = $('#index'); m.classList.toggle('open', v); m.inert = !v; $('#b-menu').setAttribute('aria-expanded', v); if (v) m.querySelector('button').focus(); else if (m.contains(document.activeElement)) $('#b-menu').focus(); }
app.full = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.()); const presenter = async () => (await import('./presenter.js')).openPresenter(app);
app.flags = async () => { const a = app.D.awards.find((x) => x.kind === 'team'), g = await Promise.all(a.nominees.map((n) => logoFor(app.D.players[n]))); app.stage.flags(a.nominees.map((n, i) => ({ logo: g[i], tag: app.D.players[n]?.team || n }))); };

// ---------- clock and followers
let shownSec = -1; app.clock = store.data.clock;
function tickClock() { // digits every frame, sounds for the last ten seconds, and the film at zero
  const c = app.clock, ms = clock.left(c); if (app.state.phase === 'countdown') { const ch = app.stage.clock.set(clock.text(ms)); if (!reduced) ch.forEach((m) => gsap.fromTo(m.rotation, { x: -0.9 }, { x: 0, duration: 0.35, ease: 'back.out(1.6)', overwrite: true })); const s = Math.ceil(ms / 1000); if (s !== shownSec) { shownSec = s; $('#c-t').textContent = clock.text(ms); if (c.end && s <= 10 && s > 0) { play(s <= 3 ? 'hit' : 'tick'); if (!reduced) gsap.fromTo(app.stage.clock.g.scale, { x: 1.12, y: 1.12, z: 1.12 }, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'power2.out' }); } } }
  if (c.end && ms <= 0 && !c.done) { c.done = true; const late = Date.now() - c.end; if (app.state.phase === 'countdown' || app.state.phase === 'boot') { const s = { phase: late < 4000 ? 'film' : 'opening' }; if (app.presenting) app.send(s); else app.go(s); } app.onDirector?.(); }
}
const keyOf = (s) => [s.phase, s.award || '', s.i ?? -1].join('|');
function follow(s, stamp) { // s: where the presenter is
  const same = keyOf(s) === keyOf(app.state); if (s.phase === 'film' && ['film', 'opening'].includes(app.state.phase) && app.clock.done) return; if (same && !(stamp && app.stamp && stamp !== app.stamp)) { app.stamp = stamp; return; } app.stamp = stamp; app.go(s);
}
function localFollow(d) { app.clock = d.clock; app.D.winners = { ...d.winners }; index(); if (!hush || VIEW) follow(d.state, d.at); }
function liveFollow() { const tick = async () => { try { if (OBS || !document.hidden) { await refresh(app.D); const s = app.D.state; if (s && !app.presenting) { if (s.clock) { const n = JSON.stringify(s.clock); if (n !== app.clockKey) { app.clockKey = n; app.clock = { ...s.clock }; } } if (s.live && (VIEW || !hush)) follow({ phase: s.phase, award: s.award_id, i: s.nominee }, s.updated_at); index(); $('#b-live').hidden = VIEW || !s.live || !hush; } } } catch { /* keep the last picture on screen */ } setTimeout(tick, OBS ? 1000 : app.D.state?.live ? 2500 : 15000); }; setTimeout(tick, 1500); }

(async function boot() {
  const bar = $('#load i'); let S; try { S = app.stage = new Stage($('#gl'), { low, obs: OBS, reduced }); } catch (e) { console.warn(e.stack || e.message); root.classList.add('nogl'); }
  app.D = await loadData(); $('#o-date').textContent = nice(app.D.cfg.ceremonyDate); if (PREVIEW) app.D.winners = { ...store.data.winners }; else if (app.D.state?.clock) { app.clock = { ...app.D.state.clock }; app.clockKey = JSON.stringify(app.D.state.clock); } index();
  if (!S) { $('#load').remove(); panel('opening'); $('#t1').textContent = 'MSR AWARDS'; $('#t2').textContent = '2026'; $('#fallback').append(...app.D.awards.map((a) => { const s = el('section'); s.append(el('h2', null, a.title), el('p', null, app.D.winners[a.id] ? 'Winner: ' + app.D.winners[a.id] : a.nominees.length ? a.nominees.join(', ') : 'Nominees to be announced')); return s; })); return; }
  await Promise.all([S.load('models/', app.D.awards, (p) => { bar.style.transform = `scaleX(${p})`; }), document.fonts.load('40px "League Gothic"'), document.fonts.load('600 40px "Barlow Condensed"'), document.fonts.load('italic 600 20px "Cormorant Garamond"')]); await app.flags(); S.led.ribbonText('MSR AWARDS 2026');
  const labels = app.labels = () => { $('#flash').style.opacity = S.flash.v; const list = app.state.phase === 'lineup' ? S.actors : app.state.phase === 'winner' ? S.team : []; if (S.portrait || !list.length) return; const li = $('#tags').children; S.labelPoints(list).forEach(([x, y, on], i) => { if (li[i]) li[i].style.transform = on ? `translate(${x * S.w}px,${y * S.h}px) translate(-50%,-100%)` : 'translate(-999px,0)'; }); }, loop = app.frame = () => { tickClock(); S.render(); labels(); }; S.renderer.setAnimationLoop(loop); setInterval(() => { if (document.hidden) tickClock(); }, 500); // a covered window still notices 00:00
  $('#load').classList.add('done'); setTimeout(() => $('#load').remove(), 900);
  // pick up where the show was: a running clock, or the last thing the presenter did
  const st = PREVIEW ? store.data.state : app.D.state?.live ? { phase: app.D.state.phase, award: app.D.state.award_id, i: app.D.state.nominee } : { phase: 'opening' }, c = app.clock, ran = c.end && c.end <= Date.now(); if (ran) c.done = true; let from = { ...st }; if (from.phase === 'film' || (from.phase === 'countdown' && ran)) from = { phase: 'opening' }; if (from.phase === 'suspense') from = { phase: 'lineup', award: from.award }; if (from.phase === 'winner' && !app.D.winners[from.award]) from = { phase: 'lineup', award: from.award }; app.stamp = PREVIEW ? store.data.at : app.D.state?.updated_at; const boot = { ...app.state }; app.go(from, { now: ['nominee', 'winner', 'award', 'lineup'].includes(from.phase) }); void boot;
  if (!VIEW) {
    const mine = (f) => (...x) => { hush = 1; f(...x); }; $('#b-start').onclick = mine(() => app.move({ phase: 'award', award: app.D.awards[0].id })); $('#b-hall').onclick = $('#m-hall').onclick = mine(() => { menu(false); app.move({ phase: 'hall' }); }); $('#b-menu').onclick = mine(() => menu(!$('#index').classList.contains('open'))); $('#m-x').onclick = () => menu(false); $('#b-next').onclick = mine(() => step(1)); $('#b-prev').onclick = mine(() => step(-1)); $('#b-full').onclick = app.full; $('#home').onclick = mine(() => app.move({ phase: 'opening' }));
    $('#b-live').onclick = () => { hush = 0; const s = app.D.state; if (s) app.go({ phase: s.phase, award: s.award_id, i: s.nominee }); $('#b-live').hidden = true; };
    addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key; if (k === 'ArrowRight') { hush = 1; step(1); } else if (k === 'ArrowLeft') { hush = 1; step(-1); } else if (k === ' ' || k === 'PageDown' || k === 'ArrowDown' || (k === 'Enter' && e.target === document.body)) { if (k === ' ' && e.target.tagName === 'BUTTON') return; e.preventDefault(); hush = 1; step(1); } else if (k === 'PageUp' || k === 'ArrowUp') { e.preventDefault(); hush = 1; step(-1); } else if (k === 'm') sound(); else if (k === 'f') app.full(); else if (k === 'Escape') menu(false); else if (k === 'h') root.classList.toggle('clean'); });
    let wheel = 0, lock = 0, x0 = null, y0 = 0; addEventListener('wheel', (e) => { if (e.ctrlKey || e.target.closest?.('#index,#desk')) return; const now = performance.now(); if (now < lock) return; if (now - lock > 700) wheel = 0; wheel += e.deltaY; if (Math.abs(wheel) > 60) { const d = Math.sign(wheel); wheel = 0; lock = now + 1100; hush = 1; step(d); } }, { passive: true });
    const sound = app.sound = () => { setSound(!soundOn()); $('#b-sound').textContent = soundOn() ? 'Sound on' : 'Sound off'; $('#b-sound').setAttribute('aria-pressed', soundOn()); }; $('#b-sound').onclick = sound; $('#m-print').onclick = async () => { menu(false); (await import('./programme.js')).printProgramme(app, { score, ranked, nice }); };
    $('#gl').addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; }); $('#gl').addEventListener('pointerup', (e) => { if (x0 !== null) { const dx = e.clientX - x0, dy = e.clientY - y0, D = Math.abs(dx) > Math.abs(dy) ? dx : dy; if (Math.abs(D) > 60) { hush = 1; step(D < 0 ? 1 : -1); } } x0 = null; });
    if (Q.has('admin')) presenter(); $('#b-dir').hidden = !PREVIEW; $('#b-dir').onclick = presenter; if (PREVIEW && store.pref('desk') === '1') presenter();
  }
  if (PREVIEW) store.on((d) => { if (!app.presenting) localFollow(d); }); else liveFollow(); addEventListener('resize', () => { document.querySelectorAll('.name').forEach((n) => fit(n)); });
})();
