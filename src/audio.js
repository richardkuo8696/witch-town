// 音樂、音效與朗讀。全部即時合成，不用下載任何音檔。
import { store } from './store.js';

let ctx, master, music, room;
const N = (n) => 440 * 2 ** ((n - 69) / 12);

function boot() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = store.sound ? 0.8 : 0;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  music = ctx.createGain();
  music.gain.value = 0.32;
  music.connect(master);
  // 空曠小鎮的回音
  const len = ctx.sampleRate * 1.8;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  room = ctx.createConvolver();
  room.buffer = buf;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  room.connect(wet).connect(master);
}
export function wake() {
  boot();
  if (ctx?.state === 'suspended') ctx.resume();
  if (!timer) schedule();
}
export function applySound() { if (master) master.gain.setTargetAtTime(store.sound ? 0.8 : 0, ctx.currentTime, 0.05); if (!store.voice) speechSynthesis?.cancel(); }

function tone(f, { t = 0, d = 0.3, type = 'sine', v = 0.3, to = null, out = master, a = 0.005 } = {}) {
  if (!ctx) return;
  const s = ctx.currentTime + t;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, s);
  if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(0, s);
  g.gain.linearRampToValueAtTime(v, s + a);
  g.gain.exponentialRampToValueAtTime(0.0008, s + d);
  o.connect(g);
  g.connect(out);
  if (out !== music) g.connect(room);
  o.start(s);
  o.stop(s + d + 0.05);
}
function noise({ t = 0, d = 0.2, v = 0.3, f = 1200, to = null, q = 1, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const s = ctx.currentTime + t;
  const b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate);
  const x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = b;
  const fl = ctx.createBiquadFilter();
  fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, s);
  if (to) fl.frequency.exponentialRampToValueAtTime(to, s + d);
  const g = ctx.createGain();
  g.gain.setValueAtTime(v, s);
  g.gain.exponentialRampToValueAtTime(0.001, s + d);
  src.connect(fl).connect(g);
  g.connect(master);
  g.connect(room);
  src.start(s);
}
const bell = (n, t = 0, v = 0.2, d = 1.1) => { tone(N(n), { t, d, v }); tone(N(n) * 2.01, { t, d: d * 0.6, v: v * 0.35 }); tone(N(n) * 3.9, { t, d: d * 0.25, v: v * 0.15 }); };

export const sfx = {
  tap() { tone(620, { d: 0.09, v: 0.22, to: 900, type: 'triangle' }); },
  back() { tone(520, { d: 0.1, v: 0.2, to: 340, type: 'triangle' }); },
  select() { bell(76, 0, 0.14, 0.4); bell(83, 0.05, 0.12, 0.4); },
  draw() { noise({ d: 0.12, f: 2600, to: 5000, v: 0.2 }); tone(500, { d: 0.12, v: 0.1, to: 760, type: 'triangle' }); },
  turn() { bell(72, 0, 0.2); bell(76, 0.1, 0.2); bell(79, 0.2, 0.22); },
  whoosh() { noise({ d: 0.32, f: 500, to: 3200, v: 0.35, q: 1.4 }); },
  splat() { noise({ d: 0.16, f: 900, to: 180, v: 0.55, type: 'lowpass' }); tone(170, { d: 0.18, v: 0.45, to: 62 }); },
  slash() { noise({ d: 0.2, f: 6000, to: 900, v: 0.45, q: 0.8 }); tone(1500, { d: 0.14, v: 0.12, to: 300, type: 'sawtooth' }); },
  good() { [76, 79, 84].forEach((n, i) => bell(n, i * 0.07, 0.2, 0.7)); },
  nap() { tone(300, { d: 0.6, v: 0.2, to: 150, type: 'triangle' }); tone(260, { t: 0.45, d: 0.6, v: 0.16, to: 120, type: 'triangle' }); },
  gavel() { for (const t of [0, 0.22]) { noise({ t, d: 0.09, f: 700, v: 0.8, type: 'lowpass' }); tone(190, { t, d: 0.13, v: 0.6, to: 90, type: 'triangle' }); } },
  flip() { noise({ d: 0.14, f: 1800, to: 4200, v: 0.3 }); },
  town() { [72, 76, 79].forEach((n) => bell(n, 0, 0.14, 0.9)); },
  star() { [79, 83, 86, 91].forEach((n, i) => bell(n, i * 0.06, 0.16, 0.8)); },
  witch() { [60, 63, 66, 69].forEach((n, i) => tone(N(n), { t: i * 0.05, d: 1.3, v: 0.16, type: 'sawtooth', to: N(n - 5) })); [84, 80, 84, 79, 75].forEach((n, i) => tone(N(n), { t: 0.5 + i * 0.11, d: 0.14, v: 0.14, type: 'square', to: N(n - 3) })); },
  ghost() { tone(420, { d: 0.9, v: 0.25, to: 820, a: 0.1 }); tone(426, { t: 0.06, d: 0.95, v: 0.18, to: 860, a: 0.1 }); },
  night() { bell(48, 0, 0.4, 3); bell(48, 0.9, 0.35, 3); tone(390, { t: 1.6, d: 0.25, v: 0.2, to: 350 }); tone(390, { t: 1.95, d: 0.55, v: 0.2, to: 330 }); },
  morning() { [60, 64, 67, 72, 76, 79].forEach((n, i) => bell(n, i * 0.09, 0.16, 1.2)); },
  wind() { noise({ d: 1.5, f: 400, to: 1800, v: 0.35, q: 2.5 }); noise({ t: 0.4, d: 1.2, f: 1600, to: 300, v: 0.25, q: 3 }); },
  meow() { tone(620, { d: 0.45, v: 0.2, to: 480, type: 'sawtooth', a: 0.08 }); tone(930, { d: 0.4, v: 0.1, to: 700, a: 0.08 }); },
  shield() { bell(88, 0, 0.25, 1); tone(1800, { d: 0.5, v: 0.1, to: 2600 }); },
  win() { [67, 72, 76, 79, 84, 79, 84, 88].forEach((n, i) => bell(n, i * 0.12, 0.24, 1)); },
  lose() { [75, 72, 68, 63].forEach((n, i) => bell(n, i * 0.22, 0.22, 1.2)); },
  pop() { tone(420, { d: 0.12, v: 0.25, to: 880 }); },
};

// ── 背景音樂：音樂盒風格的小調旋律 ──
let timer = 0, bar = 0, mood = 'dusk';
const CHORDS = { dusk: [[57, 64, 69, 72], [53, 60, 69, 72], [55, 62, 67, 71], [52, 59, 68, 71]], night: [[50, 57, 62, 65], [46, 53, 62, 65], [51, 58, 63, 67], [45, 52, 61, 64]] };
const RIFFS = [[0, 2, 3, 2, 1, 2, 3, -1], [3, -1, 2, 1, 2, -1, 1, 0], [0, 1, 2, 3, -1, 3, 2, -1], [3, 2, -1, 1, 0, -1, 1, 2]];
function schedule() {
  timer = setTimeout(schedule, mood === 'night' ? 3200 : 2400);
  if (!ctx || ctx.state !== 'running' || document.hidden || !store.sound) return;
  const beat = mood === 'night' ? 0.4 : 0.3;
  const ch = CHORDS[mood][bar % 4];
  const riff = RIFFS[(bar * 7 + (bar >> 2)) % 4];
  tone(N(ch[0] - 12), { d: beat * 7, v: 0.32, type: 'triangle', out: music, a: 0.03 });
  tone(N(ch[1]), { d: beat * 7, v: 0.07, type: 'triangle', out: music, a: 0.3 });
  riff.forEach((r, i) => { if (r >= 0) { const f = N(ch[r] + 12); tone(f, { t: i * beat, d: 0.9, v: 0.17, out: music }); tone(f * 3, { t: i * beat, d: 0.25, v: 0.03, out: music }); } });
  bar++;
}
export function setMood(m) { mood = m; }

// ── 朗讀 ──
let voice = null;
function findVoice() {
  const vs = window.speechSynthesis?.getVoices() || [];
  const zh = vs.filter((v) => /^(zh|cmn)/i.test(v.lang));
  const tw = zh.filter((v) => /TW|Hant/i.test(v.lang));
  const nice = (l) => l.find((v) => /natural|online|premium|enhanced|google|mei-?jia|美佳|HsiaoChen/i.test(v.name)) || l[0];
  voice = nice(tw) || nice(zh) || null;
}
if (window.speechSynthesis) { findVoice(); speechSynthesis.onvoiceschanged = findVoice; }
export function say(text, { force = false } = {}) {
  if (!window.speechSynthesis || (!store.voice && !force) || !text) return;
  if (!voice) findVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-TW';
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = 1.2;
  u.onstart = () => music?.gain.setTargetAtTime(0.14, ctx.currentTime, 0.1);
  u.onend = u.onerror = () => music?.gain.setTargetAtTime(0.32, ctx.currentTime, 0.4);
  speechSynthesis.speak(u);
}
