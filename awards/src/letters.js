// Solid gold lettering. Outlines come from League Gothic (OFL), the page's own display face.
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

export class Letters {
  constructor(json, { low }) { this.font = new Font(json); this.res = json.resolution; this.adv = (c) => (json.glyphs[c] || json.glyphs[' ']).ha / this.res; this.cap = 0.735; this.low = low; this.geo = {};
    this.mat = [new THREE.MeshStandardMaterial({ color: 0xf2bd6c, metalness: 1, roughness: 0.2, envMapIntensity: 1.6, emissive: 0xd08a34, emissiveIntensity: low ? 0.34 : 0.2 }), new THREE.MeshStandardMaterial({ color: 0xa8641f, metalness: 1, roughness: 0.34, envMapIntensity: 1.1, emissive: 0x7a3c0c, emissiveIntensity: 0.3 })]; }
  shape(c) { if (c in this.geo) return this.geo[c]; if (c === ' ') return (this.geo[c] = null); const g = new TextGeometry(c, { font: this.font, size: 1, depth: 0.13, curveSegments: this.low ? 3 : 6, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.012, bevelSegments: this.low ? 1 : 2 }); g.translate(-this.adv(c) / 2, 0, -0.065); return (this.geo[c] = g); }
  width(text, track = 0.02) { return [...text].reduce((s, c) => s + this.adv(c) + track, -track); }
  // one line of separate letters, centred, cap height in metres
  line(text, h, track = 0.02) { const g = new THREE.Group(), k = h / this.cap; let x = -this.width(text, track) / 2; g.userData = { w: this.width(text, track) * k, h, k }; for (const c of text) { const a = this.adv(c), s = this.shape(c); if (s) { const m = new THREE.Mesh(s, this.mat); m.position.set((x + a / 2) * k, 0, 0); m.scale.setScalar(k); m.userData.x = m.position.x; m.castShadow = false; g.add(m); } x += a + track; } return g; }
}

// The clock: five solid characters that always face the camera.
export class Clock3D {
  constructor(L) { this.L = L; this.g = new THREE.Group(); this.k = 1.62 / L.cap; const d = 0.4, colon = 0.24, xs = [-(1.5 * d + colon / 2 + 0.09), -(0.5 * d + colon / 2 + 0.02), 0, 0.5 * d + colon / 2 + 0.02, 1.5 * d + colon / 2 + 0.09]; this.m = xs.map((x, i) => { const m = new THREE.Mesh(L.shape(i === 2 ? ':' : '0'), L.mat); m.position.x = x * this.k; m.scale.setScalar(this.k); m.userData.x = m.position.x; this.g.add(m); return m; }); this.now = ''; }
  set(text) { if (text === this.now) return []; const ch = []; [...text].forEach((c, i) => { if (this.now[i] !== c) { this.m[i].geometry = this.L.shape(c); ch.push(this.m[i]); } }); this.now = text; return ch; }
}
