// 電腦玩家。只看得到自己的畫面資料，不會偷看別人的牌。
import { CARDS } from './cards.js';

export class Bot {
  constructor(rng = Math.random) { this.rng = rng; this.sus = {}; }

  pick(a) { return a[Math.floor(this.rng() * a.length)]; }

  suspicion(v, seat) {
    if (!(seat in this.sus)) this.sus[seat] = this.rng() * 2;
    const p = v.players[seat];
    if (v.witches.includes(seat)) return -5; // 女巫不會懷疑同伴
    const up = p.tryals.filter((t) => t.up).length;
    return this.sus[seat] + (p.red / p.limit) * 1.6 - up * 0.25 + this.rng() * 0.8;
  }
  best(v, seats, low = false) {
    const r = seats.map((s) => [this.suspicion(v, s), s]).sort((a, b) => b[0] - a[0]);
    return r.length ? (low ? r[r.length - 1] : r[0])[1] : null;
  }

  // 看到別人的行動時，慢慢調整懷疑對象
  notice(events) {
    for (const e of events) {
      if (e.t === 'play' && CARDS[e.card].color === 'red') this.sus[e.to] = (this.sus[e.to] || 1) + 0.12;
      if (e.t === 'swapped') for (const k in this.sus) this.sus[k] = this.sus[k] * 0.6 + this.rng();
    }
  }

  choose(v) {
    if (v.saw && v.saw.no !== this.sawNo) { this.sawNo = v.saw.no; this.sus[v.saw.seat] = v.saw.type === 'witch' ? 20 : (this.sus[v.saw.seat] || 1) - 0.5; } // 水晶球看到的
    const me = v.me;
    const others = v.players.map((p, i) => (p.alive && i !== me ? i : -1)).filter((i) => i >= 0);
    const hidden = (s) => v.players[s].tryals.map((t, i) => (t.up ? -1 : i)).filter((i) => i >= 0);
    switch (v.step.type) {
      case 'peek': return { do: 'ready' };
      case 'dawn':
      case 'night': {
        const prey = v.step.role === 'witch' ? others.filter((s) => !v.witches.includes(s)) : others;
        return { do: 'pick', to: this.pick(prey.length ? prey : others) };
      }
      case 'reveal': return { do: 'flip', idx: this.pick(hidden(v.step.target)) };
      case 'conspiracy': return { do: 'take', idx: this.pick(hidden(v.step.from)) };
      case 'confess': {
        const safe = hidden(me).filter((i) => v.players[me].tryals[i].type === 'town');
        const brave = hidden(me).length >= 3 && safe.length && !v.iAmWitch && this.rng() < 0.22;
        return { do: 'brave', idx: brave ? this.pick(safe) : v.step.skipFlip ? -2 : -1 };
      }
      case 'turn': return this.turn(v);
    }
    return null;
  }

  // 絕招：偶爾用；幫忙的給自己或比較不可疑的人，搗蛋的給最可疑的人
  ult(v, to, odds) {
    const folk = v.players[v.me].folk, me = v.players[v.me];
    if (folk === 'doctor' || folk === 'girl') { if (to.includes(v.me) && me.red >= me.limit * 0.6) return { do: 'ult', to: v.me }; }
    if (this.rng() > odds) return null;
    if (!to) return { do: 'ult' };
    const kind = ['girl', 'doctor', 'priest', 'maid'].includes(folk);
    if (kind && to.includes(v.me)) return { do: 'ult', to: v.me };
    return { do: 'ult', to: this.best(v, to, kind) };
  }

  turn(v) {
    const usable = v.hand.filter((c) => c.targets?.length);
    const reds = usable.filter((c) => CARDS[c.type].color === 'red').sort((a, b) => CARDS[b.type].pts - CARDS[a.type].pts);
    const rest = usable.filter((c) => CARDS[c.type].color !== 'red');
    const kid = v.mode === 'kid';
    const ult = v.step.ult && this.ult(v, v.step.ult.to, kid ? 0.2 : 0.28);
    if (ult) return ult;
    if (!kid && !v.step.played) {
      const pts = reds.reduce((n, c) => n + CARDS[c.type].pts, 0);
      if (pts < 3 && !(rest.length && this.rng() < 0.4)) {
        if (v.step.recall) {
          const good = v.step.recall.filter((c) => CARDS[c.type].color === 'red').sort((a, b) => CARDS[b.type].pts - CARDS[a.type].pts);
          if (good.length >= 2 && CARDS[good[0].type].pts > 1) return { do: 'recall', ids: good.slice(0, 2).map((c) => c.id) };
        }
        return { do: 'draw' };
      }
    }
    if (!kid && v.step.played && this.rng() < 0.15) return { do: 'end' };
    if (reds.length && (!rest.length || this.rng() < 0.8)) {
      const c = reds[0];
      return { do: 'play', card: c.id, to: this.best(v, c.targets) };
    }
    if (rest.length) {
      const c = this.pick(rest);
      const kind = ['alibi', 'asylum', 'piety'].includes(c.type);
      const to = this.best(v, c.targets, kind);
      const a = { do: 'play', card: c.id, to };
      if (CARDS[c.type].two) {
        const second = v.players.map((p, i) => (p.alive && i !== v.me && i !== to ? i : -1)).filter((i) => i >= 0);
        a.to2 = this.best(v, second);
        if (a.to2 === null) return v.step.played || kid ? { do: 'end' } : { do: 'draw' };
      }
      return a;
    }
    return v.step.played || kid ? { do: 'end' } : { do: 'draw' };
  }
}
