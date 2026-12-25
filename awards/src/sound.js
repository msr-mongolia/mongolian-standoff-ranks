// Small synthesised cues, off until someone turns sound on. No recordings are used.
let ctx, out, on = false;
export const soundOn = () => on;
export function setSound(v) { on = v; if (!v) return; ctx ||= new AudioContext(); ctx.resume(); if (!out) { out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.5; out.connect(g).connect(ctx.destination); } }
function noise(d, f0, f1, v, q = 0.8, at = 0, type = 'lowpass') { const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = b; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f).connect(g).connect(out); s.start(t); }
function tone(f, d, v, at = 0, type = 'sine', to = f, a = 0.02) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); }
export function play(name) {
  if (!on || !ctx) return;
  if (name === 'door') { noise(2.4, 90, 340, 0.5); tone(42, 2.4, 0.5, 0, 'sawtooth', 58, 0.6); }
  if (name === 'hit') { tone(78, 1.6, 0.9, 0, 'sine', 32); noise(0.7, 900, 90, 0.35); }
  if (name === 'swell') { noise(1.7, 200, 2600, 0.22, 1, 0, 'bandpass'); tone(110, 1.8, 0.2, 0, 'triangle', 165, 1.4); }
  if (name === 'gun') { noise(0.05, 5200, 2400, 0.35, 3, 0, 'bandpass'); noise(0.07, 3000, 1400, 0.4, 3, 0.11, 'bandpass'); }
  if (name === 'heart') { tone(58, 0.32, 0.9, 0, 'sine', 36); tone(52, 0.36, 0.7, 0.26, 'sine', 32); }
  if (name === 'tick') { tone(1180, 0.07, 0.16, 0, 'triangle', 900, 0.004); noise(0.03, 4000, 2500, 0.12, 2, 0, 'bandpass'); }
  if (name === 'cheer') { noise(5.5, 900, 1500, 0.34, 0.5, 0, 'bandpass'); noise(5, 2400, 1700, 0.16, 0.7, 0.1, 'bandpass'); for (let i = 0; i < 26; i++) noise(0.05, 2600, 1500, 0.1 + Math.random() * 0.1, 1.5, 0.2 + Math.random() * 4, 'bandpass'); }
  if (name === 'step') noise(0.3, 1400, 300, 0.1);
  if (name === 'win') { tone(66, 2.4, 0.9, 0, 'sine', 33); noise(1.6, 6000, 300, 0.4); [220, 277.2, 329.6, 440, 554.4].forEach((f, i) => { tone(f, 3.6, 0.13, 0.05 + i * 0.09, 'sawtooth', f, 0.25); tone(f * 2, 3, 0.06, 0.05 + i * 0.09, 'triangle', f * 2, 0.4); }); }
}
