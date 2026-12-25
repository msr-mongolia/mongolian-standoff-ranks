// The arena: geometry, light, characters, trophies and camera. Knows nothing about awards data or the network.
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
import { wind, flagTexture, makeFlag, freeCloth } from './cloth.js';
import { Cutouts } from './cutouts.js';
import { ArenaSet } from './set.js';
import { prepare, entrance, Hero } from './hero.js';

const GOLD = 0xe2ae62, TOP = 0.45, FRONT = new THREE.Vector3(0, TOP, 2.3);
const V = (a) => new THREE.Vector3(...a);

// Camera positions. shift moves the subject off centre so the lettering has room (x on wide screens, y on tall ones).
const SHOTS = {
  opening: { p: [0, 1.55, 13.4], t: [0, 2.35, 0], fov: 37, sx: 0, sy: 0.17 },
  award: { p: [1.5, 1.75, 6.2], t: [0, 1.72, 0], fov: 32, sx: 0.2, sy: 0.17 },
  lineup: { p: [0, 1.75, 9.3], t: [0, 1.35, -0.6], fov: 34, sx: 0, sy: 0.06 },
  nominee: { p: [0.62, 1.05, 6.25], t: [0, 1.42, 2.3], fov: 32, sx: 0.2, sy: 0.17 },
  nomineeB: { p: [-0.7, 0.98, 6.2], t: [0, 1.42, 2.3], fov: 32, sx: 0.2, sy: 0.17 },
  bearer: { p: [0.5, 1.5, 8.1], t: [0.2, 1.85, 2.3], fov: 30, sx: 0.17, sy: 0.12 },
  suspense: { p: [0, 1.0, 9.8], t: [0, 1.75, 0], fov: 30, sx: 0, sy: 0.08 },
  winner: { p: [0.7, 0.8, 7.4], t: [0.05, 1.62, 1.6], fov: 32, sx: 0.19, sy: 0.17 },
  team: { p: [0.5, 1.0, 9.6], t: [0, 1.6, 1.0], fov: 33, sx: 0.21, sy: 0.17 },
};

export class Stage {
  constructor(canvas, { low = false, obs = false, reduced = false } = {}) {
    Object.assign(this, { canvas, low, obs, reduced });
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: low, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, low ? 1.5 : obs ? 1 : 1.75);
    r.setPixelRatio(this.dpr);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = !low;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060504);
    this.scene.fog = new THREE.Fog(0x060504, 14, 38);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    this.view = { p: V(SHOTS.opening.p), t: V(SHOTS.opening.t), fov: 38, sx: 0, sy: 0 };
    this.timer = new THREE.Timer();
    this.actors = []; this.drift = 1; this.mix = 0;
    this.arena = new THREE.Group(); this.hall = new THREE.Group(); this.hall.visible = false;
    this.scene.add(this.arena, this.hall);
    this._environment(); this._arena(); this._lights(); this._confetti(); this.set = new ArenaSet(this); this.set.look('opening', 0);
    if (!low) this._post();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  async load(base, onProgress = () => {}) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.loader = loader; this.base = base; this.agents = {};
    const parts = [0], get = (f, i) => loader.loadAsync(base + f, (e) => { if (e.total) { parts[i] = e.loaded / e.total; onProgress(parts[0]); } });
    const [tro, motion, guns] = await Promise.all([get('trophies.glb', 0), fetch(base + 'motion.json').then((x) => x.json()), loader.loadAsync(base + (this.low ? 'guns-lite.glb' : 'guns.glb'))]);
    this.gunFit = motion.gun; this.hip = motion.hip; delete motion.gun; delete motion.hip; this.guns = guns.scene; guns.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = !this.low; const m = o.material; m.envMapIntensity = 1; if (m.name === 'gold') m.color.set(0xffd08a); if (m.name === 'satin') m.color.set(0xd99a48); });
    this.clips = Object.fromEntries(Object.entries(motion).map(([n, m]) => [n, new THREE.AnimationClip(n, m.d, m.t.map(([bone, , t, v]) => new THREE.QuaternionKeyframeTrack(bone.replace(/ /g, '_') + '.quaternion', t, v)))]));
    for (const n of ['Cross', 'Hips']) this.clips[n].tracks = this.clips[n].tracks.map((t) => (/_(Head|Neck)\./.test(t.name) && this.clips.Idle2.tracks.find((x) => x.name === t.name)) || t); // eyes on the audience
    // F leaves the left arm free for a flag, H the right arm for a gun, G both
    const side = (n, k) => /^Bip01_[LR]_(Clavicle|UpperArm|Forearm|Hand|Finger)/.test(n) && (k === 'G' || n[6] === (k === 'F' ? 'L' : 'R')), part = (n, f) => { const c = this.clips[n].clone(); c.tracks = c.tracks.filter((t) => f(t.name)); return c; };
    for (const n of ['Idle1', 'Idle2', 'Walk', 'Cheer1', 'Cheer2', 'Cheer3']) for (const k of 'FGH') this.clips[n + k] = part(n, (t) => !side(t, k)); this.clips.HoldArm = part('Hold', (t) => side(t, 'F'));
    prepare(this);
    tro.scene.traverse((o) => { if (o.isMesh) { o.material.envMapIntensity = o.material.name === 'black' ? 0.9 : 1.15; o.castShadow = !this.low; } });
    this.trophyParts = {};
    for (const c of tro.scene.children) this.trophyParts[c.name] = c;
    this.trophy = this._makeTrophy(null); this.trophy.position.set(0, TOP + 0.2, 0); this.arena.add(this.trophy);
    onProgress(1);
  }

  // ---------- set building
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

  _arena() {
    const a = this.arena, M = (o) => new THREE.MeshStandardMaterial(o);
    const stone = M({ color: 0x0c0a09, metalness: 0.55, roughness: 0.34 }), dark = M({ color: 0x0a0807, metalness: 0.4, roughness: 0.6 });
    const gold = this.gold = M({ color: GOLD, metalness: 1, roughness: 0.28 });
    const glow = this.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.74, 0.3) }), edgeMat = this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xe2a55a });
    const cyl = (r, h, y, m, seg = 96, rb = r) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, rb, h, seg), m); c.position.y = y; c.receiveShadow = !this.low; a.add(c); return c; };
    const ring = (R, t, y, m, parent = a) => { const c = new THREE.Mesh(new THREE.TorusGeometry(R, t, 8, 160), m); c.rotation.x = Math.PI / 2; c.position.y = y; parent.add(c); return c; };
    cyl(60, 0.1, -1.55, dark, 48);
    cyl(9.2, 0.9, -0.95, dark, 96, 9.5); ring(9.2, 0.018, -0.5, glow);
    cyl(7.6, 0.5, -0.25, stone, 128, 7.7); ring(7.6, 0.022, 0.0, gold);
    cyl(5.6, 0.45, TOP - 0.225, stone, 128, 5.66); ring(5.6, 0.03, TOP, gold); ring(5.72, 0.014, 0.03, glow);
    [4.6, 4.52].forEach((R) => ring(R, 0.008, TOP + 0.002, gold));
    const dais = cyl(1.45, 0.2, TOP + 0.1, stone, 96); dais.castShadow = !this.low; this.dais = new THREE.Group(); a.add(this.dais); this.dais.add(dais, ring(1.45, 0.022, TOP + 0.2, gold), ring(1.5, 0.01, TOP + 0.02, glow));
    // radial inlays
    const inlay = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.006, 1.5), gold, 36), o = new THREE.Object3D();
    for (let i = 0; i < 36; i++) { const t = (i / 36) * Math.PI * 2; o.position.set(Math.sin(t) * 3.6, TOP + 0.002, Math.cos(t) * 3.6); o.rotation.y = t; o.updateMatrix(); inlay.setMatrixAt(i, o.matrix); }
    a.add(inlay);
    if (!this.low) {
      const f = this.mirror = new Reflector(new THREE.CircleGeometry(5.55, 96), { textureWidth: 1024, textureHeight: 1024, clipBias: 0.002, color: 0xffffff });
      f.material.transparent = true; f.material.blending = THREE.AdditiveBlending; f.material.depthWrite = false;
      f.material.fragmentShader = `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv;
        void main(){ vec2 u=vUv.xy/vUv.w; vec3 c=vec3(0.); for(int i=-2;i<=2;i++) c+=texture2D(tDiffuse,u+vec2(float(i)*.0011,float(i)*.0006)).rgb; gl_FragColor=vec4(min(c/5.,vec3(1.6))*.30,1.); }`;
      f.rotation.x = -Math.PI / 2; f.position.y = TOP + 0.004; a.add(f);
    }
    // backdrop: tall blades, tallest at the centre, a lit gold edge on each
    const N = 26, blade = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stone, N), edge = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), edgeMat, N);
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N * 2 - 1, t = u * 1.5, c = Math.abs(u), h = 5.2 + 6.2 * Math.pow(1 - c, 1.5), R = 11.2;
      const side = Math.sign(u);
      o.position.set(Math.sin(t) * R, h / 2 - 1, -Math.cos(t) * R + 1.5); o.rotation.set(0, -t + side * 0.5, 0); o.scale.set(0.95, h, 0.16); o.updateMatrix(); blade.setMatrixAt(i, o.matrix);
      o.translateX(-side * 0.49); o.translateZ(0.09); o.scale.set(0.02, h * 0.985, 0.012); o.updateMatrix(); edge.setMatrixAt(i, o.matrix);
    }
    a.add(blade, edge);
    // curved LED wall behind the stage
    const cv = this.wallCanvas = document.createElement('canvas'); cv.width = this.low ? 1024 : 2048; cv.height = cv.width / 4;
    this.wallTex = new THREE.CanvasTexture(cv); this.wallTex.colorSpace = THREE.SRGBColorSpace; this.wallTex.anisotropy = 4;
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.6, 3.5, 64, 1, true, Math.PI - 0.82, 1.64), new THREE.MeshBasicMaterial({ map: this.wallTex, side: THREE.BackSide, transparent: true, opacity: 0.8 }));
    this.wallTex.wrapS = THREE.RepeatWrapping; this.wallTex.repeat.x = -1;
    this.wall.position.set(0, 4.5, 1.0); a.add(this.wall);
    // lighting ring
    const truss = this.truss = new THREE.Group(); truss.position.y = 8.2; a.add(truss);
    ring(5.4, 0.06, 0, stone, truss); ring(5.1, 0.04, 0.25, stone, truss); ring(5.4, 0.012, -0.07, glow, truss);
    // audience in silhouette
    const n = this.low ? 170 : 620, body = new THREE.CapsuleGeometry(0.23, 0.55, 3, 8), head = new THREE.SphereGeometry(0.125, 10, 8);
    const cm = M({ color: 0x090706, roughness: 0.9, metalness: 0 }), B = new THREE.InstancedMesh(body, cm, n), H = new THREE.InstancedMesh(head, cm, n);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(rnd() * 9), R = 10.6 + row * 0.95, t = (rnd() * 2 - 1) * 1.25, s = 0.92 + rnd() * 0.16;
      if (Math.abs(Math.sin(t) * R) < 1.6 && R < 15) { o.scale.setScalar(0); } else o.scale.setScalar(s);
      o.position.set(Math.sin(t) * R, -1.0 + row * 0.07, Math.cos(t) * R); o.rotation.set(0, t, 0); o.updateMatrix(); B.setMatrixAt(i, o.matrix);
      o.position.y += 0.66 * s; o.updateMatrix(); H.setMatrixAt(i, o.matrix);
    }
    this.crowd = new THREE.Group(); this.crowd.add(B, H); a.add(this.crowd);
  }

  _lights() {
    const a = this.arena, spot = (c, i, p, t, ang, pen, sh) => { const l = new THREE.SpotLight(c, i, 0, ang, pen, 1.6); l.position.set(...p); l.target.position.set(...t); a.add(l, l.target); l.userData.base = i; if (sh && !this.low) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 4; } return l; };
    this.L = {
      key: spot(0xffe2b4, 260, [3.6, 7.4, 8.5], [0, 1.2, 0.8], 0.3, 0.7, true),
      fill: spot(0xffc98a, 70, [-6, 4, 7.5], [0, 1.2, 0.5], 0.42, 1),
      rimL: spot(0xffb867, 220, [-5, 6.2, -5], [0, 1.2, 1], 0.42, 0.8),
      rimR: spot(0xffe9cf, 220, [5, 6.2, -5], [0, 1.2, 1], 0.42, 0.8),
    };
    // visible beams from the ring
    const mat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0.2 }, c: { value: new THREE.Color(1, 0.76, 0.42) } },
      vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float k;uniform vec3 c;varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.6);gl_FragColor=vec4(c*k*e*pow(max(h,0.),2.2),1.);}' });
    this.beams = [];
    const g = new THREE.CylinderGeometry(0.07, 0.95, 11, 28, 1, true); g.translate(0, -5.5, 0); g.rotateX(-Math.PI / 2); // points down -Z after lookAt
    const count = this.low ? 6 : 10;
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2 + 0.3, b = new THREE.Mesh(g, mat());
      b.position.set(Math.sin(t) * 5.4, 8.15, Math.cos(t) * 5.4); b.userData = { t, aim: new THREE.Vector3(), ph: i * 1.7 }; b.renderOrder = 5;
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
  _makeTrophy(id) {
    const g = new THREE.Group(); g.add(this.trophyParts.base.clone());
    g.scale.setScalar(0.42); g.userData.emblem = null; if (id) this._emblem(g, id); return g;
  }
  _emblem(g, id) {
    if (g.userData.emblem) g.remove(g.userData.emblem);
    const e = this.trophyParts['emblem-' + id]; g.userData.emblem = e ? e.clone() : null; if (e) g.add(g.userData.emblem);
  }
  setTrophy(id) { this._emblem(this.trophy, id); }

  // ---------- characters
  agent(id) { // fetched once, on first use
    return (this.agents[id] ||= this.loader.loadAsync(this.base + (this.low ? 'agents-lite/' : 'agents/') + id + '.glb').then((g) => {
      g.scene.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = o.receiveShadow = !this.low; const m = o.material, face = m.name === 'head'; m.metalness = 1; m.roughness = { head: 0.38, helmet: 0.2, equipment: 0.24 }[m.name] ?? 0.46; m.color.set({ head: 0xf6c684, helmet: 0xffd694, equipment: 0xffd48e, opacity: 0xffd9a0 }[m.name] ?? 0xcf9a48); m.normalScale?.set(face ? 0.8 : 1.25, face ? 0.8 : 1.25); m.envMapIntensity = 1; if (m.map) m.map.anisotropy = 4; if (m.transparent) { m.depthWrite = false; o.castShadow = false; } }); return g.scene;
    }));
  }
  _actor(scene, i, { headset, pose, flag, gun }) {
    const root = new THREE.Group(), m = cloneSkinned(scene); root.add(m); const bone = (n) => m.getObjectByName(n), toe = () => { m.updateMatrixWorld(true); const v = new THREE.Vector3(); return Math.min(...['Bip01_L_Toe0', 'Bip01_R_Toe0'].map((n) => (bone(n) ? v.setFromMatrixPosition(bone(n).matrixWorld).y : 0))); };
    const rest = toe(), mixer = new THREE.AnimationMixer(m), both = gun && (flag || !/Rest/.test(gun.arm)), F = both ? 'G' : gun ? 'H' : flag ? 'F' : '', stand = flag || gun ? 'Idle' + (i % 2 + 1) : pose, idle = mixer.clipAction(this.clips[stand + F]).setLoop(/^Idle/.test(stand) ? THREE.LoopRepeat : THREE.LoopPingPong).play(), walk = mixer.clipAction(this.clips['Walk' + F]).play(); if (flag) mixer.clipAction(this.clips.HoldArm).setLoop(THREE.LoopPingPong).play();
    const hold = gun && mixer.clipAction(this.clips[gun.arm]).play(), raise = gun && mixer.clipAction(this.clips.ArmRaise).play(); raise?.setEffectiveWeight(0); walk.setEffectiveWeight(0); idle.time = (i * 0.73) % 2.5; mixer.update(0.01);
    const hip = bone('Bip01'); hip.position.x = hip.position.z = 0; hip.position.y += rest - toe(); if (headset) this._headset(m);
    this.arena.add(root); const a = { root, mixer, idle, walk, hold, raise, F: gun ? (flag ? 'G' : 'H') : F, w: 0, home: new THREE.Vector3() };
    if (gun) { const g = new THREE.Group(), [gp, gq] = this.gunFit, h = bone('Bip01_R_Hand'), k = new THREE.Vector3().setFromMatrixScale(h.matrixWorld); g.add(this.guns.getObjectByName(gun.kind).clone()); g.position.fromArray(gp); g.quaternion.fromArray(gq); g.scale.set(1 / k.x, 1 / k.y, 1 / k.z); h.add(g); a.gunNode = g; } a.hip = hip; a.model = m;
    if (flag) { a.flag = makeFlag(flag.tex, { ...flag, gold: this.gold, low: this.low, phase: i * 1.9 }); a.grip = ['Bip01_L_Hand', 'Bip01_L_Finger2', 'Bip01_L_Finger1'].map(bone).filter(Boolean); root.add(a.flag); }
    this._carry(a); return a;
  }
  _carry(a) { // the pole goes where the hand is and stays upright
    if (!a.flag || a.planted) return; const v = this._v ||= new THREE.Vector3(), s = this._w ||= new THREE.Vector3(); a.root.updateMatrixWorld(true);
    if (a.flag) { s.set(0, 0, 0); a.grip.forEach((b) => s.add(v.setFromMatrixPosition(b.matrixWorld))); a.root.worldToLocal(s.divideScalar(a.grip.length)); a.flag.position.set(s.x, 0.02, s.z); a.flag.rotation.z = -0.03 + Math.sin(wind.value * 0.9 + a.home.x) * 0.012; }
  }
  // two tall flags on the stage behind the winning team
  banners(tex) {
    this.bannerSet?.forEach((f) => { this.arena.remove(f); freeCloth(f); }); this.bannerSet = null; if (!tex) return;
    this.bannerSet = [[-2.6, -0.7], [1.5, -0.7]].map(([x, z], i) => { const f = makeFlag(tex, { w: 1.6, h: 1.07, pole: 3.72, r: 0.026, gold: this.gold, low: this.low, phase: i * 2.4 }); f.position.set(x, TOP, z); f.rotation.y = 0.06; this.arena.add(f); return f; });
  }
  // a flat figure: two official pictures back to back, revealed by a rising gold edge
  _flat(id, i, flag) {
    const root = this.cut.make(id, { low: this.low, phase: i * 1.7 }), none = { setEffectiveWeight() {} }; this.arena.add(root);
    const a = { root, flat: root.userData.flat, mixer: { update() {}, stopAllAction() {} }, idle: none, walk: none, F: '', w: 0, home: new THREE.Vector3() };
    if (flag) { a.flag = makeFlag(flag.tex, { ...flag, gold: this.gold, low: this.low, phase: i * 1.9 }); a.flag.position.set(0.4, 0.02, -0.12); root.add(a.flag); a.planted = true; } return a;
  }
  _appear(a, p, delay = 0, spin = true) {
    const f = a.flat; gsap.killTweensOf([f, a.root.position, a.root.rotation]); a.root.visible = true; if (this.reduced) { a.root.position.copy(p); a.root.rotation.y = 0; f.show = 1; return; }
    const gone = f.show > 0.01 && a.root.position.distanceTo(p) > 0.05, t = gsap.timeline({ delay }); if (gone) t.to(f, { show: 0, duration: 0.45, ease: 'power2.in' });
    t.call(() => { a.root.position.copy(p); a.root.rotation.y = spin ? Math.PI : 0; f.show = 0; }).to(f, { show: 1, duration: spin ? 0.9 : 0.8, ease: 'power2.out' }); if (spin) t.to(a.root.rotation, { y: Math.PI * 2, duration: 0.75, ease: 'power3.inOut' }, '-=0.35').set(a.root.rotation, { y: 0 });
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
  async cast(ids, { flat = false, headset = false, flags = null, poses = null, guns = null, key: tag = '' } = {}) {
    const key = ids.join() + (headset ? 'h' : '') + tag; if (this._castKey === key) { this.actors.forEach((a) => this._place(a, a.home)); return; }
    this._want = key; if (flat) this.cut ||= new Cutouts(this.base); const scenes = await Promise.all(ids.map((id) => (flat ? this.cut.load(id) : this.agent(id)))); if (this._want !== key) return;
    this.clearCast(); this._castKey = key;
    if (this.low && !flat) for (const id of Object.keys(this.agents)) if (!ids.includes(id)) { this.agents[id].then((g) => g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); ['map', 'normalMap'].forEach((k) => o.material[k]?.dispose()); o.material.dispose(); } })); delete this.agents[id]; }
    const count = ids.length, P = poses || ['Cross', 'Idle1', 'Hips', 'Idle2']; this.flagTex = flags && flags.map((f) => f && flagTexture(f.logo, f.tag)); scenes.forEach((g, i) => {
      const a = flat ? this._flat(ids[i], i, flags?.[i] && { tex: this.flagTex[i], ...flags[i].size }) : this._actor(g, i, { headset, pose: P[i % P.length], gun: guns?.[i % guns.length], flag: flags?.[i] && { tex: this.flagTex[i], ...flags[i].size } }), u = count > 1 ? i / (count - 1) * 2 - 1 : 0, many = count > 11, half = many ? 4.75 : Math.min(4.1, count * 0.5);
      const z = -1.35 - 0.9 * (1 - u * u) + (many ? (i % 2 ? 0.32 : -0.42) : 0); a.home.set(u * half * (many ? (9.3 - z) / 11 : 1), TOP + 0.16 + 0.3 * (1 - u * u) + (many && !(i % 2) ? 0.2 : 0), z); this._place(a, a.home); this.actors.push(a);
    });
  }
  _place(a, p) { gsap.killTweensOf([a.root.position, a.root.rotation, a]); a.root.position.copy(p); a.root.rotation.y = -p.x * 0.05; a.w = 0; a.c = 0; a.cheer?.stop(); a.root.visible = true; if (a.flat) { gsap.killTweensOf(a.flat); a.flat.show = 1; a.root.rotation.y = 0; } }
  clearCast() { this.banners(null); this.flagTex?.forEach((t) => t?.dispose()); this.flagTex = null; this.actors.forEach((a) => { if (a.flag) freeCloth(a.flag); gsap.killTweensOf([a.root.position, a.root.rotation, a]); a.mixer.stopAllAction(); if (a.flat) { gsap.killTweensOf(a.flat); a.flat.free(); } a.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.arena.remove(a.root); }); this.actors = []; this._castKey = null; }
  showCast(v) { this.actors.forEach((a) => { a.root.visible = v; }); }
  _walk(a, to, face) {
    if (a.flat) { if (a.root.position.distanceTo(to) > 0.02 || a.flat.show < 1) this._appear(a, to, 0, to === FRONT); return; }
    gsap.killTweensOf([a.root.position, a.root.rotation, a]);
    const p = a.root.position, d = p.distanceTo(to); if (d < 0.02) return; if (this.reduced) { this._place(a, to); return; }
    const T = Math.min(2.6, Math.max(1.1, d / 1.35)), dir = Math.atan2(to.x - p.x, to.z - p.z), n = (r) => a.root.rotation.y + Math.atan2(Math.sin(r - a.root.rotation.y), Math.cos(r - a.root.rotation.y));
    gsap.timeline().to(a, { w: 1, duration: 0.25 }, 0).to(a.root.rotation, { y: n(dir), duration: 0.35 }, 0).to(p, { x: to.x, y: to.y, z: to.z, duration: T, ease: 'sine.inOut' }, 0.05)
      .to(a.root.rotation, { y: () => face, duration: 0.45, ease: 'sine.inOut' }, T - 0.3).to(a, { w: 0, duration: 0.35 }, T - 0.25);
  }
  focus(i) { // the nominee walks to the mark, the one before walks back
    this.actors.forEach((a, k) => { if (k !== i) this._walk(a, a.home, -a.home.x * 0.05); });
    if (this.actors[i]) this._walk(this.actors[i], FRONT, 0.06);
  }
  _cheer(a, k, delay) { // once, then back to a calm stand
    if (a.flat) return;
    if (this.reduced) return; const c = a.mixer.clipAction(this.clips['Cheer' + (k % 3 + 1) + a.F]); a.cheer = c; a.c = 0;
    gsap.timeline({ delay }).call(() => { c.reset().setLoop(THREE.LoopOnce); c.clampWhenFinished = true; c.play(); }).to(a, { c: 1, duration: 0.4 }).to(a, { c: 0, duration: 0.6 }, c.getClip().duration - 0.7).call(() => c.stop());
  }
  winner(i, team) {
    if (team) { this.actors.forEach((a, k) => { const f = [[0, 0.35], [-0.82, 0.75], [0.82, 0.75], [-1.5, 1.35], [1.5, 1.35]][k]; if (f) { const p = new THREE.Vector3(f[0], TOP + (Math.hypot(f[0], f[1]) < 1.4 ? 0.2 : 0), f[1]); this._place(a, p); if (a.flat && !this.reduced) { a.flat.show = 0; a.root.position.y = -20; this._appear(a, p, 0.35 + k * 0.16); } } this._cheer(a, [1, 0, 2, 0, 1][k], 0.5 + k * 0.12); }); return; }
    this.actors.forEach((a, k) => { if (k === i) this._place(a, new THREE.Vector3(this.portrait ? 0.62 : 0.95, TOP, 2.0)); else a.root.visible = false; });
    const a = this.actors[i]; if (!a) return; const mark = a.root.position.clone(); if (a.flat) { if (!this.reduced) { a.flat.show = 0; a.root.position.y = -20; this._appear(a, mark, 0.9); } return; } a.root.rotation.y = -0.18;
    if (!this.reduced) { a.root.position.set(mark.x + 2.3, TOP, mark.z - 1.1); a.root.rotation.y = -1.1; this._walk(a, mark, -0.12); this._cheer(a, 0, 2.2); }
  }
  labelPoints() { const v = new THREE.Vector3(); return this.actors.map((a) => { v.copy(a.root.position); v.y += a.flag ? -0.16 : 1.96; v.project(this.camera); return [(v.x + 1) / 2, (1 - v.y) / 2, a.root.visible]; }); }

  // ---------- hall of fame
  buildHall(ids) {
    if (this.hallTrophies) return; const h = this.hall, M = (o) => new THREE.MeshStandardMaterial(o), floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), M({ color: 0x0b0908, metalness: 0.6, roughness: 0.32 })); floor.rotation.x = -Math.PI / 2; h.add(floor);
    this.hallTrophies = ids.map((id, i) => { const g = this._makeTrophy(id); g.position.set((i - (ids.length - 1) / 2) * 3.1, 0.62, 0); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.86, 0.62, 64), M({ color: 0x0d0b0a, metalness: 0.6, roughness: 0.3 })); p.position.set(g.position.x, 0.31, 0); const r = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.014, 8, 80), this.gold); r.rotation.x = Math.PI / 2; r.position.set(g.position.x, 0.62, 0); h.add(p, r, g); return g; });
    const n = ids.length * 4 + 6, b = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 9, 0.2), M({ color: 0x0c0a09, metalness: 0.5, roughness: 0.4 }), n), e = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 9, 0.014), this.glow, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.86; o.position.set(x, 4.5, -4.2 - (i % 2) * 0.5); o.updateMatrix(); b.setMatrixAt(i, o.matrix); o.position.x += 0.18; o.position.z += 0.11; o.scale.y = i % 4 === 1 ? 1 : 0.0001; o.updateMatrix(); e.setMatrixAt(i, o.matrix); o.scale.y = 1; }
    h.add(b, e);
    const l = this.hallLight = new THREE.SpotLight(0xffe2b4, 190, 0, 0.36, 0.8, 1.6); l.position.set(1.6, 7, 6); h.add(l, l.target); const k = this.hallRim = new THREE.SpotLight(0xffb867, 170, 0, 0.45, 0.9, 1.6); k.position.set(-3, 4, -3); h.add(k, k.target);
  }
  hallFocus(i, instant) {
    const x = this.hallTrophies[i].position.x, s = this.portrait ? { sx: 0, sy: 0.16 } : { sx: 0.17, sy: 0 }, d = instant || this.reduced ? 0 : 1.5;
    this._camTo({ p: [x + 0.9, 2.1, 6.4], t: [x, 1.72, 0], fov: 33, ...s }, d, 'power2.inOut');
    gsap.to([this.hallLight.position, this.hallLight.target.position, this.hallRim.position, this.hallRim.target.position], { x: (k) => x + [1.6, 0, -3, 0][k], duration: d, ease: 'power2.inOut' });
    this.hallLight.target.position.y = this.hallRim.target.position.y = 1.7;
  }
  // ---------- one nominee alone on stage
  platforms(on) { this.set.plinthsAt(on ? this.actors.map((a) => a.home) : null); }
  async solo(id, { gun = null, headset = false } = {}) {
    const want = this._soloWant = {}; const sc = await this.agent(id); if (want !== this._soloWant) return null; this.leave();
    const a = this.hero = this._actor(sc, 0, { headset, gun, pose: 'Idle1' }); this.showCast(false); return a;
  }
  enter(kind, o) { const a = this.hero; this.shotName = 'nominee'; gsap.killTweensOf(this.beamMode); this.confetti(false); this.set.rays.visible = false; if (this.reduced) { this.stand('ArmPort'); return null; } return (this.tl = entrance(this, a, kind, o)); }
  stand(arms, x = 0, z = 2.3, yaw = 0) { const a = this.hero, h = new Hero(this, a); this.set.mode('open'); this.set.door.open = 1; this.set.burst.v = 0.35; h.w.stance = 1; h.pos.set(x, TOP, z); h.yaw = yaw; h.hands(a.gunNode ? arms : 'ArmsIdle', 0); return h; }
  leave() { this._soloWant = null; this.banners(null); this.tl?.kill(); this.tl = null; const a = this.hero; this.hero = null; this.set.rays.visible = false; if (!a) return; for (const k in a.hero?.arms) gsap.killTweensOf(a.hero.arms[k]); a.mixer.stopAllAction(); a.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.arena.remove(a.root); }
  crown() { // light bursts through the open door, the champion lifts the gun
    const a = this.hero, x = this.portrait ? 0.5 : 0.8, h = this.stand('ArmReady', x, 2.0, -0.1), s = this.set; if (this.reduced) { s.rays.visible = true; s.rayMat.uniforms.v.value = 0.5; return; }
    s.haze.v = 1; s.rays.visible = true; s.rays.position.x = x * 0.6; const r = s.rayMat.uniforms.v, t = this.tl = gsap.timeline(); t.fromTo(s.burst, { v: 2.4 }, { v: 0.6, duration: 3.4, ease: 'power2.out' }, 0).fromTo(r, { value: 1.7 }, { value: 0.42, duration: 3.6, ease: 'power2.out' }, 0);
    if (a.gunNode) t.call(() => h.hands('GunRaise', 0.15, { once: true }), null, 0.75); else t.call(() => h.hands('ArmsCross', 0.7), null, 0.75);
  }
  setPlace(p) { this.arena.visible = p === 'arena'; this.hall.visible = p === 'hall'; this.place = p; }

  // ---------- camera and light cues
  shot(name, dur = 2.2, ease = 'power3.inOut') { this.shotName = name; const s = SHOTS[name]; this._camTo({ ...s, t: this.portrait && name === 'winner' ? [0.1, 1.72, 1.6] : s.t, p: this.portrait && name === 'winner' ? [0.3, 0.95, 7.0] : s.p, sx: this.portrait ? 0 : s.sx, sy: this.portrait ? s.sy : name === 'opening' ? 0.17 : name === 'lineup' ? -0.02 : 0 }, this.reduced ? 0 : dur, ease); }
  _camTo(s, d, ease) { const v = this.view; gsap.killTweensOf([v, v.p, v.t]); gsap.to(v.p, { x: s.p[0], y: s.p[1], z: s.p[2], duration: d, ease }); gsap.to(v.t, { x: s.t[0], y: s.t[1], z: s.t[2], duration: d, ease }); gsap.to(v, { fov: s.fov, sx: s.sx || 0, sy: s.sy || 0, duration: d, ease }); }
  cue(name, d = 1.2) {
    const L = this.L, b = this.beamMode, set = (k, f, r, rr) => { [[L.key, k], [L.fill, f], [L.rimL, r], [L.rimR, rr ?? r]].forEach(([l, m]) => gsap.to(l, { intensity: l.userData.base * m, duration: d, overwrite: true })); }, bm = (o) => gsap.to(b, { ...o, duration: d, overwrite: true });
    const c = new THREE.Color(0xe2a55a).multiplyScalar({ opening: 1, lineup: 0.6, winner: 0.45, suspense: 0.35, dark: 0.05 }[name] ?? 0.22); gsap.to(this.edgeMat.color, { r: c.r, g: c.g, b: c.b, duration: d, overwrite: true });
    const env = (v) => gsap.to(this.scene, { environmentIntensity: v, duration: d, overwrite: 'auto' }), aim = (x, y, z, a) => { gsap.to(L.key.target.position, { x, y, z, duration: d }); gsap.to(L.key, { angle: a, duration: d }); };
    if (name === 'opening') { set(0.8, 0.8, 1.2); bm({ sweep: 1, k: 0.17, focus: 0, spread: 4 }); env(0.7); aim(0, 1.3, 0, 0.32); }
    if (name === 'award') { set(1, 0.7, 1); bm({ sweep: 0.5, k: 0.13, focus: 0.3, spread: 3 }); env(0.8); aim(0, 1.4, 0, 0.26); }
    if (name === 'lineup') { set(1.1, 1.5, 1.4); bm({ sweep: 0.6, k: 0.12, focus: 0, spread: 3.6 }); env(0.75); aim(0, 1, -1, 0.5); }
    if (name === 'nominee') { set(1.2, 0.35, 1.2); bm({ sweep: 0.25, k: 0.1, focus: 0.5, spread: 3.4 }); env(0.42); aim(0, 1.2, 2.3, 0.15); }
    if (name === 'suspense') { set(0, 0, 0.75); bm({ sweep: 1.7, k: 0.12, focus: 0.1, spread: 3.2 }); env(0.12); }
    if (name === 'dark') { set(0, 0, 0.12); bm({ k: 0.0 }); env(0.05); }
    if (name === 'winner') { set(1.35, 0.8, 1.6); bm({ sweep: 0.3, k: 0.2, focus: 0.85, spread: 2.4 }); env(0.85); aim(0.4, 1.3, 1.4, 0.26); }
  }
  confetti(on) { this.confT = on && !this.reduced ? 0 : -1; this.conf.visible = this.confT >= 0; }
  trophyTo(x, y, z, scale = 0.42, d = 0) { gsap.killTweensOf([this.trophy.position, this.trophy.scale]); gsap.to(this.trophy.position, { x, y: TOP + y, z, duration: d, ease: 'power3.out' }); gsap.to(this.trophy.scale, { x: scale, y: scale, z: scale, duration: d }); this.trophy.visible = y > -3; }

  // LED wall. Draws lettering, or a team's logo in one gold tone, never a coloured photo.
  drawWall({ text = 'MSR AWARDS 2026', logo = null, high = false } = {}) {
    const c = this.wallCanvas, x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(10,8,6,.92)'; x.fillRect(0, 0, W, H);
    const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ffe7bd'); gr.addColorStop(1, '#a8743a'); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.strokeStyle = 'rgba(226,174,98,.55)'; x.lineWidth = W / 700; x.strokeRect(W * 0.012, H * 0.05, W * 0.976, H * 0.9);
    if (logo) { const s = H * 0.72, t = document.createElement('canvas'); t.width = t.height = 256; const q = t.getContext('2d'); try { const k = Math.min(256 / logo.naturalWidth, 256 / logo.naturalHeight), w = logo.naturalWidth * k, h = logo.naturalHeight * k; q.drawImage(logo, (256 - w) / 2, (256 - h) / 2, w, h); const d = q.getImageData(0, 0, 256, 256), p = d.data; const lum = (i) => (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, light = [0, 1020, 260100, 261120].reduce((n, i) => n + (p[i + 3] ? lum(i) : 0), 0) > 2.4; for (let i = 0; i < p.length; i += 4) { const l = light ? 1 - lum(i) : lum(i); p[i] = 20 + 235 * l; p[i + 1] = 12 + 190 * l; p[i + 2] = 6 + 120 * l; } q.putImageData(d, 0, 0); } catch { q.clearRect(0, 0, 256, 256); }
      x.globalAlpha = 0.85; x.drawImage(t, W / 2 - s / 2, H * 0.14, s, s); x.globalAlpha = 1; this.wallTex.needsUpdate = true; return; }
    x.fillStyle = gr; let f = H * (high ? 0.46 : 0.62); const ls = W / 260; x.letterSpacing = ls + 'px'; do { x.font = `${f}px "League Gothic", "Arial Narrow", sans-serif`; f *= 0.95; } while (x.measureText(text).width > W * (this.portrait ? 0.46 : 0.84)); x.fillText(text, W / 2, H * (high ? 0.47 : 0.54)); this.wallTex.needsUpdate = true;
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, was = this.portrait; this.w = w; this.h = h; this.portrait = w / h < 0.9;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(this.dpr); this.composer.setSize(w, h); }
    this.camera.aspect = w / h; if (was !== undefined && was !== this.portrait && this.shotName && this.place !== 'hall') this.shot(this.shotName, 0);
  }

  render() { this.timer.update(); this.tick(Math.min(this.timer.getDelta(), 0.05), this.timer.getElapsed()); this.draw(); }
  draw() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
  tick(dt, t) {
    const v = this.view, cam = this.camera;
    // quality steps down when the device cannot hold the frame rate
    this._ft = (this._ft ?? 16) * 0.97 + this.timer.getDelta() * 1000 * 0.03; if (!this.obs && t > 6 && this._ft > 30 && this.dpr > 0.8 && t - (this._q || 0) > 4) { this._q = t; this.dpr = Math.max(0.8, this.dpr * 0.8); if (this.mirror && this.dpr < 1.1) this.mirror.visible = false; this.resize(); }
    const dr = this.reduced ? 0 : 1; cam.position.set(v.p.x + Math.sin(t * 0.16) * 0.22 * dr, v.p.y + Math.sin(t * 0.21) * 0.06 * dr, v.p.z);
    const asp = cam.aspect; cam.fov = this.portrait ? Math.min(64, 2 * Math.atan(Math.tan(v.fov * Math.PI / 360) * (this.shotName === 'opening' || this.shotName === 'lineup' || this.shotName === 'suspense' || this.shotName === 'team' || this.shotName === 'winner' ? 1.75 : 1.5)) * 180 / Math.PI) : asp < 1.5 ? v.fov * 1.12 : v.fov;
    cam.lookAt(v.t); cam.setViewOffset(this.w, this.h, -v.sx * this.w, (this.portrait ? v.sy : v.sy) * this.h, this.w, this.h); cam.updateProjectionMatrix();
    if (!this.reduced) wind.value += dt; if (this.place !== 'hall') {
      if (this.trophy) this.trophy.rotation.y = this.reduced ? 0.3 : t * 0.45; this.truss.rotation.y = t * 0.03 * dr; this.set.update(this.reduced ? 0 : dt, this.reduced ? 2 : t); this.hero?.hero?.update(this.reduced ? 0.001 : dt);
      this.actors.forEach((a, i) => { if (!a.root.visible) return; if (a.flat) { a.flat.tick(this.reduced ? 0 : t); return; } const c = a.c || 0; a.idle.setEffectiveWeight((1 - a.w) * (1 - c)); a.walk.setEffectiveWeight(a.w * (1 - c)); a.cheer?.setEffectiveWeight(c); if (a.hold) { a.hold.setEffectiveWeight(1 - c); a.raise.setEffectiveWeight(c); } if (!this.low || a.w > 0 || a.root.position.z > 0 || (this._f = (this._f || 0) + 1) % 3 === 0) { a.mixer.update(this.reduced ? 0 : dt); this._carry(a); } });
      const m = this.beamMode; this.beams.forEach((b) => { const u = b.userData, s = m.sweep * dr, a = u.t + Math.sin(t * 0.35 * (0.6 + s) + u.ph) * 0.9, R = m.spread * (1 - m.focus); u.aim.set(Math.sin(a) * R, TOP, Math.cos(a) * R * 0.8 + m.fz * m.focus); b.lookAt(u.aim); b.material.uniforms.k.value = m.k; });
      if (this.confT >= 0) { this.confT += dt; const o = this._o ||= new THREE.Object3D(), life = 13; this.conf.userData.d.forEach((c, i) => { const q = this.confT - c.o * 0.6; const y = 8 - q * c.s * 1.25; o.position.set(c.x + Math.sin(q * 1.3 + c.r) * 0.35, y, c.z); o.rotation.set(q * 2.1 + c.r, q * 1.4, c.r); o.scale.setScalar(q > 0 && y > TOP ? 1 : 0); o.updateMatrix(); this.conf.setMatrixAt(i, o.matrix); }); this.conf.instanceMatrix.needsUpdate = true; if (this.confT > life) this.confetti(false); }
    } else this.hallTrophies.forEach((g, i) => { g.rotation.y = this.reduced ? 0.3 : t * 0.4 + i; });
  }
}
