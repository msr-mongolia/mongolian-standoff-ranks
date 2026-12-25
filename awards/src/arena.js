// The stadium: stage, runway, gates, seating, roof, smoke and light shafts. Static parts are merged by material, so the hall costs few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TOP = 0.45, POD = 0.12, MARK = new THREE.Vector3(0, TOP + POD, 2.3), SIDE = THREE.MathUtils.degToRad(86), TIER = 0.85;
export const C = (h) => new THREE.Color(h);
const NEAR = 1; // layer drawn in the floor reflection
export const reflect = (o) => { o.traverse((x) => x.layers.enable(NEAR)); return o; };

export class Batch { // collects boxes, rings and so on, then merges them into one mesh per material
  constructor(shadow) { this.m = new Map(); this.o = new THREE.Object3D(); this.shadow = shadow; }
  add(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const o = this.o; o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.updateMatrix();
    let g = geo.clone().applyMatrix4(o.matrix); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this;
  }
  box(w, h, d, mat, p, r) { return this.add(new THREE.BoxGeometry(w, h, d), mat, p, r); }
  build(parent) { const g = new THREE.Group(); for (const [mat, list] of this.m) { const x = new THREE.Mesh(mergeGeometries(list), mat); x.receiveShadow = this.shadow; x.castShadow = this.shadow && !mat.isMeshBasicMaterial; g.add(x); list.forEach((q) => q.dispose()); } parent?.add(g); return g; }
}

export function marbleTexture(size, low) { // black stone, thin gold and grey veins
  const c = document.createElement('canvas'), S = c.width = c.height = low ? 512 : 1024, x = c.getContext('2d'); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#0d0a0a'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1), q = S * (0.05 + r() * 0.2); g.addColorStop(0, `rgba(${46 + r() * 20 | 0},${34 + r() * 12 | 0},${32 + r() * 10 | 0},.16)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(r() * S, r() * S); x.scale(q, q * (0.3 + r())); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
  for (let i = 0; i < 26; i++) { let px = r() * S, py = r() * S, a = r() * 6.28; const gold = r() < 0.4, w = 0.5 + r() * (gold ? 1.6 : 1.1); x.strokeStyle = gold ? `rgba(214,160,88,${0.18 + r() * 0.3})` : `rgba(190,176,164,${0.06 + r() * 0.13})`; for (let k = 0; k < 46; k++) { x.lineWidth = w * (0.3 + r()) * S / 1024; x.beginPath(); x.moveTo(px, py); a += (r() - 0.5) * 0.75; px += Math.cos(a) * S * 0.02; py += Math.sin(a) * S * 0.02; x.lineTo(px, py); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size, size); t.anisotropy = 8; return t;
}

export class Arena {
  constructor(S) {
    this.S = S; this.low = S.low; this.hdr = S.low ? 1 : 0.34; this.burst = { v: 0 }; this.haze = { v: 0.3 }; this.side = -1;
    const M = (o) => new THREE.MeshStandardMaterial(o);
    this.mat = { gold: S.gold, glow: S.glow, marble: M({ color: 0xffffff, map: marbleTexture(1, S.low), metalness: 0.35, roughness: 0.2, envMapIntensity: 0.8 }), black: M({ color: 0x0c0909, metalness: 0.55, roughness: 0.42 }), steel: M({ color: 0x2c1215, metalness: 0.95, roughness: 0.36 }), dark: M({ color: 0x16090b, metalness: 0.85, roughness: 0.42 }), carpet: M({ color: 0x6a0d14, roughness: 0.96, metalness: 0, envMapIntensity: 0.25, map: this._weave() }), wine: M({ color: 0x2a0a0d, metalness: 0.3, roughness: 0.6 }) };
    this._stage(); this._gates(); this._bowl(); this._roof(); this._smoke(); this._rays();
  }
  _weave() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = 176 + Math.random() * 79; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); return t; }
  _stage() {
    const { gold, glow, marble, black, carpet } = this.mat, S = this.S, b = new Batch(!this.low), cyl = (r, h, y, m, z = 0, rb = r, seg = 128) => b.add(new THREE.CylinderGeometry(r, rb, h, seg), m, [0, y, z]), ring = (R, t, y, m, z = 0) => b.add(new THREE.TorusGeometry(R, t, 8, 168), m, [0, y, z], [Math.PI / 2, 0, 0]);
    cyl(70, 0.1, -1.55, black, 0, 70, 48); cyl(11.4, 0.55, -1.2, black, -0.4, 11.9); ring(11.4, 0.03, -0.92, gold, -0.4); cyl(10.2, 0.5, -0.7, black, -0.4, 10.5); ring(10.2, 0.02, -0.45, glow, -0.4);
    cyl(9.3, 0.9, TOP - 0.452, black, -0.4, 9.4); ring(9.3, 0.045, TOP - 0.02, gold, -0.4); ring(9.44, 0.016, TOP - 0.36, glow, -0.4);
    // riser for the trophy table and the step where the winners stand
    b.box(13.4, 0.22, 2.9, black, [0, TOP + 0.11, -3.75]); b.box(13.44, 0.025, 0.025, glow, [0, TOP + 0.2, -2.3]); b.box(13.1, TIER - 0.22, 1.25, black, [0, TOP + 0.22 + (TIER - 0.22) / 2, -4.5]);
    // receiving podium
    cyl(1.52, POD, TOP + POD / 2, black, 2.3, 1.62, 96); ring(1.52, 0.022, TOP + POD, gold, 2.3); ring(1.64, 0.01, TOP + 0.02, glow, 2.3); ring(1.22, 0.008, TOP + POD + 0.002, gold, 2.3);
    const ray = new THREE.BoxGeometry(0.014, 0.006, 0.22); for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; b.add(ray, gold, [Math.sin(t) * 1.37, TOP + POD + 0.001, 2.3 + Math.cos(t) * 1.37], [0, t, 0]); }
    // red carpet to the audience
    const z0 = 3.72, z1 = 13.6, l = z1 - z0; b.box(2.3, 1.9, z1 - 8.6, black, [0, TOP - 0.95, (z1 + 8.6) / 2]); b.box(2.1, 0.02, l, carpet, [0, TOP + 0.012, (z0 + z1) / 2]); for (const s of [-1, 1]) { b.box(0.05, 0.03, l, gold, [s * 1.09, TOP + 0.016, (z0 + z1) / 2]); b.box(0.03, 0.02, l, glow, [s * 1.18, TOP + 0.008, (z0 + z1) / 2]); }
    b.build(S.arena); // floor
    const f = new THREE.Mesh(new THREE.CircleGeometry(9.26, 128), marble.clone()); f.material.map = this.mat.marble.map.clone(); f.material.map.repeat.set(3, 3); f.rotation.x = -Math.PI / 2; f.position.set(0, TOP + 0.002, -0.4); f.receiveShadow = !this.low; S.arena.add(f);
    const top = new THREE.Mesh(new THREE.CircleGeometry(1.5, 96), marble); top.rotation.x = -Math.PI / 2; top.position.set(0, TOP + POD + 0.0015, 2.3); top.receiveShadow = !this.low; S.arena.add(top);
  }
  _gates() {
    const { gold, glow, steel, dark, carpet } = this.mat, W = 1.75, H = 4.3; this.gates = {};
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(), g = new THREE.Group(); pivot.position.set(MARK.x, 0, MARK.z); pivot.rotation.y = -side * SIDE; g.position.z = -MARK.z; pivot.add(g); this.S.arena.add(pivot); const z = -6.5, b = new Batch(!this.low);
      for (const s of [-1, 1]) { [[W + 0.32, 0.64, 0.7, H + 0.5], [W + 0.86, 0.5, 0.5, H + 1.1], [W + 1.3, 0.4, 0.34, H + 0.3]].forEach(([x, w, d, h]) => b.box(w, h, d, steel, [s * x, TOP + h / 2, z - 0.05])); b.box(0.03, H + 0.06, 0.03, glow, [s * (W + 0.015), TOP + H / 2, z + 0.32]); for (let i = 0; i < 6; i++) b.box(0.42, 0.035, 0.03, gold, [s * (W + 0.32), TOP + 0.5 + i * 0.72, z + 0.31]); }
      b.box(W * 2 + 3.2, 2.0, 1.4, dark, [0, TOP - 1.0, z - 0.1]); b.box(W * 2 + 1.7, 0.62, 0.8, steel, [0, TOP + H + 0.31, z - 0.05]); b.box(W * 2 + 0.03, 0.03, 0.03, glow, [0, TOP + H, z + 0.32]);
      b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 6), gold, [0, TOP + H + 0.34, z + 0.38], [Math.PI / 2, 0, 0]); b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 6), dark, [0, TOP + H + 0.34, z + 0.39], [Math.PI / 2, 0, 0]);
      const l = 7.4, zc = -3.2; b.box(2.1, 1.4, 2.6, dark, [0, TOP - 0.705, -6.0]); b.box(1.9, 0.018, l, carpet, [0, TOP + 0.011, zc]); for (const s of [-1, 1]) b.box(0.045, 0.026, l, gold, [s * 0.98, TOP + 0.014, zc]); b.build(g);
      const leaves = [-1, 1].map((s) => { const L = new Batch(!this.low); L.box(W, H, 0.24, steel, [s * W / 2, H / 2, 0]); for (let r = 0; r < 5; r++) { L.box(W - 0.22, 0.66, 0.05, dark, [s * W / 2, 0.45 + r * 0.85, 0.135]); L.box(W - 0.22, 0.018, 0.02, gold, [s * W / 2, 0.45 + r * 0.85 - 0.36, 0.165]); } L.box(0.05, H, 0.05, gold, [s * 0.03, H / 2, 0.14]); const rz = s > 0 ? -Math.PI / 2 : Math.PI / 2; L.add(new THREE.TorusGeometry(0.78, 0.07, 14, 48, Math.PI), gold, [0, H * 0.52, 0.2], [0, 0, rz]); L.add(new THREE.TorusGeometry(0.5, 0.03, 10, 40, Math.PI), gold, [0, H * 0.52, 0.2], [0, 0, rz]); const o = L.build(g); o.position.set(0, TOP, z); return o; });
      this.gates[side] = { pivot, g, leaves, open: 0 };
    }
    // the light behind the open gate and its path on the floor belong to whichever gate is in use
    const lo = this.low, vs = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; const fx = this.fx = new THREE.Group();
    this.glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { v: { value: 0 }, c: { value: C(lo ? 0xffc67a : 0xff9d3c) } }, vertexShader: vs, fragmentShader: 'uniform float v;uniform vec3 c;varying vec2 u;void main(){vec2 q=(u-vec2(.5,.37))*vec2(1.5,1.35);float d=length(q),a=atan(q.y,q.x);float g=exp(-d*d*9.);float s=pow(.5+.5*sin(a*13.+1.),4.)*exp(-d*3.2)*smoothstep(.08,.3,d);float e=smoothstep(.72,.35,d);gl_FragColor=vec4((c*(g*1.7+.22*exp(-d*3.)+s*.55)+vec3(1.,.9,.72)*pow(g,4.)*1.5)*v*e,1.);}' });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 3.4, H + 2.2), this.glowMat); back.position.set(0, TOP + H / 2 + 0.1, -8.2);
    this.shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { v: { value: 0 }, w: { value: 0 }, c: { value: C(lo ? 0xffb864 : 0xff9f45) } }, vertexShader: vs, fragmentShader: 'uniform float v,w;uniform vec3 c;varying vec2 u;void main(){float y=1.-u.y,h=w*.5*(1.+y*1.1);float x=abs(u.x-.5)*2.;float e=smoothstep(h+.10,h*.55,x);gl_FragColor=vec4(c*v*e*pow(max(u.y,0.),1.8)*.55,1.);}' }));
    this.shaft.rotation.x = -Math.PI / 2; this.shaft.scale.set(9, 9.5, 1); this.shaft.position.set(0, TOP + 0.03, -1.75);
    this.back = new THREE.SpotLight(0xffc27a, 0, 0, 0.62, 0.7, 1.5); this.back.position.set(0, TOP + 3.3, -9.2 - 6.5 + 6.5); this.back.target.position.set(0, 1.4, 1); fx.add(back, this.shaft, this.back, this.back.target); this.use(-1);
  }
  use(side) { this.side = side; this.gates[side].g.add(this.fx); }
  get gate() { return this.gates[this.side]; }
  _bowl() {
    const S = this.S, low = this.low, { black, gold, glow, wine } = this.mat, b = new Batch(false), D = THREE.MathUtils.degToRad;
    const arc = (r0, r1, y, h, m, a0 = -98, a1 = 98) => { const g = new THREE.CylinderGeometry(r1, r1, h, 72, 1, true, D(a0), D(a1 - a0)), t = new THREE.RingGeometry(r0, r1, 72, 1, D(a0) - Math.PI / 2, D(a1 - a0)); b.add(new THREE.CylinderGeometry(r0, r0, h, 72, 1, true, D(a0), D(a1 - a0)), m, [0, y - h / 2, 0]); b.add(t, m, [0, y, 0], [-Math.PI / 2, 0, 0]); g.dispose(); };
    // seating steps in two tiers, with an aisle for the carpet
    const rows = []; for (let i = 0; i < 10; i++) rows.push([12.4 + i * 0.92, -0.95 + i * 0.36]); for (let i = 0; i < 8; i++) rows.push([22.6 + i * 0.95, 4.6 + i * 0.5]);
    rows.forEach(([R, y]) => { for (const [a0, a1] of [[-98, -8.5], [8.5, 98]]) arc(R - 0.46, R + 0.46, y, 0.5, wine, a0, a1); });
    for (const m of [[21.9, 4.5, 0.9]]) { b.add(new THREE.CylinderGeometry(m[0], m[0], m[2], 96, 1, true, D(-98), D(196)), black, [0, m[1] - 0.45, 0]); b.add(new THREE.TorusGeometry(m[0], 0.03, 6, 120, D(196)), gold, [0, m[1] + 0.02, 0], [Math.PI / 2, 0, D(-8)]); }
    black.side = THREE.DoubleSide; wine.side = THREE.DoubleSide;
    // ribs all round, a lit gold edge on each
    const N = 64; for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, back = Math.cos(t) < -0.12, R = back ? 14.2 : 31, h = back ? 13 : 12, y = back ? h / 2 - 1.5 : 7 + h / 2, w = back ? 1.2 : 2.2; b.box(w, h, 0.2, black, [Math.sin(t) * R, y, Math.cos(t) * R], [0, t + (back ? 0.35 * Math.sign(Math.sin(t)) : 0), 0]); if (i % (back ? 1 : 2) === 0) b.box(0.025, h * 0.97, 0.02, this.S.edgeMat, [Math.sin(t) * (R - 0.32), y, Math.cos(t) * (R - 0.32)], [0, t, 0]); }
    b.build(S.arena);
    // LED ribbon on the balcony front
    const rib = this.ribbon = S.led.ribbon(); rib.position.y = 4.05; S.arena.add(rib);
    // audience: cut-out silhouettes that sway, dark from behind, warm from the stage
    const A = document.createElement('canvas'), n = 8; A.width = 1024; A.height = 256; const x = A.getContext('2d'); x.clearRect(0, 0, 1024, 256); x.fillStyle = '#fff';
    for (let i = 0; i < n; i++) { x.save(); x.translate(i * 128 + 64, 0); const el = (cx, cy, rx, ry, r = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, r, 0, 7); x.fill(); }, limb = (pts, w) => { x.strokeStyle = '#fff'; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }; const hy = 92 + (i % 3) * 5, lean = [0, 4, -5, 0, 6, -3, 0, 3][i]; el(lean, hy, 17, 21); x.fillRect(lean - 7, hy + 14, 14, 16); x.beginPath(); x.moveTo(-34, 256); x.quadraticCurveTo(-40, hy + 44, -22, hy + 32); x.quadraticCurveTo(0, hy + 24, 22, hy + 32); x.quadraticCurveTo(40, hy + 44, 34, 256); x.fill(); if (i === 1 || i === 4) { limb([[-28, hy + 44], [-46, hy + 4], [-36, hy - 48]], 13); limb([[28, hy + 44], [46, hy + 2], [40, hy - 44]], 13); } if (i === 2 || i === 6) limb([[28, hy + 46], [44, hy + 14], [30, hy - 34]], 13); if (i === 5) { limb([[-26, hy + 46], [-20, hy + 6], [2, hy - 30]], 12); limb([[26, hy + 46], [22, hy + 6], [2, hy - 30]], 12); } x.restore(); }
    const tex = new THREE.CanvasTexture(A); tex.anisotropy = 4; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, P = []; rows.forEach(([R, y]) => { const step = (low ? 1.05 : 0.6) / R; for (let t = -1.69; t < 1.69; t += step) { if (Math.abs(t) < 0.16 || r() < 0.09) continue; P.push([R + (r() - 0.5) * 0.2, y, t + (r() - 0.5) * step * 0.5, r()]); } });
    const geo = new THREE.PlaneGeometry(0.62, 1.24).translate(0, 0.62, 0), id = new Float32Array(P.length); this.crowdMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: tex }, t: { value: 0 }, k: { value: 0.5 }, up: { value: 0 }, c: { value: C(0xf0bd72) }, w: { value: C(0x8a1c22) } }, vertexShader: 'attribute float id;uniform float t,up;varying vec2 u;varying float h,q;varying vec3 wp;void main(){q=id;float cell=floor(fract(id*37.7)*8.);u=vec2((uv.x+cell)/8.,uv.y);h=uv.y;vec3 p=position;float a=t*(1.1+fract(id*13.1)*1.3)+id*40.;p.x+=sin(a)*.035*uv.y;p.y+=abs(sin(a*1.7))*(.015+.13*up)*(.4+fract(id*7.3));vec4 w4=modelMatrix*instanceMatrix*vec4(p,1.);wp=w4.xyz;gl_Position=projectionMatrix*viewMatrix*w4;}', fragmentShader: 'uniform sampler2D map;uniform float k;uniform vec3 c,w;varying vec2 u;varying float h,q;varying vec3 wp;void main(){float a=texture2D(map,u).a;if(a<.5)discard;float e=1.-smoothstep(.5,.96,texture2D(map,u+vec2(0.,.03)).a);float far=exp(-(length(wp.xz)-11.)*.085);vec3 l=gl_FrontFacing?(w*.10+c*.075)*(.35+h)*(.6+.8*fract(q*91.)):vec3(.012,.008,.008);gl_FragColor=vec4((l*far+c*e*(gl_FrontFacing?.20:.62)*far*smoothstep(.40,.62,h))*k*1.6,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const cr = this.crowd = new THREE.InstancedMesh(geo, this.crowdMat, P.length), o = new THREE.Object3D(); P.forEach(([R, y, t, q], i) => { o.position.set(Math.sin(t) * R, y, Math.cos(t) * R); o.rotation.y = t + Math.PI; o.scale.setScalar(0.94 + r() * 0.16); o.updateMatrix(); cr.setMatrixAt(i, o.matrix); id[i] = q; }); geo.setAttribute('id', new THREE.InstancedBufferAttribute(id, 1)); cr.frustumCulled = false; S.arena.add(cr);
    // phone lights in the stands
    const L = P.filter(() => r() < 0.075), g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(([R, y, t]) => [Math.sin(t) * (R - 0.2), y + 0.95, Math.cos(t) * (R - 0.2)]), 3)); g2.setAttribute('id', new THREE.Float32BufferAttribute(L.map((p) => p[3]), 1));
    this.phoneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0.6 }, s: { value: 1 } }, vertexShader: 'attribute float id;uniform float t,s;varying float a;void main(){vec3 p=position;p.x+=sin(t*1.3+id*50.)*.05;vec4 m=modelViewMatrix*vec4(p,1.);a=smoothstep(.0,.6,sin(t*.7+id*90.));gl_PointSize=clamp(26.*s/-m.z,1.,5.);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float k;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.9,.74)*a*k*smoothstep(.5,.1,d),1.);}' });
    this.phones = new THREE.Points(g2, this.phoneMat); this.phones.frustumCulled = false; S.arena.add(this.phones);
  }
  _roof() {
    const S = this.S, { black, gold, glow } = this.mat, b = new Batch(false); const ring = (R, t, y, m) => b.add(new THREE.TorusGeometry(R, t, 6, 128), m, [0, y, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2; b.box(0.35, 0.5, 23, black, [Math.sin(t) * 19.5, 16.2, Math.cos(t) * 19.5], [0.1, t, 0]); b.box(0.03, 0.03, 22, this.S.edgeMat, [Math.sin(t) * 19.5, 15.92, Math.cos(t) * 19.5], [0.1, t, 0]); }
    ring(8.2, 0.16, 14.9, black); ring(8.2, 0.03, 14.7, glow); ring(14, 0.12, 15.7, black); ring(14, 0.02, 15.56, gold); b.build(S.arena);
    const g = this.truss = new THREE.Group(), t2 = new Batch(false), r2 = (R, t, y, m) => t2.add(new THREE.TorusGeometry(R, t, 8, 128), m, [0, y, 0], [Math.PI / 2, 0, 0]); r2(5.4, 0.07, 0, black); r2(5.05, 0.05, 0.4, black); r2(5.4, 0.016, -0.09, glow); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; t2.add(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 10), black, [Math.sin(a) * 5.4, -0.22, Math.cos(a) * 5.4]); t2.add(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 10), glow, [Math.sin(a) * 5.4, -0.355, Math.cos(a) * 5.4]); } t2.build(g); g.position.set(0, 11.6, 1); S.arena.add(g);
  }
  _smoke() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 66, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d * 0.8, q = 22 + r() * 40, g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
    const tex = new THREE.CanvasTexture(c), n = this.low ? 9 : 20; this.puffs = [];
    for (let i = 0; i < n; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd9a064, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, rotation: r() * 6.28 })); p.userData = { x: (r() * 2 - 1) * 3.4, z: -6.6 + (i / n) * 9.2, y: 0.35 + r(), s: 2.2 + r() * 2.6, v: 0.12 + r() * 0.2, o: 0.5 + r() * 0.5, ph: r() * 6 }; p.renderOrder = 6; this.fx.add(p); this.puffs.push(p); }
  }
  _rays() {
    this.rayMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, v: { value: 0 }, h: { value: this.low ? 1 : 0.42 }, c: { value: C(this.low ? 0xffc877 : 0xffa647) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,v,h;uniform vec3 c;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x);float s=pow(.5+.5*sin(a*9.+t*.25),5.)+.7*pow(.5+.5*sin(a*14.-t*.18+1.),7.);float f=exp(-r*2.6)*smoothstep(1.,.55,r);gl_FragColor=vec4(c*v*h*(s*f*.95+exp(-r*r*16.)*.8),1.);}' });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), this.rayMat); this.rays.position.set(0, TOP + 1.9, 0.6); this.rays.visible = false; this.S.arena.add(this.rays);
  }
  shut() { for (const k in this.gates) this.gates[k].open = 0; this.burst.v = 0; this.rays.visible = false; this.rayMat.uniforms.v.value = 0; this.haze.v = 0.3; }
  update(dt, t) {
    const v = this.burst.v, G = this.gate; for (const k in this.gates) { const g = this.gates[k]; g.leaves[0].position.x = -g.open * 1.72; g.leaves[1].position.x = g.open * 1.72; } const lo = this.low;
    this.glowMat.uniforms.v.value = v * (lo ? 1 : 0.45); this.shaft.material.uniforms.v.value = v * (lo ? 1 : 0.38); this.shaft.material.uniforms.w.value = G.open * 0.42 + 0.01; this.shaft.visible = v > 0.01; this.back.intensity = v * 300 * Math.min(1, G.open * 1.6);
    this.crowdMat.uniforms.t.value = this.phoneMat.uniforms.t.value = t; this.phoneMat.uniforms.s.value = this.S.dpr * this.S.h / 900;
    this.puffs.forEach((p) => { const u = p.userData; u.z += u.v * dt; if (u.z > 3.2) u.z = -6.6; p.position.set(u.x + Math.sin(t * 0.2 + u.ph) * 0.5, TOP + u.y + Math.sin(t * 0.17 + u.ph) * 0.15, u.z); p.scale.setScalar(u.s); p.material.rotation += dt * 0.03; const e = Math.min(1, (u.z + 6.6) * 0.7) * Math.min(1, (3.2 - u.z) * 0.8); p.material.opacity = u.o * e * this.haze.v * (0.14 + 0.26 * Math.min(v, 1)) * this.hdr; });
    if (this.rays.visible) { this.rayMat.uniforms.t.value = t; const c = this.S.camera.position, q = this.rays.position, dx = MARK.x - c.x, dz = MARK.z - c.z, l = Math.hypot(dx, dz) || 1, r = this.S.team.length ? 3.4 : 1.7; q.set(MARK.x + dx / l * r, TOP + 2.0, MARK.z + dz / l * r); this.rays.lookAt(this.S.camera.position); }
  }
}
