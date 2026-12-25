// The moving parts of the arena: great door, runway, smoke, side screens, display chamber, nominee platforms and the winner's burst of light.
import * as THREE from 'three';
import gsap from 'gsap';

const TOP = 0.45, C = (h) => new THREE.Color(h);
// Every award has its own light: accent (edges, beams), wash (fill light, screens), key tint, screen pattern and the way the camera arrives.
export const LOOKS = {
  opening: { a: 0xf0bd72, w: 0x8a1c22, k: 0xffe2b4, m: 5, cam: 0 }, 'giant-slayer': { a: 0xff9a4a, w: 0x9c1a14, k: 0xffd2a0, m: 2, cam: 1 }, breakout: { a: 0xffe0a6, w: 0x7a4a18, k: 0xfff0d6, m: 3, cam: 2 },
  consistent: { a: 0xe8b468, w: 0x3c2a1a, k: 0xffe6c0, m: 1, cam: 3 }, 'big-match': { a: 0xfff0d2, w: 0x7d1420, k: 0xfff4e4, m: 0, cam: 4 }, highlight: { a: 0xffb25e, w: 0xa01a2c, k: 0xffdcae, m: 4, cam: 1 },
  caster: { a: 0xffc070, w: 0x6a3210, k: 0xffdfae, m: 5, cam: 2 }, coach: { a: 0xc98a48, w: 0x2e2018, k: 0xffd9a8, m: 3, cam: 3 }, igl: { a: 0xf2c27a, w: 0x6c1018, k: 0xffe4bc, m: 2, cam: 4 },
  'fan-favorite': { a: 0xffcf9c, w: 0xa42a34, k: 0xffe2cc, m: 5, cam: 1 }, team: { a: 0xf6cd86, w: 0x5a1218, k: 0xffe8c6, m: 0, cam: 2 }, player: { a: 0xffd58a, w: 0x8c1a1c, k: 0xffecc8, m: 1, cam: 0 },
};

export class ArenaSet {
  constructor(S) { this.S = S; this.low = S.low; this.hdr = S.low ? 1 : 0.34; this.t = 0; this.door = { open: 0 }; this.burst = { v: 0 }; this.haze = { v: 0.35 }; this._gate(); this._runway(); this._screens(); this._smoke(); this._chamber(); this._plinths(); this._rays(); }
  _gate() {
    const S = this.S, g = this.gate = new THREE.Group(); g.position.set(0, TOP, -6.5); g.visible = false; S.arena.add(g);
    const steel = new THREE.MeshStandardMaterial({ color: 0x2c1215, metalness: 0.95, roughness: 0.36 }), dark = new THREE.MeshStandardMaterial({ color: 0x16090b, metalness: 0.85, roughness: 0.42 }), gold = S.gold, W = 1.75, H = 4.3;
    const add = (geo, m, p, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.castShadow = o.receiveShadow = !this.low; parent.add(o); return o; };
    // frame: stepped jambs, heavy lintel, gold line
    for (const s of [-1, 1]) { [[W + 0.32, 0.64, 0.7, H + 0.5], [W + 0.86, 0.5, 0.5, H + 1.1], [W + 1.3, 0.4, 0.34, H + 0.3]].forEach(([x, w, d, h]) => add(new THREE.BoxGeometry(w, h, d), steel, [s * x, h / 2, -0.05])); add(new THREE.BoxGeometry(0.03, H + 0.06, 0.03), S.glow, [s * (W + 0.015), H / 2, 0.32]); for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.42, 0.035, 0.03), gold, [s * (W + 0.32), 0.5 + i * 0.72, 0.31]); }
    add(new THREE.BoxGeometry(W * 2 + 3.2, 1.0, 1.4), dark, [0, -0.5, -0.1]); add(new THREE.BoxGeometry(W * 2 + 1.7, 0.62, 0.8), steel, [0, H + 0.31, -0.05]); add(new THREE.BoxGeometry(W * 2 + 0.03, 0.03, 0.03), S.glow, [0, H + 0.0, 0.32]); add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 6), gold, [0, H + 0.34, 0.38]).rotation.x = Math.PI / 2; add(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 6), dark, [0, H + 0.34, 0.39]).rotation.x = Math.PI / 2;
    // leaves: ribbed plates, half a ring each
    this.leaves = [-1, 1].map((s) => {
      const L = new THREE.Group(); g.add(L); add(new THREE.BoxGeometry(W, H, 0.24), steel, [s * W / 2, H / 2, 0], L);
      for (let r = 0; r < 5; r++) { add(new THREE.BoxGeometry(W - 0.22, 0.66, 0.05), dark, [s * W / 2, 0.45 + r * 0.85, 0.135], L); add(new THREE.BoxGeometry(W - 0.22, 0.018, 0.02), gold, [s * W / 2, 0.45 + r * 0.85 - 0.36, 0.165], L); }
      add(new THREE.BoxGeometry(0.05, H, 0.05), gold, [s * 0.03, H / 2, 0.14], L);
      const ring = add(new THREE.TorusGeometry(0.78, 0.07, 14, 48, Math.PI), gold, [0, H * 0.52, 0.2], L); ring.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; const in2 = add(new THREE.TorusGeometry(0.5, 0.03, 10, 40, Math.PI), S.gold, [0, H * 0.52, 0.2], L); in2.rotation.z = ring.rotation.z; return L;
    });
    // what stands behind the door: light
    this.glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { v: { value: 0 }, c: { value: C(this.low ? 0xffc67a : 0xff9d3c) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float v;uniform vec3 c;varying vec2 u;void main(){vec2 q=(u-vec2(.5,.37))*vec2(1.5,1.35);float d=length(q),a=atan(q.y,q.x);float g=exp(-d*d*9.);float s=pow(.5+.5*sin(a*13.+1.),4.)*exp(-d*3.2)*smoothstep(.08,.3,d);float e=smoothstep(.72,.35,d);gl_FragColor=vec4((c*(g*1.7+.22*exp(-d*3.)+s*.55)+vec3(1.,.9,.72)*pow(g,4.)*1.5)*v*e,1.);}' });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 3.4, H + 2.2), this.glowMat); back.position.set(0, H / 2 + 0.1, -1.7); g.add(back);
    const shaft = this.shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { v: { value: 0 }, w: { value: 0 }, c: { value: C(this.low ? 0xffb864 : 0xff9f45) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float v,w;uniform vec3 c;varying vec2 u;void main(){float y=1.-u.y,h=w*.5*(1.+y*1.1);float x=abs(u.x-.5)*2.;float e=smoothstep(h+.10,h*.55,x);gl_FragColor=vec4(c*v*e*pow(max(u.y,0.),1.8)*.55,1.);}' }));
    shaft.rotation.x = -Math.PI / 2; shaft.scale.set(9, 9.5, 1); shaft.position.set(0, 0.03, 4.75); g.add(shaft);
    this.back = new THREE.SpotLight(0xffc27a, 0, 0, 0.62, 0.7, 1.5); this.back.position.set(0, 3.3, -9.2); this.back.target.position.set(0, 1.0, 1); S.arena.add(this.back, this.back.target);
  }
  _runway() {
    const S = this.S, g = this.runway = new THREE.Group(); S.arena.add(g); const m = new THREE.MeshStandardMaterial({ color: 0x120b0b, metalness: 0.7, roughness: 0.24 }), W = 1.15;
    const deck = (z0, z1, y, parent, h = 0.12) => { const l = z1 - z0, b = new THREE.Mesh(new THREE.BoxGeometry(W * 2, h, l), m); b.position.set(0, y - h / 2, (z0 + z1) / 2); b.receiveShadow = !this.low; parent.add(b); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, l), S.glow); e.position.set(s * W, y + 0.004, (z0 + z1) / 2); parent.add(e); const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, l), S.gold); r.position.set(s * (W + 0.04), y - 0.06, (z0 + z1) / 2); parent.add(r); } const n = Math.round(l / 0.8), d = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.008, 0.03), S.glow, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(0, y + 0.002, z0 + (i + 0.5) * l / n); o.updateMatrix(); d.setMatrixAt(i, o.matrix); } parent.add(d); };
    deck(5.6, 13.0, TOP + 0.01, g, 1.9); this.inner = new THREE.Group(); this.inner.visible = false; S.arena.add(this.inner); deck(-6.9, 5.6, TOP + 0.012, this.inner, 0.95);
  }
  _screens() {
    const S = this.S, m = this.scr = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, a: { value: C(0xf0bd72) }, w: { value: C(0x8a1c22) }, m0: { value: 5 }, k: { value: 0.8 } }, vertexShader: 'varying vec2 u;varying float s;void main(){u=uv;s=(modelMatrix*vec4(0.,0.,0.,1.)).x>0.?1.:-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float t,m0,k;uniform vec3 a,w;varying vec2 u;varying float s;
        float ln(float x,float g){return smoothstep(g,0.,abs(fract(x)-.5)-.42+.42);}
        void main(){vec2 p=vec2((u.x-.5)*s,u.y-.5);p.y*=2.15;float v=0.;
          if(m0<.5){v=smoothstep(.55,.0,abs(fract(p.x*2.2+p.y*1.1-t*.10)-.5)*2.)*.8;}
          else if(m0<1.5){float r=length(p-vec2(0.,-.1));v=smoothstep(.22,0.,abs(fract(r*3.2-t*.12)-.5))*exp(-r*.7);}
          else if(m0<2.5){v=smoothstep(.20,0.,abs(fract(p.y*2.4+abs(p.x)*2.6-t*.22)-.5));}
          else if(m0<3.5){float c=floor(u.x*9.);float h=.25+.6*fract(sin(c*12.9)*43.7)+.16*sin(t*.9+c*1.7);v=step(u.y,h)*smoothstep(.0,.12,fract(u.x*9.))*smoothstep(1.,.88,fract(u.x*9.))*(.25+.9*u.y/h);}
          else if(m0<4.5){vec2 q=floor(vec2(u.x*6.,u.y*13.));float n=fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);vec2 f=fract(vec2(u.x*6.,u.y*13.));v=smoothstep(.0,.08,f.x)*smoothstep(1.,.92,f.x)*smoothstep(0.,.08,f.y)*smoothstep(1.,.92,f.y)*pow(.5+.5*sin(t*(.5+n)+n*40.),3.);}
          else {v=0.;for(int i=0;i<4;i++){float f=float(i);v+=smoothstep(.055,0.,abs(p.y+.55*sin(p.x*2.4+t*.35+f*.7)+f*.24-.4))*(.8-.15*f);}}
          float e=smoothstep(0.,.03,u.x)*smoothstep(1.,.97,u.x)*smoothstep(0.,.014,u.y)*smoothstep(1.,.986,u.y);vec3 c=w*(.16+.24*u.y)+mix(w*1.5,a,v)*v*.85;gl_FragColor=vec4(c*k*e,1.);}` });
    const frame = new THREE.MeshStandardMaterial({ color: 0x120c0b, metalness: 0.9, roughness: 0.4 });
    for (const [x, z, r, h] of [[-6.5, -3.4, 0.72, 5.6], [6.5, -3.4, -0.72, 5.6], [-8.5, 0.2, 1.12, 4.6], [8.5, 0.2, -1.12, 4.6]]) { const g = new THREE.Group(); g.position.set(x, TOP + h / 2 - 0.3, z); g.rotation.y = r; const f = new THREE.Mesh(new THREE.BoxGeometry(2.44, h + 0.14, 0.14), frame), p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, h), m); p.position.z = 0.075; g.add(f, p); S.arena.add(g); }
  }
  _smoke() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 66, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d * 0.8, q = 22 + r() * 40, g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
    const tex = new THREE.CanvasTexture(c), n = this.low ? 9 : 20; this.puffs = [];
    for (let i = 0; i < n; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd9a064, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, rotation: r() * 6.28 })); p.userData = { x: (r() * 2 - 1) * 3.4, z: -6.6 + (i / n) * 9.2, y: 0.35 + r() * 1.0, s: 2.2 + r() * 2.6, v: 0.12 + r() * 0.2, o: 0.5 + r() * 0.5, ph: r() * 6 }; p.renderOrder = 6; this.S.arena.add(p); this.puffs.push(p); }
  }
  _chamber() { // a turning drum of gold plates that opens and sinks
    const S = this.S, g = this.chamber = new THREE.Group(); g.position.set(0, TOP + 0.01, -0.42); g.visible = false; S.arena.add(g); const n = 10, R = 0.98; this.plates = [];
    const m = new THREE.MeshStandardMaterial({ color: 0xc08a44, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }), dk = new THREE.MeshStandardMaterial({ color: 0x140d0c, metalness: 0.9, roughness: 0.4, side: THREE.DoubleSide });
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, h = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 2.5, 6, 1, true, -0.27, 0.54), i % 2 ? dk : m); p.position.set(0, 1.25, -R); h.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); h.rotation.y = a; for (const y of [0.2, 1.25, 2.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.03), S.glow); b.position.set(0, y, 0.02); h.add(b); } h.add(p); g.add(h); this.plates.push({ h, a }); }
    for (const [y, r] of [[2.56, 0.06], [0.03, 0.05]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.04, r, 12, 72), S.gold); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); if (y > 1) this.crown = t; }
  }
  _plinths() { this.plinths = new THREE.Group(); this.S.arena.add(this.plinths); this.pl = { b: new THREE.CylinderGeometry(0.4, 0.44, 0.16, 40), r: new THREE.TorusGeometry(0.4, 0.012, 8, 56), c: new THREE.ConeGeometry(0.62, 3.6, 28, 1, true), m: new THREE.MeshStandardMaterial({ color: 0x150e0d, metalness: 0.75, roughness: 0.28 }) }; this.pl.c.translate(0, 1.8, 0); }
  plinthsAt(list) { const g = this.plinths; g.clear(); this.cones = []; list?.forEach((p) => { const b = new THREE.Mesh(this.pl.b, this.pl.m), r = new THREE.Mesh(this.pl.r, this.S.glow); const ph = p.y - TOP; b.scale.y = ph / 0.16; b.position.set(p.x, TOP + ph / 2, p.z); b.receiveShadow = !this.low; r.rotation.x = Math.PI / 2; r.position.set(p.x, p.y, p.z); g.add(b, r); if (!this.low) { const m = this.coneMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: C(0xffc070) } }, vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(c*.085*e*smoothstep(0.,.25,h),1.);}' }); const k = new THREE.Mesh(this.pl.c, m); k.position.set(p.x, p.y, p.z); k.renderOrder = 4; g.add(k); } }); }
  _rays() {
    const m = this.rayMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, v: { value: 0 }, h: { value: this.low ? 1 : 0.42 }, c: { value: C(this.low ? 0xffc877 : 0xffa647) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,v,h;uniform vec3 c;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x);float s=pow(.5+.5*sin(a*9.+t*.25),5.)+.7*pow(.5+.5*sin(a*14.-t*.18+1.),7.);float f=exp(-r*2.6)*smoothstep(1.,.55,r);gl_FragColor=vec4(c*v*h*(s*f*.95+exp(-r*r*16.)*.8),1.);}' });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), m); this.rays.position.set(0, TOP + 1.9, -1.4); this.rays.visible = false; this.S.arena.add(this.rays);
  }
  look(id, d = 1.2) {
    const L = LOOKS[id] || LOOKS.player, S = this.S, to = (c, h, k = 1) => { const q = C(h).multiplyScalar(k); gsap.to(c, { r: q.r, g: q.g, b: q.b, duration: d, overwrite: 'auto' }); }; this.cur = L; this.scr.uniforms.m0.value = L.m; to(this.scr.uniforms.a.value, L.a); to(this.scr.uniforms.w.value, L.w); to(S.L.fill.color, L.w, 1.7); to(S.L.key.color, L.k); to(S.L.rimL.color, L.a); S.beams.forEach((b) => to(b.material.uniforms.c.value, L.a)); to(S.scene.fog.color, L.w, 0.045); to(S.scene.background, L.w, 0.03); return L;
  }
  // what is on stage: 'show' the round dais, 'walk' the door and runway, 'chamber' the drum
  mode(m) { const walk = m === 'walk'; this.gate.visible = walk || m === 'open'; this.inner.visible = walk || m === 'chamber' || m === 'open'; this.S.dais.visible = m === 'show'; this.chamber.visible = m === 'chamber'; if (m !== 'line') this.plinthsAt(null); this.S.wall.visible = !walk && m !== 'open'; if (!walk && m !== 'open') { gsap.killTweensOf([this.door, this.burst]); this.door.open = 0; this.burst.v = 0; } }
  update(dt, t) {
    const o = this.door.open, v = this.burst.v; this.scr.uniforms.t.value = t; this.leaves[0].position.x = -o * 1.72; this.leaves[1].position.x = o * 1.72; this.glowMat.uniforms.v.value = v * (this.low ? 1 : 0.45); this.shaft.material.uniforms.v.value = v * (this.low ? 1 : 0.38); this.shaft.material.uniforms.w.value = o * 0.42 + 0.01; this.back.intensity = v * 300 * Math.min(1, o * 1.6 + (this.gate.visible ? 0 : 1));
    this.puffs.forEach((p) => { const u = p.userData; u.z += u.v * dt; if (u.z > 3.2) u.z = -6.6; p.position.set(u.x + Math.sin(t * 0.2 + u.ph) * 0.5, TOP + u.y + Math.sin(t * 0.17 + u.ph) * 0.15, u.z); p.scale.setScalar(u.s); p.material.rotation += dt * 0.03; const e = Math.min(1, (u.z + 6.6) * 0.7) * Math.min(1, (3.2 - u.z) * 0.8); p.material.opacity = u.o * e * this.haze.v * (0.14 + 0.26 * Math.min(v, 1)) * this.hdr; });
    if (this.chamber.visible) this.chamber.rotation.y += dt * (this.spin ?? 1.1); if (this.rays.visible) { this.rayMat.uniforms.t.value = t; this.rays.lookAt(this.S.camera.position); }
  }
}
