// 15 位角色：各自的臉、髮型、服裝層次和手上的道具，遠遠看輪廓也認得出是誰。
import * as THREE from 'three';
import { Kit, G, toon, INK } from './kit.js';
import { drawFaces, FACES, COLS, ROWS } from './face.js';
import { R, headGeo, faceGeo, scalp, bangs, nape, tricorn, sides, backs, lock, shade, wrap, at, P3 } from './shape.js';
import { Pose, MOVES } from './moves.js';
import { touch, weak } from '../device.js';

const NECK = 0.95, HY = 0.53; // 脖子高度、頭中心離脖子的距離
const PI = Math.PI;
const iris = (dark, main, light, o = {}) => ({ dark, main, light, ...o });

const LOOK = {
  girl: { skin: '#ffe3d0', hair: '#c8643c', dress: '#ff86a4', eye: iris('#1f6a4c', '#49bd86', '#d6ffc9', { h: 42, w: 31, lash: 3 }), brow: { c: '#8a3f22', w: 5 }, lip: '#f2788a' },
  judge: { skin: '#ffdfc6', hair: '#eeeaf4', dress: '#3a3558', eye: iris('#30395c', '#6b82b8', '#dfeaff', { h: 32, w: 29, top: 0.86, lash: 1, tilt: -3 }), brow: { c: '#a7a2b8', w: 9 }, wrinkle: 1, blush: 0.5 },
  minister: { skin: '#f6cfae', hair: '#4b332b', dress: '#3b4c74', eye: iris('#4b2a18', '#a5673a', '#ffdca6', { h: 34, w: 28, top: 0.9, lash: 1 }), brow: { c: '#3b2620', w: 9 }, blush: 0.5 },
  doctor: { skin: '#ffe0c9', hair: '#3f6488', dress: '#f7f9fc', eye: iris('#174a70', '#3a9fd0', '#d2f5ff', { h: 37, w: 28, lash: 1 }), brow: { c: '#2c4864', w: 6 } },
  housewife: { skin: '#ffe2cd', hair: '#8a4630', dress: '#5fb0d6', eye: iris('#6a2e18', '#c9713e', '#ffe0a8', { h: 40, w: 31, lash: 2, tilt: 3 }), brow: { c: '#6a3322', w: 5 }, lip: '#e8606e' },
  teller: { skin: '#c08457', hair: '#2f2450', dress: '#7d46c4', eye: iris('#6b3c08', '#e0a02a', '#fff0a0', { h: 36, w: 32, top: 0.92, lash: 3, tilt: -7 }), brow: { c: '#241a3a', w: 6 }, lip: '#b0425c', blush: 0.6, mole: 1 },
  priest: { skin: '#f8d2b2', hair: '#b9b4c6', dress: '#6b3a58', eye: iris('#3c3a5e', '#7f7eb6', '#e2e2ff', { h: 30, w: 28, top: 0.86, tilt: 5 }), brow: { c: '#8b859c', w: 9 }, wrinkle: 1, blush: 0.6 },
  tailor: { skin: '#ffe0c9', hair: '#f0b04a', dress: '#3f86c8', eye: iris('#1c3f86', '#4a86e6', '#d0e8ff', { h: 39, w: 29, lash: 2 }), brow: { c: '#b0762a', w: 6 }, smile: 'cat' },
  maid: { skin: '#ffe6d6', hair: '#4a3a78', dress: '#40386c', eye: iris('#4a1f80', '#a764e6', '#f2d4ff', { h: 42, w: 31, lash: 2, tilt: 2 }), brow: { c: '#33285a', w: 5 }, lip: '#e87898' },
  beggar: { skin: '#eebf96', hair: '#7a6040', dress: '#9a7f56', eye: iris('#3c4a18', '#8aa63e', '#f0ffb4', { h: 38, w: 30, lash: 1 }), brow: { c: '#574224', w: 8 }, freckles: 1, smile: 'cat' },
  strong: { skin: '#e6a878', hair: '#6e3222', dress: '#e04a3e', eye: iris('#5c1a12', '#d0503a', '#ffd0a0', { h: 28, w: 27, top: 0.8, tilt: -4 }), brow: { c: '#4f2116', w: 13, y: 5 }, nose: 'big', big: 1.12 },
  landlord: { skin: '#ffd7b6', hair: '#d8d0ca', dress: '#2f8259', eye: iris('#1f4a2a', '#4f9a5c', '#d8ffc8', { h: 29, w: 27, top: 0.84, lash: 1, tilt: -4 }), brow: { c: '#a39a94', w: 9 }, nose: 'big' },
  officer: { skin: '#f8d2b2', hair: '#e2b058', dress: '#2f5fbc', eye: iris('#173a7c', '#3f7ad8', '#c8e6ff', { h: 34, w: 28, top: 0.86, lash: 1, tilt: -5 }), brow: { c: '#a0742a', w: 8 } },
  child: { skin: '#ffe8d8', hair: '#f09048', dress: '#ffc94a', eye: iris('#125c80', '#2fb0dc', '#c8fbff', { h: 44, w: 33, lash: 1 }), brow: { c: '#b0602a', w: 6 }, blush: 1.2, smile: 'cat', big: 0.82 },
  farmer: { skin: '#f4c49a', hair: '#d0622e', dress: '#4f82c8', eye: iris('#2a5418', '#69aa3e', '#e6ffb4', { h: 38, w: 30, lash: 1 }), brow: { c: '#8f3f1c', w: 8 }, freckles: 1 },
};
const GOLD = ['#d8932a', '#ffe08a'], WHITE = ['#d9d2e6', '#ffffff'], BROWN = ['#4a2c26', '#7d5040'];

const NAPE = new Set(['girl', 'minister', 'housewife', 'maid', 'priest', 'landlord', 'strong', 'officer']);
const mat = toon();
const each = (fn) => { for (const s of [-1, 1]) fn(s); };
// 繞著頭一圈排東西
const round = (n, a0, a1, fn) => { for (let i = 0; i < n; i++) fn(a0 + ((a1 - a0) * i) / (n - 1), i); };
const bow = (k, c, [x, y, z], s = 1, tail = 0) => {
  each((d) => { k.add(G.ball(10), shade(c), [x + d * 0.105 * s, y + 0.01, z], [0.11 * s, 0.075 * s, 0.05 * s], [0, 0, d * 0.35]); k.add(G.ball(8), shade(c, 0.6, 0.8), [x + d * 0.08 * s, y, z + 0.025 * s], [0.045 * s, 0.03 * s, 0.035 * s], [0, 0, d * 0.35]); if (tail) k.add(G.box(0.2), shade(c, 0.7, 0.95), [x + d * 0.06 * s, y - tail / 2, z - 0.005], [0.06 * s, tail, 0.02], [0, 0, d * 0.22]); });
  k.add(G.ball(8), shade(c, 0.9, 1.15), [x, y, z + 0.02], [0.045 * s, 0.055 * s, 0.045 * s]);
};
const buttons = (k, c, n = 3, y = 0.78, gap = 0.1, x = 0) => { for (let i = 0; i < n; i++) { const q = y - i * gap; k.add(G.ball(8), c, [x, q, 0.19 + (q < 0.6 ? 0.035 : 0.012) - (q > 0.8 ? 0.03 : 0)], [0.024, 0.024, 0.014]); } };
const flower = (k, p, c, s = 1, r = [0, 0, 0]) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.add(G.ball(6), c, [p[0] + Math.cos(a) * 0.045 * s, p[1] + Math.sin(a) * 0.045 * s, p[2]], [0.036 * s, 0.036 * s, 0.02 * s], r); } k.add(G.ball(6), '#ffd65a', [p[0], p[1], p[2] + 0.015 * s], 0.026 * s); };

// ── 頭髮、帽子（原點是頭的中心）；t 是會隨動作擺動的部分 ──
const HEADS = {
  girl(k, t, c) {
    k.add(scalp(c, { line: 0.5 }), null); bangs(k, c, { n: 6, spread: 1.12, end: 0.27, arch: 0.18, part: 0.35, w: 0.14 }); sides(k, c, { a: 1.32, end: -0.5, w: 0.1, curl: 0.12 });
    each((s) => { // 粗粗的麻花辮
      for (let i = 0; i < 6; i++) { const q = i / 5, x = s * (0.6 + 0.05 * Math.sin(q * 3)), y = -0.16 - i * 0.125, w = 0.115 * (1 - q * 0.32); k.parts; t.add(G.ball(12), shade(c, 0.82, 1.18), [x - 0.028, y, 0.08 + q * 0.06], [w * 0.8, 0.092, w * 0.95], [0, 0, 0.55]); t.add(G.ball(12), shade(c, 0.75, 1.1), [x + 0.032, y - 0.05, 0.08 + q * 0.06], [w * 0.8, 0.092, w * 0.95], [0, 0, -0.55]); }
      bow(t, '#ff5d86', [s * 0.62, -0.93, 0.16], 0.8, 0.1);
      t.add(lock(P3(s * 0.61, -0.92, 0.13), P3(s * 0.62, -1.02, 0.15), P3(s * 0.6, -1.12, 0.12), 0.07, 0.06, c, { center: P3(0, -1, 0) }), null);
    });
    k.add(G.ring(0.075, 0.56), shade('#ff5d86'), [0, -0.01, 0.02], [0.645, 0.655, 1.2], [0, 0, -0.09]);
    bow(k, '#ff5d86', [0.27, 0.58, 0.2], 1.35, 0.1);
    flower(k, [-0.42, 0.44, 0.31], '#ffffff', 1.4);
  },
  judge(k, t, c) {
    k.add(scalp(c, { line: 0.36, back: -0.5, k: 1.12 }), null);
    // 法官假髮：頭頂的波浪、兩側一排排的髮捲
    round(9, -1.35, 1.35, (a) => { const p = at(a, 0.4 - Math.abs(a) * 0.06, 1.15); k.add(G.ball(12), shade(c, 0.8, 1.04), [p.x, p.y, p.z], [0.115, 0.1, 0.09]); });
    round(7, -1.1, 1.1, (a) => { const p = at(a, 0.66, 1.15); k.add(G.ball(12), shade(c, 0.82, 1.05), [p.x, p.y, p.z], [0.12, 0.09, 0.1]); });
    each((s) => { for (let i = 0; i < 5; i++) { k.add(G.cyl(1, 1, 14), shade(c, 0.78, 1.03), [s * (0.615 - (i > 3 ? 0.03 : 0)), 0.14 - i * 0.155, 0.04], [0.085, 0.24, 0.085], [PI / 2, 0, 0]); k.add(G.ring(0.3), shade(c, 0.55, 0.75), [s * (0.615 - (i > 3 ? 0.03 : 0)), 0.14 - i * 0.155, 0.165], 0.045); } });
    for (let i = 0; i < 4; i++) for (const x of [-0.24, 0, 0.24]) t.add(G.cyl(1, 1, 12), shade(c, 0.74, 1), [x, -0.1 - i * 0.16, -0.58], [0.08, 0.23, 0.08], [0, 0, PI / 2]);
    k.add(G.box(0.2), ['#1d1a30', '#3c375c'], [0, 0.69, -0.02], [0.8, 0.045, 0.8], [0.08, PI / 4, 0]); k.add(G.cap(0.5), ['#1d1a30', '#3c375c'], [0, 0.55, -0.02], [0.4, 0.16, 0.4], [0.08, 0, 0]);
    k.add(G.ball(8), GOLD, [0, 0.725, -0.02], [0.05, 0.03, 0.05]); t.add(G.cyl(), GOLD, [0.46, 0.55, 0.16], [0.012, 0.28, 0.012]); t.add(G.cone(8), GOLD, [0.46, 0.38, 0.16], [0.045, 0.12, 0.045]);
  },
  minister(k, t, c) {
    k.add(scalp(c, { line: 0.5, back: -0.42 }), null); bangs(k, c, { n: 5, spread: 1.05, end: 0.34, part: -0.9, w: 0.14, arch: 0.12 }); sides(k, c, { a: 1.32, end: -0.22, w: 0.1 });
    k.add(G.cyl(1, 1.04, 30), ['#1f2337', '#343b5a'], [0, 0.42, -0.02], [0.86, 0.045, 0.82], [-0.1, 0, 0.05]); k.add(G.ring(0.04), ['#1f2337', '#343b5a'], [0, 0.43, -0.02], [0.86, 0.82, 1], [PI / 2 - 0.1, 0.05, 0]);
    k.add(G.cyl(0.78, 1, 26), ['#20253a', '#414a70'], [0.02, 0.7, -0.05], [0.47, 0.56, 0.47], [-0.1, 0, 0.05]); k.add(G.cyl(0.96, 1, 26), ['#c9b58c', '#f6ead0'], [0, 0.505, -0.03], [0.485, 0.12, 0.485], [-0.1, 0, 0.05]);
    k.add(G.box(0.1), GOLD, [0, 0.535, 0.45], [0.19, 0.15, 0.04], [-0.12, 0, 0]); k.add(G.box(0.1), '#2a2f48', [0, 0.535, 0.462], [0.1, 0.07, 0.04], [-0.12, 0, 0]);
    k.add(lock(P3(-0.43, 0.55, 0.12), P3(-0.62, 0.85, 0.1), P3(-0.42, 1.02, -0.1), 0.07, 0.03, '#e8455a', { center: P3(0, 0.6, 0) }), null);
    k.add(lock(P3(0, -0.33, 0.45), P3(0, -0.52, 0.56), P3(0, -0.68, 0.42), 0.09, 0.06, c, {}), null); each((s) => k.add(lock(P3(s * 0.02, -0.15, 0.545), P3(s * 0.11, -0.145, 0.56), P3(s * 0.19, -0.1, 0.52), 0.032, 0.025, c, { center: P3(0, 0, 0.3) }), null));
  },
  doctor(k, t, c) {
    k.add(scalp(c, { line: 0.46, back: -0.55 }), null); bangs(k, c, { n: 7, spread: 1.25, end: 0.2, arch: 0.08, part: 0.5, w: 0.13, len: [0, 0.02, -0.04, 0.05, -0.02, 0, 0] }); sides(k, c, { a: 1.3, end: -0.35, w: 0.12 });
    round(6, 2.0, 4.28, (a) => k.add(lock(at(a, 0.1, 1.08), at(a, -0.3, 1.24), at(a, -0.6, 1.25), 0.13, 0.06, c), null));
    k.add(lock(P3(0.02, 0.6, 0), P3(0.1, 0.82, 0.02), P3(0.26, 0.78, 0.06), 0.05, 0.03, c), null);
    each((s) => k.add(G.ring(0.075), ['#2f3a56', '#5a6c94'], [s * 0.225, 0.02, 0.535], [0.165, 0.165, 0.14], [0, s * 0.36, 0])); k.add(G.cyl(), '#4a5a80', [0, 0.04, 0.575], [0.012, 0.13, 0.012], [0, 0, PI / 2]);
    k.add(G.ring(0.055), ['#7b86a4', '#c4cede'], [0, 0.29, 0], [0.632, 0.632, 1.1], [PI / 2 - 0.16, 0, 0]); k.add(G.cyl(1, 1, 24), ['#b9c6da', '#ffffff'], [0.16, 0.42, 0.56], [0.13, 0.04, 0.13], [1.25, 0, -0.25]); k.add(G.cyl(), '#53607e', [0.167, 0.43, 0.582], [0.035, 0.04, 0.035], [1.25, 0, -0.25]);
  },
  housewife(k, t, c) {
    k.add(scalp(c, { line: 0.5, back: -0.55 }), null); bangs(k, c, { n: 5, spread: 1.1, end: 0.25, part: -0.7, w: 0.16, arch: 0.18 }); sides(k, c, { a: 1.28, end: -0.62, w: 0.12, curl: 0.18 });
    const red = '#f0544f';
    k.add(wrapCap(red), null);
    round(7, -1.25, 1.25, (a, i) => { const p = at(a, 0.62 - Math.abs(a) * 0.12, 1.2); k.add(G.ball(6), '#fff', [p.x, p.y, p.z], 0.032); if (i % 2) { const q = at(a, 0.84, 1.2); k.add(G.ball(6), '#fff', [q.x, q.y, q.z], 0.032); } });
    bow(k, red, [0.12, 0.66, 0.2], 1.7);
    t.add(G.ball(16), shade(c, 0.75, 1.15), [0, -0.12, -0.66], [0.24, 0.22, 0.2]); for (let i = 0; i < 3; i++) t.add(G.ring(0.09, 0.5), shade(c, 0.6, 0.8), [0, -0.12, -0.7], [0.1 + i * 0.06, 0.1 + i * 0.05, 1], [0, PI, i * 0.6]);
    each((s) => { k.add(G.ball(8), GOLD, [s * 0.575, -0.22, 0.05], 0.035); k.add(G.ball(8), '#ff7a8c', [s * 0.575, -0.29, 0.05], 0.045); });
  },
  teller(k, t, c) {
    k.add(scalp(c, { line: 0.5 }), null); bangs(k, c, { n: 6, spread: 1.15, end: 0.3, part: 0, w: 0.15, arch: 0.3 }); sides(k, c, { a: 1.25, end: -0.75, w: 0.13, n: 2, curl: -0.12 });
    backs(t, c, { n: 9, spread: 2.1, len: 0.78, w: 0.19, flare: 0.22, wave: 0.07 });
    const p = '#8d52dc';
    k.add(G.ring(0.12), shade(p), [0, 0.33, -0.01], [0.605, 0.605, 1.1], [PI / 2 - 0.16, 0, 0]); k.add(G.ring(0.12), shade('#ffcb45'), [0, 0.43, -0.02], [0.555, 0.555, 0.8], [PI / 2 - 0.12, 0.05, 0]);
    k.add(G.ball(20), shade(p, 0.7, 1.1), [0, 0.5, -0.05], [0.53, 0.36, 0.53]); for (let i = 0; i < 5; i++) k.add(G.ring(0.045, 0.5), shade(p, 0.6, 0.85), [0, 0.5, -0.05], [0.53, 0.365, 1.2], [0, i * 0.63, 0]);
    k.add(G.ball(14), ['#d02a5c', '#ff8fb0'], [0, 0.44, 0.57], [0.075, 0.1, 0.05]); k.add(G.ring(0.2), GOLD, [0, 0.44, 0.56], [0.085, 0.11, 0.1]);
    k.add(lock(P3(0, 0.52, 0.53), P3(0.02, 0.86, 0.6), P3(0.16, 0.98, 0.42), 0.08, 0.03, '#5fd0c0', { center: P3(0, 0.6, 0) }), null);
    each((s) => { t.add(G.ring(0.13), GOLD, [s * 0.585, -0.34, 0.06], [0.09, 0.09, 0.12], [0, 0.6 * s, 0]); });
    k.add(G.ball(8), ['#d02a5c', '#ff8fb0'], [0, 0.18, 0.548], [0.028, 0.035, 0.02]);
  },
  priest(k, t, c) {
    k.add(scalp(c, { line: 0.5, back: -0.4, side: 0.2 }), null); each((s) => { for (let i = 0; i < 4; i++) k.add(lock(at(s * (1.15 + i * 0.32), 0.34, 1.07), at(s * (1.2 + i * 0.32), 0.05, 1.2), at(s * (1.12 + i * 0.32), -0.3, 1.17), 0.11, 0.06, c), null); });
    k.add(G.cap(0.36, 26), ['#5a2442', '#9a4a78'], [0, 0.05, -0.05], [0.635, 0.64, 0.635], [-0.16, 0, 0]); k.add(G.ring(0.03), GOLD, [0, 0.318, -0.095], [0.575, 0.575, 1], [PI / 2 - 0.16, 0, 0]); k.add(G.ball(8), GOLD, [0, 0.7, -0.15], 0.05);
    each((s) => k.add(lock(P3(s * 0.015, -0.14, 0.545), P3(s * 0.15, -0.13, 0.6), P3(s * 0.27, -0.24, 0.48), 0.06, 0.05, c, { center: P3(0, 0, 0.3) }), null));
    round(7, -0.95, 0.95, (a) => { const p = at(a, -0.42 + 0.14 * Math.abs(a), 0.98), m = at(a, -0.72, 1.16); k.add(lock(p, m, P3(p.x * 0.55, -0.82 + Math.abs(a) * 0.16, 0.4 - Math.abs(a) * 0.06), 0.12, 0.08, c, { band: 0.5 }), null); });
  },
  tailor(k, t, c) {
    k.add(scalp(c, { line: 0.46, back: -0.55 }), null); bangs(k, c, { n: 6, spread: 1.2, end: 0.2, arch: 0.1, part: -0.4, w: 0.15, len: [0.02, -0.03, 0.03, 0, -0.02, 0.02] }); sides(k, c, { a: 1.3, end: -0.48, w: 0.13, curl: 0.15 });
    round(6, 2.0, 4.28, (a) => k.add(lock(at(a, 0.1, 1.08), at(a, -0.35, 1.26), at(a - 0.1, -0.66, 1.12), 0.14, 0.07, c), null));
    k.add(G.ball(24), ['#a82f34', '#f0605a'], [0.1, 0.5, -0.04], [0.68, 0.17, 0.64], [0, 0, -0.24]); k.add(G.ring(0.06), ['#7c2028', '#a82f34'], [0.03, 0.4, 0], [0.56, 0.56, 1], [PI / 2, 0.24, 0]); k.add(G.cyl(), '#c03c40', [0.15, 0.68, -0.04], [0.03, 0.12, 0.03], [0, 0, -0.4]);
    each((s) => k.add(G.cyl(), ['#c3cde0', '#fff'], [-0.4 + s * 0.03, 0.44 + s * 0.02, 0.36], [0.012, 0.34, 0.012], [0.4, 0, 1.0 + s * 0.35])); k.add(G.ball(8), '#ffd65a', [-0.55, 0.33, 0.42], 0.035); k.add(G.ball(8), '#6fe0b8', [-0.53, 0.52, 0.35], 0.035);
  },
  maid(k, t, c) {
    k.add(scalp(c, { line: 0.46 }), null); bangs(k, c, { n: 7, spread: 1.15, end: 0.16, arch: 0.05, w: 0.135 }); sides(k, c, { a: 1.28, end: -0.72, w: 0.13 });
    each((s) => { // 高高的雙馬尾
      for (let i = 0; i < 4; i++) t.add(lock(P3(s * 0.5, 0.26, -0.18), P3(s * (0.88 + i * 0.03), 0.1 - i * 0.05, -0.2 + i * 0.09), P3(s * (0.72 + i * 0.035), -0.72 + i * 0.07, -0.18 + i * 0.1), 0.14, 0.1, c, { center: P3(s * 0.4, -0.2, -0.1), seg: 8 }), null);
      bow(k, '#ffffff', [s * 0.56, 0.3, -0.12], 0.9);
    });
    round(9, -1.2, 1.2, (a) => k.add(G.ball(10), WHITE, [Math.sin(a) * 0.64, Math.cos(a) * 0.64 + 0.01, 0.12], [0.1, 0.1, 0.05], [0, 0, -a])); k.add(G.ring(0.06, 0.42), shade('#40386c', 0.9, 1.3), [0, 0, 0.14], [0.6, 0.605, 1.4], [0, 0, 0.25]);
    bow(k, '#e2486a', [0, 0.63, 0.19], 0.75);
  },
  beggar(k, t, c) {
    k.add(scalp(c, { line: 0.45, back: -0.5 }), null); bangs(k, c, { n: 7, spread: 1.25, end: 0.2, arch: 0.05, w: 0.13, len: [0.06, -0.07, 0.04, -0.03, 0.06, -0.05, 0.03] }); sides(k, c, { a: 1.3, end: -0.45, w: 0.12, n: 2 });
    round(7, 1.8, 4.48, (a, i) => k.add(lock(at(a, 0.1, 1.08), at(a, -0.2, 1.3), at(a, -0.5 - (i % 2) * 0.12, 1.42), 0.13, 0.06, c), null));
    const h = ['#5f4a30', '#a8875a'];
    k.add(G.cap(0.5, 24), h, [0.02, 0.34, -0.04], [0.63, 0.36, 0.62], [-0.12, 0, -0.1]); k.add(G.ball(20), h, [0.03, 0.44, 0.36], [0.42, 0.06, 0.32], [0.24, 0, -0.1]); k.add(G.ring(0.055), ['#4a3822', '#6d5534'], [0.0, 0.35, -0.03], [0.625, 0.615, 1], [PI / 2 - 0.12, 0.1, 0]);
    k.add(G.box(0.1), '#7fae5a', [0.34, 0.55, 0.3], [0.17, 0.15, 0.03], [-0.75, 0.5, 0.2]); k.add(G.box(0.1), '#c9604a', [-0.3, 0.6, 0.22], [0.13, 0.14, 0.03], [-0.85, -0.5, -0.1]); k.add(lock(P3(0.5, 0.42, -0.1), P3(0.72, 0.62, -0.12), P3(0.78, 0.88, -0.18), 0.05, 0.02, '#f0f0e0', { center: P3(0, 0.5, 0) }), null);
    k.add(G.box(0.2), ['#e8d8bc', '#fffaf0'], [0.36, -0.13, 0.415], [0.15, 0.055, 0.02], [0, 0.72, 0.3]);
  },
  strong(k, t, c) {
    k.add(scalp(c, { line: 0.55, back: -0.45 }), null); bangs(k, c, { n: 5, spread: 1.05, end: 0.5, w: 0.16, th: 0.07, arch: 0.1, out: 1.13 });
    k.add(G.ring(0.3), GOLD, [0, 0.62, -0.1], [0.1, 0.1, 0.16], [PI / 2 - 0.2, 0, 0]); round(6, 0, 5.2, (a) => t.add(lock(P3(0, 0.62, -0.1), P3(Math.sin(a) * 0.17, 0.86, -0.12 + Math.cos(a) * 0.17), P3(Math.sin(a) * 0.3, 0.8, -0.14 + Math.cos(a) * 0.3), 0.1, 0.07, c, { center: P3(0, 0.6, -0.1) }), null));
    k.add(G.ring(0.065), ['#d8932a', '#ffe08a'], [0, 0.3, 0], [0.615, 0.615, 1.2], [PI / 2 - 0.14, 0, 0]); each((s) => t.add(lock(P3(0.05 * s, 0.18, -0.6), P3(0.12 * s, 0.05, -0.74), P3(0.2 * s, -0.25, -0.7), 0.07, 0.02, '#ffcb45', { center: P3(0, 0, -0.4), blunt: 0.8 }), null));
    // 大鬍子
    for (const [y0, y1, z, w, n] of [[-0.42, -0.95, 1.16, 0.15, 9], [-0.3, -0.72, 1.12, 0.13, 8]]) round(n, -1.4, 1.4, (a) => { const p = at(a, y0 + 0.16 * Math.abs(Math.sin(a)), 0.98), m = at(a, (y0 + y1) / 2, z + 0.08), e = at(a * 0.8, y1, z); k.add(lock(p, m, P3(e.x, e.y - 0.14 * Math.cos(a), e.z + 0.05), w, 0.09, c, { band: 0.5 }), null); });
    each((s) => k.add(lock(P3(s * 0.0, -0.13, 0.555), P3(s * 0.15, -0.1, 0.6), P3(s * 0.3, -0.2, 0.5), 0.065, 0.045, c, { center: P3(0, 0, 0.3) }), null));
  },
  landlord(k, t, c) {
    k.add(scalp(c, { line: 0.6, back: -0.42, side: 0.2 }), null); each((s) => { for (let i = 0; i < 3; i++) k.add(lock(at(s * (1.12 + i * 0.3), 0.36, 1.07), at(s * (1.2 + i * 0.3), 0.05, 1.22), at(s * (1.1 + i * 0.3), -0.32, 1.2), 0.11, 0.07, c), null); });
    k.add(G.cyl(1, 1.03, 28), ['#123c28', '#25674a'], [0, 0.42, -0.01], [0.76, 0.045, 0.72], [-0.08, 0, 0.08]); each((s) => k.add(G.ball(12), ['#1a4c34', '#2f7a58'], [s * 0.66, 0.46, -0.01], [0.13, 0.05, 0.42], [0, 0, s * 0.6]));
    k.add(G.cyl(1.1, 1, 26), ['#16452f', '#358a62'], [0.05, 0.75, -0.04], [0.43, 0.64, 0.43], [-0.08, 0, 0.08]); k.add(G.cyl(1.01, 1, 26), GOLD, [0.02, 0.52, -0.02], [0.445, 0.1, 0.445], [-0.08, 0, 0.08]);
    k.add(G.ball(12), ['#1c8f6a', '#9affd8'], [0.04, 0.54, 0.43], [0.06, 0.06, 0.035]); k.add(lock(P3(-0.4, 0.56, 0.1), P3(-0.6, 0.72, 0.14), P3(-0.55, 0.98, 0.0), 0.06, 0.025, '#ffd65a', { center: P3(0, 0.6, 0) }), null);
    each((s) => k.add(lock(P3(s * 0.0, -0.13, 0.56), P3(s * 0.18, -0.24, 0.6), P3(s * 0.34, -0.02, 0.47), 0.06, 0.05, c, { center: P3(0, 0, 0.3) }), null));
    k.add(G.ring(0.08), GOLD, [0.232, 0.02, 0.53], [0.155, 0.16, 0.14], [0, 0.38, 0]); t.add(G.ring(0.05, 0.4), GOLD, [0.37, -0.14, 0.42], [0.12, 0.16, 0.12], [0, 0.6, -1.7]);
  },
  officer(k, t, c) {
    k.add(scalp(c, { line: 0.48, back: -0.5 }), null); bangs(k, c, { n: 5, spread: 1.1, end: 0.28, part: 0.8, w: 0.15, arch: 0.12 }); sides(k, c, { a: 1.32, end: -0.36, w: 0.11 });
    t.add(lock(P3(0, -0.12, -0.55), P3(0, -0.42, -0.78), P3(0.02, -0.8, -0.6), 0.13, 0.11, c, { center: P3(0, -0.4, -0.3), seg: 8 }), null); bow(t, '#24468a', [0, -0.22, -0.68], 1.0);
    const b = ['#1a3576', '#3f74d8'];
    k.add(tricorn(...b), null); { const w = 36; for (let i = 0; i < w; i++) { const a = (i / w) * 2 * PI, e = Math.pow(0.5 - 0.5 * Math.cos(3 * a), 0.8), q = 1.0 - 0.36 * e; k.add(G.ball(6), GOLD, [Math.sin(a) * q, 0.375 + 0.36 * e, Math.cos(a) * q], [0.085, 0.024, 0.03], [0, a, 0]); } }
    k.add(G.cap(0.5, 22), b, [0, 0.36, 0], [0.56, 0.42, 0.56]); k.add(G.ball(12), GOLD, [0.46, 0.6, 0.4], [0.08, 0.08, 0.035], [0, 0.85, 0]); k.add(G.ball(8), '#e2486a', [0.485, 0.6, 0.42], [0.04, 0.04, 0.035]);
    t.add(lock(P3(0.34, 0.56, 0.3), P3(0.62, 0.95, 0.2), P3(0.3, 1.12, -0.1), 0.11, 0.05, '#ffffff', { center: P3(0, 0.7, 0) }), null); t.add(lock(P3(0.34, 0.56, 0.28), P3(0.72, 0.8, 0.12), P3(0.62, 0.98, -0.14), 0.09, 0.04, '#e8f0ff', { center: P3(0, 0.7, 0) }), null);
  },
  child(k, t, c) {
    k.add(scalp(c, { line: 0.42, back: -0.5 }), null); bangs(k, c, { n: 5, spread: 1.1, end: 0.2, w: 0.16, arch: 0.02, len: [0, -0.04, 0.05, -0.03, 0] }); sides(k, c, { a: 1.28, end: -0.42, w: 0.13, curl: -0.15 });
    round(5, 2.0, 4.28, (a) => k.add(lock(at(a, 0.0, 1.08), at(a, -0.3, 1.3), at(a, -0.52, 1.4), 0.15, 0.07, c), null));
    const n = ['#2f8fb8', '#86dcf4'];
    k.add(G.cap(0.5, 28), n, [0, 0.2, -0.03], [0.64, 0.56, 0.63], [-0.2, 0, 0]);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; k.add(G.ball(8), ['#e2e8f4', '#ffffff'], [Math.sin(a) * 0.61, 0.24 - Math.cos(a) * -0.12, Math.cos(a) * 0.6 - 0.02], [0.115, 0.09, 0.1], [0, a, 0]); }
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.6; k.add(G.ball(6), '#fff6c8', [Math.sin(a) * 0.56, 0.55 + 0.02 * Math.cos(a), Math.cos(a) * 0.5 + 0.04], [0.04, 0.04, 0.03]); }
    t.add(G.ball(16), ['#ff5d86', '#ffb0c4'], [0, 0.84, -0.18], 0.16); each((s) => { t.add(G.cyl(), n, [s * 0.58, -0.32, 0.1], [0.03, 0.36, 0.03]); t.add(G.ball(10), ['#ff5d86', '#ffb0c4'], [s * 0.58, -0.54, 0.1], 0.075); });
  },
  farmer(k, t, c) {
    k.add(scalp(c, { line: 0.46, back: -0.5 }), null); bangs(k, c, { n: 6, spread: 1.2, end: 0.2, arch: 0.08, part: 0.3, w: 0.15, len: [0, 0.05, -0.05, 0.04, -0.04, 0.02] }); sides(k, c, { a: 1.3, end: -0.36, w: 0.13 });
    round(6, 2.0, 4.28, (a) => k.add(lock(at(a, 0.05, 1.08), at(a, -0.25, 1.28), at(a, -0.5, 1.34), 0.14, 0.07, c), null));
    const w = ['#c98f34', '#ffe392'];
    k.add(G.cyl(0.93, 1.02, 34), w, [0, 0.38, -0.02], [1.0, 0.05, 0.98], [-0.14, 0, 0.06]); for (const q of [0.7, 0.82, 0.95]) k.add(G.ring(0.018), ['#a87228', '#d8a648'], [0, 0.41, -0.02], [q, q, 1], [PI / 2 - 0.14, 0.06, 0]);
    k.add(G.cap(0.5, 26), w, [0, 0.38, -0.03], [0.54, 0.42, 0.54], [-0.14, 0, 0.06]); for (const y of [0.52, 0.62, 0.71]) { const q = 0.55 * Math.sqrt(1 - ((y - 0.38) / 0.43) ** 2); k.add(G.ring(0.02), ['#b87e2c', '#dcae54'], [0, y, -0.03 - (y - 0.38) * 0.14], [q, q, 1], [PI / 2 - 0.14, 0.06, 0]); }
    k.add(G.cyl(0.97, 1, 26), ['#b8323c', '#f0605a'], [0, 0.46, -0.03], [0.555, 0.09, 0.555], [-0.14, 0, 0.06]); flower(k, [0.36, 0.5, 0.42], '#ffffff', 1.5);
  },
};
// 頭巾：蓋住頭頂和後腦
function wrapCap(c) { return scalp(c, { line: 0.6, back: -0.25, side: 0.22, k: 1.17 }); }

// ── 身體（原點在地面）；t 是裙襬、披風等會擺動的部分 ──
const shoe = (k, c, tall = 0) => each((s) => {
  k.add(G.ball(12), shade(c, 0.75, 1.15), [s * 0.115, 0.075, 0.045], [0.092, 0.075, 0.145]); k.add(G.box(0.25), shade(c, 0.4, 0.55), [s * 0.115, 0.02, 0.045], [0.19, 0.045, 0.3]);
  if (tall) { k.add(G.cyl(1.12, 0.95, 14), shade(c, 0.8, 1.1), [s * 0.115, 0.07 + tall / 2, -0.01], [0.085, tall, 0.09]); k.add(G.ring(0.2), shade(c, 1, 1.35), [s * 0.115, 0.07 + tall, -0.01], [0.088, 0.092, 0.12], [PI / 2, 0, 0]); }
});
const legs = (k, c, y = 0.36) => each((s) => k.add(G.cyl(1.05, 0.92, 14), shade(c, 0.85, 1.05), [s * 0.115, y / 2 + 0.04, 0], [0.082, y - 0.04, 0.088]));
const pants = (k, c, cuff) => { k.add(wrap(0.3, 0.6, shade(c), { off: 0.012 }), null); each((s) => { k.add(G.cyl(1.15, 1, 16), shade(c, 0.8, 1.05), [s * 0.115, 0.23, 0], [0.105, 0.24, 0.115]); if (cuff) k.add(G.ring(0.18), shade(cuff), [s * 0.115, 0.125, 0], [0.104, 0.114, 0.14], [PI / 2, 0, 0]); }); };
const torso = (k, c) => k.add(wrap(0.32, 0.95, shade(c, 0.85, 1.05), { off: 0 }), null);
const skirt = (k, c, y0 = 0.14, o = {}) => k.add(wrap(y0, 0.62, shade(c, 0.72, 1.08), { off: 0.014, flare: 0.21, folds: 11, depth: 0.075, pow: 1.0, rows: 9, ...o }), null);
const belt = (k, c, y = 0.6, h = 0.07, o = 0.03) => k.add(wrap(y - h / 2, y + h / 2, shade(c), { off: o, rows: 2 }), null);
const buckle = (k, y = 0.6, z = 0.215) => { k.add(G.box(0.12), GOLD, [0, y, z], [0.12, 0.1, 0.025]); k.add(G.box(0.12), '#5a3a2c', [0, y, z + 0.008], [0.06, 0.045, 0.02]); };
const collar = (k, c, { y = 0.9, w = 0.11, drop = 0.1 } = {}) => each((s) => k.add(G.box(0.25), shade(c, 0.9, 1.05), [s * w * 0.72, y - drop * 0.25, 0.135], [w * 1.25, drop, 0.03], [-0.55, s * 0.45, s * -0.5]));
const ruff = (k, c, y = 0.93, r = 0.17, n = 12) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; k.add(G.ball(8), shade(c, 0.85, 1.04), [Math.sin(a) * r, y + (i % 2) * 0.014, Math.cos(a) * r * 0.92], [0.055, 0.035, 0.055], [0, a, 0]); } };
const apron = (k, c, y0 = 0.2, len = 1.9) => { k.add(wrap(y0, 0.61, shade(c, 0.86, 1.03), { off: 0.034, flare: 0.2, len, folds: 11, depth: 0.05, pow: 1.0 }), null); k.add(wrap(0.6, 0.84, shade(c, 0.93, 1.03), { off: 0.02, len: 1.25, rows: 4 }), null); belt(k, c, 0.6, 0.05, 0.036); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * len; const q = 0.235 + 0.034 + 0.2; k.add(G.ball(8), shade(c, 0.9, 1.05), [Math.sin(a) * q * 1.02, y0 + 0.01, Math.cos(a) * q * 0.92], [0.052, 0.035, 0.03], [0, a, 0]); } };
const cape = (t, c, { y0 = 0.16, len = 3.3, flare = 0.2, inner } = {}) => { t.add(wrap(y0, 0.92, shade(c, 0.7, 1.05), { off: 0.055, c: PI, len, flare, folds: 9, depth: 0.05, pow: 0.9, rows: 9 }), null); if (inner) t.add(wrap(y0 + 0.004, 0.91, shade(inner), { off: 0.03, c: PI, len: len - 0.04, flare, folds: 9, depth: 0.05, pow: 0.9 }), null); };
const coat = (k, c, y0, { gap = 0.55, flare = 0.12, edge } = {}) => { k.add(wrap(y0, 0.93, shade(c, 0.78, 1.06), { off: 0.03, c: PI, len: 2 * PI - gap, flare, folds: 7, depth: 0.03, pow: 1.1, rows: 10 }), null); if (edge) each((s) => k.add(wrap(y0, 0.9, shade(edge), { off: 0.036, c: s * (gap / 2 + 0.05), len: 0.1, flare, pow: 1.1, rows: 10 }), null)); };

const BODIES = {
  girl(k, t, c) {
    legs(k, '#ffffff'); shoe(k, '#d0405e'); each((s) => k.add(G.ring(0.25), '#d0405e', [s * 0.115, 0.13, 0], [0.09, 0.095, 0.1], [PI / 2 + 0.3, 0, 0]));
    torso(k, c); t.add(wrap(0.15, 0.6, ['#e6dcf0', '#ffffff'], { off: 0.0, flare: 0.22, folds: 14, depth: 0.09, pow: 0.9 }), null); skirt(t, c, 0.21); t.add(wrap(0.235, 0.275, ['#fff', '#fff'], { off: 0.165, folds: 11, depth: 0.07, pow: 0, flare: 0, rows: 2 }), null);
    apron(t, '#fff6ee', 0.3, 1.5); belt(k, '#ff5d86', 0.61, 0.06, 0.04); bow(t, '#ff5d86', [0, 0.62, -0.27], 1.7, 0.2); ruff(k, '#ffffff', 0.91, 0.165); bow(k, '#ff5d86', [0, 0.86, 0.2], 0.7, 0.06);
  },
  judge(k, t, c) {
    shoe(k, '#2a2438'); torso(k, c); skirt(t, c, 0.06, { flare: 0.2, folds: 9 }); coat(t, '#241f3c', 0.07, { gap: 0.9, flare: 0.24, edge: '#c03048' });
    k.add(wrap(0.7, 0.93, ['#ebe6f4', '#ffffff'], { off: 0.045, len: 1.5, c: 0, flare: 0.03, rows: 4 }), null); each((s) => k.add(G.box(0.1), WHITE, [s * 0.045, 0.75, 0.255], [0.075, 0.27, 0.02], [-0.06, 0, s * 0.1])); ruff(k, '#ffffff', 0.93, 0.16, 10);
    belt(k, '#c03048', 0.59, 0.08, 0.045); k.add(G.ball(10), GOLD, [0, 0.59, 0.245], [0.05, 0.05, 0.02]);
  },
  minister(k, t, c) {
    pants(k, '#2a3350', '#ffffff'); legs(k, '#f4f0ea', 0.22); shoe(k, '#2b2436'); each((s) => k.add(G.box(0.1), GOLD, [s * 0.115, 0.12, 0.15], [0.085, 0.06, 0.02], [-0.6, 0, 0]));
    torso(k, '#e6dccb'); coat(k, c, 0.2, { gap: 0.75, flare: 0.13, edge: '#d8a83c' }); each((s) => k.add(wrap(0.68, 0.92, shade('#526a9c'), { off: 0.05, c: s * 0.55, len: 0.42, rows: 4 }), null));
    belt(k, '#3a2a2c', 0.55, 0.07, 0.045); buckle(k, 0.55, 0.255); collar(k, '#ffffff', { w: 0.15, drop: 0.14 }); buttons(k, GOLD, 2, 0.75, 0.08); k.add(G.ball(10), ['#c03048', '#ff8094'], [0, 0.865, 0.19], [0.04, 0.05, 0.025]);
    each((s) => k.add(G.ball(10), GOLD, [s * 0.215, 0.875, 0], [0.09, 0.035, 0.09]));
  },
  doctor(k, t, c) {
    pants(k, '#4a5f86'); shoe(k, '#5a4038'); torso(k, '#8fd8d0'); collar(k, '#dff8f4', { w: 0.11, drop: 0.1 }); k.add(G.box(0.2), shade('#2f7f9c'), [0, 0.74, 0.2], [0.06, 0.24, 0.02], [0.02, 0, 0]); k.add(G.ball(8), shade('#2f7f9c'), [0, 0.865, 0.185], [0.045, 0.035, 0.03]);
    coat(t, c, 0.16, { gap: 0.8, flare: 0.13 }); each((s) => { k.add(wrap(0.62, 0.92, ['#dfe6f2', '#ffffff'], { off: 0.045, c: s * 0.5, len: 0.36, rows: 4 }), null); k.add(G.box(0.15), ['#c8d2e4', '#eef2fa'], [s * 0.2, 0.45, 0.235], [0.12, 0.11, 0.025], [0, s * 0.62, 0]); });
    k.add(G.ring(0.075, 0.55), ['#2b3450', '#5a6c94'], [0, 0.85, 0.05], [0.17, 0.2, 0.55], [0.55, 0, PI + 0.1]); k.add(G.cyl(), '#3d4a6c', [0.1, 0.62, 0.24], [0.012, 0.2, 0.012]); k.add(G.cyl(1, 1, 16), ['#aeb9cc', '#ffffff'], [0.1, 0.51, 0.255], [0.045, 0.03, 0.045], [PI / 2, 0, 0]);
    k.add(G.box(0.1), '#e8455a', [-0.15, 0.73, 0.235], [0.075, 0.025, 0.02], [0, -0.6, 0]); k.add(G.box(0.1), '#e8455a', [-0.15, 0.73, 0.235], [0.025, 0.075, 0.02], [0, -0.6, 0]);
  },
  housewife(k, t, c) {
    legs(k, '#fff2e6'); shoe(k, '#8a4a34'); torso(k, '#fff2e2'); k.add(wrap(0.55, 0.8, shade('#3f7fa8'), { off: 0.018, rows: 4 }), null); for (let i = 0; i < 3; i++) each((s) => k.add(G.box(0.2), '#ffe9c0', [s * 0.0, 0.76 - i * 0.065, 0.225], [0.1, 0.012, 0.012], [0, 0, s * 0.45]));
    skirt(t, c, 0.13, { flare: 0.24 }); t.add(wrap(0.15, 0.185, ['#fff', '#fff'], { off: 0.235, folds: 11, depth: 0.07, pow: 0, rows: 2 }), null); apron(t, '#fff8ea', 0.22, 1.9); each((s) => t.add(G.box(0.2), shade('#ffb8a8'), [s * 0.17, 0.42, 0.33], [0.13, 0.12, 0.02], [-0.4, s * 0.45, 0])); flower(t, [0.17, 0.44, 0.35], '#ff7a8c', 0.7);
    bow(t, '#fff8ea', [0, 0.61, -0.27], 1.6, 0.2); ruff(k, '#fff2e2', 0.92, 0.15, 10);
  },
  teller(k, t, c) {
    shoe(k, '#c8862a'); torso(k, '#5b2c9a'); skirt(t, c, 0.08, { flare: 0.25, folds: 12 }); t.add(wrap(0.1, 0.15, GOLD, { off: 0.245, folds: 12, depth: 0.075, pow: 0, rows: 2 }), null); t.add(wrap(0.32, 0.61, shade('#e2486a'), { off: 0.045, flare: 0.2, folds: 8, depth: 0.05, c: 0.5, len: 4.2, pow: 0.9 }), null);
    belt(k, '#ffcb45', 0.61, 0.07, 0.04); round(9, -1.3, 1.3, (a) => t.add(G.ball(8), GOLD, [Math.sin(a) * 0.275, 0.545 - 0.03 * Math.cos(a), Math.cos(a) * 0.25], [0.034, 0.034, 0.014], [0, a, 0]));
    k.add(wrap(0.74, 0.93, shade('#4fc4b4'), { off: 0.045, flare: 0.05, folds: 10, depth: 0.04, rows: 4 }), null); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2; k.add(G.ball(8), GOLD, [Math.sin(a) * 0.19, 0.86 - 0.06 * Math.cos(a), Math.cos(a) * 0.2 + 0.03], 0.026); } k.add(G.ball(10), ['#d02a5c', '#ff8fb0'], [0, 0.765, 0.25], [0.04, 0.052, 0.025]);
    [[0.3, 0.28, 0.3], [-0.26, 0.24, 0.33], [0.05, 0.2, 0.42]].forEach((p) => t.add(G.ball(6), '#ffe08a', p, 0.026));
  },
  priest(k, t, c) {
    shoe(k, '#3c2434'); torso(k, c); skirt(t, c, 0.06, { flare: 0.18, folds: 9 }); cape(t, '#4c2440', { inner: '#b8507c' }); buttons(k, GOLD, 5, 0.8, 0.075);
    each((s) => { t.add(wrap(0.16, 0.9, ['#d8b05a', '#fff0b8'], { off: 0.048, c: s * 0.42, len: 0.3, flare: 0.15, pow: 1.0 }), null); t.add(G.box(0.1), '#a8325a', [s * 0.16, 0.27, 0.355], [0.06, 0.018, 0.02], [-0.35, s * 0.4, 0]); t.add(G.box(0.1), '#a8325a', [s * 0.16, 0.27, 0.355], [0.018, 0.075, 0.02], [-0.35, s * 0.4, 0]); });
    k.add(wrap(0.86, 0.95, WHITE, { off: 0.04, rows: 2 }), null); k.add(G.ring(0.05, 0.5), GOLD, [0, 0.86, 0.09], [0.13, 0.2, 0.7], [0.4, 0, PI]); k.add(G.box(0.15), GOLD, [0, 0.64, 0.255], [0.032, 0.13, 0.025]); k.add(G.box(0.15), GOLD, [0, 0.665, 0.255], [0.09, 0.032, 0.025]); belt(k, '#c8963a', 0.57, 0.045, 0.03);
  },
  tailor(k, t, c) {
    pants(k, '#6b4a78', '#ffd65a'); legs(k, '#fff', 0.2); shoe(k, '#5c3a34'); torso(k, '#fff6e6'); k.add(wrap(0.46, 0.88, shade(c), { off: 0.022, c: PI, len: 5.5, rows: 6 }), null); each((s) => k.add(wrap(0.46, 0.88, GOLD, { off: 0.03, c: s * 0.4, len: 0.05, rows: 6 }), null)); buttons(k, GOLD, 3, 0.74, 0.085);
    bow(k, '#e2486a', [0, 0.87, 0.19], 0.95); collar(k, '#ffffff', { w: 0.12, drop: 0.09, y: 0.92 });
    k.add(wrap(0.8, 0.835, ['#ffe08a', '#fff2b8'], { off: 0.05, rows: 2, stripes: ['#ffe9a0', '#ffe9a0', '#e88f3c'] }), null); each((s) => t.add(G.box(0.1), ['#ffe08a', '#fff2b8'], [s * 0.15, 0.62, 0.235], [0.05, 0.36, 0.014], [0.0, s * 0.45, s * 0.04])); for (let i = 0; i < 4; i++) each((s) => t.add(G.box(0.1), '#c06a28', [s * 0.15, 0.5 + i * 0.075, 0.245], [0.03, 0.008, 0.01], [0, s * 0.45, 0]));
    belt(k, '#5c3a34', 0.44, 0.06, 0.03); k.add(G.ball(10), ['#a82f50', '#ff7a98'], [-0.23, 0.42, 0.1], [0.06, 0.06, 0.06]); k.add(G.ball(6), '#fff', [-0.26, 0.47, 0.13], 0.014);
  },
  maid(k, t, c) {
    legs(k, '#ffffff'); shoe(k, '#2c2440'); torso(k, c); t.add(wrap(0.14, 0.6, ['#d9d2ee', '#ffffff'], { off: 0, flare: 0.26, folds: 15, depth: 0.1, pow: 0.8 }), null); skirt(t, c, 0.2, { flare: 0.25, folds: 12 }); apron(t, '#ffffff', 0.27, 1.8);
    each((s) => { for (let i = 0; i < 4; i++) k.add(G.ball(8), WHITE, [s * (0.15 + i * 0.022), 0.9 - i * 0.055, 0.13 - i * 0.01], [0.055, 0.038, 0.05], [0, 0, s * -0.6]); }); bow(t, '#ffffff', [0, 0.62, -0.28], 2.2, 0.28); collar(k, '#ffffff', { w: 0.13, drop: 0.09, y: 0.925 }); bow(k, '#e2486a', [0, 0.87, 0.19], 0.85, 0.09); k.add(G.ball(8), ['#1c7fb0', '#a0f0ff'], [0, 0.87, 0.225], 0.026);
  },
  beggar(k, t, c) {
    pants(k, '#6f5c44'); each((s) => k.add(G.ball(10), '#eebf96', [s * 0.115, 0.075, 0.045], [0.085, 0.07, 0.135])); each((s) => k.add(wrapBand(s, '#d8c8a4'), null)); torso(k, '#d8c49a'); coat(t, c, 0.24, { gap: 0.9, flare: 0.1 });
    k.add(G.box(0.1), '#7fae5a', [0.19, 0.45, 0.225], [0.13, 0.13, 0.02], [0, 0.7, 0.15]); k.add(G.box(0.1), '#c9604a', [-0.18, 0.66, 0.2], [0.11, 0.11, 0.02], [0, -0.7, -0.15]); k.add(G.box(0.1), '#5a8ab0', [-0.12, 0.27, 0.115], [0.1, 0.1, 0.02], [0, -0.3, 0.1]);
    for (const [x, y, z, r] of [[0.19, 0.515, 0.238, 0.7], [0.19, 0.385, 0.238, 0.7], [-0.18, 0.715, 0.212, -0.7]]) k.add(G.box(0.1), '#fff0c8', [x, y, z], [0.09, 0.01, 0.01], [0, r, 0.1]);
    belt(k, '#cdb07a', 0.55, 0.05, 0.05); t.add(G.cyl(), '#cdb07a', [0.06, 0.45, 0.275], [0.018, 0.18, 0.018], [0.05, 0, 0.12]); k.add(wrap(0.83, 0.95, shade('#c9503f', 0.8, 1.1), { off: 0.055, folds: 6, depth: 0.05, rows: 3, pow: 0.4 }), null); t.add(lock(P3(-0.14, 0.86, 0.19), P3(-0.24, 0.72, 0.28), P3(-0.2, 0.5, 0.29), 0.075, 0.025, '#c9503f', { center: P3(0, 0.7, 0), blunt: 0.7 }), null);
  },
  strong(k, t, c) {
    pants(k, '#4b3a5c'); shoe(k, '#8a4f34', 0.12); k.add(wrap(0.32, 0.95, shade('#e6a878'), { off: 0.03, fat: 1.12 }), null); k.add(wrap(0.32, 0.86, shade(c), { off: 0.042, fat: 1.12 }), null);
    each((s) => { k.add(wrap(0.8, 0.94, shade(c), { off: 0.052, fat: 1.12, c: s * 0.75, len: 0.36, rows: 3 }), null); k.add(G.ball(12), shade('#e6a878', 0.9, 1.06), [s * 0.095, 0.855, 0.185], [0.095, 0.05, 0.055]); });
    k.add(starShape(), GOLD, [0, 0.72, 0.262], [0.09, 0.09, 0.02]); k.add(wrap(0.47, 0.6, shade('#4a2e2a', 0.8, 1.2), { off: 0.065, fat: 1.12, rows: 3 }), null); k.add(G.cyl(1, 1, 22), GOLD, [0, 0.535, 0.29], [0.105, 0.04, 0.105], [PI / 2, 0, 0]); k.add(G.ring(0.14), ['#b0701c', '#d8a03c'], [0, 0.535, 0.312], 0.075);
    each((s) => k.add(G.ball(8), GOLD, [s * 0.19, 0.535, 0.24], 0.024));
  },
  landlord(k, t, c) {
    pants(k, '#8a6a4a', '#ffffff'); legs(k, '#ffffff', 0.2); shoe(k, '#3a2a2c'); each((s) => k.add(G.box(0.1), GOLD, [s * 0.115, 0.115, 0.155], [0.08, 0.055, 0.02], [-0.6, 0, 0]));
    k.add(G.ball(22), ['#d8a83c', '#ffedb0'], [0, 0.6, 0.05], [0.265, 0.28, 0.235]); torso(k, '#ffe6a0'); coat(t, c, 0.17, { gap: 1.35, flare: 0.16, edge: '#ffd65a' }); each((s) => k.add(wrap(0.66, 0.93, shade('#1f6242'), { off: 0.075, c: s * 0.72, len: 0.42, rows: 4 }), null)); buttons(k, ['#a86818', '#ffd070'], 4, 0.78, 0.095);
    each((s) => k.add(G.ball(10), WHITE, [s * 0.03, 0.88 - 0.03, 0.2], [0.06, 0.07, 0.04], [0, 0, s * 0.4])); ruff(k, '#ffffff', 0.93, 0.15, 10); k.add(G.ball(10), ['#1c8f6a', '#9affd8'], [0, 0.89, 0.235], 0.035); t.add(G.ring(0.045, 0.5), GOLD, [0.09, 0.58, 0.29], [0.1, 0.09, 0.6], [0, 0.25, PI]);
  },
  officer(k, t, c) {
    pants(k, '#f4f0ea'); shoe(k, '#2a2436', 0.2); torso(k, '#ffffff'); coat(k, c, 0.22, { gap: 0.5, flare: 0.13, edge: '#ffd65a' }); cape(t, '#c03048', { y0: 0.2, len: 2.7, flare: 0.16, inner: '#ff9a5a' }); each((s) => { k.add(wrap(0.6, 0.92, shade('#e8f0ff'), { off: 0.043, c: s * 0.42, len: 0.26, rows: 4 }), null); buttons(k, GOLD, 3, 0.79, 0.08, s * 0.125); });
    each((s) => { k.add(G.ball(12), GOLD, [s * 0.225, 0.885, 0], [0.11, 0.04, 0.1]); for (let i = 0; i < 5; i++) k.add(G.cyl(), GOLD, [s * 0.32, 0.85, (i - 2) * 0.035], [0.014, 0.07, 0.014], [0, 0, s * 0.2]); });
    belt(k, '#fff4e0', 0.56, 0.075, 0.045); buckle(k, 0.56, 0.255); k.add(G.box(0.2), shade('#fff4e0'), [0, 0.72, 0.232], [0.055, 0.4, 0.014], [0, 0, 0.7]); ruff(k, '#ffffff', 0.94, 0.13, 9); k.add(starShape(), GOLD, [-0.14, 0.73, 0.245], [0.045, 0.045, 0.02], [0, -0.5, 0]);
  },
  child(k, t, c) {
    pants(k, '#3f8fc0', '#ffffff'); shoe(k, '#e2486a', 0.1); k.add(wrap(0.3, 0.95, null || ['#f0a024', '#ffd970'], { off: 0.03, flare: 0.03, rows: 10 }), null); for (const y of [0.42, 0.56, 0.7]) k.add(wrap(y, y + 0.06, ['#fff', '#fff'], { off: 0.036, flare: 0.01, rows: 2 }), null); k.add(G.ring(0.16), ['#e08c1c', '#ffcf5c'], [0, 0.33, 0], [0.265, 0.24, 0.3], [PI / 2, 0, 0]);
    k.add(wrap(0.84, 0.98, shade('#e2486a'), { off: 0.065, folds: 7, depth: 0.04, rows: 3, pow: 0.4 }), null); t.add(lock(P3(0.1, 0.88, 0.2), P3(0.22, 0.7, 0.32), P3(0.18, 0.46, 0.32), 0.075, 0.03, '#e2486a', { center: P3(0, 0.7, 0), blunt: 0.8 }), null); k.add(starShape(), '#fff6c8', [-0.02, 0.63, 0.262], [0.075, 0.075, 0.02]);
  },
  farmer(k, t, c) {
    pants(k, c, '#9fc4f0'); shoe(k, '#8a5a34', 0.1); torso(k, '#f0605a'); k.add(wrap(0.36, 0.94, null || ['#c83c40', '#ff8078'], { off: 0.01, stripes: ['#f26a62', '#f26a62', '#ffd9b0', '#f26a62'], rows: 9 }), null); k.add(wrap(0.34, 0.8, shade(c), { off: 0.03, len: 1.9, rows: 6 }), null); k.add(wrap(0.34, 0.62, shade(c), { off: 0.026, rows: 5 }), null);
    each((s) => { k.add(wrap(0.76, 0.95, shade(c, 0.95, 1.15), { off: 0.035, c: s * 0.62, len: 0.28, rows: 4 }), null); k.add(G.cyl(1, 1, 14), GOLD, [s * 0.125, 0.775, 0.205], [0.032, 0.025, 0.032], [PI / 2, 0, 0]); }); k.add(G.box(0.15), shade(c, 1.0, 1.25), [0, 0.665, 0.218], [0.17, 0.13, 0.022]); for (const y of [0.72]) k.add(G.box(0.1), '#fff0c8', [0, y, 0.232], [0.15, 0.01, 0.01]); k.add(G.box(0.1), '#ffcb45', [-0.115, 0.3, 0.11], [0.11, 0.11, 0.02], [0, -0.2, 0.12]);
    k.add(wrap(0.85, 0.94, shade('#ffd65a'), { off: 0.045, folds: 6, depth: 0.05, rows: 3, pow: 0.4 }), null); k.add(lock(P3(0, 0.88, 0.2), P3(0.02, 0.8, 0.26), P3(0.03, 0.71, 0.25), 0.075, 0.025, '#ffd65a', { center: P3(0, 0.8, 0) }), null);
  },
};
function wrapBand(s, c) { const g = G.ring(0.3).clone(); g.scale(0.09, 0.1, 0.16); g.rotateX(PI / 2); g.translate(s * 0.115, 0.13, 0); const k = new Kit(); k.add(g, shade(c)); return k.parts[0]; }
let starG;
function starShape() {
  if (starG) return starG;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, r = i % 2 ? 0.45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  starG = g.index ? g.toNonIndexed() : g;
  return starG;
}

// ── 手臂（原點在肩膀）和手上的道具 ──
const SLEEVE = {
  girl: ['puff', '#ff86a4', '#ffffff'], judge: ['bell', '#241f3c', '#ffffff'], minister: ['cuff', '#3b4c74', '#d8a83c'], doctor: ['cuff', '#f4f7fb', '#c8d2e4'], housewife: ['roll', '#fff2e2', '#ffffff'],
  teller: ['bell', '#4fc4b4', '#ffd65a'], priest: ['bell', '#6b3a58', '#ffe08a'], tailor: ['roll', '#fff6e6', '#e2486a'], maid: ['puff', '#40386c', '#ffffff'], beggar: ['cuff', '#9a7f56', '#6f5c44'], strong: ['bare', '#e6a878', '#4a2e2a'],
  landlord: ['cuff', '#2f8259', '#ffd65a'], officer: ['cuff', '#2f5fbc', '#ffd65a'], child: ['cuff', '#ffc94a', '#ffffff'], farmer: ['roll', '#f26a62', '#ffd9b0'],
};
const H = [0, -0.4, 0.02]; // 手的位置
const PROPS = {
  girl: (k) => { k.add(G.cyl(1, 0.72, 18), ['#8a5a30', '#d8a864'], [0, -0.55, 0.1], [0.15, 0.15, 0.13]); k.add(G.ring(0.09), ['#8a5a30', '#d8a864'], [0, -0.48, 0.1], [0.15, 0.13, 0.4], [PI / 2, 0, 0]); k.add(G.ring(0.07, 0.5), ['#8a5a30', '#d8a864'], [0, -0.48, 0.1], [0.14, 0.13, 0.4]); flower(k, [-0.05, -0.43, 0.19], '#ff9ab8', 1); flower(k, [0.07, -0.42, 0.17], '#ffffff', 1); flower(k, [0.01, -0.39, 0.12], '#a8d8ff', 1); },
  judge: (k) => { k.add(G.cyl(), BROWN, [0, -0.4, 0.2], [0.022, 0.42, 0.022], [PI / 2, 0, 0]); k.add(G.cyl(1, 1, 16), ['#6a3a24', '#b06a3c'], [0, -0.4, 0.43], [0.085, 0.24, 0.085]); each((s) => k.add(G.ring(0.18), GOLD, [0, -0.4 + s * 0.09, 0.43], [0.085, 0.085, 0.14], [PI / 2, 0, 0])); },
  minister: (k) => { k.add(G.cyl(1, 1, 14), ['#e6d3a8', '#fff6dc'], [0, -0.4, 0.12], [0.05, 0.36, 0.05], [0, 0, 1.2]); each((s) => k.add(G.cyl(), GOLD, [s * 0.175, -0.4 - s * -0.068, 0.12], [0.035, 0.05, 0.035], [0, 0, 1.2])); k.add(G.ring(0.22), '#c03048', [0, -0.4, 0.12], [0.055, 0.055, 0.14], [0, PI / 2 - 0.0, 0]); },
  doctor: (k) => { k.add(G.box(0.18), ['#6a3a2c', '#a8644a'], [0, -0.6, 0.06], [0.15, 0.2, 0.3]); k.add(G.ring(0.12, 0.5), BROWN, [0, -0.5, 0.06], [0.07, 0.08, 0.2], [0, PI / 2, 0]); k.add(G.cyl(1, 1, 18), '#fff', [0.078, -0.6, 0.06], [0.07, 0.012, 0.07], [0, 0, PI / 2]); k.add(G.box(0.1), '#e8455a', [0.086, -0.6, 0.06], [0.012, 0.03, 0.09]); k.add(G.box(0.1), '#e8455a', [0.086, -0.6, 0.06], [0.012, 0.09, 0.03]); },
  housewife: (k) => { k.add(G.cyl(), ['#8a5a30', '#d8a864'], [0, -0.28, 0.1], [0.022, 1.02, 0.022]); k.add(G.cone(12), ['#c98f34', '#ffe392'], [0, -0.72, 0.1], [0.13, 0.26, 0.1]); k.add(G.ring(0.25), '#e2486a', [0, -0.64, 0.1], [0.055, 0.05, 0.1], [PI / 2, 0, 0]); },
  teller: (k) => { k.add(G.ball(18), ['#5a34b8', '#c8a0ff'], [0, -0.42, 0.2], 0.135); k.add(G.ball(8), '#ffffff', [-0.045, -0.36, 0.305], [0.035, 0.026, 0.02]); k.add(starShape(), '#fff0a0', [0.02, -0.44, 0.32], [0.04, 0.04, 0.012]); k.add(G.cyl(0.8, 1.1, 14), GOLD, [0, -0.565, 0.2], [0.075, 0.05, 0.075]); },
  priest: (k) => { k.add(G.cyl(), GOLD, [0, -0.12, 0.1], [0.02, 1.35, 0.02]); k.add(G.ring(0.13), GOLD, [0, 0.62, 0.1], [0.12, 0.12, 0.16]); k.add(G.box(0.15), GOLD, [0, 0.62, 0.1], [0.032, 0.21, 0.03]); k.add(G.box(0.15), GOLD, [0, 0.64, 0.1], [0.15, 0.032, 0.03]); k.add(G.ball(8), ['#c03058', '#ff9ab8'], [0, 0.62, 0.115], 0.03); },
  tailor: (k) => { each((s) => { k.add(G.box(0.3), ['#a8b4cc', '#ffffff'], [s * 0.025, -0.22, 0.12], [0.035, 0.42, 0.015], [0, 0, s * 0.12]); k.add(G.ring(0.24), ['#c03048', '#ff8094'], [s * 0.065, -0.5, 0.12], [0.058, 0.07, 0.1], [0, 0, s * 0.3]); }); k.add(G.ball(8), GOLD, [0, -0.38, 0.135], 0.025); },
  maid: (k) => { k.add(G.cyl(1.06, 1, 26), ['#a8b0c4', '#ffffff'], [0, -0.44, 0.18], [0.2, 0.02, 0.2]); k.add(G.cyl(1.1, 0.8, 16), ['#ffd0dc', '#ffffff'], [0.07, -0.39, 0.22], [0.055, 0.07, 0.055]); k.add(G.ball(14), ['#f0a8bc', '#fff2f6'], [-0.06, -0.37, 0.14], [0.085, 0.075, 0.085]); k.add(G.ball(6), GOLD, [-0.06, -0.29, 0.14], 0.02); k.add(lock(P3(-0.13, -0.38, 0.14), P3(-0.2, -0.37, 0.14), P3(-0.21, -0.29, 0.14), 0.02, 0.02, '#f8c8d6'), null); },
  beggar: (k) => { k.add(G.cap(0.5, 18), ['#c07840', '#6a3a20'], [0, -0.36, 0.17], [0.135, 0.11, 0.135], [PI, 0, 0]); k.add(G.ring(0.09), ['#8a4f2c', '#c98a50'], [0, -0.36, 0.17], [0.135, 0.135, 0.4], [PI / 2, 0, 0]); for (const [x, z] of [[-0.04, 0.15], [0.05, 0.2], [0.01, 0.12]]) k.add(G.cyl(1, 1, 14), GOLD, [x, -0.355, z], [0.045, 0.02, 0.045], [0.2, 0, 0.15]); },
  strong: (k) => { k.add(G.cyl(), ['#5a5f78', '#a8b0c8'], [0, -0.42, 0.05], [0.028, 0.44, 0.028], [0, 0, PI / 2]); each((s) => { k.add(G.ball(16), ['#2c2c44', '#6a6f94'], [s * 0.24, -0.42, 0.05], 0.13); k.add(G.ball(6), '#c8cfe8', [s * 0.21, -0.35, 0.145], [0.03, 0.022, 0.015]); }); },
  landlord: (k) => { k.add(G.cyl(), BROWN, [0, -0.6, 0.08], [0.022, 0.72, 0.022]); k.add(G.ball(14), GOLD, [0, -0.24, 0.08], 0.06); k.add(G.ring(0.2), GOLD, [0, -0.32, 0.08], [0.028, 0.028, 0.1], [PI / 2, 0, 0]); k.add(G.cyl(), GOLD, [0, -0.94, 0.08], [0.028, 0.05, 0.028]); },
  officer: (k) => { k.add(G.cyl(), BROWN, [0, -0.08, 0.1], [0.02, 1.4, 0.02]); k.add(G.cone(4), ['#a8b4cc', '#ffffff'], [0, 0.76, 0.1], [0.06, 0.28, 0.025]); k.add(G.cap(0.5, 16), ['#a8b4cc', '#ffffff'], [0.02, 0.56, 0.1], [0.13, 0.17, 0.018], [0, 0, -PI / 2]); k.add(G.cone(8), ['#c03048', '#ff8094'], [0, 0.44, 0.1], [0.05, 0.12, 0.05]); },
  child: (k) => { k.add(G.cyl(), WHITE, [0, -0.2, 0.12], [0.014, 0.52, 0.014]); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; k.add(G.cone(3), ['#ff5d86', '#5fd0f0', '#ffd65a', '#7fe0ab'][i], [Math.cos(a) * 0.075, 0.1 + Math.sin(a) * 0.075, 0.14], [0.075, 0.15, 0.03], [0, 0, a - PI / 2 + 0.5]); } k.add(G.ball(8), '#fff', [0, 0.1, 0.165], 0.026); },
  farmer: (k) => { k.add(G.cyl(), ['#8a5a30', '#c98f54'], [0, -0.1, 0.09], [0.022, 1.3, 0.022]); k.add(G.box(0.2), ['#8890ac', '#e0e6f6'], [0, 0.55, 0.09], [0.24, 0.035, 0.035]); for (const x of [-0.1, 0, 0.1]) k.add(G.cone(8), ['#a8b4cc', '#ffffff'], [x, 0.69, 0.09], [0.02, 0.27, 0.02]); },
};

function arm(id, side) {
  const [kind, c, d] = SLEEVE[id], L = LOOK[id], k = new Kit();
  if (kind === 'bare') {
    k.add(G.ball(14), shade(c, 0.88, 1.08), [0, -0.06, 0], [0.125, 0.12, 0.12]); k.add(G.ball(14), shade(c, 0.88, 1.08), [0, -0.17, 0.015], [0.105, 0.12, 0.11]); k.add(G.cyl(1.05, 0.8, 14), shade(c, 0.88, 1.05), [0, -0.28, 0], [0.085, 0.16, 0.085]); k.add(G.cyl(1, 1, 14), shade(d, 1, 1.5), [0, -0.33, 0], [0.09, 0.075, 0.09]);
  } else {
    if (kind === 'puff') { k.add(G.ball(16), shade(c, 0.8, 1.1), [0, -0.05, 0], [0.13, 0.12, 0.13]); k.add(G.ring(0.25), shade(d), [0, -0.145, 0], [0.078, 0.078, 0.12], [PI / 2, 0, 0]); k.add(G.cyl(1, 0.85, 12), shade(L.skin), [0, -0.24, 0], [0.062, 0.2, 0.062]); k.add(G.ring(0.3), shade(d), [0, -0.335, 0], [0.058, 0.058, 0.09], [PI / 2, 0, 0]); }
    else if (kind === 'bell') { k.add(G.ball(12), shade(c), [0, -0.02, 0], [0.1, 0.08, 0.1]); k.add(G.cyl(0.62, 1.25, 18), shade(c, 0.7, 1.08), [0, -0.19, 0], [0.125, 0.33, 0.125]); k.add(G.ring(0.12), shade(d), [0, -0.35, 0], [0.152, 0.152, 0.24], [PI / 2, 0, 0]); }
    else { k.add(G.ball(12), shade(c), [0, -0.02, 0], [0.1, 0.09, 0.1]); k.add(G.cyl(1.1, 0.95, 14), shade(c, 0.8, 1.06), [0, -0.17, 0], [0.085, kind === 'roll' ? 0.22 : 0.3, 0.085]); if (kind === 'roll') { k.add(G.ring(0.3), shade(d, 0.9, 1.05), [0, -0.27, 0], [0.076, 0.076, 0.13], [PI / 2, 0, 0]); k.add(G.cyl(1, 0.85, 12), shade(L.skin), [0, -0.31, 0], [0.062, 0.12, 0.062]); } else { k.add(G.cyl(1.08, 1.12, 16), shade(d), [0, -0.315, 0], [0.088, 0.075, 0.088]); if (id === 'minister' || id === 'landlord') k.add(G.ring(0.3), WHITE, [0, -0.36, 0], [0.07, 0.07, 0.1], [PI / 2, 0, 0]); } }
  }
  // 手掌加大拇指
  k.add(G.ball(12), shade(L.skin, 0.93, 1.04), [H[0], H[1] - 0.005, H[2]], [0.076, 0.088, 0.07]); k.add(G.ball(8), shade(L.skin, 0.93, 1.04), [-side * 0.06, H[1] + 0.02, H[2] + 0.045], [0.028, 0.05, 0.03], [0.3, 0, side * 0.5]);
  if (side > 0) PROPS[id]?.(k);
  const g = k.build(mat, 0.015);
  g.position.set(side * (id === 'strong' ? 0.265 : 0.215), 0.85, 0);
  return g;
}

export class Folk {
  constructor(id, cell = weak ? 144 : touch ? 200 : 300) {
    const L = LOOK[id];
    this.id = id;
    this.root = new THREE.Group();
    this.live = new THREE.Group();
    this.root.add(this.live);
    const b = new Kit(), bt = new Kit();
    BODIES[id](b, bt, L.dress);
    b.add(G.cyl(1, 1, 12), shade(L.skin, 0.75, 0.9), [0, 0.95, 0], [0.075, 0.12, 0.075]);
    this.body = b.build(mat, 0.016);
    this.tail = bt.build(mat, 0.016); // 裙襬、披風
    const h = new Kit(), ht = new Kit();
    h.add(headGeo(), shade(L.skin, 0.9, 1.02));
    each((s) => { h.add(G.ball(12), shade(L.skin, 0.9, 1.02), [s * R * 1.02, -0.05, -0.02], [0.055, 0.105, 0.075], [0, 0, s * -0.15]); h.add(G.ball(8), shade(L.skin, 0.68, 0.8), [s * (R * 1.02 + 0.03), -0.05, 0.02], [0.02, 0.055, 0.035]); });
    HEADS[id](h, ht, L.hair);
    if (NAPE.has(id)) nape(h, L.hair);
    this.head = new THREE.Group();
    this.head.position.y = NECK;
    const hm = h.build(mat, 0.018);
    this.hair = ht.build(mat, 0.018); // 辮子、馬尾、羽毛
    hm.position.y = HY;
    this.hair.position.y = HY;
    this.head.add(hm, this.hair);
    this.tex = drawFaces({ ...L }, cell);
    this.tex.repeat.set(1 / COLS, 1 / ROWS);
    this.face = new THREE.Mesh(faceGeo(), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    this.face.position.y = HY;
    this.head.add(this.face);
    this.armL = arm(id, 1);
    this.armR = arm(id, -1);
    this.live.add(this.body, this.tail, this.head, this.armL, this.armR);
    this.big = L.big || 1;
    this.live.scale.setScalar(this.big);
    this.tall = 2.12 * this.big;
    this.hatted = 0;
    this.setFace('calm');
    this.t = Math.random() * 10;
    this.blinkAt = 2 + Math.random() * 3;
    this.restAt = 5 + Math.random() * 9;
    this.mood = 'calm';
    this.act = null;
    this.pose = new Pose();
    this.lag = { x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0 };
  }
  setFace(f) {
    if (this.faceNow === f) return;
    this.faceNow = f;
    const i = Math.max(0, FACES.indexOf(f));
    this.tex.offset.set((i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS);
  }
  // 露出女巫身分時戴上巫婆帽
  wearHat() {
    if (this.hatted) return;
    this.hatted = 1;
    const k = new Kit(), c = ['#3f1c74', '#9a58e0'];
    k.add(G.cyl(0.95, 1.04, 32), c, [0, 0, 0], [0.92, 0.05, 0.92]); k.add(G.hat(20, 0.55), c, [0, 0, 0], [0.56, 1.15, 0.56]); k.add(G.cyl(0.93, 1, 24), ['#d8781c', '#ffc858'], [0, 0.09, 0], [0.555, 0.13, 0.555]); k.add(G.box(), GOLD, [0, 0.1, 0.54], [0.18, 0.15, 0.05]); k.add(G.box(), '#3f1c74', [0, 0.1, 0.555], [0.09, 0.07, 0.05]);
    for (const [x, y, z] of [[0.2, 0.42, 0.28], [-0.16, 0.6, 0.2], [0.24, 0.72, 0.06]]) k.add(starShape(), '#ffe9a0', [x, y, z], [0.05, 0.05, 0.02], [-0.4, x * 2, 0]);
    const m = k.build(mat, 0.02);
    m.position.y = HY + 0.42;
    m.rotation.set(-0.12, 0, -0.08);
    this.head.add(m);
  }
  makeGhost() {
    if (this.ghost) return;
    const gm = new THREE.MeshToonMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.8, emissive: 0x7fb4e8, emissiveIntensity: 0.35 });
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.lathe([[0.36, 0.0], [0.44, 0.1], [0.4, 0.28], [0.42, 0.7], [0.5, 0.95], [0.58, 1.15], [0.62, 1.38], [0.6, 1.6], [0.5, 1.8], [0.36, 1.94], [0.18, 2.02], [0.001, 2.04]], 30), gm);
    const f = new THREE.Mesh(faceGeo(), this.face.material);
    f.position.y = 1.4;
    f.scale.set(1.09, 1, 1.13);
    f.renderOrder = 3;
    g.add(m, f);
    each((s) => { const a = new THREE.Mesh(G.ball(12), gm); a.scale.set(0.12, 0.24, 0.12); a.position.set(s * 0.54, 0.95, 0.1); a.rotation.z = s * 0.7; g.add(a); });
    // 頭上飄著自己的小光圈
    const halo = new THREE.Mesh(G.ring(0.12), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
    halo.scale.setScalar(0.26); halo.position.y = 2.24; halo.rotation.x = PI / 2 - 0.2; g.add(halo);
    this.ghost = g;
    g.scale.setScalar(0.9);
    this.root.add(g);
    this.live.visible = false;
    this.mood = 'happy';
  }
  // 播放動作；名字在 moves.js。沒有這個動作就跳一下
  play(name) { this.act = { name: MOVES[name] ? name : 'hop', t: 0 }; this.restAt = 6 + Math.random() * 9; }
  update(dt) {
    this.t += dt;
    const t = this.t, asleep = this.mood === 'sleep';
    this.blinkAt -= dt;
    if (this.blinkAt < -0.12) this.blinkAt = 2 + Math.random() * 4;
    if (this.ghost) {
      this.setFace(this.blinkAt < 0 ? 'blink' : this.mood);
      this.ghost.position.y = 0.35 + Math.sin(t * 1.7) * 0.12;
      this.ghost.rotation.z = Math.sin(t * 1.1) * 0.06;
      return;
    }
    // 沒事的時候，偶爾做一下自己的招牌動作
    if (!this.act && this.mood === 'calm') { this.restAt -= dt; if (this.restAt < 0) this.play(`${this.id}-idle`); }
    const p = this.pose.step(this, dt, asleep);
    this.setFace(p.face || (this.blinkAt < 0 && this.mood === 'calm' ? 'blink' : this.mood));
    const b = this.big, live = this.live;
    live.position.set(p.x, p.y, p.z);
    live.scale.set(p.sx * b, p.sy * b, p.sx * b);
    live.rotation.set(p.rx, p.ry, p.rz);
    this.head.rotation.set(p.hx, p.hy, p.hz);
    this.armL.rotation.set(p.fL, 0, p.aL);
    this.armR.rotation.set(p.fR, 0, -p.aR);
    // 頭髮和裙子慢半拍跟上，動作停下時還會晃一下
    const g = this.lag, k = Math.min(dt, 0.05);
    const wantX = -(p.y - g.px) / Math.max(k, 0.001) * 0.035 - p.rx * 0.6, wantZ = -(p.ry - g.pz) / Math.max(k, 0.001) * 0.03 - (p.rz + p.hz) * 0.8 + Math.sin(t * 1.6) * 0.025;
    g.px = p.y; g.pz = p.ry;
    g.vx += ((Math.max(-0.5, Math.min(0.5, wantX)) - g.x) * 130 - g.vx * 11) * k; g.x += g.vx * k;
    g.vz += ((Math.max(-0.5, Math.min(0.5, wantZ)) - g.z) * 130 - g.vz * 11) * k; g.z += g.vz * k;
    this.hair.rotation.set(g.x * 0.5, 0, g.z * 0.6);
    this.tail.rotation.set(g.x * 0.16, -g.vz * 0.02, g.z * 0.22);
    this.tail.scale.set(1 + Math.abs(g.x) * 0.22, 1, 1 + Math.abs(g.x) * 0.22);
  }
}

// 開場時把每位角色拍一張大頭照，給選角、名牌與過場動畫用
export function portraits(renderer, ids, size = 256) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff2e0, 0x9a86c9, 2.2));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-2, 3, 4);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  cam.position.set(0.95, 1.72, 4.5);
  cam.lookAt(0, 1.5, 0);
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const px = new Uint8Array(size * size * 4);
  const img = x.createImageData(size, size);
  const out = {};
  const bg = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0, 0);
  for (const id of ids) {
    const f = new Folk(id, weak ? 144 : 200);
    for (const mood of ['calm', 'bold', 'shock', 'happy']) {
      if (mood !== 'calm' && size < 200) continue;
      f.setFace(mood);
      f.head.rotation.z = mood === 'bold' ? -0.08 : 0.03;
      scene.add(f.root);
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
      for (let r = 0; r < size; r++) for (let q = 0; q < size; q++) {
        const a = ((size - 1 - r) * size + q) * 4, b = (r * size + q) * 4;
        const al2 = px[a + 3] || 1;
        for (let k = 0; k < 3; k++) img.data[b + k] = Math.min(255, (px[a + k] * 255) / al2);
        img.data[b + 3] = px[a + 3];
      }
      x.putImageData(img, 0, 0);
      out[mood === 'calm' ? id : `${id}-${mood}`] = c.toDataURL('image/png');
      scene.remove(f.root);
    }
    f.dispose();
  }
  renderer.setRenderTarget(null);
  renderer.setClearColor(bg, al);
  renderer.toneMapping = tm;
  rt.dispose();
  return out;
}
Folk.prototype.dispose = function () {
  this.root.traverse((o) => { if (o.isMesh && o.geometry !== faceGeo()) o.geometry.dispose(); });
  this.tex.dispose();
  this.face.material.dispose();
};
export { INK };
