// 女巫鎮規則引擎。純邏輯，不碰畫面與網路，只在房主端執行。
import { CARDS, MODES, buildDeck, tryalSetup } from './cards.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOT_FOR_TWO = ['asylum', 'piety', 'match', 'cat', 'scapegoat', 'robbery'];

export class Game {
  constructor({ players, mode = 'kid', perks = true, ults = false, seed = Date.now() }) {
    this.mode = mode;
    this.perks = perks && mode === 'classic';
    this.ults = ults;
    this.rules = MODES[mode];
    this.rng = makeRng(seed);
    this.events = [];
    this.nid = 1;
    this.stepNo = 0;
    this.round = 1;
    this.deck = [];
    this.discard = [];
    this.winner = null;
    this.players = players.map((p, i) => ({
      seat: i, name: p.name, folk: p.folk, alive: true, tryals: [], hand: [], blue: [],
      red: 0, naps: 0, wasWitch: false, used: 0, ulted: false, hide: false, bless: false,
    }));
    this.deal();
  }

  // ── 小工具 ──
  shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  pick(a) { return a[Math.floor(this.rng() * a.length)]; }
  emit(t, data = {}) { this.events.push({ t, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  card(type) { return { id: this.nid++, type }; }
  alive() { return this.players.filter((p) => p.alive); }
  power(p) { return p.folk === 'tailor' ? this.neighbor(p.seat, -1)?.folk : p.folk; }
  has(p, folk) { return this.perks && p.alive && this.power(p) === folk; }
  limit(p, by = null) { return this.rules.limit + (this.has(p, 'strong') ? 1 : 0) - (by && this.has(by, 'judge') ? 1 : 0); }
  points(to, type) {
    if (type === 'evidence') return this.has(to, 'minister') ? 1 : this.rules.evidence;
    return CARDS[type].pts;
  }
  setStep(step) { this.step = { ...step, no: ++this.stepNo }; }
  hidden(p) { return p.tryals.map((t, i) => (t.up ? -1 : i)).filter((i) => i >= 0); }
  holder(type) { return this.players.find((p) => p.alive && p.blue.some((c) => c.type === type)); }
  hasBlue(p, type) { return p.blue.some((c) => c.type === type); }
  neighbor(seat, dir) {
    const n = this.players.length;
    for (let k = 1; k < n; k++) {
      const p = this.players[(seat + dir * k + n * k) % n];
      if (p.alive) return p;
    }
    return null;
  }
  leftOf(seat) { return this.neighbor(seat, 1); }

  // ── 開局 ──
  deal() {
    const n = this.players.length;
    const { each, witches, constables } = tryalSetup(this.mode, n);
    const pool = Array(each * n).fill('town');
    for (let i = 0; i < witches; i++) pool[i] = 'witch';
    for (let i = 0; i < constables; i++) pool[witches + i] = 'constable';
    this.shuffle(pool);
    for (const p of this.players) {
      p.tryals = pool.splice(0, each).map((type) => ({ id: this.nid++, type, up: false }));
    }
    this.markWitches();
    this.deck = this.shuffle(buildDeck(this.mode, n).map((t) => this.card(t)));
    for (const p of this.players) {
      p.hand = this.deck.splice(0, 3);
    }
    this.deck.push(this.card('conspiracy'));
    this.shuffle(this.deck);
    this.deck.unshift(this.card('night'));
    this.turn = Math.floor(this.rng() * n);
    this.emit('deal');
    this.setStep({ type: 'peek', done: {} });
  }

  markWitches() {
    for (const p of this.players) if (p.tryals.some((t) => t.type === 'witch' && !t.up)) p.wasWitch = true;
  }

  // ── 抽牌 ──
  drawOne(p) {
    for (;;) {
      if (!this.deck.length) this.rebuildDeck();
      const c = this.deck.pop();
      if (c.type === 'night' || c.type === 'conspiracy') { this.discard.push(c); return c.type; }
      if (this.alive().length === 2 && NOT_FOR_TWO.includes(c.type)) continue; // 剩兩人時這些卡離場
      p.hand.push(c);
      return 'ok';
    }
  }
  rebuildDeck() {
    const all = [...this.deck, ...this.discard].filter((c) => c.type !== 'night');
    this.deck = this.shuffle(all);
    this.deck.unshift(this.card('night'));
    this.discard = [];
  }
  gift(p, n) {
    let got = 0;
    for (let i = 0; i < n; i++) {
      const c = this.deck[this.deck.length - 1];
      if (!c || c.type === 'night' || c.type === 'conspiracy') break; // 本領拿牌不會觸發黑色卡
      if (this.drawOne(p) === 'ok') got++;
    }
    if (got) this.emit('draw', { seat: p.seat, n: got });
  }

  // 抽 n 張，遇到黑色卡就先處理。回傳 true 表示流程被接手
  drawMany(p, n, then) {
    const before = p.hand.length;
    let got = 0;
    while (n > 0) {
      const r = this.drawOne(p);
      n--;
      if (r === 'ok') { got++; continue; }
      if (got) this.emit('draw', { seat: p.seat, n: got });
      if (r === 'night') this.startNight();
      else this.startConspiracy(p, { seat: p.seat, n, then });
      return true;
    }
    if (got) this.emit('draw', { seat: p.seat, n: got });
    const fresh = p.hand.slice(before);
    if (then === 'end' && this.has(p, 'landlord') && fresh.length === 2 && fresh.every((c) => c.type === 'accuse')) {
      this.emit('perk', { seat: p.seat, folk: 'landlord' });
      return this.drawMany(p, 1, 'bonus');
    }
    return false;
  }

  // ── 回合 ──
  startTurn(seat) {
    if (this.checkOver()) return;
    let p = this.players[seat];
    if (!p.alive) p = this.leftOf(seat);
    while (p.naps > 0) {
      p.naps--;
      this.emit('napped', { seat: p.seat });
      p = this.leftOf(p.seat);
    }
    p.hide = false;
    this.turn = p.seat;
    this.emit('turn', { seat: p.seat });
    if (this.mode === 'kid') {
      const need = Math.max(0, 3 - p.hand.length);
      if (this.drawMany(p, need, 'act')) return;
    }
    this.actStep();
  }
  actStep() { this.setStep({ type: 'turn', seat: this.turn, played: 0 }); }
  // ult：絕招引起的審判不算出牌，審判完照樣接著玩
  resumeTurn(ult = null) {
    if (this.checkOver()) return;
    const p = this.players[this.turn];
    if (p.alive && ult) return this.setStep({ type: 'turn', seat: this.turn, played: ult.played });
    if (!p.alive || this.mode === 'kid') return this.endTurn();
    this.setStep({ type: 'turn', seat: this.turn, played: 1 });
  }
  endTurn() {
    if (this.checkOver()) return;
    this.startTurn(this.leftOf(this.turn).seat);
  }

  // 某張卡可以對誰使用
  targets(seat, type, first = null) {
    const c = CARDS[type];
    return this.alive().filter((p) => {
      if (p.seat === seat || p.seat === first) return false;
      if (c.color === 'red') return this.blamable(p);
      if (first !== null) return true;
      switch (type) {
        case 'alibi': return p.red > 0;
        case 'curse': return p.blue.length > 0;
        case 'scapegoat': return p.red > 0 || p.blue.length > 0 || p.naps > 0;
        case 'robbery':
        case 'arson': return p.hand.length > 0 && !this.has(p, 'beggar');
        case 'match': return !this.hasBlue(p, 'match') && !this.has(p, 'maid');
        case 'cat': return !this.has(p, 'maid');
        default: return true;
      }
    }).map((p) => p.seat);
  }
  blamable(p) { return !p.hide && !this.hasBlue(p, 'piety'); }
  playable(seat, type) {
    const t = this.targets(seat, type);
    if (!CARDS[type].two) return t.length > 0;
    return t.some((x) => this.targets(seat, type, x).length > 0);
  }

  play(p, cardId, to, to2, as) {
    const i = p.hand.findIndex((c) => c.id === cardId);
    if (i < 0) return false;
    const card = p.hand[i];
    const type = as === 'witness' && card.type === 'alibi' && this.has(p, 'doctor') ? 'witness' : card.type;
    const def = CARDS[type];
    if (!this.targets(p.seat, type).includes(to)) return false;
    if (def.two && !this.targets(p.seat, type, to).includes(to2)) return false;
    p.hand.splice(i, 1);
    const a = this.players[to];
    const b = def.two ? this.players[to2] : null;
    const ev = { from: p.seat, to, card: type };
    if (def.two) ev.to2 = to2;

    if (def.color === 'blue') a.blue.push(card);
    else this.discard.push(card);

    if (def.color === 'red') {
      ev.pts = this.points(a, type);
      a.red += ev.pts;
    }
    this.emit('play', ev);
    switch (type) {
      case 'match': this.settleMatch(); break;
      case 'alibi': a.red = Math.max(0, a.red - 3); break;
      case 'stocks': a.naps++; break;
      case 'curse': this.discard.push(a.blue.pop()); break;
      case 'arson': this.discard.push(...a.hand.splice(0)); break;
      case 'robbery': b.hand.push(...a.hand.splice(0)); break;
      case 'scapegoat':
        b.red += a.red; a.red = 0;
        b.naps += a.naps; a.naps = 0;
        b.blue.push(...a.blue.splice(0));
        this.settleMatch();
        break;
    }
    const accused = def.color === 'red' ? a : type === 'scapegoat' ? b : null;
    if (accused && accused.red >= this.limit(accused, p)) {
      accused.red = 0;
      if (this.has(p, 'girl')) { this.emit('perk', { seat: p.seat, folk: 'girl' }); this.gift(p, 2); }
      this.setStep({ type: 'reveal', by: p.seat, target: accused.seat, cause: 'red' });
      return true;
    }
    if (this.mode === 'kid') this.endTurn();
    else this.setStep({ type: 'turn', seat: p.seat, played: 1 });
    return true;
  }
  // 同一人拿到兩張情侶就一起收掉
  settleMatch() {
    for (const p of this.players) {
      const h = p.blue.filter((c) => c.type === 'match');
      if (h.length > 1) {
        this.discard.push(...h);
        p.blue = p.blue.filter((c) => c.type !== 'match');
      }
    }
  }

  // ── 翻身分卡 ──
  flip(p, idx, cause) {
    const t = p.tryals[idx];
    t.up = true;
    this.emit('reveal', { seat: p.seat, idx, type: t.type, cause });
    if (cause !== 'brave') {
      for (const o of this.alive()) if (o !== p && this.has(o, 'housewife')) { this.emit('perk', { seat: o.seat, folk: 'housewife' }); this.gift(o, 1); }
    }
    if (t.type === 'witch' || this.hidden(p).length === 0) this.kill(p, t.type === 'witch' ? 'witch' : 'empty');
  }
  kill(p, cause) {
    if (!p.alive) return;
    const bound = (o) => this.hasBlue(o, 'match') && !this.has(o, 'maid');
    const linked = bound(p) ? this.alive().find((o) => o !== p && bound(o)) : null;
    const heir = this.alive().find((o) => o !== p && this.has(o, 'farmer'));
    p.alive = false;
    p.naps = 0;
    p.red = 0;
    const left = p.hand.length + p.blue.length;
    (heir ? heir.hand : this.discard).push(...p.hand.splice(0), ...p.blue.splice(0));
    for (const t of p.tryals) t.up = true;
    this.emit('die', { seat: p.seat, cause, witch: p.wasWitch });
    if (heir && left) this.emit('perk', { seat: heir.seat, folk: 'farmer' });
    if (linked) this.kill(linked, 'match');
    if (this.alive().length === 2) for (const o of this.alive()) o.blue = [];
  }
  checkOver() {
    if (this.winner) return true;
    const left = this.players.some((p) => p.tryals.some((t) => t.type === 'witch' && !t.up));
    if (!left) this.winner = 'town';
    else if (this.alive().every((p) => p.wasWitch)) this.winner = 'witch';
    if (!this.winner) return false;
    this.emit('over', { winner: this.winner });
    this.setStep({ type: 'over' });
    return true;
  }

  // ── 傳染 ──
  startConspiracy(by, resume) {
    this.resume = resume;
    this.emit('conspiracy', { seat: by.seat });
    const cat = this.holder('cat');
    if (cat && !this.has(cat, 'maid')) this.setStep({ type: 'reveal', by: by.seat, target: cat.seat, cause: 'cat' });
    else this.conspiracyPick();
  }
  conspiracyPick() {
    if (this.checkOver()) return;
    this.setStep({ type: 'conspiracy', done: {} });
  }
  finishConspiracy() {
    const moves = this.alive().map((p) => {
      const from = this.leftOf(p.seat);
      return { p, from, card: from.tryals[this.step.done[p.seat]] };
    });
    for (const m of moves) m.from.tryals = m.from.tryals.filter((t) => t !== m.card);
    for (const m of moves) {
      m.p.tryals.push(m.card);
      this.shuffle(m.p.tryals);
    }
    for (const m of moves) m.p.got = m.card.id;
    this.markWitches();
    this.emit('swapped');
    if (this.checkOver()) return;
    const { seat, n, then } = this.resume;
    const p = this.players[seat];
    if (!p.alive) return this.endTurn();
    if (this.drawMany(p, n, then)) return;
    if (then === 'act') this.actStep();
    else this.endTurn();
  }

  // ── 夜晚 ──
  startNight() {
    this.emit('nightfall');
    this.callNight('witch', {}, null);
  }
  // 天黑請閉眼：先叫女巫，再叫警長。規則不變，只是分兩次睜眼
  callNight(part, witchVotes, shield) {
    this.emit('nightcall', { who: part });
    this.setStep({ type: 'night', part, done: {}, witchVotes, shield });
  }
  nightCalled() {
    if (this.step.part === 'witch') return this.alive().filter((p) => p.wasWitch);
    return this.alive().filter((p) => this.isConstable(p));
  }
  // 女巫手上有警長卡時不能保護人，但還是要「叫」警長並等一下，否則大家會猜到
  nightDecoy(seat) { return this.step.type === 'night' && this.step.part === 'constable' && this.players[seat].wasWitch; }
  isConstable(p) { return p.alive && p.tryals.some((t) => t.type === 'constable' && !t.up); }
  finishNightPick() {
    const votes = Object.values(this.step.witchVotes);
    const count = {};
    for (const v of votes) count[v.to] = (count[v.to] || 0) + v.w;
    const top = Math.max(0, ...Object.values(count));
    const best = Object.keys(count).filter((k) => count[k] === top).map(Number);
    this.victim = best.length ? this.pick(best) : null;
    this.shield = this.step.shield;
    if (this.mode === 'kid') this.finishNight({});
    else this.setStep({ type: 'confess', done: {} });
  }
  finishNight(confess) {
    this.emit('sunrise');
    const brave = new Set();
    for (const [seat, idx] of Object.entries(confess)) {
      const p = this.players[seat];
      if (idx === -1 || !p.alive) continue;
      brave.add(p.seat);
      if (idx === -2) { p.used++; this.emit('perk', { seat: p.seat, folk: 'officer' }); } else this.flip(p, idx, 'brave');
    }
    const v = this.victim === null ? null : this.players[this.victim];
    if (v && v.alive) {
      const why = this.shield === v.seat || v.bless ? 'shield' : brave.has(v.seat) ? 'brave' : this.hasBlue(v, 'asylum') ? 'asylum' : null;
      if (why) this.emit('safe', { seat: v.seat, why });
      else this.kill(v, 'night');
    }
    this.victim = null;
    for (const p of this.players) p.bless = false;
    this.round++;
    this.rebuildDeck();
    if (this.checkOver()) return;
    this.endTurn();
  }

  // ── 角色的限次能力 ──
  canArrange(p) { return this.has(p, 'teller') && !p.used; }
  canRecall(p) { return this.has(p, 'priest') && p.used < 2 && this.recallable().length > 0; }
  canSkipFlip(p) { return this.has(p, 'officer') && !p.used; }
  recallable() { return this.discard.filter((c) => CARDS[c.type].color !== 'black'); }
  // 說書人：把看到的其中一張移到最上面，然後照常抽牌
  arrange(p, id) {
    if (!this.canArrange(p) || this.step.played) return false;
    const i = this.deck.findIndex((c) => c.id === id);
    if (i < 0 || i < this.deck.length - 8) return false;
    this.deck.push(this.deck.splice(i, 1)[0]);
    p.used++;
    this.emit('perk', { seat: p.seat, folk: 'teller' });
    this.setStep({ type: 'turn', seat: p.seat, played: 0 });
    return true;
  }
  // 牧師：從棄牌堆拿最多兩張，取代這回合抽牌
  recall(p, ids) {
    if (!this.canRecall(p) || this.step.played || !Array.isArray(ids)) return false;
    const pool = this.recallable();
    const cards = [...new Set(ids)].slice(0, 2).map((id) => pool.find((c) => c.id === id));
    if (!cards.length || cards.some((c) => !c)) return false;
    this.discard = this.discard.filter((c) => !cards.includes(c));
    p.hand.push(...cards);
    p.used++;
    this.emit('perk', { seat: p.seat, folk: 'priest' });
    this.emit('draw', { seat: p.seat, n: cards.length });
    this.endTurn();
    return true;
  }

  // ── 絕招：每局一次，在自己的回合用，不佔用出牌或抽牌 ──
  // 回傳 null 表示現在不能用；to 是可以選的人，不用選人的絕招 to 是 null
  ultFor(p) {
    if (!this.ults || !p.alive || p.ulted) return null;
    const all = this.alive(), rest = all.filter((o) => o !== p);
    const pick = (list) => (list.length ? { to: list.map((o) => o.seat) } : null);
    switch (p.folk) {
      case 'girl': return pick(all.filter((o) => o.red > 0));
      case 'doctor': return pick(all.filter((o) => o.red > 0 || o.naps > 0));
      case 'judge': return pick(rest.filter((o) => this.blamable(o)));
      case 'strong': return p.red > 0 ? pick(rest.filter((o) => this.blamable(o))) : null;
      case 'housewife': return all.some((o) => o.red > 0) ? { to: null } : null;
      case 'priest': return pick(all);
      case 'beggar': case 'officer': return pick(rest.filter((o) => o.hand.length > 0 && !this.has(o, 'beggar')));
      case 'landlord': case 'child': case 'farmer': return { to: null };
      default: return pick(rest);
    }
  }
  // 從牌堆拿最上面的普通卡，跳過黑色卡
  treat(p, n) {
    let got = 0;
    for (let i = this.deck.length - 1; i >= 0 && got < n; i--) {
      if (CARDS[this.deck[i].type].color === 'black') continue;
      p.hand.push(this.deck.splice(i, 1)[0]);
      got++;
    }
    return got;
  }
  ult(p, to) {
    const can = this.ultFor(p);
    if (!can || (can.to && !can.to.includes(to))) return false;
    const o = can.to ? this.players[to] : null, kid = this.mode === 'kid', played = this.step.played;
    const ev = { seat: p.seat, folk: p.folk, to: o ? o.seat : null };
    const grab = (from, n) => Array.from({ length: Math.min(n, from.length) }, () => from.splice(Math.floor(this.rng() * from.length), 1)[0]);
    p.ulted = true;
    switch (p.folk) {
      case 'girl': o.red = Math.max(0, o.red - 4); break;
      case 'doctor': o.red = 0; o.naps = 0; break;
      case 'judge': o.red += kid ? 1 : 3; break;
      case 'strong': { const n = Math.min(3, p.red); p.red -= n; o.red += n; break; }
      case 'housewife': for (const x of this.alive()) x.red = Math.max(0, x.red - (kid ? 1 : 2)); break;
      case 'minister': o.naps++; break;
      case 'teller': { const idx = this.pick(this.hidden(o)); p.saw = { seat: o.seat, type: o.tryals[idx].type, no: this.stepNo }; break; } // 只有說書人的畫面收得到
      case 'priest': o.bless = true; break;
      case 'tailor': [p.hand, o.hand] = [o.hand, p.hand]; break;
      case 'maid': this.treat(p, 2); this.treat(o, 1); break;
      case 'beggar': p.hand.push(...grab(o.hand, 2)); break;
      case 'officer': this.discard.push(...grab(o.hand, 2)); break;
      case 'landlord': this.treat(p, 3); break;
      case 'child': p.hide = true; break;
      case 'farmer': for (const x of this.alive()) this.treat(x, x === p ? 2 : 1); break;
    }
    ev.red = this.players.map((x) => x.red);
    this.emit('ult', ev);
    if (o && (p.folk === 'judge' || p.folk === 'strong') && o.red >= this.limit(o, p)) {
      o.red = 0;
      this.setStep({ type: 'reveal', by: p.seat, target: o.seat, cause: 'red', ult: { played } });
    } else this.setStep({ type: 'turn', seat: p.seat, played });
    return true;
  }

  // ── 還在等誰 ──
  waiting() {
    const s = this.step;
    const rest = () => this.alive().filter((p) => !(p.seat in s.done)).map((p) => p.seat);
    switch (s.type) {
      case 'turn': return [s.seat];
      case 'reveal': return [s.by];
      case 'over': return [];
      case 'night': return this.nightCalled().filter((p) => !(p.seat in s.done)).map((p) => p.seat);
      default: return rest();
    }
  }

  // ── 玩家動作，回傳是否成立 ──
  act(seat, a, isBot = false) {
    const p = this.players[seat];
    const s = this.step;
    if (!p || !a || typeof a !== 'object' || !this.waiting().includes(seat)) return false;
    switch (s.type) {
      case 'peek':
        if (a.do !== 'ready') return false;
        s.done[seat] = 1;
        if (!this.waiting().length) {
          if (this.mode === 'kid') this.startTurn(this.turn);
          else this.setStep({ type: 'dawn', done: {}, picks: [] });
        }
        return true;
      case 'dawn': {
        if (a.do !== 'pick' || !this.players[a.to]?.alive) return false;
        if (a.to === seat && !p.wasWitch) return false;
        s.done[seat] = 1;
        if (p.wasWitch) s.picks.push({ to: a.to, bot: isBot });
        if (!this.waiting().length) {
          const human = s.picks.filter((x) => !x.bot);
          const to = this.pick(human.length ? human : s.picks).to;
          this.players[to].blue.push(this.card('cat'));
          this.emit('cat', { seat: to });
          this.startTurn(to);
        }
        return true;
      }
      case 'turn':
        if (a.do === 'play') return this.play(p, a.card, a.to, a.to2, a.as);
        if (a.do === 'draw' && this.mode === 'classic' && !s.played) {
          if (!this.drawMany(p, 2, 'end')) this.endTurn();
          return true;
        }
        if (a.do === 'ult') return this.ult(p, a.to);
        if (a.do === 'top') return this.arrange(p, a.id);
        if (a.do === 'recall') return this.recall(p, a.ids);
        if (a.do === 'end' && (this.mode === 'kid' || s.played)) { this.endTurn(); return true; }
        return false;
      case 'reveal': {
        const t = this.players[s.target];
        if (a.do !== 'flip' || !this.hidden(t).includes(a.idx)) return false;
        this.flip(t, a.idx, s.cause);
        if (s.cause === 'red' && this.has(p, 'child')) { if (p.red) this.emit('perk', { seat: p.seat, folk: 'child' }); p.red = 0; }
        if (s.cause === 'cat') this.conspiracyPick();
        else this.resumeTurn(s.ult);
        return true;
      }
      case 'conspiracy': {
        const from = this.leftOf(seat);
        if (a.do !== 'take' || !this.hidden(from).includes(a.idx)) return false;
        s.done[seat] = a.idx;
        if (!this.waiting().length) this.finishConspiracy();
        return true;
      }
      case 'night': {
        const decoy = this.nightDecoy(seat);
        if (!decoy && (a.do !== 'pick' || a.to === seat || !this.players[a.to]?.alive)) return false;
        s.done[seat] = 1;
        if (s.part === 'witch') s.witchVotes[seat] = { to: a.to, w: isBot ? 1 : 100 };
        else if (!decoy) s.shield = a.to;
        if (this.waiting().length) return true;
        if (s.part === 'witch' && this.alive().some((p) => this.isConstable(p))) this.callNight('constable', s.witchVotes, null);
        else this.finishNightPick();
        return true;
      }
      case 'confess':
        if (a.do !== 'brave' || !(a.idx === -1 || (a.idx === -2 && this.canSkipFlip(p)) || this.hidden(p).includes(a.idx))) return false;
        s.done[seat] = a.idx;
        if (!this.waiting().length) this.finishNight(s.done);
        return true;
    }
    return false;
  }

  // ── 每位玩家只會收到自己該知道的資訊 ──
  view(seat) {
    const me = this.players[seat];
    const s = this.step;
    const over = !!this.winner;
    const waiting = this.waiting();
    const step = { type: s.type, no: s.no, waiting };
    if (s.type === 'night') Object.assign(step, { part: s.part, waiting: waiting.includes(seat) && !this.nightDecoy(seat) ? [seat] : [] }); // 不能讓別人知道在等誰
    if (s.type === 'turn') { step.seat = s.seat; step.played = s.played; }
    if (s.type === 'reveal') Object.assign(step, { by: s.by, target: s.target, cause: s.cause });
    const mine = waiting.includes(seat);
    if (mine && s.type === 'conspiracy') step.from = this.leftOf(seat).seat;
    if (step.part && step.waiting.length) step.role = s.part;
    if (mine && s.type === 'dawn') step.role = me.wasWitch ? 'witch' : 'wish';
    const hand = me.hand.map((c) => {
      const v = { id: c.id, type: c.type };
      if (mine && s.type === 'turn') v.targets = this.playable(seat, c.type) ? this.targets(seat, c.type) : [];
      if (mine && s.type === 'turn' && c.type === 'alibi' && this.has(me, 'doctor')) v.alt = this.targets(seat, 'witness');
      return v;
    });
    const brief = (c) => ({ id: c.id, type: c.type });
    if (mine && s.type === 'turn' && !s.played) {
      if (this.canArrange(me)) step.arrange = this.deck.slice(-8).reverse().map(brief);
      if (this.canRecall(me)) step.recall = this.recallable().map(brief);
    }
    if (mine && s.type === 'turn') step.ult = this.ultFor(me);
    if (mine && s.type === 'confess') step.skipFlip = this.canSkipFlip(me);
    return {
      me: seat, mode: this.mode, perks: this.perks, ults: this.ults, saw: me.saw || null, limit: this.rules.limit, round: this.round,
      deck: this.deck.length, step, winner: this.winner, hand, got: me.got || 0, iAmWitch: me.wasWitch,
      witches: me.wasWitch || over ? this.players.filter((p) => p.wasWitch).map((p) => p.seat) : [],
      players: this.players.map((p) => ({
        name: p.name, folk: p.folk, alive: p.alive, red: p.red, limit: this.limit(p), naps: p.naps, ulted: p.ulted, hide: p.hide, bless: p.bless,
        hand: p.hand.length, blue: p.blue.map((c) => c.type),
        tryals: p.tryals.map((t) => ({ up: t.up, type: t.up || p.seat === seat || over ? t.type : null, id: p.seat === seat ? t.id : 0 })),
      })),
    };
  }
}
