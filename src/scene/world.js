// 女巫鎮的廣場：每棟房子都戴著歪歪的巫婆帽屋頂，中央是冒著綠光的大釜。
import * as THREE from 'three';
import { Kit, G, toon, canvasTexture, glow, glowTexture } from './kit.js';
import { makeRng } from '../engine.js';

const rng = makeRng(1692);
const rnd = (a, b) => a + rng() * (b - a);
const pick = (a) => a[Math.floor(rng() * a.length)];

export const MOODS = {
  dusk: { top: 0x27286b, mid: 0x8a4f9e, low: 0xff9d6b, fog: 0x7b5490, hemi: [0xd9c8ff, 0x7a5a78, 1.55], sun: [0xffd0a0, 1.7], stars: 0.45, fire: 14 },
  night: { top: 0x070a2a, mid: 0x1d2a66, low: 0x3a4f9a, fog: 0x1c2658, hemi: [0x8fa4ff, 0x2a2a60, 0.95], sun: [0x9db8ff, 1.25], stars: 1, fire: 20 },
};

function pumpkin(k, x, z, s, ry = 0, lit = null) {
  const c = Math.cos(ry), n = Math.sin(ry);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.add(G.ball(8), i % 2 ? 0xf08128 : 0xff9a3c, [x + Math.sin(a) * 0.17 * s, 0.24 * s, z + Math.cos(a) * 0.17 * s], [0.22 * s, 0.27 * s, 0.22 * s]); }
  k.add(G.cyl(0.6, 1, 6), 0x5b8a3c, [x + 0.02 * s, 0.55 * s, z], [0.05 * s, 0.18 * s, 0.05 * s], [0.2, 0, -0.25]);
  if (lit) {
    const put = (px, py, sx, sy, rz = 0) => lit.add(G.cone(3), 0xffe27a, [x + (px * c + 0.385 * n) * s, py * s, z + (-px * n + 0.385 * c) * s], [sx * s, sy * s, 0.03 * s], [0, ry, rz]);
    put(-0.11, 0.33, 0.065, 0.1); put(0.11, 0.33, 0.065, 0.1);
    lit.add(G.ball(8), 0xffe27a, [x + 0.375 * n * s, 0.17 * s, z + 0.375 * c * s], [0.13 * s, 0.035 * s, 0.04 * s], [0, ry, 0]);
  }
}

function house(k, lit, x, z, ry, s, wall, roof, tall) {
  const local = (kit) => ({ add: (g, c, p, sc, r = [0, 0, 0]) => {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)));
    const e = new THREE.Euler().setFromQuaternion(q);
    kit.add(g, c, [x + (p[0] * cs + p[2] * sn) * s, p[1] * s, z + (-p[0] * sn + p[2] * cs) * s], (typeof sc === 'number' ? [sc, sc, sc] : sc).map((v) => v * s), [e.x, e.y, e.z]);
  } });
  const a = local(k), b = local(lit);
  const H = tall ? 3.3 : 2.1;
  const wood = 0x5b3b3a;
  a.add(G.cyl(1.06, 0.92, 10), wall, [0, H / 2, 0], [1.25, H, 1.25]);
  a.add(G.cyl(1, 1, 10), 0x8f8798, [0, 0.14, 0], [1.3, 0.32, 1.3]);
  if (tall) a.add(G.cyl(1, 1, 10), wood, [0, 1.85, 0], [1.31, 0.13, 1.31]);
  a.add(G.cyl(0.98, 1, 20), roof, [0, H, 0], [1.95, 0.13, 1.95]);
  a.add(G.hat(14, 0.62), roof, [0, H + 0.03, 0], [1.52, 2.9, 1.52]);
  a.add(G.cyl(0.96, 1, 18), 0xffb52e, [0, H + 0.2, 0], [1.48, 0.26, 1.48]);
  // 煙囪、門、窗
  a.add(G.box(), 0x8f8798, [-0.95, H + 0.95, -0.2], [0.34, 1.25, 0.34]);
  a.add(G.box(), 0x6f6880, [-0.95, H + 1.6, -0.2], [0.46, 0.16, 0.46]);
  a.add(G.box(), wood, [0, 0.72, 1.19], [0.74, 1.2, 0.16]);
  a.add(G.cyl(1, 1, 16), wood, [0, 1.28, 1.19], [0.37, 0.16, 0.37], [Math.PI / 2, 0, 0]);
  a.add(G.box(), 0xa9643c, [0, 0.72, 1.24], [0.56, 1.1, 0.14]);
  a.add(G.cyl(1, 1, 16), 0xa9643c, [0, 1.25, 1.24], [0.28, 0.14, 0.28], [Math.PI / 2, 0, 0]);
  a.add(G.ball(6), 0xffcb45, [0.17, 0.7, 1.33], 0.05);
  for (const [px, pz, r] of [[-0.86, 0.94, -0.74], [0.86, 0.94, 0.74]]) {
    a.add(G.cyl(1, 1, 14), wood, [px, 1.25, pz], [0.36, 0.14, 0.36], [Math.PI / 2, 0, r]);
    b.add(G.cyl(1, 1, 14), 0xffd873, [px * 1.03, 1.25, pz * 1.03], [0.28, 0.14, 0.28], [Math.PI / 2, 0, r]);
  }
  if (tall) {
    a.add(G.cyl(1, 1, 16), wood, [0, 2.55, 1.26], [0.42, 0.14, 0.42], [Math.PI / 2, 0, 0]);
    b.add(G.cyl(1, 1, 16), 0xffe9a8, [0, 2.55, 1.31], [0.34, 0.14, 0.34], [Math.PI / 2, 0, 0]);
  }
}

function cobbles() {
  return canvasTexture(1024, 1024, (x, w) => {
    x.fillStyle = '#4c4468'; x.fillRect(0, 0, w, w);
    x.translate(w / 2, w / 2);
    const cols = ['#8d83a8', '#9a90b4', '#7f7699', '#a59abb', '#887c9f', '#94859f'];
    const stone = (r0, r1, a0, a1) => {
      const g = 4 / r1, m = 3.5;
      x.beginPath(); x.arc(0, 0, r1 - m, a0 + g, a1 - g); x.arc(0, 0, r0 + m, a1 - g, a0 + g, true); x.closePath();
      x.fillStyle = pick(cols); x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = x.fillStyle; x.fill(); x.stroke();
      x.beginPath(); x.arc(0, 0, r1 - m - 1, a0 + g * 1.6, a1 - g * 1.6); x.strokeStyle = 'rgba(255,255,255,.17)'; x.lineWidth = 4; x.stroke();
    };
    for (let r = 60, i = 0; r < 500; r += 37, i++) {
      const n = Math.round((r * 6.28) / 58);
      const o = rnd(0, 1);
      for (let j = 0; j < n; j++) stone(r, r + 37, ((j + o) / n) * 6.283, ((j + 1 + o) / n) * 6.283);
    }
    // 魔法陣：廣場中央的星星
    x.strokeStyle = 'rgba(255,214,120,.55)'; x.lineWidth = 7;
    for (const r of [188, 206]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    x.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * 2 * 6.2832 / 5; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 188, Math.sin(a) * 188); }
    x.stroke();
  });
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.k = 0; // 0 黃昏，1 深夜
    this.target = 0;
    scene.fog = new THREE.Fog(MOODS.dusk.fog, 20, 58);

    // 天空
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 a,b,c; varying float h;
        void main(){ float t=h+.04; vec3 k = mix(c,b,smoothstep(-.02,.2,t)); k = mix(k,a,smoothstep(.16,.62,t)); gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
        }`,
    }));
    scene.add(this.sky);

    // 星星
    const n = 420, sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), e = rnd(0.08, 1.2); sp.set([Math.cos(a) * Math.cos(e) * 74, Math.sin(e) * 74, Math.sin(a) * Math.cos(e) * 74], i * 3); }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: glowTexture(), size: 1.5, transparent: true, depthWrite: false, fog: false, color: 0xfff2cf, blending: THREE.AdditiveBlending }));
    scene.add(this.stars);

    // 大月亮，有一張睡著的臉
    this.moon = new THREE.Group();
    const face = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthTest: false, depthWrite: false, map: canvasTexture(512, 512, (x) => {
      x.fillStyle = '#fff0b0'; x.fillRect(0, 0, 512, 512);
      for (const [a, b, r] of [[150, 130, 46], [380, 170, 30], [330, 400, 52], [120, 350, 28], [420, 320, 18], [250, 70, 20]]) { x.fillStyle = '#f7d98a'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.fillStyle = '#efcb74'; x.beginPath(); x.arc(a + r * 0.12, b + r * 0.12, r * 0.75, 0, 7); x.fill(); }
      x.strokeStyle = '#b98a4a'; x.lineWidth = 11; x.lineCap = 'round';
      for (const s of [-1, 1]) { x.beginPath(); x.arc(256 + s * 72, 236, 30, 0.35, 2.8); x.stroke(); }
      x.beginPath(); x.arc(256, 290, 26, 0.5, 2.64); x.stroke();
    }) }));
    const halo = glow(0xffe3a0, 34, 0.55);
    halo.material.depthTest = false;
    halo.renderOrder = -2;
    face.renderOrder = -1;
    this.sky.renderOrder = -4;
    this.stars.renderOrder = -3;
    this.moon.add(halo, face);
    this.moon.position.set(9, 21, -54);
    this.moon.lookAt(0, 6, 10);
    scene.add(this.moon);

    // 飛過月亮的女巫剪影
    const w = new Kit(), dark = 0x120c26;
    w.add(G.cyl(1, 1, 6), dark, [0, 0, 0], [0.09, 4.4, 0.09], [0, 0, Math.PI / 2]);
    w.add(G.cone(8), dark, [-2.6, 0, 0], [0.42, 1.3, 0.42], [0, 0, -Math.PI / 2]);
    w.add(G.ball(10), dark, [0.1, 0.6, 0], [0.42, 0.75, 0.4], [0, 0, -0.35]);
    w.add(G.ball(10), dark, [0.5, 1.4, 0], 0.4);
    w.add(G.cyl(1, 1, 14), dark, [0.42, 1.68, 0], [0.8, 0.07, 0.8], [0, 0, 0.25]);
    w.add(G.hat(8, 0.8), dark, [0.38, 1.68, 0], [0.42, 1.2, 0.42], [0, Math.PI, 0.3]);
    w.add(G.cone(6), dark, [-0.75, 0.75, 0], [0.55, 1.7, 0.1], [0, 0, 1.25]);
    w.add(G.ball(8), dark, [-1.5, 0.42, 0], [0.28, 0.32, 0.2]);
    this.witch = w.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    this.witch.visible = false;
    scene.add(this.witch);

    // 地面
    const grass = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshToonMaterial({ color: 0x4f7a5e }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.03;
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(8.6, 56), new THREE.MeshLambertMaterial({ map: cobbles() }));
    plaza.rotation.x = -Math.PI / 2;
    scene.add(grass, plaza);

    const k = new Kit(), lit = new Kit();
    // 廣場邊緣的石頭
    for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283; k.add(G.box(0.25), pick([0x8f8798, 0x7d748c, 0xa198ab]), [Math.sin(a) * 8.7, 0.08, Math.cos(a) * 8.7], [rnd(0.8, 1.15), rnd(0.28, 0.45), 0.5], [0, a, rnd(-0.06, 0.06)]); }
    // 房子排成弧形圍住廣場，前方留給鏡頭
    const walls = [0xffe9c4, 0xf3d3c0, 0xd6e4ef, 0xe9d6ee, 0xf6e0a6, 0xcfe6cc];
    const roofs = [0x6a35ad, 0x2f6f8f, 0xb0443f, 0x3f7a4a, 0x4a3f9c, 0xb8602c];
    const spots = [[-2.35, 15, 1.35, 0], [-1.85, 13, 1.25, 1], [-1.35, 14.6, 1.4, 0], [-0.95, 12.6, 1.2, 0], [-0.52, 14.4, 1.35, 1], [0.12, 16.6, 1.5, 0], [0.62, 13.2, 1.25, 0], [1.05, 14.6, 1.4, 1], [1.5, 12.9, 1.2, 0], [1.98, 14.6, 1.35, 1], [2.45, 15.4, 1.3, 0]];
    spots.forEach(([a, r, s, t], i) => house(k, lit, Math.sin(a) * r, -Math.cos(a) * r, -a + rnd(-0.12, 0.12), s, walls[i % 6], roofs[(i * 5 + 2) % 6], t));
    // 鐘塔
    k.add(G.cyl(0.8, 1, 8), 0xb7a9c9, [-5.4, 3.7, -20], [1.7, 7.4, 1.7]);
    k.add(G.box(), 0xd9cde6, [-5.4, 7.9, -20], [2.9, 2.5, 2.9]);
    k.add(G.cyl(0.98, 1, 20), 0x4a3f9c, [-5.4, 9.2, -20], [2.5, 0.16, 2.5]);
    k.add(G.hat(14, 0.55), 0x4a3f9c, [-5.4, 9.2, -20], [1.9, 4.4, 1.9]);
    lit.add(G.cyl(1, 1, 22), 0xfff0b8, [-5.4, 7.9, -18.52], [0.95, 0.08, 0.95], [Math.PI / 2, 0, 0]);
    k.add(G.box(), 0x2a1b3d, [-5.4, 8.18, -18.45], [0.1, 0.62, 0.06]);
    k.add(G.box(), 0x2a1b3d, [-5.18, 7.9, -18.45], [0.5, 0.1, 0.06]);
    // 樹林與遠山
    for (let i = 0; i < 46; i++) {
      const a = rnd(-2.6, 2.6), r = rnd(19, 32), s = rnd(1.1, 2.1), c = pick([0x2f6a5c, 0x3a7d62, 0x27566a, 0x4a4f8f]);
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      k.add(G.cyl(0.8, 1, 6), 0x5b3b3a, [x, 0.4 * s, z], [0.2 * s, 0.9 * s, 0.2 * s]);
      for (let j = 0; j < 3; j++) k.add(G.cone(8), c, [x, (1.2 + j * 0.8) * s, z], [(1.05 - j * 0.26) * s, 1.3 * s, (1.05 - j * 0.26) * s], [0, rnd(0, 3), 0]);
    }
    for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.6; k.add(G.ball(12), i % 2 ? 0x3b3f7a : 0x4a4488, [Math.sin(a) * 46, -2, -Math.cos(a) * 46], [rnd(9, 14), rnd(7, 12), 6], [0, -a, 0]); }
    // 路燈、南瓜、柵欄、蘑菇
    this.halos = [];
    for (const a of [-2.25, -1.45, -0.72, 0.36, 0.86, 1.6, 2.3]) {
      const x = Math.sin(a) * 9.6, z = -Math.cos(a) * 9.6;
      k.add(G.cyl(0.7, 1, 8), 0x3b3357, [x, 1.4, z], [0.1, 2.8, 0.1]);
      k.add(G.cyl(0.5, 1, 8), 0x3b3357, [x, 0.12, z], [0.26, 0.26, 0.26]);
      lit.add(G.ball(10), 0xffd873, [x, 3.0, z], [0.23, 0.27, 0.23]);
      k.add(G.hat(8, 0.5), 0x3b3357, [x, 3.2, z], [0.34, 0.6, 0.34]);
      k.add(G.cyl(1, 1, 12), 0x3b3357, [x, 3.2, z], [0.46, 0.05, 0.46]);
      const g = glow(0xffb861, 3.6, 0.6); g.position.set(x, 3.0, z); scene.add(g); this.halos.push(g);
    }
    for (const [a, r, s] of [[-2.05, 9.6, 1.2], [-1.95, 10.1, 0.8], [-1.12, 9.9, 1.3], [-0.98, 9.5, 0.8], [-0.2, 9.6, 1.5], [-0.07, 9.8, 1], [0.1, 9.5, 0.75], [1.2, 9.7, 1.3], [1.32, 10, 0.85], [2.0, 9.6, 1.4], [2.12, 9.9, 0.8]]) pumpkin(k, Math.sin(a) * r, -Math.cos(a) * r, s, -a + rnd(-0.2, 0.2), lit);
    for (let i = 0; i < 16; i++) { const a = rnd(-2.4, 2.4), r = rnd(10.4, 11.6), x = Math.sin(a) * r, z = -Math.cos(a) * r, s = rnd(0.6, 1.1); k.add(G.cyl(0.8, 1, 8), 0xfff3e2, [x, 0.16 * s, z], [0.09 * s, 0.34 * s, 0.09 * s]); k.add(G.cap(0.5), pick([0xe2483d, 0x7a3fc0, 0x4fb0c9]), [x, 0.3 * s, z], [0.27 * s, 0.24 * s, 0.27 * s]); }
    this.town = k.build(toon({ rim: 0.18 }), 0.035);
    this.litMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    scene.add(this.town, lit.build(this.litMat));

    // 中央大釜
    const c = new Kit();
    c.add(G.lathe([[0.001, 0.26], [0.5, 0.28], [0.86, 0.5], [0.95, 0.82], [0.84, 1.12], [0.74, 1.2], [0.86, 1.28], [0.88, 1.36], [0.76, 1.38], [0.7, 1.24], [0.001, 1.22]], 24), 0x3b3357);
    for (const a of [0.5, 2.6, 4.7]) c.add(G.ball(8), 0x3b3357, [Math.sin(a) * 0.55, 0.2, Math.cos(a) * 0.55], [0.13, 0.22, 0.13]);
    for (const s of [-1, 1]) c.add(G.ring(0.2), 0xffb52e, [s * 0.98, 0.95, 0], 0.17, [0, Math.PI / 2, 0]);
    for (let i = 0; i < 6; i++) c.add(G.cyl(1, 1, 7), i % 2 ? 0x6b4636 : 0x7d5340, [Math.sin(i * 1.047) * 0.55, 0.1, Math.cos(i * 1.047) * 0.55], [0.1, 0.95, 0.1], [Math.PI / 2, i * 1.047, 0]);
    scene.add(c.build(toon({ rim: 0.5 }), 0.03));
    this.brew = new THREE.Mesh(new THREE.CircleGeometry(0.74, 24), new THREE.MeshBasicMaterial({ color: 0x9dff7a }));
    this.brew.rotation.x = -Math.PI / 2;
    this.brew.position.y = 1.3;
    this.brewGlow = glow(0x8dff70, 4.4, 0.55);
    this.brewGlow.position.y = 1.7;
    this.fireGlow = glow(0xff8a3c, 3.4, 0.7);
    this.fireGlow.position.y = 0.3;
    scene.add(this.brew, this.brewGlow, this.fireGlow);
    this.bubbles = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(G.ball(8), this.brew.material); m.userData.o = i / 7; scene.add(m); return m; });
    this.blobGeo = new THREE.CircleGeometry(1, 24);

    // 螢火蟲
    const fn = 60, fp = new Float32Array(fn * 3), fs = new Float32Array(fn);
    for (let i = 0; i < fn; i++) { const a = rnd(0, 6.28), r = rnd(3, 13); fp.set([Math.cos(a) * r, rnd(0.6, 4.5), Math.sin(a) * r], i * 3); fs[i] = rnd(0, 6.28); }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    fg.setAttribute('o', new THREE.BufferAttribute(fs, 1));
    this.fly = new THREE.Points(fg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, px: { value: 1 }, map: { value: glowTexture() } },
      vertexShader: 'attribute float o; uniform float t,px; varying float a; void main(){ vec3 p=position+vec3(sin(t*.5+o)*.8,sin(t*.7+o*2.)*.4,cos(t*.4+o*3.)*.8); a=.35+.65*pow(.5+.5*sin(t*1.8+o*5.),2.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=px*170./-m.z; }',
      fragmentShader: 'uniform sampler2D map; varying float a; void main(){ gl_FragColor=vec4(1.,.93,.5,texture2D(map,gl_PointCoord).a*a); }',
    }));
    scene.add(this.fly);

    this.hemi = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.position.set(5, 9, 6);
    this.fire = new THREE.PointLight(0xffa050, 14, 12, 1.6);
    this.fire.position.set(0, 1.7, 0);
    scene.add(this.hemi, this.sun, this.fire);
    this.apply();
  }

  apply() {
    const a = MOODS.dusk, b = MOODS.night, k = this.k;
    const mix = (o, x, y) => o.set(x).lerp(tmp.set(y), k);
    const u = this.sky.material.uniforms;
    mix(u.a.value, a.top, b.top); mix(u.b.value, a.mid, b.mid); mix(u.c.value, a.low, b.low);
    mix(this.scene.fog.color, a.fog, b.fog);
    mix(this.hemi.color, a.hemi[0], b.hemi[0]); mix(this.hemi.groundColor, a.hemi[1], b.hemi[1]);
    this.hemi.intensity = a.hemi[2] + (b.hemi[2] - a.hemi[2]) * k;
    mix(this.sun.color, a.sun[0], b.sun[0]);
    this.sun.intensity = a.sun[1] + (b.sun[1] - a.sun[1]) * k;
    this.stars.material.opacity = a.stars + (b.stars - a.stars) * k;
    this.fireBase = a.fire + (b.fire - a.fire) * k;
    this.moon.position.y = 19 + k * 3;
  }
  fly_by() { this.witchT = 0; this.witch.visible = true; }

  update(dt) {
    this.time += dt;
    const t = this.time;
    if (Math.abs(this.k - this.target) > 0.001) { this.k += (this.target - this.k) * Math.min(1, dt * 2.6); this.apply(); }
    const fl = 0.85 + Math.sin(t * 9) * 0.07 + Math.sin(t * 23) * 0.06;
    this.fire.intensity = this.fireBase * fl;
    this.fireGlow.material.opacity = 0.65 * fl;
    this.brewGlow.material.opacity = 0.42 + Math.sin(t * 2) * 0.09;
    this.fly.material.uniforms.t.value = t;
    for (const b of this.bubbles) { const q = (t * 0.45 + b.userData.o) % 1, a = b.userData.o * 40; b.position.set(Math.sin(a) * 0.42, 1.28 + q * 1.1, Math.cos(a) * 0.42); b.scale.setScalar(0.11 * Math.sin(q * Math.PI)); }
    if (this.witch.visible) {
      this.witchT += dt / 3.2;
      const q = this.witchT;
      if (q > 1) this.witch.visible = false;
      this.witch.position.set(-26 + q * 62, 17 + Math.sin(q * 5) * 2.2 + q * 5, -46);
      this.witch.rotation.z = Math.cos(q * 5) * 0.16;
      this.witch.scale.setScalar(1.5);
    }
  }
}
const tmp = new THREE.Color();
