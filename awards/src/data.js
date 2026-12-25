// Data: confirmed nominees (config.js), season statistics exported from recorded scoreboards (data.json),
// and Supabase for what changes on the night: ceremony state, added nominees, published winners.
const C = window.MSR_CONFIG || {}, PREVIEW = !!window.MSR_AWARDS_PREVIEW, REST = C.SUPABASE_URL ? C.SUPABASE_URL + '/rest/v1/' : null;
export const db = { online: false };
const get = async (q) => { const r = await fetch(REST + q, { headers: { apikey: C.SUPABASE_ANON_KEY }, cache: 'no-store' }); if (!r.ok) throw Error('db ' + r.status); return r.json(); };

export async function loadData() {
  const cfg = window.MSR_AWARDS_CONFIG, base = window.MSR_AWARDS_DATA || (await fetch('data.json', { cache: 'no-cache' }).then((r) => r.json()));
  const awards = cfg.awards.map((a) => ({ ...a, nominees: a.nominees.slice() })), players = { ...base.players, ...window.MSR_AWARDS_TEAMS }, D = { cfg, awards, players, rosters: { ...cfg.rosters }, winners: {}, state: null, exported: base.generatedAt };
  if (!PREVIEW && REST) { try { await refresh(D, true); await liveRosters(D); } catch (e) { console.warn('Awards: live data unavailable, showing the confirmed lists.', e.message); } }
  return D;
}
export async function refresh(D, all) {
  const q = [get('msr_awards_state?select=*&id=eq.1'), get('msr_awards_revealed?select=award_id,winner,revealed_at')];
  if (all) q.push(get('msr_awards_nominees?select=award_id,nick,sort&order=sort'), get('msr_awards_stats?select=nick,payload'), get('msr_discord_teams?select=id,name,logo_url&id=in.(' + [...new Set(Object.values(D.players).filter((p) => p?.code && /^DS_/.test(p.code)).map((p) => p.code.toLowerCase()))].join(',') + ')'));
  const [st, rev, nom, stats, teams] = await Promise.all(q); db.online = true;
  D.state = st[0] || null; D.winners = Object.fromEntries(rev.map((r) => [r.award_id, r.winner]));
  if (all) {
    stats.forEach((s) => { D.players[s.nick] = s.payload; });
    const by = {}; nom.forEach((n) => (by[n.award_id] ||= []).push(n.nick)); D.awards.forEach((a) => { if (by[a.id]) a.nominees = by[a.id]; });
    const T = Object.fromEntries(teams.map((t) => [t.id.toUpperCase(), t])); Object.values(D.players).forEach((p) => { const t = p?.code && T[String(p.code).toUpperCase()]; if (t) { p.team = t.name || p.team; if (!p.logo && t.logo_url) p.logo = t.logo_url; } });
  }
  return D;
}
// Current rosters of the nominated teams, straight from the confirmed Discord registrations.
export async function liveRosters(D) { const ids = Object.fromEntries(Object.entries(D.cfg.rosters || {}).map(([n, r]) => [r.id, n])), rows = await get('msr_discord_teams?select=id,roster,source_timestamp&id=in.(' + Object.keys(ids).join(',') + ')'); rows.forEach((r) => { if (r.roster?.length) D.rosters[ids[r.id]] = { id: r.id, confirmed: String(r.source_timestamp).slice(0, 10), players: r.roster }; }); }
const posters = {};
export function posterFor(id) { const L = window.MSR_AWARDS_CONFIG.posters || []; if (!L.includes(id)) return Promise.resolve(null); return (posters[id] ||= new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'posters/' + id + '.webp'; })); }
const imgs = {};
export function logoFor(p) {
  if (!p?.logo) return Promise.resolve(null); const inl = window.MSR_AWARDS_LOGOS?.[p.logo], url = inl || (/^https?:/.test(p.logo) ? p.logo : '../' + p.logo);
  return (imgs[url] ||= new Promise((res) => { const i = new Image(); if (/^https?:/.test(url)) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }));
}
export { PREVIEW };
