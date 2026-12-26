// 動漫過場：速度線、斜切橫幅、翻牌、黑幕。只用 CSS transform，手機負擔很低。
import { h, icon } from './dom.js';
import { TRYALS } from './cards.js';
import { sfx } from './audio.js';
import { wait } from './scene/stage.js';

const root = document.getElementById('cine');
function show(...els) {
  els.forEach((e) => root.append(e));
  return () => els.forEach((e) => e.remove());
}
export function whiteFlash() { const off = show(h('div.blink')); setTimeout(off, 240); }

export async function band({ text, img, ico, color, edge, long = false, lines = true }) {
  const b = h('div.band', { style: `--b:${color};--b2:${edge || 'var(--moon)'}` }, img && h('img', { src: img, alt: '' }), ico && icon(ico), h('b', text));
  if (long) b.classList.add('long');
  const off = lines ? show(h('div.lines'), b) : show(b);
  sfx.slash();
  await wait(long ? 1600 : 950);
  off();
}

export async function reveal({ type, img }) {
  sfx.gavel();
  await band({ text: '審判！', img, color: '#d9473c' });
  const back = h('div.f', icon('back'));
  const front = h('div.f', { style: `--fc:${{ witch: '#cdf0a2', constable: '#ffe38a', town: '#bfe4fb' }[type]}` }, icon(type), h('span', TRYALS[type].name));
  const bars = h('div.bars');
  const off = show(bars, h('div.flip', h('div', back, front)));
  sfx.whoosh();
  sfx.drum();
  await wait(860);
  sfx.flip();
  const line = h('div.lines', { style: `--c:${type === 'witch' ? '#a35be0' : '#fff3b8'}` });
  root.insertBefore(line, root.lastChild);
  whiteFlash();
  if (type === 'witch') sfx.witch(); else if (type === 'constable') sfx.star(); else sfx.town();
  await wait(1090);
  off(); line.remove();
}
export async function iris(mid) {
  const off = show(h('div.iris'));
  await wait(540);
  mid?.();
  await wait(560);
  off();
}
// 夜晚叫人睜眼、閉眼：柔和地浮出來，不用斜切橫幅
export async function call(ico, text, ms = 1700) {
  const c = h('div.call', { style: `animation-duration:${ms}ms` }, icon(ico), h('b', text));
  const off = show(c);
  await wait(ms);
  off();
}
// 絕招特寫：角色從側面衝進來，招式名字打在畫面上
export async function ultCut({ img, name, who, ico, color }) {
  const c = h('div.cut', { style: `--b:${color}` }, h('div.cutbg'), h('img', { src: img, alt: '' }), h('div.cutname', icon(ico), h('small', who), h('b', name)));
  const off = show(c);
  sfx.slash();
  setTimeout(() => sfx.star(), 260);
  await wait(1250);
  off();
}
