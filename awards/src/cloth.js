// Flags: one small cloth shader, moved on the graphics card. The wind is shared by everything on stage.
import * as THREE from 'three';

export const wind = { value: 0 };

// The flag is held along its left edge.
const CLOTH = /* glsl */`
uniform float uT, uPh, uAmp; uniform vec2 uS;
vec3 cloth(vec2 q) {
  float u = q.x, v = q.y, t = uT * 3.1 + uPh, a = uAmp * pow(u, .75);
  float z = a * (sin(u * 7.2 - t + v * .9) * .62 + sin(u * 12.5 - t * 1.55 - v * 1.7) * .2 + sin(u * 3.1 - t * .55) * .45);
  float x = u * uS.x * (1. - uAmp * .28 * u);
  float y = (v - 1.) * uS.y - uS.x * (.10 * u * u + .035 * u * sin(u * 5. - t * .8));
  return vec3(x, y, z);
}`;

function clothMaterial(params, size, amp, phase) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...params });
  m.userData.cloth = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: wind, uPh: { value: phase }, uAmp: { value: amp }, uS: { value: new THREE.Vector2(...size) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CLOTH)
      .replace('#include <beginnormal_vertex>', 'vec3 cp = cloth(uv), objectNormal = normalize(cross(cloth(uv + vec2(.012, 0.)) - cp, cloth(uv + vec2(0., .012)) - cp));\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = cp;');
  };
  m.customProgramCacheKey = () => 'cloth';
  return m;
}

// A team's flag: its own logo and colours to the edge, a gold hem all round.
export function flagTexture(logo, tag, k = 1) {
  const c = document.createElement('canvas'), W = 768, H = 512, x = c.getContext('2d'); c.width = W * k; c.height = H * k; x.scale(k, k);
  x.fillStyle = '#0d0a08'; x.fillRect(0, 0, W, H);
  if (logo) {
    const s = document.createElement('canvas'); s.width = s.height = 6; s.getContext('2d').drawImage(logo, 0, 0, 6, 6); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0.5, 0.5, 5, 5, 0, 0, W, H);
    const l = document.createElement('canvas'); l.width = l.height = H; const q = l.getContext('2d'), k = Math.min(H / logo.naturalWidth, H / logo.naturalHeight), w = logo.naturalWidth * k, h = logo.naturalHeight * k; q.imageSmoothingQuality = 'high'; q.drawImage(logo, (H - w) / 2, (H - h) / 2, w, h);
    q.globalCompositeOperation = 'destination-in'; const f = q.createLinearGradient(0, 0, H, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.09, '#000'); f.addColorStop(0.91, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = f; q.fillRect(0, 0, H, H);
    x.drawImage(l, (W - H) / 2, 0);
  } else if (tag) { x.fillStyle = '#e2ae62'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '260px "League Gothic", sans-serif'; x.fillText(tag, W / 2, H * 0.53, W * 0.8); }
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ffe2a8'); g.addColorStop(0.5, '#b97f38'); g.addColorStop(1, '#ffd792'); x.strokeStyle = g; x.lineWidth = 34; x.strokeRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeFlag(tex, { w = 0.74, h = 0.49, pole = 2.62, r = 0.013, gold, low, phase = 0 }) {
  const g = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, pole, 12), gold), tip = new THREE.Mesh(new THREE.ConeGeometry(r * 2.4, r * 11, 4), gold), ball = new THREE.Mesh(new THREE.SphereGeometry(r * 2, 16, 12), gold);
  shaft.position.y = pole / 2; ball.position.y = pole; tip.position.y = pole + r * 6.5; tip.scale.z = 0.45; [shaft, tip].forEach((o) => { o.castShadow = !low; });
  const seg = low ? [18, 6] : [40, 14], c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, ...seg), clothMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.78, metalness: 0, sheen: low ? 0 : 0.12, sheenRoughness: 0.4, sheenColor: 0xffd9a0, envMapIntensity: 0.45 }, [w, h], w * 0.13, phase));
  c.position.set(r, pole - r * 3, 0); c.frustumCulled = false; g.add(shaft, tip, ball, c); g.userData.cloth = c; return g;
}

// A giant flag hung from a gold bar. drop.v unrolls it from 0 to 1.
export function makeBanner(tex, { w, h, gold, low, drop }) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.8, metalness: 0 }); m.userData.cloth = true;
  m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.uniforms.uDrop = { get value() { return drop.v; } }; s.uniforms.uS = { value: new THREE.Vector2(w, h) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform float uT,uDrop;uniform vec2 uS;
vec3 cloth(vec2 q){float d=1.-q.y,t=uT*1.7,D=d*uDrop;float z=(sin(q.x*8.+t+d*2.5)*.13+sin(q.x*3.1-t*.7+d*4.)*.22)*(.15+D);z+=(1.-uDrop)*sin(d*22.)*.25;return vec3((q.x-.5)*uS.x*(1.-.02*D),-D*uS.y+.05*sin(q.x*9.+t)*D,z);}`)
      .replace('#include <beginnormal_vertex>', 'vec3 cp = cloth(uv), objectNormal = normalize(cross(cloth(uv + vec2(.01, 0.)) - cp, cloth(uv + vec2(0., .01)) - cp) + vec3(0.,0.,1e-5));').replace('#include <begin_vertex>', 'vec3 transformed = cp;'); }; m.customProgramCacheKey = () => 'banner';
  const g = new THREE.Group(), seg = low ? [28, 18] : [64, 44], c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, ...seg), m), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, w + 0.5, 16), gold); c.frustumCulled = false; bar.rotation.z = Math.PI / 2; bar.position.y = 0.04; g.add(c, bar); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), gold); b.position.set(s * (w / 2 + 0.25), 0.04, 0); g.add(b); } return g;
}

export function freeCloth(o) { o.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (m.material.userData.cloth) m.material.dispose(); }); }
