// 連線：網頁放在 GitHub Pages，玩家之間用 WebRTC 直接連線。
// 房主的瀏覽器負責跑規則，其他人只送出動作、收到自己該看到的畫面。
import { Peer } from 'peerjs';
import { Room } from './room.js';

const PREFIX = 'witchtown-v1-';
export const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
export const validCode = (c) => /^\d{6}$/.test(c);

function peerOptions() {
  const q = new URLSearchParams(location.search).get('peer');
  // 只在本機開發時可改用自己的配對伺服器
  if (q && ['localhost', '127.0.0.1'].includes(location.hostname)) return { host: location.hostname, port: Number(q), path: '/', secure: false, debug: 1 };
  return { debug: 0 };
}

export function myToken() {
  let t = sessionStorage.getItem('wt-token');
  if (!t) { t = crypto.randomUUID(); sessionStorage.setItem('wt-token', t); }
  return t;
}

// 「複製分頁」會連身分一起複製，兩個分頁會搶同一個座位；已經有人用就換新的身分
export async function claimTab() {
  if (!navigator.locks || performance.getEntriesByType('navigation')[0]?.type === 'reload') return hold();
  if (await hold()) return;
  sessionStorage.removeItem('wt-token');
  sessionStorage.removeItem(SAVE);
  await hold();
}
const hold = () => new Promise((res) => {
  if (!navigator.locks) return res(true);
  const wait = performance.getEntriesByType('navigation')[0]?.type === 'reload' ? {} : { ifAvailable: true };
  navigator.locks.request(`wt-${myToken()}`, wait, (l) => { res(!!l); return l && new Promise(() => {}); });
  setTimeout(() => res(true), 1500);
});

const SAVE = 'wt-room';
const store = (json) => { try { json ? sessionStorage.setItem(SAVE, json) : sessionStorage.removeItem(SAVE); } catch { /* 空間不足就不存 */ } };
export function savedRoom() {
  const s = sessionStorage.getItem(SAVE);
  if (!s) return null;
  try { const d = JSON.parse(s); return Date.now() - d.at < 15 * 60e3 ? s : (store(null), null); } catch { store(null); return null; }
}

// ── 自己玩：不需要網路 ──
export class LocalSession {
  constructor(onMsg, profile) {
    this.host = true;
    this.room = new Room();
    this.me = this.room.join({ token: 'local-player', ...profile, send: (m) => queueMicrotask(() => onMsg(m)) });
  }
  act(a) { this.room.act(this.me, a); }
  emote(e) { this.room.emote(this.me, e); }
  mic(on) { if (this.me) this.room.setMic(this.me, on); }
  profile(p) { this.room.setProfile(this.me, p); }
  close() { this.room.stopTimers(); }
}

// 和配對伺服器斷線時自動接回去，不影響已經連上的人
function keepAlive(peer, closed) {
  peer.on('open', () => { peer.wasOpen = true; });
  peer.on('disconnected', () => setTimeout(() => { if (!closed() && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
}

// ── 房主 ──
export class HostSession {
  constructor({ code, profile, onMsg, onStatus, onPeer, resume = null }) {
    this.host = true;
    this.onStatus = onStatus;
    this.closed = false;
    this.room = resume ? Room.restore(resume, store) : new Room({ code, save: store });
    this.code = this.room.code;
    this.profileData = profile;
    this.resumed = !!resume;
    this.onMsg = onMsg;
    this.onPeer = onPeer;
    this.tries = 0;
    this.open();
    this.beat = setInterval(() => this.sweep(), 4000);
  }
  open() {
    this.onStatus('connecting');
    const id = PREFIX + this.code;
    const peer = (this.peer = new Peer(id, peerOptions()));
    peer.on('open', () => {
      this.tries = 0;
      if (!this.me) {
        this.me = this.room.join({ token: myToken(), ...this.profileData, peer: id, send: (m) => queueMicrotask(() => !this.closed && this.onMsg(m)) });
        if (this.room.game) this.room.schedule();
      }
      this.onPeer(peer);
      this.onStatus('open');
    });
    peer.on('connection', (c) => this.accept(c));
    keepAlive(peer, () => this.closed);
    peer.on('error', (e) => {
      if (this.closed || !['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) return;
      // 配對伺服器斷線時，已經連上的朋友還是直接相連，不可以砍掉重來
      if (peer.open || (peer.wasOpen && !peer.destroyed)) return;
      peer.destroy();
      if (++this.tries > 8) return this.onStatus('failed');
      // 剛重新整理時，舊的代碼可能還沒釋放，稍等再試
      if (e.type === 'unavailable-id' && !this.resumed && !this.me) { this.code = this.room.code = newCode(); }
      setTimeout(() => !this.closed && this.open(), 800 * this.tries);
    });
  }
  accept(conn) {
    let m = null;
    let count = 0;
    let since = Date.now();
    conn.on('data', (d) => {
      if (!d || typeof d !== 'object') return;
      if (Date.now() - since > 5000) { since = Date.now(); count = 0; }
      if (++count > 80) return conn.close(); // 防止有人狂送訊息
      if (d.k === 'hi' && !m) {
        const token = d.token === this.me?.token ? `${d.token}-2` : d.token;
        m = this.room.join({ token, name: d.name, folk: d.folk, mic: d.mic, peer: conn.peer, send: (x) => conn.open && conn.send(x) });
        if (!m) setTimeout(() => conn.close(), 500);
        else { m.conn?.close(); m.conn = conn; m.seen = Date.now(); }
        return;
      }
      if (!m || m.conn !== conn) return;
      m.seen = Date.now();
      if (d.k === 'act') this.room.act(m, d.a);
      else if (d.k === 'me') this.room.setProfile(m, d);
      else if (d.k === 'emote') this.room.emote(m, d.e);
      else if (d.k === 'mic') this.room.setMic(m, d.on);
      else if (d.k === 'ping') conn.send({ k: 'pong' });
      else if (d.k === 'quit') { this.room.leave(m, true); m.conn = null; }
    });
    conn.on('close', () => { if (m && m.conn === conn) this.room.leave(m); });
  }
  sweep() {
    for (const m of [...this.room.members]) {
      if (m === this.me || !m.conn) continue;
      const quiet = Date.now() - m.seen;
      if (m.on && quiet > 16e3) this.room.leave(m);
      else if (!m.on && !this.room.game && quiet > 40e3) this.room.leave(m, true);
    }
  }
  act(a) { this.room.act(this.me, a); }
  emote(e) { this.room.emote(this.me, e); }
  mic(on) { if (this.me) this.room.setMic(this.me, on); }
  profile(p) { Object.assign(this.profileData, p); if (this.me) this.room.setProfile(this.me, p); }
  close() {
    this.closed = true;
    clearInterval(this.beat);
    for (const m of this.room.members) if (m !== this.me && m.on) m.send({ k: 'bye', why: 'closed' });
    this.room.stopTimers();
    store(null);
    setTimeout(() => this.peer.destroy(), 300);
  }
}

// ── 加入的人 ──
export class GuestSession {
  constructor({ code, profile, onMsg, onStatus, onPeer }) {
    Object.assign(this, { host: false, code, profileData: profile, onMsg, onStatus, onPeer, closed: false, tries: 0, seen: 0, joined: false });
    this.open();
    this.beat = setInterval(() => this.check(), 4000);
  }
  open() {
    this.onStatus(this.joined ? 'reconnecting' : 'connecting');
    this.started = Date.now();
    const peer = (this.peer = new Peer(peerOptions()));
    let dialed = false;
    peer.on('open', () => { this.onPeer(peer); if (!dialed) { dialed = true; this.dial(); } });
    keepAlive(peer, () => this.closed || this.peer !== peer);
    peer.on('error', (e) => {
      if (this.closed || this.peer !== peer) return;
      if (e.type === 'peer-unavailable' && !this.joined && this.tries >= 1) { this.stop(); return this.onStatus('noroom'); }
      if (e.type === 'peer-unavailable' && !String(e.message).includes(PREFIX)) return; // 視訊對象離線，不影響遊戲
      if (this.conn?.open && e.type !== 'peer-unavailable') return; // 和房主的連線還在，不用重來
      this.retry();
    });
  }
  dial() {
    const conn = (this.conn = this.peer.connect(PREFIX + this.code, { reliable: true }));
    conn.on('open', () => {
      this.seen = Date.now();
      conn.send({ k: 'hi', token: myToken(), ...this.profileData });
    });
    conn.on('data', (d) => {
      this.seen = Date.now();
      if (d.k === 'pong') return;
      if (d.k === 'bye') { this.stop(); return this.onStatus(d.why); }
      if (!this.joined || this.tries) { this.joined = true; this.tries = 0; this.onStatus('open'); }
      this.onMsg(d);
    });
    conn.on('close', () => this.conn === conn && this.retry());
  }
  check() {
    if (this.closed || this.waiting) return;
    const quiet = Date.now() - Math.max(this.seen, this.started);
    if (quiet > 13e3) return this.retry();
    if (this.conn?.open) this.conn.send({ k: 'ping' });
  }
  retry() {
    if (this.closed || this.waiting) return;
    if (++this.tries > (this.joined ? 12 : 4)) { this.stop(); return this.onStatus('failed'); }
    this.waiting = true;
    this.onStatus(this.joined ? 'reconnecting' : 'connecting');
    const old = this.peer;
    this.conn = null;
    setTimeout(() => { old.destroy(); this.waiting = false; if (!this.closed) this.open(); }, Math.min(5000, 700 * this.tries));
  }
  send(d) { if (this.conn?.open) this.conn.send(d); }
  act(a) { this.send({ k: 'act', a }); }
  emote(e) { this.send({ k: 'emote', e }); }
  mic(on) { this.profileData.mic = on; this.send({ k: 'mic', on }); }
  profile(p) { Object.assign(this.profileData, p); this.send({ k: 'me', ...p }); }
  stop() { this.closed = true; clearInterval(this.beat); const p = this.peer; setTimeout(() => p.destroy(), 400); }
  close() { this.send({ k: 'quit' }); this.stop(); }
}
