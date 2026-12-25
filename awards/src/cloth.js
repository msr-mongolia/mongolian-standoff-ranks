// Flags and cloaks: one small cloth shader, moved on the graphics card. The wind is shared by everything on stage.
import * as THREE from 'three';

export const wind = { value: 0 };

// kind 0 is a flag held along its left edge, kind 1 a cloak held along its top edge.
const CLOTH = /* glsl */`
uniform float uT, uPh, uAmp; uniform vec2 uS;
vec3 cloth(vec2 q) {
  #if CLOTH_KIND == 0
    float u = q.x, v = q.y, t = uT * 3.1 + uPh, a = uAmp * pow(u, .75);
    float z = a * (sin(u * 7.2 - t + v * .9) * .62 + sin(u * 12.5 - t * 1.55 - v * 1.7) * .2 + sin(u * 3.1 - t * .55) * .45);
    float x = u * uS.x * (1. - uAmp * .28 * u);
    float y = (v - 1.) * uS.y - uS.x * (.10 * u * u + .035 * u * sin(u * 5. - t * .8));
    return vec3(x, y, z);
  #else
    // a mantle: closes at the collar, lies over both shoulders, opens at the front and falls behind the arms
    float u = q.x * 2. - 1., d = 1. - q.y, t = uT * 1.6 + uPh, s = smoothstep(0., .15, d), f = max(d - .15, 0.) / .85;
    float ang = u * mix(2.55, 1.22, smoothstep(.10, .34, d)), c = cos(ang), n = sin(ang);
    float rx = mix(.10, uS.x, s) + .11 * f, rz = c > 0. ? mix(.10, .255, s) + .20 * pow(f, 1.2) : mix(.085, .185, s);
    float fold = 1. + (.030 * sin(ang * 13.) + .022 * sin(ang * 21. + 1.3)) * smoothstep(.05, .8, f);
    vec3 p = vec3(n * rx * fold, .035 - .095 * s * s * s - f * uS.y, -c * rz * fold);
    float w = uAmp * f * f; p.z -= w * (.35 + .5 * sin(f * 4.2 - t + u * 1.2) + .22 * sin(f * 8. - t * 1.7 - u * 3.)); p.x += w * .55 * sin(f * 3.2 - t * .75);
    return p;
  #endif
}`;

function clothMaterial(params, kind, size, amp, phase) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...params });
  m.defines = { ...m.defines, CLOTH_KIND: kind };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: wind, uPh: { value: phase }, uAmp: { value: amp }, uS: { value: new THREE.Vector2(...size) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CLOTH)
      .replace('#include <beginnormal_vertex>', 'vec3 cp = cloth(uv), objectNormal = normalize(cross(cloth(uv + vec2(.012, 0.)) - cp, cloth(uv + vec2(0., .012)) - cp));\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = cp;');
  };
  m.customProgramCacheKey = () => 'cloth' + kind;
  return m;
}

// A team's flag: its own logo and colours to the edge, a gold hem all round.
export function flagTexture(logo, tag) {
  const c = document.createElement('canvas'), W = c.width = 768, H = c.height = 512, x = c.getContext('2d');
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
  const seg = low ? [18, 6] : [40, 14], c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, ...seg), clothMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.78, metalness: 0, sheen: low ? 0 : 0.12, sheenRoughness: 0.4, sheenColor: 0xffd9a0, envMapIntensity: 0.45 }, 0, [w, h], w * 0.13, phase));
  c.position.set(r, pole - r * 3, 0); c.frustumCulled = false; g.add(shaft, tip, ball, c); g.userData.cloth = c; return g;
}

// Deep red velvet with a woven gold border. The hem carries a running meander (alkhan khee).
let cloakMaps;
function cloakTextures() {
  if (cloakMaps) return cloakMaps; const W = 1536, H = 1536, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }, [a, x] = mk(), [b, y] = mk();
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3f080b'); g.addColorStop(0.55, '#5b0f12'); g.addColorStop(1, '#35070a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  y.fillStyle = 'rgb(0,190,0)'; y.fillRect(0, 0, W, H); // green is roughness, blue is metal
  const gold = '#f0b75e', band = (fn) => { x.fillStyle = x.strokeStyle = gold; fn(x); y.fillStyle = y.strokeStyle = 'rgb(0,80,255)'; fn(y); };
  band((c) => { c.fillRect(0, 0, 44, H); c.fillRect(W - 44, 0, 44, H); c.fillRect(0, H - 30, W, 30); c.fillRect(0, H - 214, W, 12); c.fillRect(0, 0, W, 60); c.fillRect(62, 60, 9, H - 274); c.fillRect(W - 71, 60, 9, H - 274);
    c.lineWidth = 15; c.lineJoin = 'miter'; const n = 14, k = (W - 80) / n, top = H - 184, bot = H - 56, m = (bot - top) / 4; c.beginPath(); c.moveTo(40, bot);
    for (let i = 0; i < n; i++) { const l = 40 + i * k, q = k / 6; [[l, top], [l + 5 * q, top], [l + 5 * q, top + 3 * m], [l + 2 * q, top + 3 * m], [l + 2 * q, top + 1.7 * m], [l + 3.4 * q, top + 1.7 * m], [l + 3.4 * q, top + 1.7 * m], [l + 2 * q, top + 1.7 * m], [l + 2 * q, top + 3 * m], [l + 5 * q, top + 3 * m], [l + 5 * q, bot], [l + k, bot]].forEach((v) => c.lineTo(...v)); } c.stroke(); });
  cloakMaps = [a, b].map((c, i) => { const t = new THREE.CanvasTexture(c); if (!i) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }); return cloakMaps;
}
export function makeCloak({ low, phase = 0, gold }) {
  const [map, mr] = cloakTextures(), c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, low ? 26 : 56, low ? 18 : 40), clothMaterial({ map, metalnessMap: mr, roughnessMap: mr, metalness: 1, roughness: 1, sheen: low ? 0 : 0.45, sheenRoughness: 0.5, sheenColor: 0x8e2a20, envMapIntensity: 0.9 }, 1, [0.315, 1.2], 0.15, phase));
  c.frustumCulled = false; const g = new THREE.Group(); g.add(c);
  for (const x of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 28), gold), r = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), gold); b.rotation.x = Math.PI / 2; b.position.set(x * 0.125, -0.045, 0.2); r.position.set(x * 0.125, -0.045, 0.208); g.add(b, r); }
  const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.12, -0.05, 0.21), new THREE.Vector3(0, -0.115, 0.262), new THREE.Vector3(0.12, -0.05, 0.21)), 24, 0.0055, 8), gold); g.add(chain); return g;
}
export function freeCloth(o) { o.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (m.material.onBeforeCompile && m.material.defines?.CLOTH_KIND !== undefined) m.material.dispose(); }); }
