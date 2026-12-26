// 動漫臉部貼圖：每位角色有自己的眼型、睫毛、眉毛和小特徵，十二種表情。
import { canvasTexture } from './kit.js';

export const FACES = ['calm', 'blink', 'happy', 'shock', 'sad', 'sly', 'bold', 'sleep', 'wink', 'sparkle', 'angry', 'focus'];
export const COLS = 4, ROWS = 3;
const INK = '#2a1b3d', D = 256;

export function drawFaces(o, cell) {
  return canvasTexture(COLS * cell, ROWS * cell, (x) => FACES.forEach((f, i) => {
    x.save();
    x.scale(cell / D, cell / D);
    x.beginPath(); x.rect((i % COLS) * D, Math.floor(i / COLS) * D, D, D); x.clip();
    x.translate((i % COLS) * D + D / 2, Math.floor(i / COLS) * D + D / 2);
    x.lineCap = x.lineJoin = 'round';
    cheeks(x, o, f);
    for (const s of [-1, 1]) { x.save(); x.translate(s * 54, 4); eye(x, o, f, s); x.restore(); }
    nose(x, o);
    mouth(x, o, f);
    x.restore();
  }));
}

function cheeks(x, o, f) {
  const hot = f === 'happy' || f === 'wink' || f === 'sparkle' ? 0.75 : 0.5;
  for (const s of [-1, 1]) {
    const g = x.createRadialGradient(s * 84, 50, 2, s * 84, 50, 27);
    g.addColorStop(0, `rgba(255,92,112,${hot * (o.blush ?? 1)})`); g.addColorStop(1, 'rgba(255,92,112,0)');
    x.fillStyle = g; x.fillRect(s * 84 - 30, 20, 60, 60);
    x.strokeStyle = 'rgba(214,64,92,.55)'; x.lineWidth = 2.6;
    if ((o.blush ?? 1) > 0.6) for (const k of [-7, 0, 7]) { x.beginPath(); x.moveTo(s * 84 + k + 3, 45); x.lineTo(s * 84 + k - 3, 54); x.stroke(); }
    if (o.freckles) { x.fillStyle = 'rgba(160,84,50,.7)'; for (const [a, b] of [[60, 42], [70, 38], [66, 50], [78, 44], [56, 51]]) { x.beginPath(); x.arc(s * a, b, 2.5, 0, 7); x.fill(); } }
    if (o.wrinkle) { x.strokeStyle = 'rgba(120,70,60,.55)'; x.lineWidth = 3; x.beginPath(); x.moveTo(s * 40, 44); x.quadraticCurveTo(s * 54, 50, s * 66, 44); x.stroke(); x.beginPath(); x.moveTo(s * 34, 42); x.quadraticCurveTo(s * 42, 56, s * 36, 68); x.stroke(); }
  }
  if (o.mole) { x.fillStyle = INK; x.beginPath(); x.arc(44, 56, 3, 0, 7); x.fill(); }
}
function nose(x, o) {
  x.strokeStyle = 'rgba(150,72,60,.75)'; x.lineWidth = o.nose === 'big' ? 5 : 3.6;
  x.beginPath();
  if (o.nose === 'big') { x.moveTo(-10, 34); x.quadraticCurveTo(0, 44, 10, 34); } else { x.moveTo(-3, 35); x.quadraticCurveTo(1, 38, 4, 34); }
  x.stroke();
}

const star = (x, cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };

function eye(x, o, f, s) {
  const E = o.eye;
  const w = E.w ?? 29, tilt = (E.tilt ?? 0) + ({ angry: -5, bold: -3, sad: 6 }[f] || 0);
  const lash = E.lash ?? 1;
  // 之後都用「往外側為正」的座標畫，左右自然對稱
  x.scale(s, 1);
  const shut = f === 'happy' || f === 'blink' || f === 'sleep' || (f === 'wink' && s > 0);
  brow(x, o, f);
  if (shut) {
    const up = f === 'happy' || f === 'wink';
    x.strokeStyle = INK; x.lineWidth = 8;
    x.beginPath(); x.moveTo(-w * 0.92, up ? 12 : 0); x.quadraticCurveTo(0, up ? -24 : 22, w * 0.96, up ? 9 : -1); x.stroke();
    x.lineWidth = 5;
    for (let i = 0; i < lash; i++) { const q = 0.96 - i * 0.24; x.beginPath(); x.moveTo(w * q, up ? 6 - i * 6 : 1 + i * 5); x.lineTo(w * q + 9, up ? -1 - i * 9 : 8 + i * 7); x.stroke(); }
    return;
  }
  const lid = { sly: 0.42, bold: 0.16, angry: 0.2, focus: 0.14 }[f] || 0;
  const h = (E.h ?? 39) * (f === 'shock' || f === 'sparkle' ? 1.08 : 1);
  const top = -h * (E.top ?? 1), low = h * 0.86;
  const shape = () => {
    x.beginPath();
    x.moveTo(-w, 8 - tilt * 0.4);
    x.bezierCurveTo(-w * 0.95, top * 0.86, -w * 0.35, top * 1.08, w * 0.08, top);
    x.bezierCurveTo(w * 0.66, top * 0.92, w * 1.02, top * 0.42 + tilt, w * 1.02, 0 + tilt);
    x.bezierCurveTo(w * 0.98, low * 0.72, w * 0.5, low, 0, low);
    x.bezierCurveTo(-w * 0.55, low, -w * 0.96, low * 0.66, -w, 8 - tilt * 0.4);
    x.closePath();
  };
  x.save();
  shape(); x.fillStyle = '#fffdf8'; x.fill(); x.clip();
  const tiny = f === 'shock' ? 0.56 : 1;
  const rx = w * 0.88 * tiny, ry = h * 0.93 * tiny, cy = 0;
  // 虹膜：深色外圈、由暗到亮的漸層、放射細線、下緣反光
  x.fillStyle = E.dark; x.beginPath(); x.ellipse(0, cy, rx, ry, 0, 0, 7); x.fill();
  const g = x.createLinearGradient(0, cy - ry, 0, cy + ry);
  g.addColorStop(0, E.dark); g.addColorStop(0.3, E.dark); g.addColorStop(0.56, E.main); g.addColorStop(1, E.light);
  x.fillStyle = g; x.beginPath(); x.ellipse(0, cy, rx * 0.88, ry * 0.91, 0, 0, 7); x.fill();
  x.save(); x.beginPath(); x.ellipse(0, cy, rx * 0.86, ry * 0.9, 0, 0, 7); x.clip();
  x.strokeStyle = E.light; x.globalAlpha = 0.45; x.lineWidth = 2;
  for (let a = 0.35; a < 2.9; a += 0.32) { x.beginPath(); x.moveTo(Math.cos(a) * rx * 0.5, cy + Math.sin(a) * ry * 0.5); x.lineTo(Math.cos(a) * rx * 0.85, cy + Math.sin(a) * ry * 0.87); x.stroke(); }
  x.globalAlpha = 0.8; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, cy + ry * 0.98, rx * 0.62, ry * 0.26, 0, 0, 7); x.fill();
  x.globalAlpha = 1; x.restore();
  if (f === 'sparkle') { x.fillStyle = '#fff6c8'; star(x, 0, cy - 1, rx * 0.82); }
  else { x.fillStyle = '#1d1230'; x.beginPath(); x.ellipse(0, cy - 1, rx * 0.42, ry * 0.45, 0, 0, 7); x.fill(); }
  // 上眼皮的影子
  const sh = x.createLinearGradient(0, top, 0, top + h * 0.62);
  sh.addColorStop(0, 'rgba(46,28,84,.62)'); sh.addColorStop(1, 'rgba(46,28,84,0)');
  x.fillStyle = sh; x.fillRect(-w - 4, top - 4, w * 2 + 8, h * 0.7);
  // 高光永遠在同一側，才像真的光
  x.scale(s, 1); x.fillStyle = '#fff';
  const wet = f === 'sad' ? 1.35 : 1;
  x.beginPath(); x.ellipse(-rx * 0.4, cy - ry * 0.44, rx * 0.34 * wet, ry * 0.27 * wet, 0.35, 0, 7); x.fill();
  x.beginPath(); x.arc(rx * 0.44, cy + ry * 0.36, rx * 0.17 * wet, 0, 7); x.fill();
  x.beginPath(); x.arc(-rx * 0.02, cy - ry * 0.7, rx * 0.1, 0, 7); x.fill();
  x.scale(s, 1);
  x.restore();
  if (lid) { x.save(); shape(); x.clip(); x.fillStyle = o.skin; x.fillRect(-w - 6, top - 12, w * 2 + 14, h * 1.86 * lid + 12); x.restore(); }
  const ly = top + h * 1.86 * lid;
  // 上睫毛：中間細、外側粗，尾端翹起來
  x.fillStyle = INK;
  x.beginPath();
  if (lid) { x.moveTo(-w * 1.02, ly + 5); x.quadraticCurveTo(0, ly - 8, w * 1.12, ly - 3 + (f === 'angry' || f === 'bold' ? -6 : 2)); x.lineTo(w * 1.02, ly + 9); x.quadraticCurveTo(0, ly + 3, -w * 1.02, ly + 9); }
  else {
    x.moveTo(-w * 1.05, 6 - tilt * 0.4);
    x.bezierCurveTo(-w, top * 0.95, -w * 0.38, top * 1.2, w * 0.08, top * 1.12);
    x.bezierCurveTo(w * 0.7, top * 1.06, w * 1.16, top * 0.5 + tilt, w * 1.24, -6 + tilt);
    x.bezierCurveTo(w * 0.96, top * 0.36 + tilt, w * 0.58, top * 0.82, w * 0.08, top * 0.88);
    x.bezierCurveTo(-w * 0.36, top * 0.95, -w * 0.8, top * 0.7, -w * 1.05, 6 - tilt * 0.4);
  }
  x.closePath(); x.fill();
  x.strokeStyle = INK;
  for (let i = 0; i < lash; i++) { x.lineWidth = 5.5 - i; const a = [w * (1.06 - i * 0.16), (lid ? ly : top * (0.42 + i * 0.25)) + tilt]; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(a[0] + 7, a[1] - 3, a[0] + 11, a[1] - 11 - i * 2); x.stroke(); }
  // 下眼線、雙眼皮
  x.lineWidth = 3.4; x.beginPath(); x.moveTo(w * 0.94, low * 0.5); x.quadraticCurveTo(w * 0.6, low * 1.0, -w * 0.05, low * 1.02); x.stroke();
  if (!lid) { x.strokeStyle = 'rgba(140,72,70,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-w * 0.62, top * 1.18); x.quadraticCurveTo(w * 0.2, top * 1.42, w * 0.9, top * 0.94 + tilt); x.stroke(); }
}

function brow(x, o, f) {
  const B = o.brow, h = o.eye.h ?? 39;
  const y = -(h * (o.eye.top ?? 1)) - 17 + (B.y || 0);
  // [內側, 中間, 外側] 的高低
  const t = { bold: [11, -1, -5], angry: [15, 1, -6], focus: [8, 0, 0], sly: [6, -4, -3], sad: [-9, -2, 8], shock: [-9, -14, -8], happy: [-2, -9, 0], wink: [-2, -8, 0], sparkle: [-5, -11, -3], sleep: [2, -2, 6] }[f] || [0, -6, 1];
  const w = B.w ?? 7;
  x.fillStyle = B.c;
  x.beginPath();
  x.moveTo(-22, y + t[0] - w * 0.6);
  x.quadraticCurveTo(2, y + t[1] - w, 27, y + t[2]);
  x.quadraticCurveTo(2, y + t[1] + w * 0.6, -22, y + t[0] + w * 0.7);
  x.closePath(); x.fill();
}

function mouth(x, o, f) {
  const y = 54;
  x.strokeStyle = INK; x.lineWidth = 4.6;
  const lips = o.lip;
  const open = (w, h, teeth = true) => {
    const p = () => { x.beginPath(); x.moveTo(-w, y - 3); x.quadraticCurveTo(0, y + 2, w, y - 3); x.quadraticCurveTo(w * 0.86, y + h, 0, y + h); x.quadraticCurveTo(-w * 0.86, y + h, -w, y - 3); x.closePath(); };
    x.save(); p(); x.fillStyle = '#8c2438'; x.fill(); x.clip();
    x.fillStyle = '#ff8c94'; x.beginPath(); x.ellipse(0, y + h, w * 0.66, h * 0.46, 0, 0, 7); x.fill();
    if (teeth) { x.fillStyle = '#fff'; x.fillRect(-w, y - 6, w * 2, h * 0.26 + 4); }
    x.restore(); p(); x.stroke();
  };
  const line = (...q) => { x.beginPath(); x.moveTo(q[0], q[1]); x.quadraticCurveTo(q[2], q[3], q[4], q[5]); x.stroke(); };
  if (f === 'happy' || f === 'sparkle') open(19, 25);
  else if (f === 'wink') open(15, 18);
  else if (f === 'bold') open(17, 20);
  else if (f === 'shock') { x.beginPath(); x.ellipse(0, y + 9, 10, 13, 0, 0, 7); x.fillStyle = '#8c2438'; x.fill(); x.stroke(); }
  else if (f === 'sad') { line(-14, y + 9, -5, y - 3, 1, y + 5); line(1, y + 5, 7, y + 10, 14, y + 3); }
  else if (f === 'sly') { line(-18, y + 1, 4, y + 17, 23, y - 9); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(8, y + 5); x.lineTo(12, y + 13); x.lineTo(16, y); x.closePath(); x.fill(); x.lineWidth = 3; x.stroke(); }
  else if (f === 'sleep') { x.beginPath(); x.ellipse(0, y + 5, 5.5, 6.5, 0, 0, 7); x.fillStyle = '#8c2438'; x.fill(); x.stroke(); }
  else if (f === 'angry') { x.beginPath(); x.moveTo(-15, y + 9); x.quadraticCurveTo(0, y - 5, 15, y + 9); x.stroke(); }
  else if (f === 'focus') line(-8, y + 4, 0, y + 1, 9, y + 3);
  else if (o.smile === 'cat') { line(-15, y - 1, -8, y + 9, 0, y); line(0, y, 8, y + 9, 15, y - 1); }
  else line(-12, y, 0, y + 11, 12, y);
  if (lips && !['happy', 'sparkle', 'bold', 'shock', 'wink'].includes(f)) { x.strokeStyle = lips; x.lineWidth = 3; line(-7, y + 11, 0, y + 14, 7, y + 11); }
}
