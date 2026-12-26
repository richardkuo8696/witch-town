// 房主端的房間管理：誰在房間、開局、電腦玩家、倒數時間。不綁定網路，方便測試。
import { Game, makeRng } from './engine.js';
import { Bot } from './bots.js';
import { EVENT_MS, FOLK, folkOf, MAX_PLAYERS, MIN_PLAYERS } from './cards.js';

const BOT_NAMES = ['小月', '阿福', '豆豆', '糖糖', '毛毛', '樂樂', '米米', '可可', '花花', '球球', '果果', '星星'];
export const EMOTES = ['😆', '😱', '🤔', '👍', '❤️', '😭'];

export const cleanName = (s) => (typeof s === 'string' ? [...s.replace(/[\u0000-\u001f<>]/g, '').trim()].slice(0, 8).join('') : '');

const LIMITS = { peek: 45e3, dawn: 40e3, turn: 75e3, reveal: 30e3, conspiracy: 35e3, night: 40e3, confess: 30e3 };

export class Room {
  constructor({ code = '', save = null } = {}) {
    this.code = code;
    this.save = save;
    this.members = []; // {token,name,folk,on,send,peer}
    this.mode = 'kid';
    this.fill = 5; // 不足這個人數就用電腦玩家補滿
    this.game = null;
    this.bots = {};
    this.timers = new Set();
    this.busy = 0;
  }

  // ── 進出 ──
  join({ token, name, folk, send, peer = null }) {
    if (typeof token !== 'string' || token.length < 8 || token.length > 64) return null;
    let m = this.members.find((x) => x.token === token);
    if (!m) {
      if (this.game) { send({ k: 'bye', why: 'started' }); return null; }
      if (this.members.length >= MAX_PLAYERS) { send({ k: 'bye', why: 'full' }); return null; }
      m = { token, name: '', folk: '' };
      this.members.push(m);
    }
    Object.assign(m, { send, peer, on: true });
    this.setProfile(m, { name, folk }, true);
    if (this.game) { this.schedule(); this.pushGame([], m); }
    this.pushLobby();
    return m;
  }
  setProfile(m, { name, folk }, quiet) {
    if (this.game) return;
    const taken = this.members.filter((x) => x !== m).map((x) => x.folk);
    const want = FOLK.some((f) => f.id === folk) ? folk : m.folk;
    m.folk = want && !taken.includes(want) ? want : m.folk && !taken.includes(m.folk) ? m.folk : FOLK.find((f) => !taken.includes(f.id)).id;
    if (name !== undefined) m.raw = cleanName(name);
    m.name = m.raw || folkOf(m.folk).name; // 沒取名字就用角色名稱
    if (!quiet) this.pushLobby();
  }
  leave(m, gone = false) {
    if (!this.members.includes(m)) return;
    m.on = false;
    if (!this.game && gone) this.members = this.members.filter((x) => x !== m);
    this.pushLobby();
    if (this.game) this.schedule();
  }
  kick(i) {
    const m = this.members[i];
    if (!m || i === 0 || this.game) return;
    m.send({ k: 'bye', why: 'kick' });
    this.members.splice(i, 1);
    this.pushLobby();
  }

  // ── 大廳 ──
  setMode(mode) { if (!this.game && (mode === 'kid' || mode === 'classic')) { this.mode = mode; this.pushLobby(); } }
  setFill(n) { if (!this.game) { this.fill = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, n | 0)); this.pushLobby(); } }
  size() { return Math.max(this.fill, this.members.length, MIN_PLAYERS); }
  pushLobby() {
    const members = this.members.map((m) => ({ name: m.name, folk: m.folk, on: m.on, peer: m.peer }));
    this.members.forEach((m, i) => m.on && m.send({ k: 'lobby', you: i, members, mode: this.mode, size: this.size(), code: this.code, playing: !!this.game }));
    if (!this.game && this.members.length) this.save?.(this.snapshot());
  }

  // ── 遊戲 ──
  start(seed = Math.floor(Math.random() * 2 ** 31)) {
    if (this.game) return;
    const rng = makeRng(seed ^ 0x5bd1e995);
    const free = FOLK.map((f) => f.id).filter((id) => !this.members.some((m) => m.folk === id));
    const names = [...BOT_NAMES].sort(() => rng() - 0.5);
    const players = this.members.map((m) => ({ name: m.name, folk: m.folk }));
    while (players.length < this.size()) {
      players.push({ name: names.pop(), folk: free.splice(Math.floor(rng() * free.length), 1)[0] });
    }
    this.game = new Game({ players, mode: this.mode, seed });
    this.bots = {};
    this.busy = 0;
    this.pushLobby();
    this.flush();
  }
  again() {
    this.stopTimers();
    this.game = null;
    this.members = this.members.filter((m) => m.on);
    this.save?.(null);
    this.pushLobby();
  }
  isBot(seat) { return !this.members[seat]?.on; }

  act(m, a) {
    const seat = this.members.indexOf(m);
    if (!this.game || seat < 0) return;
    if (this.game.act(seat, a)) this.flush();
    else this.pushGame([], m); // 動作不成立就重送一次正確狀態
  }
  emote(m, e) {
    const seat = this.members.indexOf(m);
    const now = Date.now();
    if (!EMOTES.includes(e) || now - (m.emotedAt || 0) < 700) return;
    m.emotedAt = now;
    this.members.forEach((x) => x.on && x.send({ k: 'emote', seat, e }));
  }
  pushGame(events, only = null) {
    const left = this.deadline ? Math.max(0, this.deadline - Date.now()) : 0;
    this.members.forEach((m, i) => {
      if (!m.on || (only && only !== m)) return;
      m.send({ k: 'game', view: this.game.view(i), events, left, peers: this.members.map((x) => (x.on ? x.peer : null)), off: this.members.map((x) => !x.on), resync: !!only });
    });
  }
  flush() {
    const events = this.game.drain();
    const ms = events.reduce((n, e) => n + (EVENT_MS[e.t] || 0), 0);
    this.busy = Math.max(this.busy, Date.now()) + ms;
    for (const k in this.bots) this.bots[k].notice(events);
    this.schedule();
    this.pushGame(events);
    this.save?.(this.snapshot());
  }

  stopTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.deadline = 0; }
  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
  }
  schedule() {
    this.stopTimers();
    const g = this.game;
    if (!g || g.winner) return;
    const no = g.step.no;
    const wait = Math.max(0, this.busy - Date.now());
    const seats = g.waiting();
    const humans = seats.filter((s) => !this.isBot(s));
    const quick = g.step.type === 'peek' ? 200 : 900;
    for (const s of seats) if (this.isBot(s)) this.later(wait + quick + Math.random() * 1300, () => this.botAct(s, no));
    // 只有一位真人時不限時間，小朋友可以慢慢想
    if (humans.length && this.members.filter((m) => m.on).length > 1) {
      const ms = wait + LIMITS[g.step.type];
      this.deadline = Date.now() + ms;
      this.later(ms, () => { for (const s of humans) this.botAct(s, no); });
    }
  }
  botAct(seat, no) {
    const g = this.game;
    if (!g || g.step.no !== no || !g.waiting().includes(seat)) return;
    this.bots[seat] ||= new Bot();
    if (g.act(seat, this.bots[seat].choose(g.view(seat)), this.isBot(seat))) {
      // 同一階段大家同時選，不必每次都重排時間
      if (g.step.no === no && !g.events.length) this.pushGame([]);
      else this.flush();
    }
  }

  // ── 房主重新整理網頁後可以接著玩 ──
  snapshot() {
    const { rng, ...g } = this.game || {};
    return JSON.stringify({ code: this.code, mode: this.mode, fill: this.fill, at: Date.now(), game: this.game && g, members: this.members.map(({ token, name, raw, folk }) => ({ token, name, raw, folk })) });
  }
  static restore(json, save) {
    const d = JSON.parse(json);
    const r = new Room({ code: d.code, save });
    r.mode = d.mode;
    r.fill = d.fill;
    // 還在大廳的話只留房主，朋友會自己連回來
    r.members = d.members.slice(0, d.game ? undefined : 1).map((m) => ({ ...m, on: false, peer: null, send() {} }));
    if (d.game) r.game = Object.assign(Object.create(Game.prototype), d.game, { rng: Math.random });
    r.busy = Date.now() + 6000; // 給朋友一點時間連回來
    return r;
  }
}
