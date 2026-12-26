// 角色的動作：用關鍵姿勢排出「蓄力 → 出招 → 餘韻」，動作之間會平滑接起來。
// 每一格：[秒, {姿勢}]。x y z 位移、rx ry rz 身體轉向、hx hy hz 頭、a 手往外抬、f 手往前擺、q 壓扁拉長、face 表情
const REST = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, hx: 0, hy: 0, hz: 0, aL: 0.2, aR: 0.2, fL: 0, fR: 0, q: 1 };
const KEYS = Object.keys(REST);
const TAU = Math.PI * 2;
const jump = (t, h, up = {}) => [[t, { q: 0.86 }], [t + 0.12, { y: h, q: 1.08, ...up }], [t + 0.3, { y: 0, q: 0.88, ...up }]];

export const MOVES = {
  hop: [[0, { q: 0.86, aL: 0.4, aR: 0.4, face: 'happy' }], [0.1, { y: 0.02, q: 0.86 }], [0.24, { y: 0.32, q: 1.08, aL: 1.2, aR: 1.2 }], [0.4, { y: 0, q: 0.86, aL: 0.5, aR: 0.5 }], [0.55, {}]],
  cheer: [[0, { q: 0.84, face: 'happy' }], [0.2, { y: 0.44, q: 1.08, aL: 2.6, aR: 2.6 }], [0.42, { y: 0, q: 0.85, aL: 2.3, aR: 2.3 }], [0.62, { y: 0.44, q: 1.08, aL: 2.7, aR: 2.7, ry: 0.4, face: 'sparkle' }], [0.84, { y: 0, q: 0.85, aL: 2.3, aR: 2.3 }], [1.04, { y: 0.48, q: 1.08, aL: 2.7, aR: 2.7, ry: -0.4 }], [1.26, { y: 0, q: 0.86, aL: 2.4, aR: 2.4 }], [1.6, { aL: 2.3, aR: 2.3, hz: 0.12 }], [2.2, { aL: 2.3, aR: 2.3, hz: -0.12 }], [2.5, {}]],
  throw: [[0, { face: 'bold' }], [0.2, { rx: -0.16, ry: -0.5, fR: -3.0, aR: 0.35, fL: -0.7, q: 0.92 }], [0.26, { rx: -0.18, ry: -0.55, fR: -3.1, aR: 0.35, fL: -0.8, q: 0.92 }], [0.36, { rx: 0.26, ry: 0.45, fR: 0.9, aR: 0.3, fL: 0.4, z: 0.12, q: 1.05 }], [0.55, { rx: 0.14, ry: 0.3, fR: 0.6, aR: 0.3, z: 0.08 }], [0.85, {}]],
  hit: [[0, { face: 'shock' }], [0.06, { q: 0.62, rx: -0.3, aL: 1.7, aR: 1.7, z: -0.1 }], [0.18, { q: 1.14, rx: -0.12, aL: 1.3, aR: 1.3, z: -0.12 }], [0.32, { q: 0.93, aL: 0.8, aR: 0.8 }], [0.5, { q: 1.03, hz: 0.12 }], [0.7, { hz: -0.1 }], [1, {}]],
  shake: [[0, { face: 'shock', aL: 0.9, aR: 0.9 }], [0.1, { hz: 0.2, x: 0.04 }], [0.2, { hz: -0.2, x: -0.04 }], [0.3, { hz: 0.18, x: 0.04 }], [0.42, { hz: -0.15, x: -0.03 }], [0.56, { hz: 0.1, x: 0.02 }], [0.75, { hz: -0.06, face: 'sad' }], [1.3, {}]],

  // ── 招牌小動作 ──
  'girl-idle': [[0, { face: 'happy' }], [0.2, { q: 0.93, ry: -0.4 }], [0.5, { ry: 2.4, y: 0.06, aL: 1.0, aR: 1.2 }], [0.95, { ry: TAU, y: 0.02, aL: 0.9, aR: 1.1 }], [1.2, { ry: TAU, hz: 0.18, face: 'wink', aR: 1.0 }], [1.9, { ry: TAU, hz: 0.18, aR: 1.0 }], [2.2, { ry: TAU }]],
  'judge-idle': [[0, { face: 'focus' }], [0.3, { fL: -2.5, aL: 0.3, rx: -0.06 }], [0.42, { fL: -0.9, rx: 0.1, q: 0.95 }], [0.6, { fL: -2.2 }], [0.72, { fL: -0.9, rx: 0.1, q: 0.95, face: 'bold' }], [1.3, { fL: -0.9 }], [1.7, {}]],
  'minister-idle': [[0, { face: 'calm' }], [0.35, { fR: -2.6, aR: 0.5, hx: -0.05 }], [0.7, { fR: -2.3, aR: 0.6, rx: 0.3, hx: 0.12, face: 'happy' }], [1.3, { fR: -2.3, aR: 0.6, rx: 0.3, hx: 0.12 }], [1.7, {}]],
  'doctor-idle': [[0, { face: 'focus' }], [0.35, { fR: -2.1, aR: -0.35, hx: 0.12 }], [0.6, { fR: -2.25, aR: -0.35, hx: -0.04, face: 'bold' }], [1.2, { fR: -2.2, aR: -0.35, hz: 0.1 }], [1.6, {}]],
  'housewife-idle': [[0, { face: 'happy' }], [0.25, { fL: -0.9, aL: 0.5, rz: 0.08 }], [0.55, { fL: 0.2, aL: -0.1, rz: -0.08, ry: 0.25 }], [0.85, { fL: -0.9, aL: 0.5, rz: 0.08, ry: -0.2 }], [1.15, { fL: 0.2, aL: -0.1, rz: -0.08, ry: 0.25 }], [1.5, { fR: -2.4, aR: 0.1, hz: 0.1 }], [1.9, { fR: -2.3, aR: 0.2, hz: 0.1 }], [2.2, {}]],
  'teller-idle': [[0, { face: 'sly' }], [0.4, { fL: -1.5, aL: -0.1, fR: -1.7, aR: 0.1, hx: 0.12 }], [0.9, { fL: -1.6, aL: 0.05, fR: -1.5, aR: 0.4, hx: 0.1, hz: 0.1 }], [1.4, { fL: -1.5, aL: -0.1, fR: -1.8, aR: 0, hz: -0.1 }], [1.9, { fL: -1.6, fR: -1.5, aR: 0.4, face: 'sparkle' }], [2.4, {}]],
  'priest-idle': [[0, { face: 'blink' }], [0.4, { fR: -1.4, aR: -0.45, hx: 0.24 }], [1.6, { fR: -1.4, aR: -0.45, hx: 0.24 }], [1.9, { fR: -1.2, aR: -0.2, face: 'happy' }], [2.4, {}]],
  'tailor-idle': [[0, { face: 'focus' }], [0.3, { fL: -1.6, aL: 0.1 }], [0.42, { fL: -1.8, aL: 0.3 }], [0.54, { fL: -1.6, aL: 0.05 }], [0.66, { fL: -1.8, aL: 0.3 }], [0.78, { fL: -1.6, aL: 0.05 }], [1.1, { fL: -2.2, aL: 0.5, hz: -0.14, face: 'wink' }], [1.7, { fL: -2.2, aL: 0.5, hz: -0.14 }], [2, {}]],
  'maid-idle': [[0, { face: 'calm' }], [0.35, { fL: -0.9, aR: 0.75, q: 0.94, hx: 0.1 }], [0.7, { fL: -0.9, aR: 0.8, q: 0.88, rx: 0.14, hx: 0.16, face: 'happy' }], [1.3, { fL: -0.9, aR: 0.8, q: 0.88, rx: 0.14, hx: 0.16 }], [1.7, { hz: 0.1 }], [2, {}]],
  'beggar-idle': [[0, { face: 'sad' }], [0.3, { fL: -1.5, aL: 0.05, fR: -1.4, aR: -0.1 }], [0.45, { fL: -1.6, x: 0.03 }], [0.6, { fL: -1.45, x: -0.03 }], [0.75, { fL: -1.6, x: 0.03 }], [0.9, { fL: -1.45, x: -0.03, hz: 0.16, face: 'sparkle' }], [1.7, { fL: -1.5, hz: 0.16 }], [2, {}]],
  'strong-idle': [[0, { face: 'angry' }], [0.35, { q: 0.9, fL: -0.3, aL: 0.4 }], [0.6, { q: 1.04, fL: -2.9, aL: 0.35, aR: 1.3 }], [0.9, { fL: -2.6, aL: 0.35, q: 0.97 }], [1.1, { fL: -3.0, aL: 0.35, aR: 1.4, q: 1.04, face: 'bold' }], [1.7, { fL: -3.0, aL: 0.35, aR: 1.4 }], [2.1, {}]],
  'landlord-idle': [[0, { face: 'sly' }], [0.3, { fR: -1.4, aR: 0.2 }], [0.45, { fR: -2.0, aR: 0.3, hx: -0.2 }], [0.95, { fR: -1.4, aR: 0.2, hx: -0.1 }], [1.1, { fR: -1.6, rx: -0.1, face: 'happy' }], [1.35, { rx: -0.1, q: 1.03 }], [1.5, { rx: -0.1, q: 0.97 }], [1.65, { rx: -0.1, q: 1.03 }], [2, {}]],
  'officer-idle': [[0, { face: 'bold' }], [0.2, { q: 0.95 }], [0.35, { fR: -2.35, aR: 0.55, q: 1.04, hx: -0.06 }], [1.2, { fR: -2.35, aR: 0.55, q: 1.02, hx: -0.06 }], [1.4, { q: 0.98 }], [1.6, {}]],
  'child-idle': [[0, { face: 'sparkle' }], ...jump(0.1, 0.22, { fL: -2.4, aR: 1.4 }), ...jump(0.45, 0.28, { fL: -2.6, aR: 1.6, ry: 0.5 }), ...jump(0.8, 0.22, { fL: -2.4, aR: 1.4, ry: -0.4 }), [1.3, { fL: -2.2, hz: 0.18, face: 'happy' }], [1.8, {}]],
  'farmer-idle': [[0, { face: 'calm' }], [0.4, { fR: -2.5, aR: -0.1, hx: -0.12 }], [0.7, { fR: -2.5, aR: 0.25, hx: -0.12 }], [1, { fR: -2.5, aR: -0.1, face: 'happy' }], [1.4, { aR: 0.9, hz: 0.12 }], [2, { aR: 0.9, hz: 0.12 }], [2.3, {}]],

  // ── 絕招：蓄力，出招，擺姿勢 ──
  'girl-ult': [[0, { face: 'blink' }], [0.3, { q: 0.85, aL: 0.1, aR: 0.1, hx: 0.2 }], [0.62, { y: 0.5, q: 1.1, ry: 3.1, aL: 2.0, aR: 2.0, face: 'sparkle' }], [0.95, { ry: TAU, q: 0.86, aL: 1.5, aR: 1.5 }], [1.3, { ry: TAU, aL: 1.3, aR: 1.3, hz: 0.15 }], [1.7, { ry: TAU }]],
  'judge-ult': [[0, { face: 'angry' }], [0.35, { fL: -3.1, rx: -0.22, q: 1.08, y: 0.12 }], [0.5, { fL: -3.2, rx: -0.25, q: 1.1, y: 0.2 }], [0.62, { fL: -0.7, rx: 0.32, q: 0.76 }], [0.8, { fL: -0.8, rx: 0.25, q: 0.92, face: 'bold' }], [1.3, { fL: -0.8, rx: 0.2 }], [1.7, {}]],
  'minister-ult': [[0, { face: 'focus' }], [0.3, { fL: -0.4, aL: 0.9, ry: -0.4 }], [0.5, { fL: -2.0, aL: -0.1, ry: 0.35, rx: 0.12, face: 'bold' }], [1.2, { fL: -1.9, ry: 0.3, rx: 0.1 }], [1.6, {}]],
  'doctor-ult': [[0, { face: 'focus' }], [0.35, { fL: -1.6, aL: 0, q: 0.9, hx: 0.2 }], [0.6, { fL: -2.6, aL: 0.3, fR: -2.6, aR: 0.3, y: 0.3, q: 1.08, face: 'happy' }], [0.85, { fL: -1.7, fR: -1.7, q: 0.88 }], [1.3, { fL: -1.6, fR: -1.6 }], [1.7, {}]],
  'housewife-ult': [[0, { face: 'bold' }], [0.25, { ry: -0.8, fL: -1.0, aL: 0.9 }], [0.75, { ry: TAU * 0.6, fL: -1.2, aL: 1.3, aR: 1.0, q: 0.94 }], [1.15, { ry: TAU, fL: -1.2, aL: 1.3, aR: 1.0 }], [1.35, { ry: TAU, y: 0.2, aL: 0.6, aR: 0.9, face: 'happy' }], [1.8, { ry: TAU }]],
  'teller-ult': [[0, { face: 'sleep' }], [0.4, { fL: -1.5, fR: -1.5, y: 0.18, hx: 0.15 }], [0.8, { fL: -1.8, aL: 0.4, fR: -1.8, aR: 0.4, y: 0.42, hz: 0.1 }], [1.0, { fL: -1.9, aL: 0.9, fR: -1.9, aR: 0.9, y: 0.46, q: 1.05, face: 'sparkle' }], [1.4, { fL: -1.6, fR: -1.6, y: 0.3 }], [1.8, {}]],
  'priest-ult': [[0, { face: 'sleep' }], [0.4, { fL: -0.6, fR: -1.4, aR: -0.4, hx: 0.22, q: 0.93 }], [0.7, { fL: -2.7, aL: 0.2, aR: 1.5, y: 0.14, q: 1.07, hx: -0.2, face: 'happy' }], [1.35, { fL: -2.7, aL: 0.2, aR: 1.5, hx: -0.18 }], [1.8, {}]],
  'tailor-ult': [[0, { face: 'focus' }], [0.2, { fL: -1.5, ry: -0.5 }], [0.32, { fL: -2.2, ry: 0.4 }], [0.44, { fL: -1.3, ry: -0.4 }], [0.56, { fL: -2.3, ry: 0.4 }], [0.9, { ry: TAU, y: 0.35, aL: 1.2, aR: 1.2, face: 'wink' }], [1.3, { ry: TAU, aR: 1.0, fL: -2.2 }], [1.7, { ry: TAU }]],
  'maid-ult': [[0, { face: 'happy' }], [0.3, { q: 0.88, rx: 0.12, aR: 0.8 }], [0.75, { ry: TAU, y: 0.16, fL: -1.2, aR: 1.3 }], [1.0, { ry: TAU, fL: -1.5, q: 0.92, face: 'wink' }], [1.4, { ry: TAU, fL: -1.5, hz: 0.14 }], [1.8, { ry: TAU }]],
  'beggar-ult': [[0, { face: 'sparkle' }], [0.25, { fL: -1.4, fR: -1.4, rx: 0.2, q: 0.85 }], [0.45, { fL: -1.8, fR: -1.8, rx: 0.1, q: 1.06, y: 0.15 }], [0.65, { fL: -1.4, fR: -1.4, rx: 0.2, q: 0.86 }], [0.9, { fL: -2.2, fR: -2.2, y: 0.25, q: 1.08, face: 'happy' }], [1.3, { fL: -1.6, fR: -1.6, hz: 0.15 }], [1.7, {}]],
  'strong-ult': [[0, { face: 'angry' }], [0.35, { q: 0.74, rx: 0.3, fL: -0.8, fR: -0.8 }], [0.6, { q: 1.08, rx: -0.2, fL: -3.0, fR: -3.0 }], [0.85, { q: 1.03, rx: -0.28, fL: -3.1, fR: -3.1, x: 0.03 }], [1.0, { q: 0.9, rx: 0.35, fL: -1.0, fR: -1.0, z: 0.2, face: 'bold' }], [1.35, { aL: 1.4, aR: 1.4, fL: -0.4, fR: -0.4, q: 1.05 }], [1.8, {}]],
  'landlord-ult': [[0, { face: 'sly' }], [0.3, { fL: -1.6, aL: 0.4, rx: -0.12 }], [0.45, { fL: -0.2, q: 0.9 }], [0.7, { aL: 1.3, aR: 1.3, fL: -1.4, fR: -1.4, rx: -0.2, face: 'happy', q: 1.05 }], [0.95, { aL: 1.2, aR: 1.2, fL: -1.4, fR: -1.4, rx: -0.2, q: 0.96 }], [1.15, { aL: 1.3, aR: 1.3, fL: -1.4, fR: -1.4, rx: -0.2, q: 1.04 }], [1.7, {}]],
  'officer-ult': [[0, { face: 'bold' }], [0.25, { fL: -2.6, ry: -0.5, q: 0.92 }], [0.45, { fL: -1.4, ry: 0.4, rx: 0.2, z: 0.3, q: 1.04 }], [1.1, { fL: -1.4, ry: 0.35, rx: 0.16, z: 0.28 }], [1.4, { fR: -2.35, aR: 0.55 }], [1.8, {}]],
  'child-ult': [[0, { face: 'happy' }], [0.25, { fL: -2.2, fR: -2.2, aL: -0.35, aR: -0.35, hx: 0.15, q: 0.9 }], [0.7, { fL: -2.2, fR: -2.2, aL: -0.35, aR: -0.35, hx: 0.15, q: 0.84 }], [0.9, { y: 0.45, q: 1.1, aL: 2.2, aR: 2.2, face: 'sparkle' }], [1.12, { q: 0.84, aL: 1.8, aR: 1.8 }], [1.3, { y: 0.2, aL: 1.8, aR: 1.8, ry: 0.3 }], [1.7, {}]],
  'farmer-ult': [[0, { face: 'bold' }], [0.3, { fL: -0.2, q: 0.82, rx: 0.22 }], [0.55, { fL: -2.9, aL: 0.3, aR: 2.4, y: 0.35, q: 1.1, face: 'happy' }], [0.8, { fL: -2.7, aL: 0.3, aR: 2.3, q: 0.88 }], [1.0, { fL: -2.9, aL: 0.3, aR: 2.5, y: 0.2 }], [1.3, { fL: -2.8, aL: 0.3, aR: 2.4 }], [1.8, {}]],
};
for (const k in MOVES) MOVES[k].ms = MOVES[k][MOVES[k].length - 1][0];

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export class Pose {
  constructor() { this.now = { ...REST, sx: 1, sy: 1 }; this.a = {}; }
  step(folk, dt, asleep) {
    const t = folk.t, n = this.now;
    const br = Math.sin(t * (asleep ? 1.4 : 2.3));
    const want = { ...REST, q: 1 + br * 0.012, hx: (asleep ? 0.32 : 0) + br * 0.014, hz: Math.sin(t * 0.9) * 0.035, hy: asleep ? 0 : Math.sin(t * 0.43) * 0.12, aL: 0.2 + br * 0.03, aR: 0.2 + br * 0.03 };
    let face = null, follow = 14;
    const A = folk.act;
    if (A) {
      A.t += dt;
      const m = MOVES[A.name];
      follow = 34;
      for (const [at, k] of m) if (at <= A.t && k.face) face = k.face;
      let i = 0;
      while (i < m.length - 1 && m[i + 1][0] <= A.t) i++;
      const [t0, p0] = m[i], next = m[i + 1];
      const k = next ? ease(Math.min(1, (A.t - t0) / (next[0] - t0))) : 1;
      for (const key of KEYS) { const a = p0[key] ?? REST[key], b = next ? next[1][key] ?? REST[key] : a; if (p0[key] !== undefined || next?.[1][key] !== undefined) want[key] = a + (b - a) * k; }
      if (A.t >= m.ms) { folk.act = null; if (Math.abs(n.ry) > 5) { n.ry -= TAU * Math.sign(n.ry); want.ry = 0; } }
    }
    // 追著目標姿勢走，任何兩個動作之間都不會瞬間跳過去
    const s = 1 - Math.exp(-dt * follow);
    for (const key of KEYS) n[key] += (want[key] - n[key]) * s;
    n.sy = n.q;
    n.sx = 1 / Math.sqrt(Math.max(0.4, n.q));
    n.face = face;
    return n;
  }
}
