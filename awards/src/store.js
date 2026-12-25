// What the show remembers across a reload: countdown, where we are, announced results. Also keeps an audience window on the same computer in step.
const KEY = 'msr-awards-2026-show', LEN = 30 * 60 * 1000; let ch = null; const subs = new Set();
const blank = () => ({ state: { phase: 'opening' }, clock: { len: LEN, left: LEN, end: null }, winners: {}, chosen: {}, at: 0 });
function read() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.state && d.clock) return { ...blank(), ...d }; } catch { /* storage may be closed off: the show still runs, it just forgets on reload */ } return blank(); }
export const store = {
  data: read(),
  save(p) { Object.assign(this.data, p, { at: Date.now() }); try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* see above */ } try { ch?.postMessage(this.data); } catch { /* no other window */ } },
  clear() { this.save(blank()); }, on(f) { subs.add(f); }, pref(k, v) { try { if (v === undefined) return localStorage.getItem(KEY + '-' + k); localStorage.setItem(KEY + '-' + k, v); } catch { return null; } },
};
const heard = (d) => { if (!d || d.at <= store.data.at) return; store.data = { ...blank(), ...d }; subs.forEach((f) => f(store.data)); };
try { ch = new BroadcastChannel(KEY); ch.onmessage = (e) => heard(e.data); } catch { /* old browser */ } addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) try { heard(JSON.parse(e.newValue)); } catch { /* ignore */ } });

// ---------- the clock: runs from an end time, so a reload or a sleeping laptop cannot make it drift
export const clock = {
  left: (c) => (c.end ? Math.max(0, c.end - Date.now()) : c.left), running: (c) => !!c.end && c.end > Date.now(),
  start: (c) => ({ ...c, end: Date.now() + (c.left > 0 ? c.left : c.len) }), pause: (c) => ({ ...c, left: Math.max(0, c.end ? c.end - Date.now() : c.left), end: null }),
  reset: (c, len = c.len) => ({ len, left: len, end: null }), jump: (c, ms) => (c.end ? { ...c, end: Date.now() + ms } : { ...c, left: ms }),
  text: (ms) => { const s = Math.ceil(ms / 1000), m = Math.min(99, Math.floor(s / 60)); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); },
};
