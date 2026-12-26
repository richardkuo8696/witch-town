// 視訊與語音：每個人把自己的影像直接傳給房間裡的其他人。預設全部關閉，按了才會開。
// 影像刻意用小尺寸與低張數，手機才不會發燙。

import { Gate, Meter, farLevel } from './gate.js';

export class Call {
  constructor({ onStream, onState, audio = () => null, hearing = () => true, active = () => true }) {
    Object.assign(this, { audio, hearing, active }); // 防回音要知道：現在聽不聽得到朋友、是不是正在用這個視窗
    this.onStream = onStream; // (peerId, MediaStream|null)
    this.onState = onState;
    this.peers = [];
    this.out = new Map();
    this.in = new Map();
    this.early = new Map(); // 名單還沒更新就先打來的人
    this.stream = null;
    this.mic = false;
    this.cam = false;
    this.only = null; // 現在聲音可以送給誰：null 是所有人，不然只給名單上的
  }
  attach(peer) {
    if (this.peer === peer) return;
    const old = this.peer?.id;
    for (const id of this.in.keys()) this.onStream(id, null);
    this.dropAll();
    if (old) this.onStream(old, null);
    this.peer = peer;
    // 只接受同一個房間的人；名單可能晚一點點才到，先記著
    peer.on('call', (c) => (this.peers.includes(c.peer) ? this.answer(c) : this.early.set(c.peer, c)));
    this.onState();
  }
  answer(c) {
    c.answer();
    const old = this.in.get(c.peer);
    this.in.set(c.peer, c);
    old?.close();
    c.on('stream', (s) => this.in.get(c.peer) === c && this.onStream(c.peer, s));
    const end = () => { if (this.in.get(c.peer) === c) { this.in.delete(c.peer); this.onStream(c.peer, null); } };
    c.on('close', end);
    c.on('error', end);
  }
  setPeers(ids) {
    const me = this.peer?.id;
    this.peers = ids.filter((id) => id && id !== me);
    for (const [id, c] of this.out) if (!this.peers.includes(id)) { c.close(); this.out.delete(id); }
    for (const [id, c] of this.in) if (!this.peers.includes(id)) { c.close(); this.in.delete(id); this.onStream(id, null); }
    for (const id of this.peers) if (this.early.has(id)) { this.answer(this.early.get(id)); this.early.delete(id); }
    this.dial();
  }
  dial() {
    if (!this.stream || !this.peer?.open) return;
    this.routing = true;
    this.send();
    for (const id of this.peers) {
      if (this.out.has(id)) continue;
      const c = this.peer.call(id, this.stream);
      if (!c) continue;
      this.out.set(id, c);
      const end = () => this.out.get(id) === c && this.out.delete(id);
      c.on('close', end);
      c.on('error', end);
      this.slim(c);
    }
    this.route();
  }
  // 人越多，每一路影像就送得越小
  async slim(c) {
    await new Promise((r) => setTimeout(r, 1500));
    const s = c.peerConnection?.getSenders?.().find((x) => x.track?.kind === 'video');
    if (!s) return;
    const p = s.getParameters();
    if (!p.encodings?.length) return;
    p.encodings[0].maxBitrate = this.peers.length > 5 ? 70e3 : 130e3;
    p.encodings[0].maxFramerate = this.peers.length > 5 ? 10 : 15;
    s.setParameters(p).catch(() => {});
  }
  // 朗讀的時候暫停收音，朋友才不會聽到兩次
  hush(on) {
    this.hushed = on;
    this.send();
  }
  send() {
    const on = !this.routing && this.only?.size !== 0 && !this.hushed && this.open !== false && this.active();
    this.stream?.getAudioTracks().forEach((t) => { if (t.enabled !== on) t.enabled = on; });
  }
  // 狼人殺的語音規則：晚上、別人發言、出局之後，聲音只送給可以聽的人。
  // 換人之前先整個關掉，確定不該聽的人都斷開了才重新打開，不會漏出一個字
  allow(only) {
    const key = (x) => (x ? [...x].sort().join() : null);
    if (key(only) === key(this.only)) return;
    this.only = only;
    this.route();
  }
  async route() {
    const no = (this.routeNo = (this.routeNo || 0) + 1);
    this.routing = true;
    this.send();
    const track = this.stream?.getAudioTracks()[0] || null;
    const ok = await Promise.all([...this.out].map(async ([id, c]) => {
      c.voice ||= c.peerConnection?.getSenders?.().find((x) => x.track?.kind === 'audio');
      if (!c.voice) return true;
      const want = this.only && !this.only.has(id) ? null : track;
      try { if (c.voice.track !== want) await c.voice.replaceTrack(want); return true; } catch { return c.peerConnection?.connectionState === 'closed'; }
    }));
    if (no !== this.routeNo) return;
    this.routing = !ok.every(Boolean); // 有人斷不開就先不說話
    this.send();
  }
  // 看著大家的音量，把喇叭漏回麥克風的聲音擋下來
  guard(track) {
    this.open = true;
    let meter;
    try { const ctx = this.audio(); if (ctx) meter = new Meter(ctx, track); } catch { /* 量不到就不擋，至少聲音會通 */ }
    const gate = new Gate();
    const timer = setInterval(() => {
      if (track.readyState !== 'live' || !this.stream?.getAudioTracks().includes(track)) { clearInterval(timer); meter?.stop(); return; }
      const mine = meter?.read() ?? null;
      const far = this.hearing() ? Math.max(0, ...[...this.in.values()].map((c) => farLevel(c.peerConnection))) : 0;
      this.open = mine === null || gate.step(performance.now(), mine, far);
      this.send();
    }, 40);
  }
  async toggle(kind) {
    if (this.busy) return; // 連按兩下不要開出兩支麥克風
    this.busy = true;
    try { await this.change(kind); } finally { this.busy = false; }
  }
  async change(kind) {
    const on = !this[kind];
    const type = kind === 'mic' ? 'audio' : 'video';
    if (on) {
      const got = await navigator.mediaDevices.getUserMedia(kind === 'mic'
        ? { audio: { echoCancellation: 'all', noiseSuppression: true, autoGainControl: true } }
        : { video: { width: { ideal: 240 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 15 }, facingMode: 'user' } });
      this.stream = new MediaStream([...(this.stream?.getTracks() || []).filter((t) => t.kind !== type), ...got.getTracks()]);
    } else {
      const keep = [];
      for (const t of this.stream?.getTracks() || []) t.kind === type ? t.stop() : keep.push(t);
      this.stream = keep.length ? new MediaStream(keep) : null;
    }
    this[kind] = on;
    if (on && kind === 'mic') this.guard(this.stream.getAudioTracks()[0]);
    this.send();
    for (const c of this.out.values()) c.close();
    this.out.clear();
    this.dial();
    this.onState();
  }
  dropAll() {
    for (const m of [this.out, this.in]) { for (const c of m.values()) c.close(); m.clear(); }
    this.early.clear();
  }
  stop() {
    this.dropAll();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.mic = this.cam = false;
    this.peers = [];
    this.peer = null;
    this.only = null;
    this.onState();
  }
}
