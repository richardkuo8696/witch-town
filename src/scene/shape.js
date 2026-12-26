// 角色專用的造型：有臉頰和下巴的頭、一束一束的頭髮、會跟著身體曲線的衣服和百褶。
import * as THREE from 'three';

export const R = 0.56;
// 手機用比較省的面數，遠看一樣
export const lite = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('lite');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// 單位球方向 → 動漫頭型：臉頰鼓鼓、下巴小而圓、正面稍平
export function headAt(d, k = 1) {
  const y = d.y;
  const chin = y < 0 ? 1 - 0.05 * Math.pow(-y, 1.5) : 1;
  const cheek = 1 + 0.105 * Math.exp(-(((y + 0.5) / 0.3) ** 2));
  return V(d.x * chin * cheek * 1.03, y * (y < 0 ? 0.89 : 0.97), d.z * (d.z > 0 ? 0.95 * (y < 0 ? 1 - 0.06 * -y : 1) : 1.02) * (y < 0 ? 1 - 0.12 * -y : 1)).multiplyScalar(R * k);
}
// 方位角（0 是正前方，正值往 +x）和高度
export const dir = (a, y) => { const q = Math.sqrt(Math.max(0, 1 - y * y)); return V(Math.sin(a) * q, y, Math.cos(a) * q); };
const at = (a, y, k = 1) => headAt(dir(a, y), k);

function warp(g, k) {
  const p = g.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const q = headAt(v, k); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals();
  return g;
}
const flat = (g) => (g.index ? g.toNonIndexed() : g);
let headG, faceG;
// 臉的法線往前方攤平，陰影只留在下巴和側面，不會有一條硬線切過臉
export const headGeo = () => (headG ||= (() => {
  const g = warp(new THREE.SphereGeometry(1, lite ? 22 : 28, lite ? 16 : 20), 1);
  const n = g.attributes.normal, v = V(0, 0, 0), f = V(-0.25, 0.45, 0.86);
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).lerp(f, 0.62).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return flat(g);
})());
export const faceGeo = () => (faceG ||= warp(new THREE.SphereGeometry(1, 26, 20, Math.PI / 2 - 0.94, 1.88, Math.PI / 2 - 0.86, 1.72), 1.01));

// 一塊一塊的面，用函式決定每一點的位置和顏色
function surface(nu, nv, pos, col) {
  const P = [], N = [], U = [], c = new THREE.Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = pos(i / nu, j / nv); P.push(p.x, p.y, p.z); if (col) { c.set(col(i / nu, j / nv)); N.push(c.r, c.g, c.b); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; U.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(U);
  g.computeVertexNormals();
  return g;
}
const tint = (c, k) => { const q = new THREE.Color(c); const h = q.getHSL({}); q.setHSL(h.h + (k < 1 ? 0.015 : -0.015) * (1 - Math.min(1, Math.abs(k))), Math.min(1, h.s * (k < 1 ? 1.08 : 0.96)), Math.min(0.97, h.l * k)); return q; };
export const shade = (c, lo = 0.8, hi = 1.07) => [tint(c, lo), tint(c, hi)];

// 一束頭髮：從 a 經過 b 到 c 的彎曲尖錐，髮根深、中段一圈光澤、髮尾亮
export function lock(a, b, c, w, th, color, { seg = lite ? 4 : 6, blunt = 0, band = 0.36, center = V(0, 0, 0) } = {}) {
  const dark = tint(color, 0.7), mid = tint(color, 1), lit = tint(color, 1.12), shine = tint(color, 1.5);
  const q = new THREE.Color();
  const curve = new THREE.QuadraticBezierCurve3(a, b, c);
  const around = lite ? 4 : 5;
  const g = surface(around, seg, (u, t) => {
    const p = curve.getPoint(t), tan = curve.getTangent(t);
    const n = p.clone().sub(center).normalize();
    const bi = V(0, 0, 0).crossVectors(tan, n).normalize();
    n.crossVectors(bi, tan).normalize();
    const r = Math.max(0.02, (0.62 + 0.38 * sm(0, 0.3, t)) * Math.pow(1 - t * (1 - blunt * 0.5), 0.62 - blunt * 0.3));
    const an = -u * Math.PI * 2;
    return p.addScaledVector(bi, Math.cos(an) * w * r).addScaledVector(n, Math.sin(an) * th * r);
  }, (u, t) => {
    q.copy(dark).lerp(mid, sm(0, 0.45, t)).lerp(lit, sm(0.6, 1, t));
    return q.lerp(shine, 0.55 * Math.exp(-(((t - band) / 0.075) ** 2)));
  });
  return flat(g);
}
// 貼著頭的髮片：前額依髮際線、後面到 back 的高度
export function scalp(color, { line = 0.42, back = -0.5, k = 1.09, side = 0.12 } = {}) {
  const dark = tint(color, 0.72), mid = tint(color, 1), shine = tint(color, 1.42), q = new THREE.Color();
  return flat(surface(lite ? 18 : 24, lite ? 7 : 10, (u, t) => {
    const a = (0.5 - u) * Math.PI * 2;
    const f = Math.abs(a);
    const lim = f < 1.0 ? line : f < 1.75 ? line + (side - line) * sm(1.0, 1.35, f) + (back - side) * sm(1.45, 1.75, f) : back;
    const y = 1 - (1 - lim) * t;
    return at(a, Math.min(0.9999, y), k + 0.05 * Math.sin(t * Math.PI));
  }, (u, t) => q.copy(mid).lerp(dark, sm(0.7, 1, t)).lerp(shine, 0.5 * Math.exp(-(((t - 0.42) / 0.06) ** 2)))));
}

const HC = V(0, 0, 0);
// 瀏海：n 束，從頭頂散到額頭
export function bangs(k, c, { n = 5, spread = 1.15, end = 0.2, arch = 0.12, part = 0, w = 0.15, len = [], th = 0.055, out = 1.13 } = {}) {
  for (let i = 0; i < n; i++) {
    const q = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const a = q * spread, e = end - arch * q * q + (len[i] || 0);
    const from = part + (q - part) * 0.35;
    k.add(lock(at(from * spread, 0.9, 1.08), at(a * 0.9, 0.62, out + 0.09), at(a + (q > part ? 0.05 : -0.05), e, out), w, th, c, { center: HC }), null);
  }
}
// 臉旁邊的鬢髮
export function sides(k, c, { a = 1.3, end = -0.55, w = 0.12, top = 0.42, out = 1.16, curl = 0.0, n = 1 } = {}) {
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const q = s * (a + i * 0.26);
    k.add(lock(at(q, top, 1.1), at(q, (top + end) / 2, out + 0.1), at(q - s * curl, end - i * 0.08, out), w, 0.07, c, { center: HC, band: 0.24 }), null);
  }
}
// 後頸的短髮，把後腦的下緣收乾淨
export function nape(k, c, { n = 7, len = 0.24, w = 0.15 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = 1.75 + (i / (n - 1)) * (Math.PI * 2 - 3.5);
    k.add(lock(at(a, 0.1, 1.09), at(a, -0.42, 1.19), at(a + (i % 2 ? 0.06 : -0.06), -0.62 - len * (i % 2 ? 0.7 : 0.5), 1.12), w, 0.07, c, { center: HC, band: 0.2 }), null);
  }
}
// 後面的長髮
export function backs(k, c, { n = 8, spread = 2.0, top = 0.35, len = 0.7, w = 0.17, out = 1.12, flare = 0.1, wave = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const q = (i / (n - 1)) * 2 - 1, a = Math.PI + q * spread * 0.5 * 1.25;
    const s = at(a, top, 1.02), e = at(a, -0.35, out);
    const tip = V(e.x * (1 + flare) + wave * Math.sin(i * 2.1), -0.35 * R - len * (1 - 0.16 * q * q), e.z * (1 + flare) - 0.02);
    k.add(lock(s, V(e.x * 1.14, (s.y + tip.y) / 2 + 0.06, e.z * 1.14), tip, w, 0.08, c, { center: V(0, (s.y + tip.y) / 2, 0), band: 0.22, seg: lite ? 5 : 7 }), null);
  }
}
export const P3 = V;
export { at };

// ── 衣服 ──
// 身體輪廓：每個高度的半徑，衣服都照著它往外加
const TORSO = [[0.34, 0.235], [0.42, 0.245], [0.52, 0.215], [0.62, 0.185], [0.72, 0.2], [0.82, 0.2], [0.9, 0.15], [0.96, 0.09]];
export function bodyR(y) {
  if (y <= TORSO[0][0]) return TORSO[0][1];
  for (let i = 1; i < TORSO.length; i++) if (y <= TORSO[i][0]) { const [a, r] = TORSO[i - 1], [b, q] = TORSO[i]; return r + (q - r) * sm(a, b, y); }
  return TORSO[TORSO.length - 1][1];
}
// 包在身上的一片布：高度 y0→y1，方位 c±len/2；flare 是下襬外擴，folds/depth 是皺褶
export function wrap(y0, y1, color, { off = 0.012, c = 0, len = Math.PI * 2, flare = 0, folds = 0, depth = 0, pow = 1.4, rows = 6, fat = 1, squash = 0.9, dip = 0, stripes = null } = {}) {
  rows = Math.max(2, Math.round(rows * (lite ? 0.55 : 0.8)));
  const full = len > 6.2, n = Math.max(8, Math.round((lite ? 18 : 26) * len / 6.28));
  const [lo, hi] = Array.isArray(color) ? color.map((q) => new THREE.Color(q)) : shade(color);
  const q = new THREE.Color();
  const st = stripes && stripes.map((z) => new THREE.Color(z));
  const cols = full && folds ? Math.max(n, folds * (lite ? 3 : 4)) : n;
  return flat(surface(cols, rows, (u, t) => {
    const a = c + (u - 0.5) * len, y = y0 + (y1 - y0) * t;
    const open = Math.pow(1 - t, pow);
    const r = (bodyR(y) * fat + off + flare * open) * (1 + depth * open * Math.cos(folds * a));
    return V(Math.sin(a) * r, y + dip * open * Math.cos(a) + (folds ? 0.012 * open * Math.cos(folds * a) : 0), Math.cos(a) * r * squash);
  }, (u, t) => {
    if (st) return st[Math.floor(u * cols / 1.0001 * 0.5) % st.length];
    q.copy(lo).lerp(hi, t);
    return folds ? q.multiplyScalar(1 - 0.16 * (0.5 - 0.5 * Math.cos(folds * (c + (u - 0.5) * len))) * (1 - t * 0.6)) : q;
  }));
}
// 三角帽的帽簷：三個角壓低、三個邊翻起來
export function tricorn(lo, hi) {
  const a0 = new THREE.Color(lo), a1 = new THREE.Color(hi), q = new THREE.Color();
  return flat(surface(lite ? 24 : 36, 4, (u, t) => {
    const a = (0.5 - u) * Math.PI * 2, up = 0.5 - 0.5 * Math.cos(3 * a), e = Math.pow(up, 0.8);
    const r = 0.5 + t * (0.5 - 0.36 * e);
    return V(Math.sin(a) * r, 0.36 + (0.02 + 0.36 * e) * t * (0.6 + 0.4 * t), Math.cos(a) * r);
  }, (u, t) => q.copy(a0).lerp(a1, t)));
}
