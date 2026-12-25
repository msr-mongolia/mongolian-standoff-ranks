// Flat figures made from pictures supplied under licence. Each picture is 1000 x 1120, feet 14 px above the bottom, 1010 px to 1.84 m.
// The pictures are not part of this repository: a page that has them sets cutouts in config.js.
import * as THREE from 'three';

const M = 1.84 / 1010, W = 1000 * M, H = 1120 * M;
export class Cutouts {
  constructor(base) { this.base = base; this.loader = new THREE.TextureLoader(); this.tex = {}; this.geo = new THREE.PlaneGeometry(W, H, 1, 24).translate(0, H / 2 - 14 * M, 0); }
  load(id) { return (this.tex[id] ||= Promise.all(['front', 'back'].map((s) => this.loader.loadAsync(this.base + 'cutouts/' + id + '-' + s + '.webp').then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }))).then((t) => (this.tex[id].maps = t))); }
  make(id, { low, phase }) {
    const root = new THREE.Group(), u = { uShow: { value: 1 }, uT: { value: 0 } }, mats = [], maps = this.tex[id].maps;
    maps.forEach((map, k) => {
      const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.12, color: 0xd9c09a, metalness: 0, roughness: 0.66, envMapIntensity: 0.5, transparent: true, alphaTest: 0.35 });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u); s.vertexShader = 'uniform float uT; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vH = position.y; float br = sin(uT * 1.5); transformed.x += sin(uT * .55) * .006 * vH; transformed.y += br * .0035 * smoothstep(.85, 1.35, vH); transformed.x *= 1. + br * .004 * smoothstep(.8, 1.2, vH) * (1. - smoothstep(1.45, 1.6, vH));');
        s.fragmentShader = 'uniform float uShow; varying float vH;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nfloat cutLine = uShow * 2.25 - .12 + .03 * sin(vMapUv.x * 60.) + .02 * sin(vMapUv.x * 143.); if (vH > cutLine) discard;')
          .replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.9, 1.15, .45) * smoothstep(.09, 0., cutLine - vH) * step(uShow, .999);\n#include <opaque_fragment>');
      }; m.customProgramCacheKey = () => 'cutout';
      const o = new THREE.Mesh(this.geo, m); o.position.z = k ? -0.004 : 0.004; o.rotation.y = k ? Math.PI : 0; o.castShadow = !low; mats.push(m); root.add(o);
    });
    root.userData.flat = { show: 1, tick(t) { u.uT.value = t + phase; u.uShow.value = this.show; root.children.slice(0, 2).forEach((o) => { o.visible = this.show > 0.01; }); }, free() { mats.forEach((m) => m.dispose()); } };
    return root;
  }
}
