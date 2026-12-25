// A light of its own for every award, the turning gold chamber for one of the entrances, and the platforms the nominees stand on.
import * as THREE from 'three';
import { TOP } from './arena.js';

// accent (edges, beams), wash (fill light, screens), key tint, screen pattern and the way the camera arrives.
export const LOOKS = {
  opening: { a: 0xf0bd72, w: 0x8a1c22, k: 0xffe2b4, m: 5, cam: 0 }, 'giant-slayer': { a: 0xff9a4a, w: 0x9c1a14, k: 0xffd2a0, m: 2, cam: 1 }, breakout: { a: 0xffe0a6, w: 0x7a4a18, k: 0xfff0d6, m: 3, cam: 2 },
  consistent: { a: 0xe8b468, w: 0x3c2a1a, k: 0xffe6c0, m: 1, cam: 3 }, 'big-match': { a: 0xfff0d2, w: 0x7d1420, k: 0xfff4e4, m: 0, cam: 4 }, highlight: { a: 0xffb25e, w: 0xa01a2c, k: 0xffdcae, m: 4, cam: 1 },
  caster: { a: 0xffc070, w: 0x6a3210, k: 0xffdfae, m: 5, cam: 2 }, coach: { a: 0xc98a48, w: 0x2e2018, k: 0xffd9a8, m: 3, cam: 3 }, igl: { a: 0xf2c27a, w: 0x6c1018, k: 0xffe4bc, m: 2, cam: 4 },
  'fan-favorite': { a: 0xffcf9c, w: 0xa42a34, k: 0xffe2cc, m: 5, cam: 1 }, team: { a: 0xf6cd86, w: 0x5a1218, k: 0xffe8c6, m: 0, cam: 2 }, player: { a: 0xffd58a, w: 0x8c1a1c, k: 0xffecc8, m: 1, cam: 0 },
};


export class Chamber { // a drum of gold plates that turns, opens and sinks
  constructor(S, parent) {
    const g = this.g = new THREE.Group(); this.spin = 1.1; g.position.set(0, TOP + 0.01, -0.42); g.visible = false; parent.add(g); const n = 10, R = 0.98; this.plates = [];
    const m = new THREE.MeshStandardMaterial({ color: 0xc08a44, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }), dk = new THREE.MeshStandardMaterial({ color: 0x140d0c, metalness: 0.9, roughness: 0.4, side: THREE.DoubleSide });
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, h = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 2.5, 6, 1, true, -0.27, 0.54), i % 2 ? dk : m); p.position.set(0, 1.25, -R); h.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); h.rotation.y = a; for (const y of [0.2, 1.25, 2.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.03), S.glow); b.position.set(0, y, 0.02); h.add(b); } h.add(p); g.add(h); this.plates.push({ h, a }); }
    for (const [y, r] of [[2.56, 0.06], [0.03, 0.05]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.04, r, 12, 72), S.gold); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); if (y > 1) this.crown = t; }
  }
  reset() { this.spin = 3; this.plates.forEach((p) => { p.h.position.set(Math.sin(p.a) * 0.98, 0, Math.cos(p.a) * 0.98); p.h.rotation.set(0, p.a, 0); }); this.g.position.y = TOP + 0.01; this.g.visible = true; }
  update(dt) { if (this.g.visible) this.g.rotation.y += dt * this.spin; }
}

export class Plinths {
  constructor(S) { this.g = new THREE.Group(); S.arena.add(this.g); this.low = S.low; this.S = S; this.b = new THREE.CylinderGeometry(0.4, 0.43, 0.1, 40).translate(0, 0.05, 0); this.r = new THREE.TorusGeometry(0.4, 0.011, 8, 56).rotateX(Math.PI / 2).translate(0, 0.1, 0); this.m = new THREE.MeshStandardMaterial({ color: 0x150e0d, metalness: 0.75, roughness: 0.28 }); }
  set(list) { this.g.children.forEach((c) => c.dispose()); this.g.clear(); if (!list?.length) return; const o = new THREE.Object3D(); for (const [g, m] of [[this.b, this.m], [this.r, this.S.glow]]) { const k = new THREE.InstancedMesh(g, m, list.length); list.forEach((p, i) => { o.position.set(p.x, TOP, p.z); o.updateMatrix(); k.setMatrixAt(i, o.matrix); }); k.receiveShadow = !this.low; this.g.add(k); } }
}
