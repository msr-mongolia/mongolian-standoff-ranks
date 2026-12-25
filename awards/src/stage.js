// The show's world: renderer, light, characters, camera. Knows nothing about awards data or the network.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { wind, flagTexture, makeFlag, makeBanner, freeCloth } from './cloth.js';
import { Arena, TOP, POD, MARK, SIDE, reflect } from './arena.js';
import { Leds } from './led.js';
import { Letters, Clock3D } from './letters.js';
import { Table, TROPHY, HELD, DESK } from './table.js';
import { LOOKS, Chamber, Plinths } from './set.js';
import { prepare, entrance, crowning, champions, formation, Hero } from './hero.js';

const GOLD = 0xe2ae62, V = (a) => new THREE.Vector3(...a), FLAG = { z: -6.7, gap: 1.72 };
// Gold in three shades, so two players never look the same even when they share a build.
const FINISH = [null, { body: 0xd6ae72, gear: 0xb07a36, head: 0xeec68c }, { body: 0xa2652c, gear: 0xf2c27e, head: 0xdca064 }];

// Camera positions. sx/sy move the subject off centre so the lettering has room; pf widens the view on tall screens.
const SHOTS = {
  opening: { p: [0, 3.5, 19.2], t: [0, 3.9, -2], fov: 36, sy: 0.03, pf: 1.45 },
  lineup: { p: [0, 2.2, 11.6], t: [0, 2.35, 0], fov: 38, sy: 0.05, pf: 1.7 },
  nominee: { p: [0.62, 1.12, 6.25], t: [0, 1.5, 2.3], fov: 32, sx: 0.2, sy: 0.17, pf: 1.5 },
  nomineeB: { p: [-0.7, 1.05, 6.2], t: [0, 1.5, 2.3], fov: 32, sx: 0.2, sy: 0.17, pf: 1.5 },
  suspense: { p: [0, 1.0, 9.9], t: [0, 1.8, 0], fov: 34, sy: 0.06, pf: 1.7 },
  flags: { p: [0, 1.6, 7.4], t: [0, 4.35, -6.6], fov: 44, sy: 0.02, pf: 1.45 },
  finale: { p: [0, 2.6, 12.6], t: [0, 3.2, -2.4], fov: 50, sy: 0.02, pf: 1.45 },
};
// Slow tour of the hall while the clock runs.
const TOUR = [
  { p: [0, 3.4, 19.6], t: [0, 4.1, -2], fov: 37 }, { p: [-10.6, 6.2, 11.4], t: [0.3, 3.0, -1], fov: 38 }, { p: [-5.7, 2.35, -0.9], t: [-1.7, 2.0, -3.5], fov: 37 }, { p: [5.8, 2.15, -0.9], t: [1.7, 2.05, -3.5], fov: 37 }, { p: [9.2, 2.0, 4.4], t: [-1.6, 4.2, -5.4], fov: 42 }, { p: [0.8, 9.6, 12.6], t: [0, 2.6, -2], fov: 44 }, { p: [-1.9, 4.2, -5.0], t: [1.4, 3.0, 8], fov: 50 }, { p: [5.4, 1.0, 8.6], t: [-0.5, 3.5, -1.5], fov: 44 },
];

export class Stage {
  constructor(canvas, { low = false, obs = false, reduced = false } = {}) {
    Object.assign(this, { canvas, low, obs, reduced }); const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: low, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : obs ? 1 : 1.5); r.setPixelRatio(this.dpr); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x060504); this.scene.fog = new THREE.Fog(0x060504, 18, 62); this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 110);
    this.view = { p: V(SHOTS.opening.p), t: V(SHOTS.opening.t), fov: 40, sx: 0, sy: 0, phi: 0, pf: 1.6 }; this.timer = new THREE.Timer(); this.actors = []; this.team = []; this.flash = { v: 0 }; this.drop = { v: 0 }; this.accent = { value: new THREE.Color(0xffc070) }; this.arena = new THREE.Group(); this.scene.add(this.arena);
    const M = (o) => new THREE.MeshStandardMaterial(o); this.gold = M({ color: GOLD, metalness: 1, roughness: 0.28 }); this.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.74, 0.3) }); this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xe2a55a });
    this._environment(); const pivot = this.rig = new THREE.Group(), rig = this.rigIn = new THREE.Group(); pivot.position.set(MARK.x, 0, MARK.z); rig.position.z = -MARK.z; pivot.add(rig); this.arena.add(pivot); this.led = new Leds(this); this.set = new Arena(this); this.led.build(); this.table = new Table(this); this.chamber = new Chamber(this, rig); this.plinths = new Plinths(this); this._lights(); this._confetti(); this._pedestal();
    if (!low) { this._mirror(); this._post(); } this.look('opening', 0); this.resize(); window.addEventListener('resize', () => this.resize());
  }

  async load(base, awards, onProgress = () => {}) {
    const loader = this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); this.base = base; this.agents = {};
    const full = !this.low, [tro, motion, guns, font, tro2, guns2] = await Promise.all([loader.loadAsync(base + (full ? 'trophies.glb' : 'trophies-lite.glb'), (e) => e.total && onProgress(0.9 * e.loaded / e.total)), fetch(base + 'motion.json').then((x) => x.json()), loader.loadAsync(base + (this.low ? 'guns-lite.glb' : 'guns.glb')), fetch(base + '../fonts/league-gothic-3d.json').then((x) => x.json()), full && loader.loadAsync(base + 'trophies-lite.glb'), full && loader.loadAsync(base + 'guns-lite.glb')]);
    this.gunFit = motion.gun; this.hip = motion.hip; this.lift = motion.lift; this.held = motion.held; for (const k of ['gun', 'hip', 'lift', 'held']) delete motion[k]; this.guns = guns.scene; this.gunsLite = guns2 ? guns2.scene : guns.scene; for (const q of [guns, guns2]) q && q.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = !this.low; const m = o.material; m.envMapIntensity = 1; if (m.name === 'gold') m.color.set(0xffd08a); if (m.name === 'satin') m.color.set(0xd99a48); });
    this.clips = Object.fromEntries(Object.entries(motion).map(([n, m]) => [n, new THREE.AnimationClip(n, m.d, m.t.map(([bone, , t, v]) => new THREE.QuaternionKeyframeTrack(bone.replace(/ /g, '_') + '.quaternion', t, v)))]));
    for (const n of ['Cross', 'Hips']) this.clips[n].tracks = this.clips[n].tracks.map((t) => (/_(Head|Neck)\./.test(t.name) && this.clips.Idle2.tracks.find((x) => x.name === t.name)) || t); // eyes on the audience
    // F leaves the left arm free for a flag, H the right arm for a gun, G both
    const side = (n, k) => /^Bip01_[LR]_(Clavicle|UpperArm|Forearm|Hand|Finger)/.test(n) && (k === 'G' || n[6] === (k === 'F' ? 'L' : 'R')), part = (n, f) => { const c = this.clips[n].clone(); c.tracks = c.tracks.filter((t) => f(t.name)); return c; };
    for (const n of ['Idle1', 'Idle2', 'Walk', 'Cheer1', 'Cheer2', 'Cheer3']) for (const k of 'FGH') this.clips[n + k] = part(n, (t) => !side(t, k)); this.clips.HoldArm = part('Hold', (t) => side(t, 'F')); prepare(this);
    const parts = (g) => { g.scene.traverse((o) => { if (o.isMesh) { o.material.envMapIntensity = o.material.name === 'black' ? 0.9 : 1.15; o.castShadow = !this.low; } }); return Object.fromEntries(g.scene.children.map((c) => [c.name, c])); }; this.trophyParts = parts(tro); this.trophyLite = tro2 ? parts(tro2) : null;
    this.letters = new Letters(font, this); this.clock = new Clock3D(this.letters); this.clock.g.position.set(0, 3.0, 0.9); this.clock.g.visible = false; reflect(this.clock.g); this.arena.add(this.clock.g);
    this._portraits(awards); this.table.build(awards); onProgress(1);
  }
  _environment() {
    const s = new THREE.Scene(), box = (w, h, x, y, z, c, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    s.background = new THREE.Color(0x0b0806);
    box(5, 14, -12, 3, 5, 0xffd394, 4.6); box(3, 14, 12, 2, 3, 0xffc57a, 4.5); box(14, 4, 0, 12, 2, 0xfff0d8, 4);
    box(12, 3, 0, -9, 8, 0xc77a30, 1.2); box(16, 5, 0, 6, 14, 0xffe9c8, 1.6); box(8, 10, 0, 4, -14, 0xb06a2c, 0.8);
    const g = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = g.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.75;
    g.dispose();
  }


  _mirror() {
    const f = this.mirror = new Reflector(new THREE.CircleGeometry(9.2, 96), { textureWidth: 768, textureHeight: 768, clipBias: 0.002, color: 0xffffff }); f.getReflectionCamera(this.camera).layers.set(1); f.material.transparent = true; f.material.blending = THREE.AdditiveBlending; f.material.depthWrite = false;
    f.material.fragmentShader = `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv;
      void main(){ vec2 u=vUv.xy/vUv.w; vec3 c=vec3(0.); for(int i=-2;i<=2;i++) c+=texture2D(tDiffuse,u+vec2(float(i)*.0013,float(i)*.0007)).rgb; gl_FragColor=vec4(min(c/5.,vec3(1.5))*.26,1.); }`;
    f.rotation.x = -Math.PI / 2; f.position.set(0, TOP + 0.005, -0.4); this.arena.add(f); [this.led.main.g, this.led.left.g, this.led.right.g].forEach(reflect);
  }
  _lights() { const a = this.arena;
    const spot = (host, c, i, p, t, ang, pen, sh) => { const l = new THREE.SpotLight(c, i, 0, ang, pen, 1.6); l.position.set(...p); l.target.position.set(...t); host.add(l, l.target); l.userData.base = i; l.layers.enable(1); if (sh && !this.low) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 4; } return l; }, R = this.rigIn;
    this.L = { key: spot(R, 0xffe2b4, 260, [3.6, 7.4, 8.5], [0, 1.2, 0.8], 0.3, 0.7, true), fill: spot(R, 0xffc98a, 70, [-6, 4, 7.5], [0, 1.2, 0.5], 0.42, 1), rimL: spot(R, 0xffb867, 220, [-5, 6.2, -5], [0, 1.2, 1], 0.42, 0.8), rimR: spot(R, 0xffe9cf, 220, [5, 6.2, -5], [0, 1.2, 1], 0.42, 0.8), table: spot(this.arena, 0xffe0ae, 420, [0, 9.6, 5.2], [0, 1.7, -3.8], 0.72, 0.6) }; this.arena.add(new THREE.HemisphereLight(0x6a3a2a, 0x120808, 0.5));
    // visible beams from the ring
    const mat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0.2 }, c: { value: new THREE.Color(1, 0.76, 0.42) } },
      vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float k;uniform vec3 c;varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.6);gl_FragColor=vec4(c*k*e*pow(max(h,0.),2.2),1.);}' });
    this.beams = [];
    const g = new THREE.CylinderGeometry(0.07, 1.15, 15, 28, 1, true); g.translate(0, -7.5, 0); g.rotateX(-Math.PI / 2); // points down -Z after lookAt
    const count = this.low ? 6 : 10;
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2 + 0.3, b = new THREE.Mesh(g, mat());
      b.position.set(Math.sin(t) * 5.4, 11.3, 1 + Math.cos(t) * 5.4); b.userData = { t, aim: new THREE.Vector3(), ph: i * 1.7 }; b.renderOrder = 5;
      a.add(b); this.beams.push(b);
    }
    this.beamMode = { sweep: 1, k: 0.16, focus: 0, spread: 3.4, fy: 0, fz: 0.5 };
  }
  _confetti() {
    const n = this.low ? 70 : 170, m = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, 0.1), m, n); this.conf.visible = false; this.conf.frustumCulled = false;
    this.conf.userData.d = Array.from({ length: n }, (_, i) => ({ x: (Math.random() * 2 - 1) * 5, z: (Math.random() * 2 - 1) * 3 + 1.5, o: Math.random() * 5, s: 0.55 + Math.random() * 0.5, r: Math.random() * 6 }));
    this.confT = -1; this.arena.add(this.conf);
  }

  _post() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.06, 0.35, 2.4); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }


  // ---------- trophies
  makeTrophy(id, scale) { // full detail close up, a lighter copy from a distance
    const make = (P) => { const g = new THREE.Group(), e = P['emblem-' + id]; g.add(P.base.clone()); if (e) g.add(e.clone()); return g; }; let g; if (this.trophyLite) { g = new THREE.LOD(); g.addLevel(make(this.trophyParts), 0); g.addLevel(make(this.trophyLite), 6.2); } else g = make(this.trophyParts); g.scale.setScalar(scale); return g;
  }
  _portraits(awards) { // a still of every trophy for the screens, drawn once
    const r = this.renderer, s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30), N = this.low ? 384 : 640; s.environment = this.scene.environment; s.environmentIntensity = 0.95; s.background = new THREE.Color(0x000000); const l = new THREE.DirectionalLight(0xffe8c8, 2.4); l.position.set(-2, 3, 4); s.add(l); cam.position.set(1.4, 3.2, 14.6); cam.lookAt(0, 2.68, 0); const dpr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(N, N, false); this.pic = {};
    for (const a of awards) { const t = this.makeTrophy(a.id, 1); t.rotation.y = 0.3; s.add(t); r.render(s, cam); const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(this.canvas, 0, 0, N, N); const d = x.getImageData(0, 0, N, N), p = d.data; for (let i = 0; i < p.length; i += 4) p[i + 3] = Math.min(255, Math.max(p[i], p[i + 1], p[i + 2]) * 5); x.putImageData(d, 0, 0); this.pic[a.id] = c; s.remove(t); } r.setPixelRatio(dpr); this.resize();
  }
  _pedestal() { const g = this.ped = new THREE.Group(), m = (geo, mat, y) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; o.castShadow = o.receiveShadow = !this.low; g.add(o); }; m(new THREE.CylinderGeometry(0.24, 0.3, 0.05, 48), this.gold, 0.025); m(new THREE.CylinderGeometry(0.15, 0.2, 0.86, 48), this.set.mat.marble, 0.47); m(new THREE.CylinderGeometry(0.27, 0.2, 0.05, 48), this.gold, 0.925); g.position.set(0, TOP + POD, MARK.z + 0.47); g.visible = false; reflect(g); this.rigIn.add(g); }
  stand(trophy, up) { const g = this.ped; gsap.killTweensOf(g.position); if (!trophy) { if (g.visible) gsap.to(g.position, { y: TOP - 1.4, duration: 0.8, ease: 'power2.in', onComplete: () => { g.visible = false; } }); return; } g.visible = true; g.position.y = TOP + POD; this.cup = trophy; trophy.position.set(0, TOP + POD + 0.9525, MARK.z + 0.47); trophy.rotation.set(0, 0, 0); this.rigIn.add(trophy); }
  dropCup() { this.cup?.removeFromParent(); this.cup = null; gsap.killTweensOf(this.ped.position); this.ped.visible = false; }

  // ---------- characters
  agent(id, lite = this.low) { // fetched once, on first use
    const key = (lite ? 'agents-lite/' : 'agents/') + id; return (this.agents[key] ||= this.loader.loadAsync(this.base + key + '.glb').then((g) => {
      g.scene.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = o.receiveShadow = !this.low; const m = o.material, face = m.name === 'head'; m.metalness = 1; m.roughness = { head: 0.38, helmet: 0.2, equipment: 0.24 }[m.name] ?? 0.46; m.color.set({ head: 0xf6c684, helmet: 0xffd694, equipment: 0xffd48e, opacity: 0xffd9a0 }[m.name] ?? 0xcf9a48); m.normalScale?.set(face ? 0.8 : 1.25, face ? 0.8 : 1.25); m.envMapIntensity = 1; if (m.map) m.map.anisotropy = 4; if (m.transparent) { m.depthWrite = false; o.castShadow = false; } }); return g.scene;
    }));
  }
  _tint(m, k) { const f = FINISH[k % FINISH.length]; if (!f) return; m.traverse((o) => { if (!o.isMesh || !o.material.name) return; const b = o.material, c = (b.userData.fin ||= {}); if (!c[k]) { const n = c[k] = b.clone(); n.userData = {}; n.color.set(b.name === 'head' ? f.head : /helmet|equipment/.test(b.name) ? f.gear : b.name === 'opacity' ? b.color : f.body); } o.material = c[k]; }); }
  _actor(scene, i, { headset, pose = 'Idle1', flag, gun, finish = 0, far = false }) {
    const root = new THREE.Group(), m = cloneSkinned(scene); if (finish) this._tint(m, finish); root.add(m); const bone = (n) => m.getObjectByName(n), toe = () => { m.updateMatrixWorld(true); const v = new THREE.Vector3(); return Math.min(...['Bip01_L_Toe0', 'Bip01_R_Toe0'].map((n) => (bone(n) ? v.setFromMatrixPosition(bone(n).matrixWorld).y : 0))); };
    const rest = toe(), mixer = new THREE.AnimationMixer(m), both = gun && (flag || !/Rest/.test(gun.arm)), F = both ? 'G' : gun ? 'H' : flag ? 'F' : '', stand = flag || gun ? 'Idle' + (i % 2 + 1) : pose, idle = mixer.clipAction(this.clips[stand + F]).setLoop(/^Idle/.test(stand) ? THREE.LoopRepeat : THREE.LoopPingPong).play(), walk = mixer.clipAction(this.clips['Walk' + F]).play(); if (flag) mixer.clipAction(this.clips.HoldArm).setLoop(THREE.LoopPingPong).play();
    const hold = gun && mixer.clipAction(this.clips[gun.arm]).play(), raise = gun && mixer.clipAction(this.clips.ArmRaise).play(); raise?.setEffectiveWeight(0); walk.setEffectiveWeight(0); idle.time = (i * 0.73) % 2.5; mixer.update(0.01);
    const hip = bone('Bip01'); hip.position.x = hip.position.z = 0; hip.position.y += rest - toe(); if (headset) this._headset(m); reflect(root);
    this.arena.add(root); const a = { root, mixer, idle, walk, hold, raise, F: gun ? (flag ? 'G' : 'H') : F, w: 0, home: new THREE.Vector3() };
    if (gun) { const g = new THREE.Group(), [gp, gq] = this.gunFit, h = bone('Bip01_R_Hand'), k = new THREE.Vector3().setFromMatrixScale(h.matrixWorld); g.add((far ? this.gunsLite : this.guns).getObjectByName(gun.kind).clone()); g.position.fromArray(gp); g.quaternion.fromArray(gq); g.scale.set(1 / k.x, 1 / k.y, 1 / k.z); h.add(g); reflect(g); a.gunNode = g; } a.hip = hip; a.model = m;
    if (flag) { a.flag = makeFlag(flag.tex, { ...flag, gold: this.gold, low: this.low, phase: i * 1.9 }); a.grip = ['Bip01_L_Hand', 'Bip01_L_Finger2', 'Bip01_L_Finger1'].map(bone).filter(Boolean); root.add(a.flag); }
    this._carry(a); return a;
  }
  _carry(a) { // the pole goes where the hand is and stays upright
    if (!a.flag || a.planted) return; const v = this._v ||= new THREE.Vector3(), s = this._w ||= new THREE.Vector3(); a.root.updateMatrixWorld(true);
    if (a.flag) { s.set(0, 0, 0); a.grip.forEach((b) => s.add(v.setFromMatrixPosition(b.matrixWorld))); a.root.worldToLocal(s.divideScalar(a.grip.length)); a.flag.position.set(s.x, 0.02, s.z); a.flag.rotation.z = -0.03 + Math.sin(wind.value * 0.9 + a.home.x) * 0.012; }
  }
  _headset(m) {
    let head; m.traverse((o) => { if (o.isBone && /Head$/.test(o.name)) head = o; }); if (!head) return;
    const s = new THREE.Group(), k = this.gold, blk = new THREE.MeshStandardMaterial({ color: 0x0b0908, metalness: 0.8, roughness: 0.3 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.011, 8, 32, Math.PI), k); s.add(band);
    for (const x of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.035, 24), blk); c.rotation.z = Math.PI / 2; c.position.set(x * 0.135, -0.01, 0); const r = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 24), k); r.rotation.y = Math.PI / 2; r.position.set(x * 0.154, -0.01, 0); s.add(c, r); }
    const boom = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V([0.135, -0.03, 0]), V([0.13, -0.09, 0.08]), V([0.05, -0.12, 0.15])]), 16, 0.006, 6), k), mic = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), blk); mic.position.set(0.045, -0.12, 0.152); s.add(boom, mic);
    head.updateWorldMatrix(true, false); const inv = new THREE.Matrix4().copy(head.matrixWorld).invert();
    const wp = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld), rootQ = new THREE.Quaternion(); m.getWorldQuaternion(rootQ);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(rootQ); m.updateMatrixWorld(true);
    s.position.copy(wp).add(new THREE.Vector3(0, 0.1, 0)).addScaledVector(face, 0.02); s.quaternion.copy(rootQ); s.updateMatrix();
    const mat = inv.multiply(s.matrix); mat.decompose(s.position, s.quaternion, s.scale); head.add(s);
  }
  free(a) { if (!a) return; for (const k in a.hero?.arms) gsap.killTweensOf(a.hero.arms[k]); a.hero?.cup?.removeFromParent(); a.mixer.stopAllAction(); a.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); a.root.removeFromParent(); }
  // a winner behind the table: small model, both hands on the trophy
  async holder(id, award, { headset, finish } = {}) { const a = this._actor(await this.agent(id, true), 0, { headset, finish, far: true }), m = a.mixer, c = this.clips; m.stopAllAction(); m.clipAction(c.Idle1Up).play(); m.clipAction(c.Idle1Leg).play(); m.clipAction(c.TrophyHold).play(); m.update(0.01 + Math.random()); const k = 0.122, t = this.makeTrophy(award, k), [x, y, z] = this.held; t.position.set(x, y - k * 1.45, z - 0.02); reflect(t); a.root.add(t); a.free = () => this.free(a); a.root.removeFromParent(); return a; }

  // the nominees: two arcs of a half circle, left and right of the podium
  homes(n) {
    const D = Math.PI / 180, out = [], put = (k, s, flip) => { const pts = []; for (let i = 0; i < k; i++) { const u = k > 1 ? i / (k - 1) : 0.5, wide = Math.min(1, (k - 1) / 4); pts.push([k > 5 ? (i % 2 ? 5.55 : 4.75) : 5.0, 48.5 + (u - 0.5) * 43 * wide]); } if (flip) pts.reverse(); pts.forEach(([R, d]) => out.push(new THREE.Vector3(s * Math.sin(d * D) * R, TOP + 0.1, MARK.z - Math.cos(d * D) * R))); };
    put(Math.ceil(n / 2), -1, true); put(Math.floor(n / 2), 1, false); return out;
  }
  async cast(list, key) { // list: { id, gun, headset, pose, finish }
    if (this._castKey === key) { this.actors.forEach((a) => this._place(a)); return true; } this._want = key; const G = await Promise.all(list.map((x) => this.agent(x.id, true))); if (this._want !== key) return false; this.clearCast(); this._castKey = key; const H = this.homes(list.length);
    G.forEach((g, i) => { const a = this._actor(g, i, { ...list[i], far: true }); a.root.traverse((o) => { o.castShadow = false; }); a.home.copy(H[i]); this._place(a); a.root.visible = false; this.actors.push(a); }); if (this.low) this._trim(list.map((x) => 'agents-lite/' + x.id)); return true;
  }
  _trim(keep) { const held = new Set(this.table.slots.map((s) => s.agentId && 'agents-lite/' + s.agentId)); for (const k of Object.keys(this.agents)) if (!keep.includes(k) && !held.has(k)) { this.agents[k].then((g) => g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); ['map', 'normalMap'].forEach((q) => o.material[q]?.dispose()); o.material.dispose(); } })); delete this.agents[k]; } }
  _place(a) { a.root.position.copy(a.home); a.root.rotation.y = Math.atan2(-a.home.x * 0.55, 9 - a.home.z); }
  clearCast() { this.actors.forEach((a) => this.free(a)); this.actors = []; this._castKey = null; this.plinths.set(null); }
  show(idx) { const on = new Set(idx); this.actors.forEach((a, i) => { a.root.visible = on.has(i); }); this.plinths.set(this.actors.filter((a) => a.root.visible).map((a) => a.home)); }
  labelPoints(list) { const v = new THREE.Vector3(); return list.map((a, i) => { a.root.getWorldPosition(v); v.y += 1.98 + (list.length > 9 && i % 2 ? 0.26 : 0); v.project(this.camera); return [(v.x + 1) / 2, (1 - v.y) / 2, a.root.visible && v.z < 1]; }); }

  // one nominee alone on the podium
  async solo(o, side = -1) { const want = this._soloWant = {}; const sc = await this.agent(o.id); if (want !== this._soloWant) return null; this.leave(); this.set.use(side); this.rig.rotation.y = -side * SIDE; this.view.phi = -side * SIDE; const a = this.hero = this._actor(sc, 0, o); this.rigIn.add(a.root); return a; }
  enter(kind, o) { this.shotName = 'nominee'; this.view.pf = 1.5; gsap.killTweensOf([this.beamMode, this.L.table]); gsap.to(this.L.table, { intensity: this.L.table.userData.base * 0.22, duration: 0.6 }); if (this.reduced) { this.still('ArmPort'); return null; } return (this.tl = entrance(this, this.hero, kind, o)); }
  still(arms) { const a = this.hero, h = new Hero(this, a); this.set.gate.open = 1; this.set.burst.v = 0.35; h.w.stance = 1; h.pos.set(0, TOP, 2.3); h.hands(a.gunNode ? arms : 'ArmsIdle', 0); this.light('nominee', 0); return h; }
  crown(id, o) { const t = this.makeTrophy(id, HELD); reflect(t); this.view.pf = 1.5; this.shotName = 'winner'; if (this.reduced) { const h = this.still('ArmsIdle'); h.a.gunNode && (h.a.gunNode.visible = false); this.rig.rotation.y = 0; this.view.phi = 0; h.take(t); h.hands('TrophyLift', 0); h.lift.t = 4.2; h.arms.TrophyLift.act.time = 4.2; this._camTo({ p: [-0.5, 0.8, 6.2], t: [0, 1.95, 2.35], fov: 38 }, 0); return null; } return (this.tl = crowning(this, this.hero, { trophy: t, ...o })); }
  async squad(list) { const want = this._soloWant = {}; const G = await Promise.all(list.map((x) => this.agent(x.id))); if (want !== this._soloWant) return null; this.leave(); this.rig.rotation.y = 0; this.view.phi = 0; this.team = G.map((g, i) => { const a = this._actor(g, i, list[i]); this.rigIn.add(a.root); return a; }); return this.team; }
  champions(id, o) { const t = this.makeTrophy(id, HELD); reflect(t); this.view.pf = 1.35; this.shotName = 'team'; if (this.reduced) return this.pose(t), null; return (this.tl = champions(this, this.team, { trophy: t, ...o })); }
  pose(t) { const P = formation(this.team.length); this.drop.v = 1; this.team.forEach((a, i) => { const h = new Hero(this, a); a.root.visible = true; h.w.stance = 1; h.pos.set(P[i][0], TOP, P[i][1]); if (i) h.hands('ArmPort', 0); else { h.sling(); h.take(t); h.hands('TrophyLift', 0, { once: true, from: 3.4 }); h.lift.t = 4.2; } }); } // team already in place, for the last picture
  leave() { this._soloWant = null; this.tl?.kill(); this.tl = null; gsap.killTweensOf([this.rig.rotation, this.drop, this.flash]); this.flash.v = 0; this.dropCup(); this.set.shut(); this.set.rays.position.set(0, TOP + 1.9, 0.6); this.chamber.g.visible = false; this.free(this.hero); this.hero = null; this.team.forEach((a) => this.free(a)); this.team = []; this.crowd(0); if (this.view.phi) { const f = this.view; this._turn(f.p, f.phi); this._turn(f.t, f.phi); f.phi = 0; } this.rig.rotation.y = 0; }
  crowd(v) { gsap.to(this.set.crowdMat.uniforms.up, { value: v, duration: v ? 0.4 : 1.5, overwrite: true }); }

  // ---------- team flags behind the table
  flags(list) { // { logo, tag }
    this.flagSet?.forEach((f) => { f.g.removeFromParent(); freeCloth(f.g); f.tex.dispose(); }); const n = list.length; this.flagSet = list.map((x, i) => { const tex = flagTexture(x.logo, x.tag, this.low ? 0.5 : 1), g = makeFlag(tex, { w: 1.52, h: 1.01, pole: 5.75, r: 0.03, gold: this.gold, low: this.low, phase: i * 1.9 }), u = i - (n - 1) / 2, X = u * FLAG.gap; g.position.set(X - 0.7, TOP, FLAG.z + Math.abs(u) * 0.12); reflect(g); this.arena.add(g); const cone = this.table._cone(0); cone.o.position.set(X, 11.8, FLAG.z + 0.5); return { g, tex, x: X, mat: g.userData.cloth.material, cone, data: x }; });
  }
  flagLight(v, d = 0.6, only = null) { this.flagSet?.forEach((f, i) => { const on = only == null || only === i || (only.has && only.has(i)); gsap.to(f.mat, { emissiveIntensity: on ? v : 0.03, duration: d, overwrite: true }); const beam = on && only != null; f.cone.o.visible = true; gsap.to(f.cone.k, { value: beam ? 0.62 : 0, duration: d, overwrite: true, onComplete: () => { f.cone.o.visible = beam; } }); }); }
  giant(i) { // the winner's flag, dropped from the roof. null takes it away
    if (this.big) { this.big.removeFromParent(); freeCloth(this.big); this.big = null; } this.bigOf = i; if (i == null || !this.flagSet?.[i]) return; const b = this.big = makeBanner(this.flagSet[i].tex, { w: 8.7, h: 5.8, gold: this.gold, low: this.low, drop: this.drop }); b.position.set(0, 9.9, -5.4); reflect(b); this.arena.add(b);
  }

  // ---------- solid gold titles
  title(lines, { y = 3.0, z = -3.9, x = 0, w = 4.2, h = 0.5, gap = 1.22, delay = 0, face = false } = {}) {
    this.untitle(); if (!lines) return; const g = this.words = new THREE.Group(), L = lines.map((t, i) => { const m = (Array.isArray(h) ? h[i] : i ? h * 0.56 : h), k = Math.min(1, w / (this.letters.width(t) * m / this.letters.cap)); return this.letters.line(t, m * k); }); let Y = 0; [...L].reverse().forEach((q) => { q.position.y = Y; Y += q.userData.h * gap; g.add(q); }); g.position.set(x, y, z); g.userData.face = face; reflect(g); this.arena.add(g);
    const M = L.flatMap((q) => q.children); if (this.reduced) return; M.forEach((m, i) => { const s = m.scale.x; gsap.fromTo(m.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: s, y: s, z: s, duration: 0.7, delay: delay + i * 0.035, ease: 'back.out(1.4)' }); gsap.fromTo(m.rotation, { y: -2.6, x: 0.7 }, { y: 0, x: 0, duration: 1.0, delay: delay + i * 0.035, ease: 'power3.out' }); gsap.fromTo(m.position, { z: 1.3, y: -0.5 }, { z: 0, y: 0, duration: 0.9, delay: delay + i * 0.035, ease: 'power3.out' }); });
  }
  titleMain(delay = 0) { this.title(['MSR AWARDS', '2026'], { y: 2.95, z: 0.9, w: this.portrait ? 4.2 : 7.4, h: this.portrait ? [0.95, 0.72] : [1.05, 0.62], gap: 1.16, delay, face: true }); }
  // jump to the end of whatever is playing
  finish() { const t = this.tl; if (!t) return false; const end = t.labels.card ?? t.duration(); if (t.time() >= end) return false; t.seek(end, false); [this.hero, ...this.team].forEach((a) => { const h = a?.hero; if (!h) return; for (const k in h.arms) { const x = h.arms[k]; if (x.act.loop === THREE.LoopOnce) x.act.time = x.act.getClip().duration; } if (h.lift) h.lift.t = 4.2; }); return true; }
  untitle() { if (!this.words) return; this.words.traverse((m) => gsap.killTweensOf([m.scale, m.rotation, m.position])); this.words.removeFromParent(); this.words = null; }

  // ---------- camera
  _turn(v, phi) { const x = v.x - MARK.x, z = v.z - MARK.z, c = Math.cos(phi), s = Math.sin(phi); v.x = MARK.x + x * c + z * s; v.z = MARK.z - x * s + z * c; return v; }
  _camTo(s, d, ease = 'power3.inOut') { const v = this.view, P = this.portrait; gsap.killTweensOf([v, v.p, v.t]); v.pf = s.pf || 1.5; const sx = P ? 0 : s.sx || 0, sy = P ? s.sy ?? 0 : 0; if (!d) { v.p.set(...s.p); v.t.set(...s.t); Object.assign(v, { fov: s.fov, sx, sy }); return; } gsap.to(v.p, { x: s.p[0], y: s.p[1], z: s.p[2], duration: d, ease }); gsap.to(v.t, { x: s.t[0], y: s.t[1], z: s.t[2], duration: d, ease }); gsap.to(v, { fov: s.fov, sx, sy, duration: d, ease }); }
  shot(name, d = 2.2, ease) { this.shotName = name; this.last = null; this._camTo(SHOTS[name], this.reduced ? 0 : d, ease); }
  // a trophy on the table: dist metres away, side leans the view
  near(id, { d = 3, from = null, off = 0.5, dist = 3.4, up = 2.35, fov = 34, sx = 0, sy = 0.1, ease = 'power2.inOut' } = {}) { const q = this.table.pos(id), P = this.portrait, D = P ? dist + 1.3 : dist, s = { p: [q.x + off, up - 0.35, q.z + D], t: [q.x, up, q.z], fov, sx, sy, pf: 1.5 }; if (from) { const f = this.table.pos(from); this._camTo({ ...s, p: [f.x - off, up - 0.5, f.z + D - 0.4], t: [f.x, up - 0.25, f.z] }, 0); } this.shotName = 'near'; this._camTo(s, this.reduced ? 0 : d, ease); }
  flagShot(i, d = 1.8) { const f = this.flagSet[i]; this.shotName = 'flag'; this._camTo({ p: [f.x * 0.8 + 0.4, 3.0, -0.9], t: [f.x, 5.1, FLAG.z], fov: 34, sx: 0.19, sy: 0.16, pf: 1.35 }, this.reduced ? 0 : d, 'power2.inOut'); }
  tour(k, cut) { const s = TOUR[k % TOUR.length]; this.shotName = 'tour'; const v = this.view; gsap.killTweensOf([v, v.p, v.t]); if (cut || this.reduced) { this._camTo({ ...s, pf: 1.45 }, 0); return; } this._camTo({ ...s, pf: 1.45 }, 9, 'sine.inOut'); }

  // ---------- light
  look(id, d = 1.2) { const L = LOOKS[id] || LOOKS.player, to = (c, h, k = 1) => { const q = new THREE.Color(h).multiplyScalar(k); gsap.to(c, { r: q.r, g: q.g, b: q.b, duration: d, overwrite: 'auto' }); }, u = this.set.crowdMat.uniforms; this.cur = L; this.led.mode.value = L.m; to(this.led.a.value, L.a); to(this.led.w.value, L.w); to(u.c.value, L.a); to(u.w.value, L.w); to(this.accent.value, L.a); to(this.L.fill.color, L.w, 1.7); to(this.L.key.color, L.k); to(this.L.rimL.color, L.a); this.beams.forEach((b) => to(b.material.uniforms.c.value, L.a)); to(this.scene.fog.color, L.w, 0.045); to(this.scene.background, L.w, 0.03); return L; }
  light(name, d = 1.2) {
    //          key  fill rim  table env  edge beams(sweep k focus spread) flags crowd led  key target      angle haze
    const C = { opening: [1.4, 1.3, 1.6, 1.4, 0.8, 1.0, [0.9, 0.15, 0, 4.6], 0.2, 0.9, 1, [0, 1.0, 1.4], 0.46, 0.4], clock: [1.2, 1.2, 1.4, 1.5, 0.8, 1.0, [0.55, 0.13, 0, 5], 0.2, 0.9, 1, [0, 1.2, 0.6], 0.5, 0.5], award: [0, 0.25, 0.3, 0.32, 0.42, 0.25, [0.3, 0.05, 0.2, 5], 0.07, 0.3, 0.6, [0, 1.8, -3.3], 0.2, 0.3], lineup: [1.7, 1.6, 1.7, 0.85, 0.72, 0.6, [0.5, 0.11, 0, 4.6], 0.16, 0.45, 0.85, [0, 0.9, 0.4], 0.62, 0.4], nominee: [1.15, 0.9, 1.35, 0.22, 0.42, 0.22, [0.25, 0.08, 0.3, 4], 0.05, 0.25, 0.7, [0, 1.3, 2.2], 0.2, 0.7], suspense: [0, 0.35, 1.1, 0.14, 0.16, 0.3, [2.4, 0.2, 0.1, 5], 0.03, 0.2, 0.5, [0, 1.2, 1], 0.5, 0.8], flags: [0, 0.2, 0.3, 0.12, 0.24, 0.2, [0.4, 0.04, 0, 5], 0.03, 0.25, 0.55, [0, 1.2, 1], 0.4, 0.5], dark: [0, 0, 0, 0, 0.012, 0.03, [0.2, 0, 0, 4], 0.0, 0.05, 0, [0, 1.2, 1], 0.4, 0.2], table: [0, 0.4, 0.5, 1.15, 0.62, 0.35, [0.4, 0.06, 0, 5], 0.08, 0.35, 0.7, [0, 1.8, -3.3], 0.4, 0.3], finale: [1.35, 1.2, 1.7, 1.3, 0.85, 1.1, [1.0, 0.2, 0, 5.4], 0.34, 0.9, 1, [0, 1.0, 1.0], 0.55, 0.6] }[name];
    const L = this.L, go = (o, v) => gsap.to(o, { ...v, duration: d, overwrite: 'auto' }), [k, f, r, t, e, g, b, fl, cr, led, aim, ang, haze] = C; [[L.key, k], [L.fill, f], [L.rimL, r], [L.rimR, r], [L.table, t]].forEach(([l, m]) => { gsap.killTweensOf(l); gsap.to(l, { intensity: l.userData.base * m, duration: d }); }); go(L.key, { angle: ang }); go(L.key.target.position, { x: aim[0], y: aim[1], z: aim[2] }); gsap.killTweensOf([this.scene, this.beamMode]); go(this.scene, { environmentIntensity: e }); go(this.beamMode, { sweep: b[0], k: b[1], focus: b[2], spread: b[3] }); const c = new THREE.Color(0xe2a55a).multiplyScalar(g); go(this.edgeMat.color, { r: c.r, g: c.g, b: c.b }); go(this.set.crowdMat.uniforms.k, { value: cr }); go(this.set.phoneMat.uniforms.k, { value: cr }); go(this.set.haze, { v: haze }); this.flagLight(fl, d); this.led.power(led, d);
  }
  aimAt(id, d = 0.8) { const q = this.table.pos(id), L = this.L; gsap.killTweensOf([L.key, L.key.target.position]); gsap.to(L.key, { intensity: L.key.userData.base * 1.5, angle: 0.085, duration: d }); gsap.to(L.key.target.position, { x: q.x, y: q.y + 0.5, z: q.z, duration: d }); this.table.beams(0, d * 0.6); this.table.beam(this.table.by[id].i, 0.6, d); }
  confetti(on) { this.confT = on && !this.reduced ? 0 : -1; this.conf.visible = this.confT >= 0; }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h; this.portrait = w / h < 0.9; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(this.dpr); this.composer.setSize(w, h); } this.camera.aspect = w / h;
  }

  render() { this.timer.update(); const raw = this.timer.getDelta(); this.tick(Math.min(raw, 0.05), this.timer.getElapsed()); this._pace(raw); this.draw(); }
  draw() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
  _pace(raw) { // steps quality down when the machine cannot hold the frame rate
    const t = this.timer.getElapsed(); this._ft = (this._ft ?? 16) * 0.97 + raw * 30; if (this.obs || t < 6 || document.hidden || this._ft < 23 || t - (this._q || 0) < 4) return; this._q = t; this.level = (this.level || 0) + 1; if (this.level === 1 && this.mirror) { this.mirror.visible = false; return; } if (this.level === 2 && !this.low) { this.renderer.shadowMap.autoUpdate = false; this.L.key.castShadow = false; return; } if (this.dpr > 0.7) { this.dpr = Math.max(0.7, this.dpr * 0.82); this.resize(); }
  }
  tick(dt, t) {
    const v = this.view, cam = this.camera, dr = this.reduced ? 0 : 1, P = this._p ||= new THREE.Vector3(), T = this._t ||= new THREE.Vector3(), near = v.p.distanceTo(v.t) < 6 ? 0.45 : 1; P.set(v.p.x + Math.sin(t * 0.16) * 0.22 * dr * near, v.p.y + Math.sin(t * 0.21) * 0.06 * dr, v.p.z); T.copy(v.t); if (v.phi) { this._turn(P, v.phi); this._turn(T, v.phi); } cam.position.copy(P);
    cam.fov = this.portrait ? Math.min(68, 2 * Math.atan(Math.tan(v.fov * Math.PI / 360) * v.pf) * 180 / Math.PI) : cam.aspect < 1.5 ? v.fov * 1.12 : v.fov; cam.lookAt(T); cam.setViewOffset(this.w, this.h, -v.sx * this.w, v.sy * this.h, this.w, this.h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (!this.reduced) wind.value += dt; this.led.time.value = this.reduced ? 3 : t; this.set.truss.rotation.y = t * 0.03 * dr; this.set.update(this.reduced ? 0 : dt, this.reduced ? 2 : t); this.chamber.update(dt); this.table.update(dt, t);
    if (this.clock?.g.visible) this.clock.g.rotation.y = Math.atan2(cam.position.x - this.clock.g.position.x, cam.position.z - this.clock.g.position.z); if (this.words?.userData.face) this.words.rotation.y = Math.atan2(cam.position.x, cam.position.z - this.words.position.z) * 0.8;
    const hd = this.reduced ? 0.001 : dt; this.hero?.hero?.update(hd); if (this.hero?.hero?.cup) this.hero.hero.follow(); this.team.forEach((a) => { a.hero?.update(hd); if (a.hero?.cup) a.hero.follow(); });
    this._f = (this._f || 0) + 1; this.actors.forEach((a, i) => { if (!a.root.visible || (this.low && (this._f + i) % 4)) return; a.idle.setEffectiveWeight(1); a.walk.setEffectiveWeight(0); a.mixer.update(this.reduced ? 0 : dt * (this.low ? 4 : 1)); });
    const m = this.beamMode; this.beams.forEach((b) => { const u = b.userData, s = m.sweep * dr, a = u.t + Math.sin(t * 0.35 * (0.6 + s) + u.ph) * 0.9, R = m.spread * (1 - m.focus); u.aim.set(Math.sin(a) * R, TOP, Math.cos(a) * R * 0.8 + 1.4 * m.focus); b.lookAt(u.aim); b.material.uniforms.k.value = m.k; b.visible = m.k > 0.003; });
    if (this.confT >= 0) { this.confT += dt; const o = this._o ||= new THREE.Object3D(); this.conf.userData.d.forEach((c, i) => { const q = this.confT - c.o * 0.6, y = 8 - q * c.s * 1.25; o.position.set(c.x + Math.sin(q * 1.3 + c.r) * 0.35, y, c.z); o.rotation.set(q * 2.1 + c.r, q * 1.4, c.r); o.scale.setScalar(q > 0 && y > TOP ? 1 : 0); o.updateMatrix(); this.conf.setMatrixAt(i, o.matrix); }); this.conf.instanceMatrix.needsUpdate = true; if (this.confT > 14) this.confetti(false); }
  }
}
export { TROPHY };
