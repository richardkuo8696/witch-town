// 15 位角色的 Q 版造型：大頭、動漫大眼、賽璐璐上色。每位都用自己的服裝與帽子辨認。
import * as THREE from 'three';
import { Kit, G, toon, canvasTexture, INK } from './kit.js';

const HEAD_Y = 1.42, R = 0.62;
const LOOK = {
  girl: { skin: 0xffe0c9, hair: 0xb5653a, eye: '#3f9a6c', dress: 0xff8fa8, trim: 0xfff3e2 },
  judge: { skin: 0xffdcc0, hair: 0xf4f0ea, eye: '#5b6b8c', dress: 0x33304a, trim: 0xffffff },
  minister: { skin: 0xf3c9a5, hair: 0x4a3328, eye: '#7a4a2a', dress: 0x3d4a66, trim: 0xffffff },
  doctor: { skin: 0xffdcc0, hair: 0x3e5a78, eye: '#2f7fa8', dress: 0xf6f8fa, trim: 0x5cc0b8 },
  housewife: { skin: 0xffe0c9, hair: 0x7a3f2c, eye: '#a8552f', dress: 0x5aa6c9, trim: 0xfff7e6 },
  teller: { skin: 0xb9784f, hair: 0x2c2140, eye: '#c98a1f', dress: 0x7b45b8, trim: 0xffcb45 },
  priest: { skin: 0xf3c9a5, hair: 0xa9a6b4, eye: '#5a5a7a', dress: 0x5a3247, trim: 0xffd65a },
  tailor: { skin: 0xffdcc0, hair: 0xe0a13c, eye: '#3a78c2', dress: 0x3a78b5, trim: 0xffe27a },
  maid: { skin: 0xffe0c9, hair: 0x35294f, eye: '#8a4fc2', dress: 0x3c3560, trim: 0xffffff },
  beggar: { skin: 0xe6b48c, hair: 0x6e5a40, eye: '#6b7a3a', dress: 0x8d7450, trim: 0xb9d07a },
  strong: { skin: 0xe0a070, hair: 0x5a2f22, eye: '#a83a2a', dress: 0xd9473c, trim: 0xffd65a, big: 1.14 },
  landlord: { skin: 0xffd3b0, hair: 0xcfc6bd, eye: '#3f7a4a', dress: 0x2f7a55, trim: 0xffd65a },
  officer: { skin: 0xf3c9a5, hair: 0xd9a24a, eye: '#2f5fb0', dress: 0x2f58a8, trim: 0xffd65a },
  child: { skin: 0xffe3cf, hair: 0xe8843c, eye: '#2f9ac2', dress: 0xffc23c, trim: 0x59b7d8, big: 0.84 },
  farmer: { skin: 0xf0bd92, hair: 0xc75a2c, eye: '#4a8a3a', dress: 0x4f7fc0, trim: 0xf2d08a },
};

const FACES = ['calm', 'blink', 'happy', 'shock', 'sad', 'sly', 'bold', 'sleep'];
function drawFaces(iris, brow) {
  return canvasTexture(1024, 512, (x) => {
    FACES.forEach((f, i) => {
      x.save();
      x.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128);
      x.lineCap = x.lineJoin = 'round';
      const eye = (s) => {
        x.save();
        x.translate(s * 57, 4);
        x.strokeStyle = x.fillStyle = '#2a1b3d';
        x.lineWidth = 9;
        const arc = (up) => { x.beginPath(); x.moveTo(-25, up ? 9 : -2); x.quadraticCurveTo(0, up ? -26 : 22, 25, up ? 9 : -2); x.stroke(); };
        if (f === 'happy') arc(true);
        else if (f === 'blink' || f === 'sleep') arc(false);
        else if (f === 'shock') {
          x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, 25, 33, 0, 0, 7); x.fill(); x.stroke();
          x.fillStyle = '#2a1b3d'; x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fill();
        } else {
          const h = f === 'sly' ? 24 : f === 'bold' ? 31 : 36;
          x.save();
          x.beginPath(); x.ellipse(0, 0, 25, 36, 0, 0, 7); x.clip();
          x.fillStyle = '#2a1b3d'; x.fillRect(-30, -40, 60, 80);
          const g = x.createLinearGradient(0, -20, 0, 36);
          g.addColorStop(0, '#2a1b3d'); g.addColorStop(0.35, iris); g.addColorStop(1, '#fff6d8');
          x.fillStyle = g; x.beginPath(); x.ellipse(0, 4, 20, 29, 0, 0, 7); x.fill();
          x.fillStyle = '#2a1b3d'; x.beginPath(); x.ellipse(0, 2, 9, 14, 0, 0, 7); x.fill();
          x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-8, -14, 8, 11, 0.3, 0, 7); x.fill();
          x.beginPath(); x.arc(9, 15, 5, 0, 7); x.fill();
          x.restore();
          if (h < 36) { x.globalCompositeOperation = 'destination-out'; x.fillRect(-40, -60, 80, 60 - h + 8); x.globalCompositeOperation = 'source-over'; }
          x.lineWidth = 10;
          x.beginPath();
          if (f === 'bold' || f === 'sly') { x.moveTo(-s * 27, -h + 14); x.lineTo(s * 27, -h - (f === 'bold' ? 4 : 0) + (f === 'bold' ? 0 : 4)); if (f === 'bold') { x.moveTo(-s * 27, -h + 14); } } else { x.moveTo(-27, -14); x.quadraticCurveTo(-18, -38, 2, -37); x.quadraticCurveTo(20, -37, 27, -16); }
          x.stroke();
          x.lineWidth = 6; x.beginPath(); x.moveTo(s * 26, -18); x.lineTo(s * 37, -25); x.stroke(); // 睫毛
        }
        x.strokeStyle = brow; x.lineWidth = 9; x.beginPath();
        const t = { bold: [-46, -62], sly: [-44, -58], sad: [-66, -50], shock: [-62, -62] }[f] || [-56, -58];
        x.moveTo(-s * 20, t[0]); x.quadraticCurveTo(0, Math.min(...t) - 7, s * 22, t[1]); x.stroke();
        x.restore();
      };
      eye(-1); eye(1);
      for (const s of [-1, 1]) {
        const g = x.createRadialGradient(s * 86, 44, 2, s * 86, 44, 24);
        g.addColorStop(0, 'rgba(255,95,110,.6)'); g.addColorStop(1, 'rgba(255,95,110,0)');
        x.fillStyle = g; x.fillRect(s * 86 - 26, 18, 52, 52);
      }
      x.strokeStyle = '#2a1b3d'; x.lineWidth = 7;
      x.beginPath();
      const open = (w, h, c = '#b3303f') => { x.moveTo(-w, 52); x.quadraticCurveTo(0, 46, w, 52); x.quadraticCurveTo(w * 0.8, 52 + h, 0, 52 + h); x.quadraticCurveTo(-w * 0.8, 52 + h, -w, 52); x.fillStyle = c; x.fill(); x.stroke(); };
      if (f === 'happy') open(20, 28);
      else if (f === 'bold') open(17, 22);
      else if (f === 'shock') { x.ellipse(0, 64, 12, 16, 0, 0, 7); x.fillStyle = '#b3303f'; x.fill(); x.stroke(); }
      else if (f === 'sad') { x.moveTo(-14, 66); x.quadraticCurveTo(0, 52, 14, 66); x.stroke(); }
      else if (f === 'sly') { x.moveTo(-20, 52); x.quadraticCurveTo(4, 74, 24, 44); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(8, 60); x.lineTo(13, 71); x.lineTo(18, 54); x.fill(); }
      else if (f === 'sleep') { x.ellipse(0, 60, 6, 7, 0, 0, 7); x.stroke(); }
      else { x.moveTo(-13, 54); x.quadraticCurveTo(0, 66, 13, 54); x.stroke(); }
      x.restore();
    });
  });
}
const faceGeo = new THREE.SphereGeometry(R * 1.012, 20, 14, Math.PI / 2 - 0.92, 1.84, Math.PI / 2 - 0.78, 1.56);

const skinMat = toon(), clothMat = skinMat;

function hair(k, id, c) {
  const L = LOOK[id];
  const bang = (n, spread, len, lift = 0) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * spread; k.add(G.ball(10), c, [Math.sin(a) * R * 0.97, HEAD_Y + 0.36 + lift - Math.abs(a) * 0.16, Math.cos(a) * R * 0.94], [0.15, len, 0.1], [0.32, a, -a * 0.35]); } };
  const cap = (t = 0.52, tilt = -0.5) => k.add(G.cap(t), c, [0, HEAD_Y + 0.02, -0.02], [R * 1.1, R * 1.08, R * 1.1], [tilt, 0, 0]);
  switch (id) {
    case 'girl':
      cap(); bang(5, 1.7, 0.22);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add(G.ball(10), c, [s * (0.62 + i * 0.03), HEAD_Y - 0.12 - i * 0.2, 0.05 + i * 0.02], [0.15 - i * 0.012, 0.14, 0.14]);
      for (const s of [-1, 1]) { k.add(G.ball(8), L.dress, [s * 0.72, HEAD_Y - 0.83, 0.1], [0.12, 0.07, 0.07], [0, 0, 0.5]); k.add(G.ball(8), L.dress, [s * 0.72, HEAD_Y - 0.83, 0.1], [0.12, 0.07, 0.07], [0, 0, -0.5]); }
      for (const s of [-1, 1]) k.add(G.ball(10), 0xff5d78, [s * 0.17, HEAD_Y + 0.66, 0.1], [0.19, 0.13, 0.08], [0, 0, s * 0.45]);
      k.add(G.ball(8), 0xffcb45, [0, HEAD_Y + 0.65, 0.13], 0.08);
      break;
    case 'judge':
      cap(0.5); bang(5, 1.5, 0.12, 0.1);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add(G.ball(10), c, [s * (0.6 + (i === 3 ? 0.03 : 0)), HEAD_Y + 0.12 - i * 0.22, 0.08], [0.17, 0.13, 0.17]);
      break;
    case 'minister':
      cap(0.5); bang(5, 1.6, 0.16);
      k.add(G.cyl(1, 1, 22), 0x2b2f45, [0, HEAD_Y + 0.42, -0.03], [0.86, 0.07, 0.86], [-0.08, 0, 0]);
      k.add(G.cyl(0.8, 1, 18), 0x2b2f45, [0, HEAD_Y + 0.72, -0.05], [0.47, 0.58, 0.47], [-0.08, 0, 0]);
      k.add(G.cyl(0.97, 1, 18), 0xe8e2d4, [0, HEAD_Y + 0.52, -0.035], [0.49, 0.14, 0.49], [-0.08, 0, 0]);
      k.add(G.box(), 0xffcb45, [0, HEAD_Y + 0.55, 0.45], [0.2, 0.17, 0.06], [-0.1, 0, 0]);
      break;
    case 'doctor':
      cap(0.54); bang(5, 1.8, 0.24);
      k.add(G.ring(0.09), 0x3b3550, [-0.235, HEAD_Y + 0.0, R * 0.99], [0.2, 0.22, 0.12], [0, -0.28, 0]);
      k.add(G.ring(0.09), 0x3b3550, [0.235, HEAD_Y + 0.0, R * 0.99], [0.2, 0.22, 0.12], [0, 0.28, 0]);
      k.add(G.ring(0.07), 0x8a8fa8, [0, HEAD_Y + 0.27, 0], [R * 1.12, R * 1.12, 0.6], [Math.PI / 2 - 0.12, 0, 0]);
      k.add(G.cyl(), 0xdfe8f2, [0, HEAD_Y + 0.4, R * 1.02], [0.16, 0.05, 0.16], [1.35, 0, 0]);
      break;
    case 'housewife':
      cap(0.5); bang(4, 1.4, 0.2);
      k.add(G.cap(0.5), 0xf25f5c, [0, HEAD_Y + 0.05, -0.05], [R * 1.17, R * 1.14, R * 1.17], [-0.62, 0, 0]);
      for (const s of [-1, 1]) k.add(G.ball(8), 0xf25f5c, [s * 0.14, HEAD_Y + 0.68, 0.24], [0.17, 0.1, 0.07], [0.3, 0, s * 0.6]);
      k.add(G.ball(12), c, [0, HEAD_Y + 0.02, -0.68], 0.24);
      for (const [x, y, z] of [[-0.42, 0.42, 0.24], [0.42, 0.42, 0.24], [-0.6, 0.18, -0.02], [0.6, 0.18, -0.02]]) k.add(G.ball(8), 0xffffff, [x * 1.02, HEAD_Y + y * 1.04, z], 0.06);
      break;
    case 'teller':
      cap(0.52); bang(5, 1.7, 0.2);
      for (const s of [-1, 1]) k.add(G.ball(12), c, [s * 0.5, HEAD_Y - 0.35, -0.12], [0.24, 0.5, 0.26]);
      k.add(G.ring(0.24), L.dress, [0, HEAD_Y + 0.32, 0], [R * 0.95, R * 0.95, 0.8], [Math.PI / 2 - 0.18, 0, 0]);
      k.add(G.ball(14), L.dress, [0, HEAD_Y + 0.44, -0.05], [0.52, 0.4, 0.52]);
      k.add(G.ball(10), 0xffcb45, [0, HEAD_Y + 0.42, R * 1.12], [0.11, 0.14, 0.07]);
      for (const s of [-1, 1]) k.add(G.ring(0.2), 0xffcb45, [s * 0.66, HEAD_Y - 0.24, 0.12], 0.09, [0, 1.2, 0]);
      break;
    case 'priest':
      cap(0.46, -0.65); bang(3, 0.9, 0.1, 0.12);
      k.add(G.cap(0.3), 0x5a3247, [0, HEAD_Y + 0.07, -0.05], [R * 1.13, R * 1.13, R * 1.13], [-0.15, 0, 0]);
      k.add(G.ball(8), 0xffd65a, [0, HEAD_Y + 0.78, -0.15], 0.07);
      for (const s of [-1, 1]) k.add(G.ball(10), c, [s * 0.58, HEAD_Y - 0.02, 0.06], [0.13, 0.26, 0.22]);
      break;
    case 'tailor':
      cap(0.54); bang(5, 1.8, 0.23);
      k.add(G.ball(18), 0xe2503f, [0.12, HEAD_Y + 0.52, -0.05], [0.66, 0.2, 0.62], [0, 0, -0.22]);
      k.add(G.cyl(), 0xe2503f, [0.16, HEAD_Y + 0.76, -0.05], [0.04, 0.14, 0.04]);
      k.add(G.cyl(), 0xdfe8f2, [-0.44, HEAD_Y + 0.5, 0.36], [0.02, 0.5, 0.02], [0.3, 0, 1.1]);
      k.add(G.ball(8), 0xffe27a, [-0.66, HEAD_Y + 0.38, 0.38], 0.06);
      break;
    case 'maid':
      cap(0.55); bang(6, 1.9, 0.21);
      for (const s of [-1, 1]) k.add(G.ball(12), c, [s * 0.53, HEAD_Y - 0.2, 0.0], [0.2, 0.42, 0.32]);
      for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.1; k.add(G.ball(8), 0xffffff, [Math.sin(a) * 0.68, HEAD_Y + Math.cos(a) * 0.7, 0.06], [0.13, 0.13, 0.07]); }
      k.add(G.ring(0.08, 0.36), 0x3c3560, [0, HEAD_Y + 0.02, 0.05], 0.69, [0, 0, 0.44]);
      break;
    case 'beggar':
      cap(0.5); bang(6, 1.9, 0.2);
      for (let i = 0; i < 5; i++) k.add(G.cone(6), c, [(i - 2) * 0.2, HEAD_Y + 0.6 - Math.abs(i - 2) * 0.07, 0.24], [0.08, 0.28, 0.08], [0.6, 0, -(i - 2) * 0.35]);
      k.add(G.cap(0.52), 0x7d6644, [0, HEAD_Y, -0.1], [R * 1.2, R * 1.2, R * 1.2], [-0.85, 0, 0]);
      k.add(G.box(), 0xb9d07a, [0.42, HEAD_Y + 0.5, -0.32], [0.24, 0.24, 0.08], [-0.75, 0.75, 0.3]);
      break;
    case 'strong':
      cap(0.5); bang(5, 1.5, 0.13, 0.1);
      k.add(G.ring(0.11), 0xffd65a, [0, HEAD_Y + 0.27, 0], [R * 1.05, R * 1.05, 0.8], [Math.PI / 2 - 0.15, 0, 0]);
      for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.5; k.add(G.ball(10), c, [Math.sin(a) * 0.52, HEAD_Y - 0.42 + Math.abs(a) * 0.14, Math.cos(a) * 0.5], [0.17, 0.18, 0.15]); }
      break;
    case 'landlord':
      cap(0.48, -0.6);
      k.add(G.cyl(1, 1, 20), 0x24523c, [0, HEAD_Y + 0.44, 0], [0.76, 0.07, 0.76], [-0.06, 0, 0.06]);
      k.add(G.cyl(1.08, 1, 18), 0x24523c, [0.03, HEAD_Y + 0.76, -0.02], [0.45, 0.62, 0.45], [-0.06, 0, 0.06]);
      k.add(G.cyl(1, 1, 18), 0xffd65a, [0.01, HEAD_Y + 0.54, -0.01], [0.475, 0.13, 0.475], [-0.06, 0, 0.06]);
      for (const s of [-1, 1]) { k.add(G.ball(10), c, [s * 0.13, HEAD_Y - 0.17, R * 0.97], [0.17, 0.065, 0.07], [0, 0, s * 0.35]); k.add(G.ball(10), c, [s * 0.58, HEAD_Y + 0.02, 0.05], [0.1, 0.24, 0.18]); }
      k.add(G.ring(0.09), 0xffd65a, [0.235, HEAD_Y + 0.0, R * 0.99], [0.2, 0.22, 0.12], [0, 0.28, 0]);
      break;
    case 'officer':
      cap(0.5); bang(5, 1.7, 0.18);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI; k.add(G.box(0.2), 0x24468a, [Math.sin(a) * 0.38, HEAD_Y + 0.52, Math.cos(a) * 0.38], [0.98, 0.36, 0.09], [0.25 * Math.cos(a), a, 0]); k.add(G.box(0.2), 0xffd65a, [Math.sin(a) * 0.41, HEAD_Y + 0.7, Math.cos(a) * 0.41], [0.99, 0.06, 0.11], [0.25 * Math.cos(a), a, 0]); }
      k.add(G.cap(0.5), 0x24468a, [0, HEAD_Y + 0.42, 0], [0.5, 0.4, 0.5]);
      k.add(G.ball(8), 0xffffff, [0.44, HEAD_Y + 0.8, 0.1], [0.08, 0.3, 0.14], [0, 0, -0.4]);
      k.add(G.ball(10), c, [0, HEAD_Y - 0.3, -0.62], [0.13, 0.3, 0.13]);
      break;
    case 'child':
      cap(0.5); bang(4, 1.3, 0.2);
      k.add(G.cap(0.5), L.trim, [0, HEAD_Y + 0.14, -0.02], [R * 1.15, R * 1.08, R * 1.15], [-0.28, 0, 0]);
      k.add(G.ring(0.17), 0xfff3e2, [0, HEAD_Y + 0.22, 0], [R * 1.08, R * 1.08, 0.8], [Math.PI / 2 - 0.28, 0, 0]);
      k.add(G.ball(12), 0xff6f81, [0, HEAD_Y + 0.86, -0.22], 0.2);
      break;
    case 'farmer':
      cap(0.52); bang(5, 1.8, 0.22);
      k.add(G.cyl(0.94, 1, 24), 0xf2cc6b, [0, HEAD_Y + 0.4, -0.02], [1.0, 0.07, 1.0], [-0.1, 0, 0.05]);
      k.add(G.cap(0.5), 0xf2cc6b, [0, HEAD_Y + 0.4, -0.02], [0.53, 0.44, 0.53], [-0.1, 0, 0.05]);
      k.add(G.cyl(1, 1, 18), 0xd9473c, [0, HEAD_Y + 0.48, -0.02], [0.55, 0.12, 0.55], [-0.1, 0, 0.05]);
      break;
  }
}

function body(k, id) {
  const L = LOOK[id];
  const { dress: d, trim: t } = L;
  const skirt = ['girl', 'housewife', 'maid', 'teller', 'judge', 'priest', 'minister'].includes(id);
  if (skirt) k.add(G.lathe([[0.001, 0.1], [0.5, 0.1], [0.53, 0.16], [0.42, 0.45], [0.29, 0.75], [0.2, 0.95], [0.001, 0.97]]), d);
  else {
    k.add(G.lathe([[0.001, 0.22], [0.3, 0.24], [0.37, 0.42], [0.34, 0.66], [0.22, 0.93], [0.001, 0.96]]), d);
    for (const s of [-1, 1]) k.add(G.cyl(0.9, 1), id === 'farmer' ? d : id === 'child' ? t : 0x4b3f63, [s * 0.16, 0.19, 0], [0.145, 0.26, 0.15]);
  }
  for (const s of [-1, 1]) k.add(G.ball(10), 0x5b3a34, [s * 0.17, 0.08, 0.08], [0.15, 0.1, 0.22]);
  const buttons = (c) => { for (let i = 0; i < 3; i++) k.add(G.ball(8), c, [0, 0.76 - i * 0.16, 0.27 + i * 0.045], 0.036); };
  const apron = (c) => { k.add(G.ball(12), c, [0, 0.42, 0.3], [0.27, 0.32, 0.15], [-0.28, 0, 0]); k.add(G.ring(0.12), c, [0, 0.72, 0], [0.31, 0.31, 0.35], [Math.PI / 2, 0, 0]); };
  switch (id) {
    case 'girl': k.add(G.ring(0.2), t, [0, 0.14, 0], [0.5, 0.5, 0.35], [Math.PI / 2, 0, 0]); k.add(G.ball(8), 0xff5d78, [0, 0.86, 0.23], 0.07); break;
    case 'judge': k.add(G.box(), t, [0, 0.76, 0.24], [0.2, 0.3, 0.05], [-0.2, 0, 0]); k.add(G.box(), 0xb23a48, [0, 0.45, 0.38], [0.12, 0.62, 0.05], [-0.28, 0, 0]); break;
    case 'minister': for (const s of [-1, 1]) k.add(G.box(), t, [s * 0.12, 0.83, 0.2], [0.24, 0.2, 0.05], [-0.4, s * 0.3, s * 0.2]); buttons(0xffd65a); break;
    case 'doctor': k.add(G.box(), t, [0, 0.62, 0.31], [0.17, 0.5, 0.06], [-0.15, 0, 0]); k.add(G.ring(0.12, 0.6), 0x3b3550, [0, 0.84, 0.14], [0.2, 0.26, 0.4], [0.3, 0, 3.7]); k.add(G.ball(8), 0xffd65a, [0.14, 0.6, 0.36], 0.07); break;
    case 'housewife': apron(t); break;
    case 'teller': k.add(G.ring(0.2), t, [0, 0.14, 0], [0.5, 0.5, 0.3], [Math.PI / 2, 0, 0]); for (const [x, y, z] of [[-0.2, 0.5, 0.36], [0.2, 0.36, 0.42], [0.02, 0.62, 0.31]]) k.add(G.ball(6), t, [x, y, z], 0.05); break;
    case 'priest': for (const s of [-1, 1]) k.add(G.box(), t, [s * 0.12, 0.48, 0.36], [0.11, 0.7, 0.05], [-0.3, 0, 0]); k.add(G.box(), 0xffffff, [0, 0.88, 0.2], [0.14, 0.08, 0.06]); break;
    case 'tailor': k.add(G.ring(0.13), t, [0, 0.86, 0.02], [0.25, 0.25, 0.5], [Math.PI / 2 - 0.2, 0, 0]); for (const s of [-1, 1]) k.add(G.box(), t, [s * 0.17, 0.62, 0.29], [0.07, 0.42, 0.04], [-0.12, 0, 0]); break;
    case 'maid': apron(t); k.add(G.ball(8), 0xe2483d, [0, 0.86, 0.24], [0.1, 0.06, 0.06]); break;
    case 'beggar': k.add(G.box(), t, [0.14, 0.5, 0.33], [0.17, 0.17, 0.05], [0, 0.3, 0.2]); k.add(G.box(), 0xc97a4a, [-0.16, 0.7, 0.26], [0.14, 0.14, 0.05], [0, -0.4, -0.2]); k.add(G.ring(0.15), 0xd9bd8a, [0, 0.4, 0], [0.37, 0.37, 0.3], [Math.PI / 2, 0, 0]); break;
    case 'strong': k.add(G.ring(0.2), 0x3b2a3d, [0, 0.38, 0], [0.36, 0.36, 0.4], [Math.PI / 2, 0, 0]); k.add(G.cyl(), t, [0, 0.38, 0.4], [0.13, 0.05, 0.13], [Math.PI / 2, 0, 0]); break;
    case 'landlord': k.add(G.box(), 0xf6ead2, [0, 0.62, 0.3], [0.22, 0.44, 0.06], [-0.12, 0, 0]); k.add(G.ring(0.13, 0.5), t, [0.03, 0.55, 0.35], [0.16, 0.12, 0.2], [0, 0, Math.PI]); k.add(G.ball(8), 0xb23a48, [0, 0.86, 0.25], [0.13, 0.07, 0.06]); break;
    case 'officer': k.add(G.box(), 0xffffff, [0, 0.64, 0.31], [0.14, 0.44, 0.05], [-0.12, 0, 0]); for (const s of [-1, 1]) k.add(G.ball(10), t, [s * 0.29, 0.84, 0], [0.14, 0.06, 0.14]); buttons(t); break;
    case 'child': for (const y of [0.42, 0.6]) k.add(G.ring(0.09), 0xffffff, [0, y, 0], [0.36 - (y - 0.42) * 0.12, 0.36 - (y - 0.42) * 0.12, 0.5], [Math.PI / 2, 0, 0]); break;
    case 'farmer': k.add(G.lathe([[0.001, 0.6], [0.355, 0.6], [0.3, 0.76], [0.22, 0.94], [0.001, 0.97]]), 0xf25f5c); k.add(G.box(), d, [0, 0.66, 0.29], [0.3, 0.26, 0.07], [-0.2, 0, 0]); for (const s of [-1, 1]) k.add(G.ball(8), 0xffd65a, [s * 0.11, 0.75, 0.31], 0.035); break;
  }
}

function arm(id, side) {
  const L = LOOK[id];
  const k = new Kit();
  const bare = id === 'strong';
  const sleeve = { farmer: 0xf25f5c, tailor: 0xfff3e2, child: L.dress, housewife: 0xfff3e2 }[id] ?? L.dress;
  k.add(G.cyl(0.8, 1.15), bare ? L.skin : sleeve, [0, -0.17, 0], [0.095, 0.34, 0.095]);
  if (bare) k.add(G.ball(10), L.skin, [0, -0.12, 0], [0.14, 0.13, 0.13]);
  k.add(G.ball(10), L.skin, [0, -0.39, 0], 0.105);
  if (id === 'teller' && side > 0) { k.add(G.box(), 0xb23a48, [0, -0.4, 0.16], [0.3, 0.36, 0.1], [0.4, 0, 0]); k.add(G.box(), 0xfff3d6, [0.02, -0.4, 0.17], [0.27, 0.32, 0.07], [0.4, 0, 0]); }
  if (id === 'farmer' && side > 0) { k.add(G.cyl(), 0xa66a3a, [0, -0.2, 0.08], [0.03, 1.2, 0.03]); k.add(G.box(), 0xc9cede, [0, 0.42, 0.08], [0.26, 0.05, 0.05]); for (const x of [-0.11, 0, 0.11]) k.add(G.cyl(), 0xc9cede, [x, 0.54, 0.08], [0.022, 0.24, 0.022]); }
  if (id === 'landlord' && side > 0) { k.add(G.cyl(), 0x5b3a34, [0, -0.62, 0.06], [0.03, 0.72, 0.03]); k.add(G.ball(8), 0xffd65a, [0, -0.25, 0.06], 0.075); }
  const g = k.build(clothMat, 0.022);
  g.position.set(side * 0.27, 0.86, 0);
  return g;
}

export class Folk {
  constructor(id) {
    const L = LOOK[id];
    this.id = id;
    this.root = new THREE.Group();
    this.live = new THREE.Group();
    this.root.add(this.live);
    const b = new Kit();
    body(b, id);
    this.body = b.build(clothMat, 0.024);
    const h = new Kit();
    h.add(G.ball(22), L.skin, [0, HEAD_Y, 0], [R, R * 0.95, R]);
    for (const s of [-1, 1]) h.add(G.ball(8), L.skin, [s * R * 0.99, HEAD_Y - 0.06, 0], [0.08, 0.12, 0.09]);
    h.add(G.ball(6), L.skin, [0, HEAD_Y - 0.09, R * 0.99], [0.045, 0.035, 0.05]);
    hair(h, id, L.hair);
    const hm = h.build(skinMat, 0.026);
    hm.position.y = -0.95;
    this.head = new THREE.Group();
    this.head.position.y = 0.95;
    this.head.add(hm);
    this.tex = drawFaces(L.eye, '#' + new THREE.Color(L.hair).multiplyScalar(0.55).getHexString());
    this.tex.repeat.set(0.25, 0.5);
    this.face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false }));
    this.face.position.y = HEAD_Y - 0.95;
    this.face.scale.y = 0.95;
    this.face.renderOrder = 2;
    this.head.add(this.face);
    this.armL = arm(id, 1);
    this.armR = arm(id, -1);
    this.live.add(this.body, this.head, this.armL, this.armR);
    this.live.scale.setScalar(L.big || 1);
    this.tall = 2.1 * (L.big || 1);
    this.hatted = 0;
    this.setFace('calm');
    this.t = Math.random() * 10;
    this.blinkAt = 2 + Math.random() * 3;
    this.mood = 'calm';
    this.act = null;
  }
  setFace(f) {
    if (this.faceNow === f) return;
    this.faceNow = f;
    const i = FACES.indexOf(f);
    this.tex.offset.set((i % 4) * 0.25, 0.5 - Math.floor(i / 4) * 0.5);
  }
  // 露出女巫身分時戴上巫婆帽
  wearHat() {
    if (this.hatted) return;
    this.hatted = 1;
    const k = new Kit();
    k.add(G.cyl(0.96, 1, 24), 0x6a35ad, [0, 0, 0], [0.92, 0.07, 0.92]);
    k.add(G.hat(16, 0.55), 0x6a35ad, [0, 0, 0], [0.56, 1.15, 0.56]);
    k.add(G.cyl(0.93, 1, 18), 0xffb52e, [0, 0.1, 0], [0.55, 0.14, 0.55]);
    k.add(G.box(), 0xfff3d6, [0, 0.11, 0.54], [0.2, 0.17, 0.06]);
    const m = k.build(clothMat, 0.028);
    m.position.y = HEAD_Y - 0.95 + 0.42;
    m.rotation.set(-0.12, 0, -0.08);
    this.head.add(m);
  }
  makeGhost() {
    if (this.ghost) return;
    const mat = new THREE.MeshToonMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.78, emissive: 0x7fb4e8, emissiveIntensity: 0.35 });
    const g = new THREE.Group();
    const m = new THREE.Mesh(G.lathe([[0.36, 0.0], [0.44, 0.1], [0.4, 0.28], [0.44, 0.7], [0.54, 0.95], [0.61, 1.15], [0.635, 1.36], [0.6, 1.58], [0.5, 1.78], [0.36, 1.92], [0.18, 2.0], [0.001, 2.02]], 26), mat);
    const f = new THREE.Mesh(faceGeo, this.face.material);
    f.position.y = 1.36;
    f.scale.set(1.03, 0.95, 1.05);
    f.renderOrder = 3;
    g.add(m, f);
    for (const s of [-1, 1]) { const a = new THREE.Mesh(G.ball(10), mat); a.scale.set(0.12, 0.24, 0.12); a.position.set(s * 0.56, 0.95, 0.1); a.rotation.z = s * 0.7; g.add(a); }
    this.ghost = g;
    g.scale.setScalar(0.9);
    this.root.add(g);
    this.live.visible = false;
    this.mood = 'happy';
  }
  // 動作：hop 跳、hit 被打中、throw 投擲、cheer 歡呼、shake 搖頭
  play(name) { this.act = { name, t: 0 }; }
  update(dt) {
    this.t += dt;
    const t = this.t;
    const asleep = this.mood === 'sleep';
    this.blinkAt -= dt;
    if (this.blinkAt < -0.12) this.blinkAt = 2 + Math.random() * 4;
    this.setFace(this.act?.face || (this.blinkAt < 0 && this.mood === 'calm' ? 'blink' : this.mood));
    if (this.ghost) {
      this.ghost.position.y = 0.35 + Math.sin(t * 1.7) * 0.12;
      this.ghost.rotation.z = Math.sin(t * 1.1) * 0.06;
      return;
    }
    const br = Math.sin(t * (asleep ? 1.4 : 2.4));
    let y = 0, sx = 1 - br * 0.008, sy = 1 + br * 0.014, hx = asleep ? 0.3 : 0, hz = Math.sin(t * 0.9) * 0.03, aL = 0.22 + br * 0.03, aR = aL, fL = 0, fR = 0, rx = 0;
    if (this.act) {
      const A = this.act;
      A.t += dt;
      const out = (d) => Math.min(1, A.t / d);
      const spring = (d, k = 9) => Math.exp(-k * d) * Math.cos(d * 26);
      if (A.name === 'hop' || A.name === 'cheer') {
        const p = (A.t % 0.42) / 0.42;
        y = Math.sin(p * Math.PI) * (A.name === 'cheer' ? 0.42 : 0.3);
        const q = p < 0.12 || p > 0.9 ? 0.86 : 1.06;
        sy *= q; sx /= Math.sqrt(q);
        aL = aR = A.name === 'cheer' ? 2.7 : 1.1;
        A.face = 'happy';
        if (A.t > (A.name === 'cheer' ? 2.5 : 0.42)) this.act = null;
      } else if (A.name === 'throw') { // 蓄力、停頓、快速甩出
        const w = out(0.22);
        const s = Math.max(0, Math.min(1, (A.t - 0.26) / 0.07));
        fR = -w * 3.0 + s * 4.1 * (1 - Math.max(0, (A.t - 0.45) / 0.35));
        aR = 0.3; rx = -w * 0.16 + s * 0.36 * Math.max(0, 1 - (A.t - 0.33) / 0.35);
        sy *= 1 - 0.1 * w * (1 - s);
        A.face = 'bold';
        if (A.t > 0.8) this.act = null;
      } else if (A.name === 'hit') {
        const q = 1 - 0.42 * spring(A.t, 7);
        sy *= q; sx /= Math.sqrt(Math.max(0.4, q));
        rx = -0.25 * Math.exp(-6 * A.t);
        aL = aR = 0.3 + 1.6 * Math.exp(-4 * A.t);
        A.face = 'shock';
        if (A.t > 1) this.act = null;
      } else if (A.name === 'shake') {
        hz += Math.sin(A.t * 26) * 0.14 * Math.exp(-2.4 * A.t);
        aL = aR = 0.8;
        A.face = 'shock';
        if (A.t > 1.3) this.act = null;
      }
    }
    const big = LOOK[this.id].big || 1;
    this.live.position.y = y;
    this.live.scale.set(sx * big, sy * big, sx * big);
    this.live.rotation.x = rx;
    this.head.rotation.set(hx + br * 0.012, 0, hz);
    this.armL.rotation.set(fL, 0, aL);
    this.armR.rotation.set(fR, 0, -aR);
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
  cam.position.set(0.9, 1.75, 4.5);
  cam.lookAt(0, 1.52, 0);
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
    const f = new Folk(id);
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
  this.root.traverse((o) => { if (o.isMesh && o.geometry !== faceGeo) o.geometry.dispose(); });
  this.tex.dispose();
  this.face.material.dispose();
};
export { INK };
