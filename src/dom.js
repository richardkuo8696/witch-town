import { svg } from './icons.js';
// h('div.cls', {onclick}, ...children)；文字一律用 textContent，玩家名字不會被當成程式碼
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  if (tag === 'button') el.type = 'button';
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}
export function icon(id, tag = 'i') {
  const el = document.createElement(tag);
  el.className = 'i';
  el.innerHTML = svg(id); // 只會放自己畫的圖示
  return el;
}
export const iconBtn = (id, label, onclick, cls = '') => { const b = h('button.rnd', { 'aria-label': label, title: label, onclick }); b.className += ` ${cls}`; b.innerHTML = svg(id); return b; };
export const btn = (id, text, onclick, cls = '', extra = {}) => { const b = h('button.btn', { onclick, ...extra }, id && icon(id), text && h('span', text)); b.className += ` ${cls}`; return b; };
