// The long table: black marble in a gold frame, one engraved gold base and one trophy per award.
// When an award is decided its trophy leaves with the winner, a gold nameplate takes its place, and the winner stays behind it holding the trophy.
import * as THREE from 'three';
import gsap from 'gsap';
import { TOP, TIER, Batch, reflect } from './arena.js';
import { fitText } from './led.js';

const RISE = 0.22, H = 0.92, GAP = 1.12, Z = -3.3; export const DESK = TOP + RISE + H, TROPHY = 0.19, HELD = 0.15;
const DISP = '"League Gothic","Arial Narrow",sans-serif', UI = '"Barlow Condensed","Arial Narrow",sans-serif';

function engraved(w, h, draw) { // gold with letters cut into it: dark in the groove, a bright lower edge
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), b = document.createElement('canvas'); b.width = w; b.height = h; const y = b.getContext('2d'), g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffe3ab'); g.addColorStop(0.45, '#d99a4c'); g.addColorStop(0.6, '#f7cf8a'); g.addColorStop(1, '#c08238'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,240,205,.10)'; for (let i = 0; i < h; i += 3) x.fillRect(0, i, w, 1); x.strokeStyle = 'rgba(70,34,8,.75)'; x.lineWidth = h * 0.02; x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  y.fillStyle = '#fff'; y.fillRect(0, 0, w, h); x.save(); x.translate(0, h * 0.008); draw(x, 'rgba(255,246,220,.9)', false); x.restore(); draw(x, '#3a1c06', true); draw(y, '#000', false); const t = new THREE.CanvasTexture(c), u = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = u.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: u, bumpScale: 1.2, color: 0xa98d63, metalness: 0.72, roughness: 0.56, envMapIntensity: 0.75 });
}

export class Table {
  constructor(S) { this.S = S; this.low = S.low; this.g = new THREE.Group(); S.arena.add(this.g); this.slots = []; this.by = {}; }
  build(awards) {
    const { gold, glow, marble, black } = this.S.set.mat, n = awards.length, W = n * GAP + 0.9, b = new Batch(!this.low), y0 = TOP + RISE; this.n = n; this.w = W;
    b.box(W - 0.3, H - 0.1, 0.74, marble, [0, y0 + (H - 0.1) / 2, Z]); b.box(W, 0.1, 1.0, marble, [0, y0 + H - 0.05, Z]); b.box(W - 0.24, 0.07, 0.82, black, [0, y0 + 0.035, Z]);
    for (const s of [-1, 1]) { for (const q of [0.0, -0.1]) b.box(W + 0.03, 0.018, 0.018, gold, [0, y0 + H + q, Z + s * 0.5]); for (const q of [0, -0.1]) b.box(0.018, 0.018, 1.02, gold, [s * W / 2, y0 + H + q, Z]); b.box(W - 0.28, 0.016, 0.016, gold, [0, y0 + 0.09, Z + s * 0.375]); }
    b.box(W - 0.32, 0.012, 0.012, glow, [0, y0 + H - 0.125, Z + 0.374]);
    for (let i = 0; i <= n; i++) { const x = (i - n / 2) * GAP; b.box(0.05, H - 0.2, 0.03, gold, [x, y0 + H / 2, Z + 0.375]); }
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * GAP; b.box(GAP - 0.2, 0.01, 0.012, gold, [x, y0 + H - 0.22, Z + 0.374]); b.box(GAP - 0.2, 0.01, 0.012, gold, [x, y0 + 0.2, Z + 0.374]); b.box(0.66, 0.15, 0.54, gold, [x, DESK + 0.075, Z]); b.box(0.72, 0.025, 0.6, gold, [x, DESK + 0.0125, Z]); b.box(0.6, 0.012, 0.48, black, [x, DESK + 0.152, Z]); }
    reflect(b.build(this.g));
    awards.forEach((a, i) => { // engraved front, trophy, light
      const x = (i - (n - 1) / 2) * GAP, m = engraved(640, 136, (c, col) => { const L = a.title.toUpperCase(); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = '3px'; const z = fitText(c, L, DISP, 92, 570); c.fillText(L, 320, 68 + z * 0.36); }), p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.132), m); p.position.set(x, DESK + 0.075, Z + 0.2715); reflect(p); this.g.add(p);
      const t = this.S.makeTrophy(a.id, TROPHY); t.position.set(x, DESK + 0.158, Z); reflect(t); this.g.add(t); const cone = this._cone(x); const s = { i, a, x, trophy: t, cone, spin: 0, lift: 0, winner: null }; this.slots.push(s); this.by[a.id] = s; });
  }
  _cone(x) { this.coneGeo ||= new THREE.CylinderGeometry(0.05, 0.62, 7, 32, 1, true).translate(0, -3.5, 0); const u = { k: { value: 0 }, c: this.S.accent, h0: { value: this.S.low ? 1 : 0.5 } }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k,h0;uniform vec3 c;varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(c*k*h0*e*(.25+.75*max(h,0.)),1.);}' }), o = new THREE.Mesh(this.coneGeo, m); o.position.set(x, DESK + 7, Z); o.renderOrder = 5; o.visible = false; this.g.add(o); return { o, k: u.k }; }
  beam(i, v, d = 0.5) { const c = this.slots[i]?.cone; if (!c) return; c.o.visible = true; gsap.to(c.k, { value: v, duration: d, overwrite: true, onComplete: () => { c.o.visible = v > 0; } }); }
  beams(v, d = 0.5) { this.slots.forEach((s) => this.beam(s.i, v, d)); }
  pos(id) { const s = this.by[id]; return new THREE.Vector3(s.x, DESK + 0.158, Z); }
  rest(id) { const s = this.by[id]; if (!s) return; gsap.killTweensOf(s); s.lift = 0; s.spin = 0; s.trophy.visible = !s.winner; }
  hide(id, v) { const s = this.by[id]; if (s) s.trophy.visible = v && !s.winner; }

  // gold nameplate, winner behind the table. agent: a character id, or null for awards without one (a team brings its flag instead)
  async crown(id, { name, logo, agent, finish = 0, animate = false, headset = false }) {
    const s = this.by[id]; if (!s) return; const key = name + agent; if (s.key === key) { if (animate) this._drop(s); return; } this.free(id); s.key = key; s.agentId = agent; s.winner = name; s.trophy.visible = false;
    const m = engraved(768, 600, (x, col, pic) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const top = logo ? 300 : 90; if (logo && pic) { x.save(); x.beginPath(); x.rect(264, 48, 240, 240); x.clip(); x.drawImage(logo, 264, 48, 240, 240); x.restore(); x.strokeStyle = '#4a2408'; x.lineWidth = 7; x.strokeRect(264, 48, 240, 240); } x.letterSpacing = '2px'; let z = fitText(x, name, DISP, logo ? 190 : 260, 660); x.fillText(name, 384, top + (logo ? 105 : 190) + z * 0.36); x.font = `600 46px ${UI}`; x.letterSpacing = '5px'; z = 46; while (x.measureText(s.a.title.toUpperCase()).width > 660) x.font = `600 ${--z}px ${UI}`; x.fillText(s.a.title.toUpperCase(), 384, 540); });
    const g = new THREE.Group(), p = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.406, 0.02), [this.S.gold, this.S.gold, this.S.gold, this.S.gold, m, this.S.gold]), foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.2), this.S.gold); p.position.set(0, 0.205, 0.03); p.rotation.x = -0.34; foot.position.set(0, 0.015, 0.02); g.add(p, foot); g.position.set(s.x, DESK + 0.158, Z + 0.08); g.traverse((o) => { o.castShadow = !this.low; }); reflect(g); this.g.add(g); s.plate = g; s.plateMat = m;
    if (agent) { const a = await this.S.holder(agent, id, { headset, finish }); if (s.key !== key) return a.free(); a.root.position.set(s.x, TOP + TIER, -4.2); this.g.add(a.root); s.agent = a; if (animate) a.root.visible = false; }
    if (animate) this._drop(s);
  }
  _drop(s) { const y = DESK + 0.158; gsap.fromTo(s.plate.position, { y: y + 1.6 }, { y, duration: 0.9, ease: 'bounce.out', delay: 0.5 }); gsap.fromTo(s.plate.rotation, { y: -3.2 }, { y: 0, duration: 0.8, ease: 'power3.out', delay: 0.5 }); if (s.agent) { s.agent.root.visible = true; gsap.fromTo(s.agent.root.position, { y: TOP + TIER - 2.1 }, { y: TOP + TIER, duration: 1.1, ease: 'power3.out', delay: 0.15 }); } this.beam(s.i, 0.5, 0.4); }
  free(id) { const s = this.by[id]; if (!s) return; s.key = null; s.agentId = null; s.winner = null; if (s.plate) { this.g.remove(s.plate); s.plateMat.map.dispose(); s.plateMat.bumpMap.dispose(); s.plateMat.dispose(); s.plate = null; } if (s.agent) { s.agent.free(); s.agent = null; } s.trophy.visible = true; }
  update(dt, t, active) { this.slots.forEach((s) => { s.trophy.rotation.y = s.spin + (this.S.reduced ? 0.25 : 0.25 + Math.sin(t * 0.25 + s.i) * 0.22); s.trophy.position.y = DESK + 0.158 + s.lift; if (s.agent?.root.visible && (!this.low || (this.f = (this.f || 0) + 1) % 4 === 0)) s.agent.mixer.update(this.S.reduced ? 0 : dt * (this.low ? 4 : 1)); }); }
}
