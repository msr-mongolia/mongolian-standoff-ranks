// Giant LED screens. A moving pattern in the shader, and on top a canvas that is only redrawn when its content changes.
import * as THREE from 'three';
import gsap from 'gsap';

const DISP = '"League Gothic","Arial Narrow",sans-serif', UI = '"Barlow Condensed","Arial Narrow",sans-serif', ITAL = 'italic 600 ', SERIF = '"Cormorant Garamond",Georgia,serif', C = (h) => new THREE.Color(h);
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FS = `uniform sampler2D map;uniform float t,m0,k,o,asp,bg;uniform vec3 a,w;uniform vec2 px;varying vec2 u;
void main(){vec2 p=vec2((u.x-.5)*asp,u.y-.5);float v=0.;
 if(m0<.5){v=smoothstep(.55,.0,abs(fract(p.x*1.5+p.y*.8-t*.06)-.5)*2.)*.7;}
 else if(m0<1.5){float r=length(p-vec2(0.,-.1));v=smoothstep(.10,0.,abs(fract(r*2.2-t*.07)-.5))*exp(-r*.8);}
 else if(m0<2.5){v=smoothstep(.12,0.,abs(fract(p.y*1.8+abs(p.x)*1.2-t*.10)-.5));}
 else if(m0<3.5){float n=floor(asp*9.),c=floor(u.x*n);float h=.22+.45*fract(sin(c*12.9)*43.7)+.14*sin(t*.9+c*1.7);v=step(u.y,h)*smoothstep(.0,.12,fract(u.x*n))*smoothstep(1.,.88,fract(u.x*n))*(.2+.7*u.y/h);}
 else if(m0<4.5){vec2 g=vec2(asp*8.,8.),q=floor(u*g),f=fract(u*g);float n=fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);v=smoothstep(.0,.08,f.x)*smoothstep(1.,.92,f.x)*smoothstep(0.,.08,f.y)*smoothstep(1.,.92,f.y)*pow(.5+.5*sin(t*(.4+n)+n*40.),4.);}
 else{for(int i=0;i<4;i++){float f=float(i);v+=smoothstep(.022,0.,abs(p.y+.30*sin(p.x*1.5+t*.25+f*.6)+f*.12-.18))*(.8-.15*f);}}
 float e=smoothstep(0.,.012,u.x)*smoothstep(1.,.988,u.x)*smoothstep(0.,.02,u.y)*smoothstep(1.,.98,u.y);
 vec3 c=(w*(.10+.16*u.y)+mix(w,a,v)*v*.30)*bg;vec4 m=texture2D(map,u);m.rgb*=m.rgb*(m.rgb*.305+.682)+.0125;c=mix(c,m.rgb*1.12,m.a*o);
 vec2 g=abs(fract(u*px)-.5);c*=1.-.22*smoothstep(.30,.5,max(g.x,g.y))*clamp(1.-max(fwidth(u.x*px.x),fwidth(u.y*px.y))*1.6,0.,1.);
 gl_FragColor=vec4(c*k*e,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

class Screen {
  constructor(L, W, H, w, h, arc) {
    this.L = L; const c = this.c = document.createElement('canvas'); c.width = L.low ? W / 2 : W; c.height = L.low ? H / 2 : H; this.x = c.getContext('2d'); this.W = W; this.H = H; const t = this.tex = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    this.u = { map: { value: t }, t: L.time, m0: L.mode, a: L.a, w: L.w, k: { value: 1 }, o: { value: 1 }, bg: { value: 1 }, asp: { value: w / h }, px: { value: new THREE.Vector2(Math.round(w * 26), Math.round(h * 26)) } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS }), g = this.g = new THREE.Group(), geo = arc ? new THREE.CylinderGeometry(arc, arc, h, 48, 1, true, Math.PI - w / arc / 2, w / arc) : new THREE.PlaneGeometry(w, h); if (arc) { m.side = THREE.BackSide; const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); geo.translate(0, 0, arc); } this.mesh = new THREE.Mesh(geo, m); g.add(this.mesh);
    const fr = new THREE.MeshStandardMaterial({ color: 0x0c0808, metalness: 0.9, roughness: 0.4 }); if (!arc) { const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.22), fr); b.position.z = -0.12; g.add(b); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.02, 0.03), L.S.glow); q.position.set(0, s * (h / 2 + 0.12), 0.0); g.add(q); } } else for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.TorusGeometry(arc, 0.05, 8, 64, w / arc), L.S.gold); q.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - w / arc / 2); q.position.set(0, s * (h / 2 + 0.05), arc); g.add(q); }
  }
  // draw(fn): fades to the new picture. fn gets a context in full-size units.
  draw(fn, { fade = 0.5, bg = 1 } = {}) { const go = () => { const { x, W, H, c } = this; x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.letterSpacing = '0px'; x.globalAlpha = 1; fn(x, W, H); this.tex.needsUpdate = true; }; gsap.killTweensOf([this.u.o, this.u.bg]); gsap.to(this.u.bg, { value: bg, duration: fade || 0.01 }); if (!fade) { go(); this.u.o.value = 1; return; } gsap.to(this.u.o, { value: 0, duration: fade * 0.5, onComplete: () => { go(); gsap.to(this.u.o, { value: 1, duration: fade }); } }); }
}

const gold = (x, y0, y1) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#fff3d6'); g.addColorStop(0.42, '#f3c678'); g.addColorStop(0.55, '#b97a34'); g.addColorStop(1, '#ffdf9f'); return g; };
export function fitText(x, text, font, size, max) { do { x.font = `${size}px ${font}`; size *= 0.96; } while (x.measureText(text).width > max && size > 10); return size / 0.96; }

export class Leds {
  constructor(S) { this.S = S; this.low = S.low; this.time = { value: 0 }; this.mode = { value: 5 }; this.a = { value: C(0xf0bd72) }; this.w = { value: C(0x8a1c22) }; }
  build() {
    this.main = new Screen(this, 2048, 720, 16, 5.6, 16); this.main.g.position.set(0, 9.0, -10.2);
    this.left = new Screen(this, 1280, 720, 6.8, 3.83); this.left.g.position.set(-11.6, 7.9, -5.2); this.left.g.rotation.y = 0.8; this.right = new Screen(this, 1280, 720, 6.8, 3.83); this.right.g.position.set(11.6, 7.9, -5.2); this.right.g.rotation.y = -0.8;
    [this.main, this.left, this.right].forEach((s) => this.S.arena.add(s.g)); this.all = [this.main, this.left, this.right];
  }
  ribbon() {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 64; const x = c.getContext('2d'); x.font = `46px ${DISP}`; x.textBaseline = 'middle'; x.letterSpacing = '6px'; const t = this.ribTex = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 8; t.anisotropy = 4; this.ribbonText = (s) => { x.clearRect(0, 0, 2048, 64); x.fillStyle = '#fff'; const n = Math.max(1, Math.floor(2048 / (x.measureText(s).width + 90))); for (let i = 0; i < n; i++) { const X = (i * 2048) / n; x.fillText(s, X + 60, 35); x.save(); x.translate(X + 24, 32); x.rotate(Math.PI / 4); x.fillRect(-9, -9, 18, 18); x.restore(); } t.needsUpdate = true; }; this.ribbonText('MSR AWARDS 2026');
    this.ribU = { map: { value: t }, t: this.time, a: this.a, w: this.w, k: { value: 1 } }; return new THREE.Mesh(new THREE.CylinderGeometry(21.84, 21.84, 0.62, 128, 1, true, THREE.MathUtils.degToRad(-98), THREE.MathUtils.degToRad(196)), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.ribU, vertexShader: VS, fragmentShader: `uniform sampler2D map;uniform float t,k;uniform vec3 a,w;varying vec2 u;void main(){float f=gl_FrontFacing?1.-u.x:1.-u.x;float m=texture2D(map,vec2(fract(f*8.+t*.012),u.y)).a;vec3 c=w*.22+a*m*.9;gl_FragColor=vec4(c*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  }
  power(v, d = 0.6) { this.all.forEach((s) => gsap.to(s.u.k, { value: v, duration: d, overwrite: true })); gsap.to(this.ribU.k, { value: v, duration: d, overwrite: true }); }
  blank(d = 0.4) { this.all.forEach((s) => s.draw(() => {}, { fade: d })); }
  // ---------- pictures
  words(s, big, small, o) { s.draw((x, W, H) => { let y = H * 0.62; if (small) { x.fillStyle = '#e9bd7a'; x.font = `600 ${H * 0.085}px ${UI}`; x.letterSpacing = '10px'; x.fillText(small.toUpperCase(), W / 2, H * 0.2); x.letterSpacing = '0px'; y = H * 0.76; } const z = fitText(x, big, DISP, H * (small ? 0.64 : 0.74), W * (this.S.portrait && s === this.main ? 0.5 : 0.9)); y = (small ? H * 0.56 : H * 0.5) + z * 0.36; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 26; x.fillStyle = gold(x, y - z * 0.75, y); x.fillText(big, W / 2, y); x.shadowBlur = 0; }, o); }
  name(s, text, logo, sub, o) { s.draw((x, W, H) => { const L = logo ? H * 0.62 : 0, gap = logo ? W * 0.03 : 0, max = W * (this.S.portrait && s === this.main ? 0.5 : 0.92) - L - gap, z = fitText(x, text, DISP, H * 0.8, max), tw = x.measureText(text).width, X = (W - tw - L - gap) / 2, y = H * (sub ? 0.44 : 0.5) + z * 0.36; if (logo) { x.drawImage(logo, X, H * (sub ? 0.44 : 0.5) - L / 2, L, L); x.strokeStyle = '#e9bd7a'; x.lineWidth = 6; x.strokeRect(X, H * (sub ? 0.44 : 0.5) - L / 2, L, L); } x.textAlign = 'left'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 30; x.fillStyle = gold(x, y - z * 0.75, y); x.fillText(text, X + L + gap, y); x.shadowBlur = 0; if (sub) { x.textAlign = 'center'; x.fillStyle = '#fdefd9'; x.font = `600 ${H * 0.085}px ${UI}`; x.letterSpacing = '8px'; x.fillText(sub.toUpperCase(), W / 2, H * 0.92); } }, o); }
  line(s, text, o) { s.draw((x, W, H) => { let z = H * 0.34; do { x.font = `${ITAL}${z}px ${SERIF}`; z *= 0.96; } while (x.measureText(text).width > W * (this.S.portrait ? 0.5 : 0.88)); x.fillStyle = '#f6d49a'; x.fillText(text, W / 2, H * 0.6); }, o); }
  picture(s, img, o) { if (!img) return s.draw(() => {}, o); s.draw((x, W, H) => { const r = Math.min(W / img.width, H / img.height), w = img.width * r, h = img.height * r; x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }, { bg: 0.8, ...o }); }
  trophy(s, img, title, o) { s.draw((x, W, H) => { if (img) x.drawImage(img, W * 0.02, 0, H, H); const L = title.split(/ (?=of the|Player$)/); x.textAlign = 'left'; const max = W * 0.98 - H * 1.02 + W * 0.02; let y = H * (L.length > 1 ? 0.46 : 0.6); L.forEach((t, i) => { const z = fitText(x, t, DISP, H * (i ? 0.22 : 0.36), max); x.fillStyle = gold(x, y - z * 0.75, y); x.fillText(t, H * 1.0, y); y += z * (i ? 1 : 0.86); }); }, o); }
  logos(s, list, o) { s.draw((x, W, H) => { const n = list.length, cols = Math.ceil(n / 2), z = Math.min(W / (cols + 0.6), H / 2.5), gx = (W - cols * z) / 2; list.forEach((l, i) => { const X = gx + (i % cols) * z + z * 0.09, Y = H / 2 + (Math.floor(i / cols) - 1) * z * 1.06 + z * 0.08; if (l) x.drawImage(l, X, Y, z * 0.82, z * 0.82); x.strokeStyle = 'rgba(233,189,122,.8)'; x.lineWidth = 3; x.strokeRect(X, Y, z * 0.82, z * 0.82); }); }, o); }
  digits(text, sub) { this.main.draw((x, W, H) => { const z = H * 0.9; x.font = `${z}px ${DISP}`; const y = H * 0.5 + z * 0.34; x.fillStyle = gold(x, y - z * 0.75, y); [...text].forEach((c, i, A) => x.fillText(c, W / 2 + [-1.42, -0.55, 0, 0.55, 1.42][i] * z * 0.36, y)); if (sub) { x.fillStyle = '#fdefd9'; x.font = `600 ${H * 0.07}px ${UI}`; x.letterSpacing = '9px'; x.fillText(sub.toUpperCase(), W / 2, H * 0.965); } }, { fade: 0 }); }
}
