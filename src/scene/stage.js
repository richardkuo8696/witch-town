// 舞台：把小鎮、角色、鏡頭與特效組在一起，並控制畫面更新速度讓裝置保持涼快。
import * as THREE from 'three';
import { World } from './world.js';
import { Folk, portraits } from './folk.js';
import { Kit, G, toon, glow, glowTexture } from './kit.js';
import { dataUrl } from '../icons.js';
import { FOLK } from '../cards.js';
import { touch, weak } from '../device.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = { out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * t, back: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 };
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !weak && (!touch || devicePixelRatio < 2.5), powerPreference: touch ? 'low-power' : 'default' });
    this.r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(38, 1, 0.1, 140);
    this.world = new World(this.scene);
    this.faces = portraits(this.r, FOLK.map((f) => f.id), weak ? 160 : touch ? 224 : 320);
    this.folk = [];
    this.seats = [];
    this.tweens = new Set();
    this.icons = {};
    this.pad = { top: 60, bottom: 160, left: 10, right: 10 };
    this.look = { pos: V(0, 9, 14), at: V(0, 1, 0) };
    this.home = { pos: V(0, 9, 14), at: V(0, 1, 0) };
    this.camPos = V(0, 14, 24);
    this.camAt = V(0, 3, 0);
    this.sway = { x: 0, y: 0, tx: 0, ty: 0 };
    this.shakeT = 0;
    this.onFrame = null;
    this.blob = new THREE.MeshBasicMaterial({ color: 0x1c1235, transparent: true, opacity: 0.38, depthWrite: false, map: null });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.98, 40), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.beam = glow(0xffe08a, 4, 0.5);
    this.beam.visible = false;
    this.scene.add(this.ring, this.beam);
    this.picks = [];
    this.makeCat();
    this.makePumpkins();

    // ── 省電：手機每秒 30 張、電腦 60 張；太慢就自動降低解析度 ──
    this.fps = weak ? 24 : touch ? 30 : 60;
    this.maxDpr = weak ? Math.min(devicePixelRatio, 1.1) : touch ? Math.min(devicePixelRatio, 1.75) : Math.min(devicePixelRatio, 2);
    this.dpr = this.maxDpr;
    if (weak) this.world.town.children[1].visible = false; // 背景不描邊，角色照樣有
    this.last = 0;
    this.cost = 0;
    this.slow = 0;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    document.addEventListener('visibilitychange', () => { this.last = 0; });
    const loop = (now) => { this.raf = requestAnimationFrame(loop); this.tick(now); };
    if (!window.__still) this.raf = requestAnimationFrame(loop);
    addEventListener('pointermove', (e) => { this.sway.tx = (e.clientX / innerWidth - 0.5) * (touch ? 0.3 : 0.6); this.sway.ty = (e.clientY / innerHeight - 0.5) * 0.3; }, { passive: true });
  }

  // 暫停 3D（例如全螢幕選單時）
  tick(now) {
    if (document.hidden) return;
    const idle = !this.tweens.size && now - (this.busyAt || 0) > 1500;
    const cap = this.paused ? 8 : idle ? Math.min(this.fps, touch ? 24 : 40) : this.fps;
    const gap = 1000 / cap;
    if (this.last && now - this.last < gap - 3) return;
    const raw = this.last ? now - this.last : gap;
    const dt = Math.min(0.1, raw / 1000);
    this.last = now;
    if (!this.paused) this.govern(raw, gap);
    this.step(dt);
  }
  govern(raw, gap) {
    if (raw > 400) return;
    this.cost += (raw / gap - this.cost) * 0.05;
    this.slow = this.cost > 1.35 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 45) {
      this.slow = 0;
      this.cost = 1;
      if (this.dpr > 0.8) { this.dpr = Math.max(0.75, this.dpr * 0.8); this.resize(); }
      else if (this.world.town.children[1].visible) this.world.town.children[1].visible = false; // 先省下背景描邊
      else this.fps = Math.max(24, this.fps - 12);
    }
  }
  step(dt) {
    this.world.update(dt);
    for (const f of this.folk) f.update(dt);
    if (this.turned) {
      const { f, to, back } = this.turned, r = f.root.rotation;
      r.y += ((back ? f.stand : to) - r.y) * Math.min(1, dt * 11);
      if (back && Math.abs(r.y - f.stand) < 0.01) this.turned = null;
    }
    for (const t of [...this.tweens]) {
      t.t += dt * 1000;
      const k = Math.min(1, t.t / t.ms);
      t.fn(k);
      if (k >= 1) { this.tweens.delete(t); t.done(); }
    }
    this.moveCat(dt);
    // 鏡頭：快速到位、柔和停下
    const s = 1 - Math.exp(-dt * (this.snap || 3.2));
    this.sway.x += (this.sway.tx - this.sway.x) * Math.min(1, dt * 3);
    this.sway.y += (this.sway.ty - this.sway.y) * Math.min(1, dt * 3);
    this.camPos.lerp(this.look.pos, s);
    this.camAt.lerp(this.look.at, s);
    this.cam.position.copy(this.camPos);
    this.cam.position.x += this.sway.x;
    this.cam.position.y -= this.sway.y;
    if (this.shakeT > 0 && !calm) { this.shakeT -= dt; const a = this.shakeT * 0.5; this.cam.position.x += (Math.random() - 0.5) * a; this.cam.position.y += (Math.random() - 0.5) * a; }
    this.cam.lookAt(this.camAt);
    if (this.ring.visible) { const p = 1 + Math.sin(this.world.time * 5) * 0.05; this.ring.scale.setScalar(p); }
    for (const p of this.picks) p.scale.setScalar(p.userData.s * (1 + Math.sin(this.world.time * 6) * 0.08));
    this.r.render(this.scene, this.cam);
    this.onFrame?.();
  }
  resize() {
    const el = this.canvas.parentElement;
    this.w = el.clientWidth || innerWidth;
    this.h = el.clientHeight || innerHeight;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(this.w, this.h, false);
    this.cam.aspect = this.w / this.h;
    this.cam.updateProjectionMatrix();
    this.world.fly.material.uniforms.px.value = this.dpr;
    this.arrange();
    this.last = 0;
  }
  setPad(p) {
    if (Object.keys(p).every((k) => Math.abs(p[k] - this.pad[k]) < 3)) return;
    this.pad = p;
    this.arrange();
  }
  poke() { this.busyAt = performance.now(); }
  tween(ms, fn) { this.poke(); return new Promise((done) => this.tweens.add({ t: 0, ms, fn, done })); }

  // ── 座位 ──
  setPlayers(ids, me) {
    const key = ids.join() + me;
    if (this.key === key) return;
    this.key = key;
    for (const f of this.folk) { this.scene.remove(f.root); f.dispose(); }
    this.me = me;
    this.folk = ids.map((id) => {
      const f = new Folk(id);
      const b = new THREE.Mesh(this.world.blobGeo, this.blob);
      b.rotation.x = -Math.PI / 2;
      b.position.y = 0.02;
      b.scale.setScalar(0.62);
      f.root.add(b);
      this.scene.add(f.root);
      return f;
    });
    this.catSeat = null;
    this.setPumpkins(ids.map(() => 0));
    this.arrange();
  }
  // 依螢幕比例把大家圍成橢圓：直立手機較窄長，橫式與電腦較寬
  arrange() {
    const n = this.folk.length;
    if (!this.key) return this.frameTitle();
    const W = Math.max(80, this.w - this.pad.left - this.pad.right), H = Math.max(80, this.h - this.pad.top - this.pad.bottom);
    const ar = W / H;
    const size = 3.3 + n * 0.24;
    const rx = Math.min(7.2, size * Math.min(1.35, Math.max(0.62, ar ** 0.42)));
    const rz = Math.min(6.6, size * Math.min(1.25, Math.max(0.82, ar ** -0.38)));
    this.seats = this.folk.map((f, i) => {
      const a = ((i - this.me + n) % n) / n * Math.PI * 2;
      // 自己在最前面；兩側稍微拉開，避免互相擋住
      const p = V(-Math.sin(a) * rx, 0, Math.cos(a) * rz);
      f.root.position.copy(p);
      f.root.rotation.y = Math.atan2(-p.x, -p.z) * 0.72;
      if (i === this.me) f.root.rotation.y = Math.PI * 0.82;
      f.stand = f.root.rotation.y;
      return p;
    });
    this.placePumpkins();
    // 找出能把所有人放進安全範圍的鏡頭距離
    const pitch = ar < 0.75 ? 0.72 : ar < 1.2 ? 0.6 : 0.46;
    const dir = V(0, Math.sin(pitch), Math.cos(pitch));
    const at = V(0, 0.9, 0);
    const c = this.cam;
    const pts = this.seats.flatMap((p, i) => [p.clone().setY(this.folk[i].tall + 0.75), p.clone().setY(0), p.clone().add(V(0.75, 1.4, 0)), p.clone().add(V(-0.75, 1.4, 0))]);
    let d = 9, off = V();
    for (let it = 0; it < 60; it++) {
      c.position.copy(at).addScaledVector(dir, d).add(off);
      c.lookAt(at.clone().add(off));
      c.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) {
        const q = p.clone().project(c);
        const x = (q.x + 1) / 2 * this.w, y = (1 - q.y) / 2 * this.h;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const cy = (y0 + y1) / 2 - (this.pad.top + H / 2), cx = (x0 + x1) / 2 - (this.pad.left + W / 2);
      const unit = 2 * d * Math.tan((c.fov * Math.PI) / 360) / this.h;
      off.addScaledVector(V(0, Math.cos(pitch), -Math.sin(pitch)), -cy * unit * 0.8).add(V(cx * unit * 0.8, 0, 0));
      const over = Math.max((x1 - x0) / W, (y1 - y0) / H);
      d *= 1 + (over - 1) * 0.5;
      d = Math.min(60, Math.max(5, d));
    }
    this.home = { pos: at.clone().addScaledVector(dir, d).add(off), at: at.clone().add(off) };
    this.look = this.home;
    this.scene.fog.near = d + 9;
    this.scene.fog.far = d + 48;
  }
  frameTitle() {
    const tall = this.h > this.w, flat = !tall && this.h < 520;
    this.home = tall ? { pos: V(0, 3.1, 17), at: V(0, 1.75, 0) } : flat ? { pos: V(0, 4.2, 16.5), at: V(0, 4.6, 0) } : { pos: V(0, 3.4, 17), at: V(0, 2.5, 0) };
    if (this.hero && this.folk.length === 1) {
      // 手機大廳：一個角色，剛好站滿畫面空出來的地方
      const p = this.pad, W = this.w, H = this.h, room = Math.max(90, H - p.top - p.bottom), side = Math.max(120, W - p.left - p.right);
      const tan = Math.tan(this.cam.fov * Math.PI / 360), size = this.folk[0].tall + 0.6;
      const world = Math.max(size * H / room, size * 0.95 * H / side), d = Math.max(4, world / (2 * tan));
      const y = size / 2 - 0.1 + ((p.top + room / 2) / H - 0.5) * world, x = (0.5 - (p.left + side / 2) / W) * world * W / H;
      this.home = { pos: V(x, y + d * 0.2, 5.2 + d), at: V(x, y, 5.2) };
    }
    this.look = this.home;
  }
  clear() {
    this.hero = false;
    for (const f of this.folk) { this.scene.remove(f.root); f.dispose(); }
    this.folk = [];
    this.seats = [];
    this.key = null;
    this.catSeat = null;
    this.spot(null);
    this.setPicks([]);
    for (const p of this.pumps) p.visible = false;
    this.world.target = 0;
    this.frameTitle();
  }
  // 首頁與大廳：讓角色在大釜前排隊亮相
  parade(ids, hero = false) {
    this.key = null;
    this.hero = hero;
    for (const f of this.folk) { this.scene.remove(f.root); f.dispose(); }
    this.folk = [];
    for (const p of this.pumps) p.visible = false;
    const n = ids.length;
    this.folk = ids.map((id, i) => {
      const f = new Folk(id);
      const u = n > 1 ? i / (n - 1) - 0.5 : 0;
      const w = this.h > this.w ? 2.7 : 9.5;
      f.root.position.set(u * w, 0, 5.2 - Math.abs(u) * 2.4);
      f.root.rotation.y = -u * 0.5;
      const b = new THREE.Mesh(this.world.blobGeo, this.blob);
      b.rotation.x = -Math.PI / 2; b.position.y = 0.02; b.scale.setScalar(0.62);
      f.root.add(b);
      f.mood = 'calm';
      this.scene.add(f.root);
      return f;
    });
    this.seats = [];
    this.frameTitle();
  }

  // 角色頭頂在螢幕上的位置
  headXY(i, extra = 0.32) {
    const p = this.folk[i].root.position;
    const q = tmp.set(p.x, this.folk[i].tall + extra + (this.folk[i].ghost ? 0.3 : 0), p.z).project(this.cam);
    return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h, z: q.z };
  }
  hitTest(x, y) {
    let best = -1, bd = 1e9;
    this.folk.forEach((f, i) => {
      const p = this.seats[i];
      if (!p) return;
      const a = tmp.set(p.x, 1.1, p.z).project(this.cam);
      const sx = (a.x + 1) / 2 * this.w, sy = (1 - a.y) / 2 * this.h;
      const top = this.headXY(i, 0);
      const r = Math.max(34, Math.abs(sy - top.y) * 1.25);
      const d = Math.hypot(sx - x, (sy - y) * 0.75);
      if (d < r && d < bd) { bd = d; best = i; }
    });
    return best;
  }

  // ── 標示 ──
  spot(i) {
    this.ring.visible = this.beam.visible = i !== null;
    if (i === null) return;
    const p = this.seats[i];
    this.ring.position.set(p.x, 0.04, p.z);
    this.beam.position.set(p.x, 0.7, p.z);
  }
  setPicks(list) {
    for (const p of this.picks) this.scene.remove(p);
    this.pickMat ||= new THREE.MeshBasicMaterial({ color: 0x6dffa0, transparent: true, opacity: 0.95, depthWrite: false });
    this.picks = list.filter((i) => this.seats[i]).map((i) => {
      const g = new THREE.Mesh(this.ring.geometry, this.pickMat);
      g.rotation.x = -Math.PI / 2;
      g.userData.s = 1.12;
      g.position.copy(this.seats[i]).setY(0.05);
      this.scene.add(g);
      return g;
    });
  }
  focus(i, ms = 0, close = this.h > this.w ? 8 : 5.6) {
    const p = this.seats[i];
    if (!p) return;
    const d = tmp.copy(this.home.pos).sub(p).setY(0).normalize();
    this.turned = { f: this.folk[i], to: Math.atan2(d.x, d.z) }; // 特寫時轉過來面對鏡頭
    this.snap = 9;
    this.look = { pos: p.clone().addScaledVector(d, close).setY(2.5), at: p.clone().setY(1.35) };
    if (ms) setTimeout(() => this.unfocus(), ms);
  }
  unfocus() { if (this.turned) this.turned.back = true; this.look = this.home; this.snap = 5; }
  shake(s = 0.4) { this.shakeT = s; }

  // ── 3D 圖示與粒子 ──
  icon(id) {
    if (!this.icons[id]) {
      const t = new THREE.Texture();
      t.colorSpace = THREE.SRGBColorSpace;
      const im = new Image(128, 128);
      im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(im, 0, 0, 128, 128); t.image = c; t.needsUpdate = true; };
      im.src = dataUrl(id);
      this.icons[id] = t;
    }
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: this.icons[id], transparent: true, depthWrite: false, fog: false }));
  }
  burst(at, color, n = 14, power = 3, size = 0.5) {
    const count = touch ? Math.ceil(n * 0.7) : n;
    const pos = new Float32Array(count * 3), vel = [];
    for (let i = 0; i < count; i++) { const a = (i / count) * 6.283 + Math.random(), e = Math.random() * 1.2 - 0.2; vel.push(V(Math.cos(a) * Math.cos(e), Math.sin(e) + 0.4, Math.sin(a) * Math.cos(e)).multiplyScalar(power * (0.5 + Math.random() * 0.7))); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture(), color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.copy(at);
    m.frustumCulled = false;
    this.scene.add(m);
    return this.tween(620, (k) => {
      const e = ease.out(k);
      vel.forEach((v, i) => { pos[i * 3] = v.x * e * 0.6; pos[i * 3 + 1] = v.y * e * 0.6 - k * k * 0.9; pos[i * 3 + 2] = v.z * e * 0.6; });
      g.attributes.position.needsUpdate = true;
      m.material.opacity = 1 - k * k;
      m.material.size = size * (1 - k * 0.6);
    }).then(() => { this.scene.remove(m); g.dispose(); m.material.dispose(); });
  }
  // 絕招蓄力：光點繞著角色往上轉
  swirl(i, color) {
    const n = touch ? 14 : 24, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture(), color, size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.copy(this.seats[i]);
    m.frustumCulled = false;
    const ring = new THREE.Mesh(this.ring.geometry, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(this.seats[i]).setY(0.06);
    this.scene.add(m, ring);
    return this.tween(900, (k) => {
      for (let j = 0; j < n; j++) { const q = (j / n + k * 0.9) % 1, a = j * 2.4 + k * 11, w = 0.95 - q * 0.35; pos[j * 3] = Math.sin(a) * w; pos[j * 3 + 1] = q * 2.5; pos[j * 3 + 2] = Math.cos(a) * w; }
      g.attributes.position.needsUpdate = true;
      m.material.opacity = Math.sin(k * Math.PI);
      ring.scale.setScalar(0.8 + ease.out(k) * 2.2);
      ring.material.opacity = 1 - k;
    }).then(() => { this.scene.remove(m, ring); g.dispose(); m.material.dispose(); ring.material.dispose(); });
  }
  // 動漫式的撞擊閃光
  flash(at, color = 0xffffff, size = 4) {
    const s = glow(color, 0.1, 1);
    s.position.copy(at);
    this.scene.add(s);
    this.tween(260, (k) => { s.scale.setScalar(size * ease.out(k)); s.material.opacity = 1 - k; }).then(() => { this.scene.remove(s); s.material.dispose(); });
  }
  async throwIcon(from, to, id, { count = 1, spin = true } = {}) {
    const a = this.seats[from].clone().setY(1.7), b = this.seats[to].clone().setY(1.25);
    const lift = 1.6 + a.distanceTo(b) * 0.16;
    const one = async (i) => {
      const s = this.icon(id);
      const t = glow(0xffb54a, 1.5, 0.7);
      s.renderOrder = 9;
      this.scene.add(s, t);
      await this.tween(340 + i * 55, (k) => {
        s.position.lerpVectors(a, b, k);
        s.position.y += Math.sin(k * Math.PI) * lift + (i - (count - 1) / 2) * 0.28;
        s.scale.setScalar(0.95 + Math.sin(k * Math.PI) * 0.5);
        if (spin) s.material.rotation = -k * 7;
        t.position.copy(s.position);
      });
      this.scene.remove(s, t);
      s.material.dispose(); t.material.dispose();
    };
    await Promise.all(Array.from({ length: Math.min(3, count) }, (_, i) => one(i)));
  }

  // 抽卡：卡片從大釜飛到角色手上
  throwFromPot(to, n) {
    const a = V(0, 1.6, 0), b = this.seats[to].clone().setY(1.1);
    for (let i = 0; i < n; i++) {
      const s = this.icon('back');
      this.scene.add(s);
      this.tween(300 + i * 90, (k) => { s.position.lerpVectors(a, b, ease.out(k)); s.position.y += Math.sin(k * Math.PI) * 1.4; s.scale.setScalar(0.8 * (1 - k * 0.4)); }).then(() => { this.scene.remove(s); s.material.dispose(); });
    }
  }

  // ── 南瓜堆：每顆懷疑都看得到 ──
  makePumpkins() {
    const k = new Kit();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.add(G.ball(8), i % 2 ? 0xf08128 : 0xff9a3c, [Math.sin(a) * 0.1, 0.14, Math.cos(a) * 0.1], [0.13, 0.16, 0.13]); }
    k.add(G.cyl(0.6, 1, 6), 0x5b8a3c, [0, 0.33, 0], [0.03, 0.12, 0.03]);
    for (const s of [-1, 1]) k.add(G.cone(3), 0x2a1b3d, [s * 0.07, 0.19, 0.225], [0.04, 0.06, 0.02]);
    k.add(G.ball(6), 0x2a1b3d, [0, 0.1, 0.225], [0.08, 0.022, 0.02]);
    const proto = k.build(toon(), 0.016);
    const geo = proto.children[0].geometry;
    this.pumps = proto.children.map((m) => { const im = new THREE.InstancedMesh(geo, m.material.clone(), 12 * 8); im.material.onBeforeCompile = m.material.onBeforeCompile; im.material.customProgramCacheKey = m.material.customProgramCacheKey; im.frustumCulled = false; this.scene.add(im); im.count = 0; return im; });
    this.reds = [];
  }
  setPumpkins(reds) { if (reds.join() === this.reds.join()) return; this.reds = reds; this.placePumpkins(); }
  placePumpkins() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1.15, 1.15, 1.15), up = V(0, 1, 0);
    let n = 0;
    this.seats.forEach((p, i) => {
      const face = Math.atan2(-p.x, -p.z);
      for (let j = 0; j < Math.min(8, this.reds[i] || 0); j++) {
        const a = face + (j % 2 ? 1 : -1) * (0.35 + Math.floor(j / 2) * 0.5);
        const v = V(p.x + Math.sin(a) * 0.95, 0, p.z + Math.cos(a) * 0.95);
        m.compose(v, q.setFromAxisAngle(up, i === this.me ? 0 : face * 0.6), s);
        for (const im of this.pumps) im.setMatrixAt(n, m);
        n++;
      }
    });
    for (const im of this.pumps) { im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; }
  }

  // ── 黑貓 ──
  makeCat() {
    const k = new Kit(), c = 0x37294f;
    k.add(G.ball(12), c, [0, 0.27, -0.04], [0.19, 0.27, 0.22]);
    k.add(G.ball(14), c, [0, 0.62, 0.07], [0.25, 0.22, 0.22]);
    for (const s of [-1, 1]) { k.add(G.cone(6), c, [s * 0.15, 0.84, 0.06], [0.09, 0.2, 0.07], [0, 0, -s * 0.2]); k.add(G.ball(8), 0xffe04f, [s * 0.1, 0.64, 0.25], [0.062, 0.075, 0.04]); k.add(G.ball(6), 0x120c26, [s * 0.1, 0.64, 0.285], [0.02, 0.058, 0.02]); k.add(G.ball(8), c, [s * 0.09, 0.06, 0.15], [0.07, 0.06, 0.1]); }
    k.add(G.ball(6), 0xff9db0, [0, 0.57, 0.285], 0.022);
    for (let i = 0; i < 6; i++) k.add(G.ball(8), c, [0.1 + i * 0.035, 0.1 + i * i * 0.016, -0.24 - Math.sin(i * 0.6) * 0.09], 0.055);
    k.add(G.ring(0.18), 0xe2483d, [0, 0.44, 0.03], [0.16, 0.16, 0.2], [Math.PI / 2, 0, 0]);
    this.cat = k.build(toon({ rim: 0.8 }), 0.018);
    this.cat.scale.setScalar(1.15);
    this.cat.visible = false;
    this.scene.add(this.cat);
  }
  setCat(seat) {
    this.catSeat = seat;
    if (seat === null) this.cat.visible = false;
    else if (!this.cat.visible) { this.cat.visible = true; this.cat.position.set(0, 0, 2); }
  }
  moveCat(dt) {
    if (!this.cat.visible || this.catSeat === null || !this.seats[this.catSeat]) return;
    const p = this.seats[this.catSeat];
    const side = p.x > 0 ? -1 : 1;
    const to = tmp2.set(p.x * 0.9 + side * 0.85, 0, p.z * 0.9 + 0.35);
    const d = to.distanceTo(this.cat.position);
    if (d > 0.05) {
      const s = Math.min(d, dt * 5);
      this.cat.rotation.y = Math.atan2(to.x - this.cat.position.x, to.z - this.cat.position.z);
      this.cat.position.addScaledVector(to.sub(this.cat.position).normalize(), s);
      this.cat.position.y = Math.abs(Math.sin(this.world.time * 13)) * 0.28;
      this.poke();
    } else { this.cat.position.y = 0; this.cat.rotation.y += (Math.sin(this.world.time * 0.4) * 0.5 - this.cat.rotation.y) * 0.05; }
  }
}
const tmp = V(), tmp2 = V();
