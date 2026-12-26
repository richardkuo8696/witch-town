// 造型工具箱：把很多小零件合成一個網格，整座小鎮只需要很少的繪製次數，手機也能順。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const INK = 0x2a1b3d;

const ramp = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 178, 178, 178, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

// 三階明暗加一圈輪廓光，動漫賽璐璐的感覺
export function toon({ rim = 0.35, ...opt } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...opt });
  m.onBeforeCompile = (s) => {
    s.uniforms.rim = { value: rim };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float rim;')
      .replace('#include <opaque_fragment>', `
        float fr = 1.0 - saturate(dot(normalize(vViewPosition), normal));
        outgoingLight += diffuseColor.rgb * vec3(0.75, 0.85, 1.2) * rim * smoothstep(0.62, 0.7, fr) * smoothstep(-0.2, 0.6, normal.y);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toon-rim';
  return m;
}
const outlines = {};
export function outline(w) {
  return (outlines[w] ||= (() => {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); };
    m.customProgramCacheKey = () => `ink${w}`;
    return m;
  })());
}

const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) { const g = make(); cache.set(key, g.index ? g.toNonIndexed() : g); } return cache.get(key); };
const lite = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('lite');
const seg = (n) => (lite && n > 6 ? Math.max(6, Math.round(n * 0.62)) : n);
export const G = {
  ball: (n = 14) => ((n = seg(n)), 0) || memo(`b${n}`, () => new THREE.SphereGeometry(1, n, Math.round(n * 0.7))),
  cap: (t = 0.5, n = 18) => ((n = seg(n)), 0) || memo(`c${t},${n}`, () => new THREE.SphereGeometry(1, n, lite ? 5 : 8, 0, Math.PI * 2, 0, Math.PI * t)),
  cyl: (a = 1, b = 1, n = 14) => ((n = seg(n)), 0) || memo(`y${a},${b},${n}`, () => new THREE.CylinderGeometry(a, b, 1, n)),
  cone: (n = 14) => memo(`k${n}`, () => new THREE.ConeGeometry(1, 1, n, 1)),
  box: (r = 0.12) => memo(`x${r}`, () => (lite ? new THREE.BoxGeometry(1, 1, 1) : new RoundedBoxGeometry(1, 1, 1, 1, r))),
  ring: (t = 0.2, arc = 1) => memo(`r${t},${arc}`, () => new THREE.TorusGeometry(1, t, lite ? 4 : 6, Math.max(6, Math.round((lite ? 14 : 20) * Math.max(0.5, arc))), Math.PI * 2 * arc)),
  lathe: (pts, n = 18) => memo(`l${n}${pts}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n)),
  // 歪歪的巫婆帽尖頂，整座小鎮屋頂的共同造型
  hat: (n = 12, bend = 0.5) => memo(`h${n},${bend}`, () => {
    const g = new THREE.ConeGeometry(1, 1, n, 9, false);
    g.translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = 1 - 0.38 * Math.sin(Math.min(1, y) * Math.PI);
      p.setX(i, p.getX(i) * k + bend * Math.max(0, y - 0.42) ** 1.7);
      p.setZ(i, p.getZ(i) * k);
      p.setY(i, y - 0.35 * bend * Math.max(0, y - 0.72));
    }
    g.computeVertexNormals();
    return g;
  }),
};

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
// 上色：單色，或由下到上的漸層 [下, 上]，衣服和頭髮看起來才有層次
function paint(g, color) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  const lo = new THREE.Color(Array.isArray(color) ? color[0] : color), hi = Array.isArray(color) ? new THREE.Color(color[1]) : lo;
  let y0 = 0, h = 1;
  if (hi !== lo) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; h = g.boundingBox.max.y - y0 || 1; }
  for (let i = 0; i < p.count; i++) { C.copy(lo).lerp(hi, hi === lo ? 0 : (p.getY(i) - y0) / h); a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
    const g = geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && color === null)) g.deleteAttribute(k);
    E.set(...r);
    S.set(...(typeof s === 'number' ? [s, s, s] : s));
    g.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(E), S));
    if (color !== null) paint(g, color);
    this.parts.push(g);
    return this;
  }
  build(mat, ink = 0) {
    if (!this.parts.length) return new THREE.Group();
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    const mesh = new THREE.Mesh(g, mat);
    if (!ink) return mesh;
    const grp = new THREE.Group();
    const line = new THREE.Mesh(g, outline(ink));
    grp.add(mesh, line);
    return grp;
  }
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const glowTexture = () => (cache.get('glow') || (() => {
  const t = canvasTexture(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,.45)');
    g.addColorStop(0.6, 'rgba(255,255,255,.1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });
  cache.set('glow', t);
  return t;
})());
export function glow(color, size, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size);
  return s;
}
