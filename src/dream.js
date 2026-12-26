// 夜晚閉眼：兩片眼皮蓋住小鎮，還沒輪到的人在夢裡抓星星、幫小綿羊跳柵欄。
// 為了不洩漏身分：小遊戲完全沒有聲音、不記分數，每個人聽到的旁白也都一樣。
import { h } from './dom.js';

const ink = 'stroke="#2a1b3d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const STAR = `<svg viewBox="0 0 64 64"><path d="M32 5l8 17 19 2-14 13 4 19-17-10-17 10 4-19L5 24l19-2z" fill="#ffd65a" ${ink}/><path d="M25 31v3M39 31v3M28 39q4 4 8 0" fill="none" ${ink} stroke-width="3.4"/></svg>`;
const SHEEP = `<svg viewBox="0 0 96 76"><path d="M30 56v14M42 58v13M58 58v13M69 55v14" ${ink} stroke-width="6"/><path d="M22 54q-14-4-9-17 -6-14 10-17 5-14 20-9 12-9 23 1 16-1 15 14 9 13-4 21-4 12-17 8-11 8-20 1-12 5-18-2z" fill="#fffaf0" ${ink}/><path d="M66 25q18-6 23 7 2 15-10 17-13 0-15-12z" fill="#6d5a86" ${ink}/><path d="M67 27q-9-3-11 5 5 5 11 1" fill="#6d5a86" ${ink}/><path d="M74 36q2 2 4 0M83 36q2 2 4 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
const MOON = `<svg viewBox="0 0 100 100"><path d="M64 8a43 43 0 100 84A47 47 0 0164 8z" fill="#ffe27a" ${ink}/><path d="M28 46q5 5 10 0M34 62q6 4 11-1" fill="none" ${ink}/></svg>`;
const FENCE = `<svg viewBox="0 0 60 80"><path d="M6 78V16l7-9 7 9v62zM40 78V16l7-9 7 9v62z" fill="#a9754a" ${ink}/><path d="M3 30h54v11H3zM3 53h54v11H3z" fill="#c08a58" ${ink}/></svg>`;
const art = (cls, svg) => { const d = h(`div.${cls}`); d.innerHTML = svg; return d; };

export class Dream {
  constructor() {
    this.moon = art('dmoon', MOON);
    this.play = h('div.dplay');
    this.el = h('div.dream', h('div.lid.t'), h('div.lid.b'), this.moon, this.play);
    this.game = '';
    this.glow = 0;
  }
  // 眼睛張開，看得到小鎮
  open() {
    if (!this.game) return;
    this.stop();
    this.el.classList.remove('shut');
  }
  // 眼睛閉上，開始作夢；game 是 stars 或 sheep，none 只閉眼
  shut(game = 'none') {
    if (this.game === game) return;
    this.stop();
    this.game = game;
    this.el.classList.add('shut');
    this.el.dataset.game = game;
    if (game === 'none') return;
    if (game === 'sheep') this.play.append(art('fence', FENCE));
    const add = game === 'stars' ? () => this.star() : () => this.sheep();
    this.first = setTimeout(add, 500);
    this.timer = setInterval(() => !document.hidden && add(), game === 'stars' ? 650 : 1500);
  }
  stop() {
    clearTimeout(this.first);
    clearInterval(this.timer);
    this.game = '';
    this.glow = 0;
    this.moon.style.setProperty('--g', 0);
    this.play.replaceChildren();
  }
  shine() {
    this.glow = Math.min(1, this.glow + 0.09);
    this.moon.style.setProperty('--g', this.glow);
  }
  star() {
    if (this.play.childElementCount > 7) return;
    const s = art('dstar', STAR);
    // 避開中間的月亮，掉在四周都點得到
    s.style.cssText = `left:${8 + Math.random() * 76}%;top:${34 + Math.random() * 38}%;--d:${(Math.random() * 1.5).toFixed(2)}s`;
    const life = setTimeout(() => s.remove(), 6000);
    s.onpointerdown = (e) => {
      if (s.classList.contains('got')) return;
      clearTimeout(life);
      const a = s.getBoundingClientRect(), m = this.moon.getBoundingClientRect();
      s.style.setProperty('--x', `${m.x + m.width / 2 - a.x - a.width / 2}px`);
      s.style.setProperty('--y', `${m.y + m.height / 2 - a.y - a.height / 2}px`);
      s.classList.add('got');
      setTimeout(() => { s.remove(); this.shine(); }, 520);
      e.stopPropagation();
    };
    this.play.append(s);
  }
  sheep() {
    const s = h('div.dsheep', art('body', SHEEP));
    const gone = setTimeout(() => s.remove(), 5200);
    s.onpointerdown = (e) => {
      if (s.classList.contains('hop')) return;
      s.classList.add('hop');
      this.shine();
      setTimeout(() => s.classList.remove('hop'), 760);
      e.stopPropagation();
    };
    s.dataset.gone = gone;
    this.play.append(s);
  }
}
