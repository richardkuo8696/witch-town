// 音樂、音效與朗讀。全部即時合成，不用下載任何音檔。
import { store } from './store.js';

let ctx, master, music, fx;
const N = (n) => 440 * 2 ** ((n - 69) / 12);

function boot() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = quiet() ? 0 : 0.8;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  fx = ctx.createGain();
  fx.gain.value = fxLevel();
  fx.connect(master);
  music = ctx.createGain();
  music.gain.value = level();
  music.connect(master);
}

// ── 避免回音 ──
// 同一台電腦開兩個視窗時，只有正在用的那個出聲
let other = false, micOn = false, telling = false, onQuiet = () => {}, gate = () => {};
export const quiet = () => other || document.hidden;
export const elsewhere = () => other; // 正在用另一個視窗玩
export const context = () => { boot(); return ctx; };
const tabs = window.BroadcastChannel && new BroadcastChannel('witch-town-sound');
const claim = () => { tabs?.postMessage(1); if (other) { other = false; applySound(); onQuiet(); } };
if (tabs) tabs.onmessage = () => { other = true; window.speechSynthesis?.cancel(); applySound(); onQuiet(); };
addEventListener('focus', claim);
addEventListener('pointerdown', claim, true);
if (document.hasFocus()) claim();
export function setupSound(o) { ({ onQuiet, gate } = o); }
// 開著麥克風時：音樂停、旁白少講，不然朋友會從通話裡再聽到一次
export function setMic(on) { if (micOn === on) return; micOn = on; applySound(); }
export function setTelling(on) { telling = on; }
export function wake() {
  boot();
  if (ctx?.state === 'suspended') ctx.resume();
  if (!timer) schedule();
}
export function applySound() {
  if (ctx) {
    master.gain.setTargetAtTime(quiet() ? 0 : 0.8, ctx.currentTime, 0.05);
    fx.gain.setTargetAtTime(fxLevel(), ctx.currentTime, 0.05);
    music.gain.setTargetAtTime(level(), ctx.currentTime, 0.08);
  }
  if (!store.voice) window.speechSynthesis?.cancel();
}

function tone(f, { t = 0, d = 0.3, type = 'sine', v = 0.3, to = null, out = fx, a = 0.005 } = {}) {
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
  g.connect(fx);
  src.start(s);
}
const bell = (n, t = 0, v = 0.2, d = 1.1) => { tone(N(n), { t, d, v }); tone(N(n) * 2.01, { t, d: d * 0.6, v: v * 0.35 }); tone(N(n) * 3.9, { t, d: d * 0.25, v: v * 0.15 }); };

export const sfx = {
  fire() { noise({ d: 0.9, f: 500, to: 2400, v: 0.4, q: 0.7 }); for (let i = 0; i < 5; i++) noise({ t: 0.1 + i * 0.13, d: 0.04, f: 3000, v: 0.3 }); },
  coins() { [88, 91, 95, 91, 96].forEach((n, i) => bell(n, i * 0.06, 0.13, 0.25)); },
  love() { [72, 76, 79, 83, 88].forEach((n, i) => bell(n, i * 0.09, 0.15, 0.9)); },
  potion() { for (let i = 0; i < 6; i++) tone(260 + i * 70, { t: i * 0.07, d: 0.1, v: 0.18, to: 420 + i * 90 }); },
  goat() { for (let i = 0; i < 6; i++) tone(430 + (i % 2) * 45, { t: i * 0.07, d: 0.08, v: 0.13, type: 'sawtooth' }); },
  drum() { for (let i = 0; i < 14; i++) noise({ t: i * 0.055, d: 0.06, f: 320, v: 0.12 + i * 0.018, type: 'lowpass' }); },
  cheer() { for (let i = 0; i < 7; i++) noise({ t: Math.random() * 0.5, d: 0.5, f: 900 + Math.random() * 900, to: 1500, v: 0.1, q: 3 }); for (let i = 0; i < 22; i++) noise({ t: 0.1 + Math.random() * 1.4, d: 0.03, f: 1500 + Math.random() * 900, v: 0.22 }); },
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
  owl() { tone(392, { d: 0.22, v: 0.2, to: 360 }); tone(392, { t: 0.32, d: 0.5, v: 0.2, to: 340 }); },
  lullaby() { [84, 79, 76, 72, 67].forEach((n, i) => bell(n, i * 0.2, 0.13, 1.4)); },
  call() { bell(64, 0, 0.26, 1.8); bell(71, 0.16, 0.18, 1.8); },
  rooster() { [[620, 760, 0.14], [760, 700, 0.12], [820, 1080, 0.3], [1060, 560, 0.55]].reduce((t, [a, b, d]) => { tone(a, { t, d, v: 0.13, to: b, type: 'sawtooth', a: 0.02 }); return t + d * 0.85; }, 0); },
  morning() { [60, 64, 67, 72, 76, 79].forEach((n, i) => bell(n, i * 0.09, 0.16, 1.2)); },
  wind() { noise({ d: 1.5, f: 400, to: 1800, v: 0.35, q: 2.5 }); noise({ t: 0.4, d: 1.2, f: 1600, to: 300, v: 0.25, q: 3 }); },
  meow() { tone(620, { d: 0.45, v: 0.2, to: 480, type: 'sawtooth', a: 0.08 }); tone(930, { d: 0.4, v: 0.1, to: 700, a: 0.08 }); },
  shield() { bell(88, 0, 0.25, 1); tone(1800, { d: 0.5, v: 0.1, to: 2600 }); },
  win() { [67, 72, 76, 79, 84, 79, 84, 88].forEach((n, i) => bell(n, i * 0.12, 0.24, 1)); },
  lose() { [75, 72, 68, 63].forEach((n, i) => bell(n, i * 0.22, 0.22, 1.2)); },
  pop() { tone(420, { d: 0.12, v: 0.25, to: 880 }); },
};

// ── 背景音樂：自己寫的三首曲子，即時演奏，不用下載 ──
// 首頁與白天是小調華爾滋（神秘又俏皮），夜晚是慢速搖籃曲，結束是大調慶祝版。
const S = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const note = (x) => S[x.slice(0, -1)] + 12 * (Number(x.at(-1)) + 1);
const line = (str) => str.split('|').map((bar) => { let t = 0; return bar.trim().split(/\s+/).map((w) => { const [p, d] = w.split(':'); const e = { t, d: Number(d || 1), n: p === '-' ? null : note(p) }; t += e.d; return e; }); });
const CH = { Am: 'A2 C4 E4', E: 'E2 B3 G#4', Dm: 'D2 A3 F4', Bd: 'B2 D4 F4', C: 'C3 E4 G4', F: 'F2 A3 C4', G: 'G2 B3 D4', Em: 'E2 B3 G4', Bb: 'A#2 D4 F4', Gm: 'G2 A#3 D4', A7: 'A2 C#4 G4' };
const chords = (str) => str.split(' ').map((c) => CH[c].split(' ').map(note));
const waltzA = line('A4 C5 E5 | D5:1.5 C5:.5 B4 | C5 A4 E4 | A4:3 | D5 F5 A5 | G5:1.5 F5:.5 E5 | F5 D5 B4 | G#4:2 B4 | A4 C5 E5 | E5:1.5 D5:.5 B4 | C5 E5 A5 | G5:2 E5 | F5 A5 C6 | A5:1.5 F5:.5 D5 | E5 G#5 B5 | A5:3');
const chordA = chords('Am E Am Am Dm Am Bd E Am E Am C F Dm E Am');
const waltzB = line('G5:2 E5 | D5:1.5 E5:.5 F5 | E5:2 C5 | B4:3 | A4 C5 F5 | E5:2 G5 | F5 E5 D5 | E5:2 G#4');
const chordB = chords('C G Am Em F C Dm E');
const SONG = {
  title: { beats: 3, bpm: 104, mel: [...waltzA, ...waltzB], ch: [...chordA, ...chordB], drums: 0, vol: 0.66 },
  dusk: { beats: 3, bpm: 126, mel: [...waltzA, ...waltzB, ...waltzB.map((b) => b.map((e) => ({ ...e, n: e.n && e.n - 12 })))], ch: [...chordA, ...chordB, ...chordB], drums: 1, vol: 0.55 },
  night: { beats: 4, bpm: 70, mel: line('A5:1.5 F5:.5 D5:2 | -:1 F5 D5 A4 | G5:1.5 D5:.5 A#4:2 | -:1 C#5 E5 G5 | F5:3 E5 | D5:2 A#4:2 | A4:1 A#4 D5 G5 | E5:2 C#5:2'), ch: chords('Dm Bb Gm A7 Dm Bb Gm A7'), pad: 1, vol: 0.6 },
  end: { beats: 3, bpm: 144, mel: line('G5 E5 G5 | C6:2 G5 | A5 F5 A5 | G5:3 | F5 A5 C6 | B5:1.5 A5:.5 G5 | E5 G5 B4 | C5:3'), ch: chords('C C F C F G G C'), drums: 1, vol: 0.66 },
};
let timer = 0, bar = 0, mood = 'title', nextAt = 0;
function pluck(n, t, d, v) { tone(N(n), { t, d, v, type: 'triangle', out: music }); tone(N(n) * 2, { t, d: d * 0.5, v: v * 0.3, out: music }); }
function celesta(n, t, d, v) { const f = N(n); tone(f, { t, d: d + 0.7, v, out: music }); tone(f * 2, { t, d: d * 0.7 + 0.2, v: v * 0.28, out: music }); tone(f * 4.02, { t, d: 0.22, v: v * 0.2, out: music }); }
function playBar(song, i, t0) {
  const q = 60 / song.bpm;
  const c = song.ch[i % song.ch.length];
  tone(N(c[0]), { t: t0, d: q * song.beats * 0.85, v: 0.3, type: 'triangle', out: music, a: 0.015 });
  if (song.pad) {
    for (const n of [c[1], c[2], c[1] + 12]) { tone(N(n), { t: t0, d: q * 4.6, v: 0.055, type: 'triangle', out: music, a: q * 1.4 }); tone(N(n) * 1.004, { t: t0, d: q * 4.6, v: 0.045, out: music, a: q * 1.6 }); }
    [c[1], c[2], c[1] + 12, c[2]].forEach((n, k) => pluck(n + 12, t0 + k * q, 0.8, 0.045));
  } else for (let b = 1; b < song.beats; b++) { pluck(c[1], t0 + b * q, 0.16, 0.1); pluck(c[2], t0 + b * q + 0.012, 0.16, 0.09); }
  for (const e of song.mel[i % song.mel.length]) if (e.n) celesta(e.n, t0 + e.t * q, e.d * q, song.pad ? 0.13 : 0.17);
  if (song.drums) { tick(t0, 0.05, 160); for (let b = 1; b < song.beats; b++) tick(t0 + b * q, 0.035, 6500); if (i % 4 === 3) tick(t0 + (song.beats - 0.5) * q, 0.03, 6500); }
}
let hiss = null;
function tick(t, v, f) {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; }
  const s = ctx.createBufferSource(), g = ctx.createGain(), l = ctx.createBiquadFilter();
  s.buffer = hiss; l.type = f > 1000 ? 'highpass' : 'lowpass'; l.frequency.value = f; g.gain.value = f > 1000 ? v : v * 7;
  s.connect(l).connect(g).connect(music);
  s.start(ctx.currentTime + t);
}
function schedule() {
  timer = setTimeout(schedule, 250);
  if (!ctx || ctx.state !== 'running' || quiet() || !level()) { nextAt = 0; return; }
  const now = ctx.currentTime;
  if (nextAt < now) nextAt = now + 0.08;
  while (nextAt < now + 0.7) {
    const song = SONG[mood];
    playBar(song, bar++, nextAt - now);
    nextAt += (60 / song.bpm) * song.beats;
  }
}
const fxLevel = () => (!store.sound ? 0 : micOn ? 0.4 : 1);
const level = () => (store.music && !micOn ? SONG[mood].vol : 0);
export function setMood(m) {
  if (m === mood) return;
  mood = m;
  bar = 0;
  if (!ctx) return;
  // 舊曲子淡出，新曲子從頭開始
  const old = music;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  setTimeout(() => old.disconnect(), 2500);
  music = ctx.createGain();
  music.gain.value = level();
  music.connect(master);
  nextAt = ctx.currentTime + 0.5;
}
// 切到背景就整個停下來，省電
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

// ── 朗讀 ──
let voice = null, saying = 0;
function findVoice() {
  const vs = window.speechSynthesis?.getVoices() || [];
  const zh = vs.filter((v) => /^(zh|cmn)/i.test(v.lang));
  const tw = zh.filter((v) => /TW|Hant/i.test(v.lang));
  const nice = (l) => l.find((v) => /natural|online|premium|enhanced|google|mei-?jia|美佳|HsiaoChen/i.test(v.name)) || l[0];
  voice = nice(tw) || nice(zh) || null;
}
if (window.speechSynthesis) { findVoice(); speechSynthesis.onvoiceschanged = findVoice; }
export function say(text, { force = false, must = false } = {}) {
  if (!window.speechSynthesis || (!store.voice && !force) || !text || quiet()) return;
  if (micOn && telling && !must) return;
  if (judging && !force) return; // 法官還在說話，不要插嘴
  if (!voice) findVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-TW';
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = 1.2;
  const no = ++saying;
  const done = () => { if (no !== saying) return; clearTimeout(guard); music?.gain.setTargetAtTime(level(), ctx.currentTime, 0.4); gate(false); };
  // 有些手機不會通知唸完了，所以自己也算時間
  const guard = setTimeout(done, 1500 + text.length * 380);
  gate(true); // 唸的時候麥克風先不收音
  u.onstart = () => music?.gain.setTargetAtTime(level() * 0.4, ctx.currentTime, 0.1);
  u.onend = u.onerror = () => setTimeout(done, 250);
  speechSynthesis.speak(u);
}

// ── 法官旁白：像狼人殺一樣，慢、低、一句一句說，句子之間停一下 ──
let judging = 0, judgeGuard = 0;
export const hao = (seat) => `${['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][seat]}號玩家`;
export function judge(...lines) {
  if (!window.speechSynthesis || !store.voice || quiet()) return;
  if (!voice) findVoice();
  if (!judging) { saying++; speechSynthesis.cancel(); }
  gate(true); // 法官說話時大家的麥克風都先不收音，才不會從通話裡再聽到一次
  music?.gain.setTargetAtTime(level() * 0.35, ctx.currentTime, 0.1);
  const done = () => { clearTimeout(judgeGuard); if (!judging) return; judging = 0; music?.gain.setTargetAtTime(level(), ctx.currentTime, 0.5); gate(false); };
  for (const text of lines) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-TW';
    if (voice) u.voice = voice;
    u.rate = 0.82;
    u.pitch = 0.78;
    judging++;
    u.onend = u.onerror = () => { if (judging && !--judging) { judging = 1; setTimeout(() => (judging === 1 ? done() : judging--), 250); } };
    speechSynthesis.speak(u);
  }
  clearTimeout(judgeGuard);
  judgeGuard = setTimeout(done, 2000 + judging * 900 + lines.join('').length * 420);
}
