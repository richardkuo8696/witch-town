import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, makeRng } from '../src/engine.js';
import { Bot } from '../src/bots.js';
import { MIN_PLAYERS, MAX_PLAYERS, FOLK, tryalSetup } from '../src/cards.js';

const seats = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, folk: FOLK[(i * 4 + 3) % 15].id }));

function census(g) {
  return g.deck.length + g.discard.length + g.players.reduce((n, p) => n + p.hand.length + p.blue.length, 0);
}
function run(n, mode, perks, seed, ults = false) {
  const g = new Game({ players: seats(n), mode, perks, seed, ults });
  const rng = makeRng(seed + 99);
  const bots = g.players.map(() => new Bot(rng));
  const count = { witch: 0, constable: 0, town: 0 };
  g.players.forEach((p) => p.tryals.forEach((t) => count[t.type]++));
  let acts = 0, turns = 0;
  while (!g.winner) {
    const w = g.waiting();
    assert.ok(w.length, `stuck at ${g.step.type}`);
    const s = w[Math.floor(rng() * w.length)];
    const a = bots[s].choose(g.view(s));
    assert.ok(g.act(s, a, true), `illegal ${JSON.stringify(a)} at ${g.step.type}`);
    const ev = g.drain();
    turns += ev.filter((e) => e.t === 'turn').length;
    bots.forEach((b) => b.notice(ev));
    const now = { witch: 0, constable: 0, town: 0 };
    g.players.forEach((p) => p.tryals.forEach((t) => now[t.type]++));
    assert.deepEqual(now, count);
    for (const p of g.players) assert.ok(!p.alive || g.hidden(p).length > 0);
    assert.ok(++acts < 5000, 'never ends');
  }
  return { winner: g.winner, turns, cards: census(g) };
}

for (const mode of ['kid', 'classic']) {
  test(`${mode}: 各種人數都能玩到結束`, () => {
    for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) {
      const r = { town: 0, witch: 0 };
      let turns = 0;
      const G = 120;
      for (let s = 0; s < G; s++) { const x = run(n, mode, s % 2 === 0, s * 31 + n); r[x.winner]++; turns += x.turns; }
      console.log(mode, n, r, 'avg turns', (turns / G).toFixed(1));
      assert.ok(r.town && r.witch, '兩邊都要有機會贏');
    }
  });
}

test('別人的秘密牌與手牌不會外洩', () => {
  const g = new Game({ players: seats(6), mode: 'classic', seed: 5 });
  for (let me = 0; me < 6; me++) {
    const v = g.view(me);
    v.players.forEach((p, i) => {
      assert.equal(typeof p.hand, 'number');
      for (const t of p.tryals) if (i !== me) { assert.equal(t.type, null); assert.equal(t.id, 0); }
    });
    if (!g.players[me].wasWitch) assert.deepEqual(v.witches, []);
  }
});

test('不合規則的動作會被擋下', () => {
  const g = new Game({ players: seats(4), mode: 'kid', seed: 3 });
  assert.equal(g.act(0, { do: 'play', card: 1, to: 1 }), false);
  assert.equal(g.act(0, null), false);
  assert.equal(g.act(9, { do: 'ready' }), false);
  for (let i = 0; i < 4; i++) g.act(i, { do: 'ready' });
  while (g.step.type !== 'turn') for (const s of g.waiting()) g.act(s, new Bot(makeRng(1)).choose(g.view(s)));
  const me = g.turn;
  const c = g.players[me].hand[0];
  assert.equal(g.act((me + 1) % 4, { do: 'end' }), false, '不是你的回合');
  assert.equal(g.act(me, { do: 'play', card: c.id, to: me }), false, '不能對自己用');
  assert.equal(g.act(me, { do: 'play', card: 'x', to: 'constructor' }), false);
});

test('警長擋得住女巫', () => {
  const g = new Game({ players: seats(4), mode: 'kid', seed: 8 });
  g.players.forEach((p, i) => { p.tryals = ['town', 'town', i === 0 ? 'witch' : i === 1 ? 'constable' : 'town'].map((type, id) => ({ id, type, up: false })); p.wasWitch = i === 0; });
  g.startNight();
  assert.deepEqual(g.view(2).step.waiting, [], '別人看不出在等誰');
  assert.equal(g.act(1, { do: 'pick', to: 2 }), false, '還沒叫到警長');
  assert.ok(g.act(0, { do: 'pick', to: 2 }));
  assert.equal(g.step.part, 'constable');
  assert.ok(g.act(1, { do: 'pick', to: 2 }));
  assert.ok(g.players[2].alive);
  assert.ok(g.drain().some((e) => e.t === 'safe' && e.why === 'shield'));
});

test('女巫拿到警長卡時，照樣叫警長但不能保護人', () => {
  const g = new Game({ players: seats(4), mode: 'kid', seed: 8 });
  g.players.forEach((p, i) => { p.tryals = ['town', i === 0 ? 'constable' : 'town', i === 0 ? 'witch' : 'town'].map((type, id) => ({ id, type, up: false })); p.wasWitch = i === 0; });
  g.startNight();
  assert.ok(g.act(0, { do: 'pick', to: 2 }));
  assert.equal(g.step.part, 'constable');
  assert.deepEqual(g.view(0).step.waiting, []);
  assert.ok(g.act(0, { do: 'pick', to: 2 }));
  assert.equal(g.players[2].alive, false);
});

test('牌數設定與桌遊一致', () => {
  assert.deepEqual(tryalSetup('classic', 4), { each: 5, witches: 1, constables: 1 });
  assert.deepEqual(tryalSetup('classic', 12), { each: 3, witches: 2, constables: 1 });
});

test('角色能力：法官、大力士、部長、裁縫', () => {
  const folk = ['judge', 'strong', 'minister', 'tailor'];
  const g = new Game({ players: folk.map((f) => ({ name: f, folk: f })), mode: 'classic', seed: 1 });
  const [judge, strong, minister, tailor] = g.players;
  assert.equal(g.limit(minister, judge), 6);
  assert.equal(g.limit(strong, minister), 8);
  assert.equal(g.points(minister, 'evidence'), 1);
  assert.equal(g.points(tailor, 'evidence'), 1, '裁縫學右邊的部長');
});

test('情侶同進退，女僕不受影響', () => {
  const make = (f) => {
    const g = new Game({ players: ['girl', f, 'judge', 'child', 'beggar'].map((x) => ({ name: x, folk: x })), mode: 'classic', seed: 1 });
    g.players[0].blue.push(g.card('match'));
    g.players[1].blue.push(g.card('match'));
    g.kill(g.players[0], 'night');
    return g.players[1].alive;
  };
  assert.equal(make('priest'), false);
  assert.equal(make('maid'), true);
});

test('絕招：每種模式、人數都能玩到結束', () => {
  for (const mode of ['kid', 'classic']) for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) for (let seed = 1; seed <= 25; seed++) run(n, mode, true, seed * 31 + n, true);
});

// 每位角色的絕招各自的效果
function ready(folk, mode = 'classic', ults = true) {
  const g = new Game({ players: [folk, ...['girl', 'judge', 'child', 'maid', 'farmer'].filter((f) => f !== folk).slice(0, 4)].map((f) => ({ name: f, folk: f })), mode, seed: 5, ults });
  g.turn = 0;
  g.setStep({ type: 'turn', seat: 0, played: 0 });
  g.drain();
  return g;
}
const cast = (g, to) => g.act(0, { do: 'ult', to });

test('絕招：關掉時不能用，打開時每局一次，而且不佔用出牌', () => {
  assert.equal(cast(ready('landlord', 'classic', false)), false);
  const g = ready('landlord');
  assert.ok(cast(g));
  assert.equal(g.players[0].hand.length, 6);
  assert.deepEqual([g.step.type, g.step.seat, g.step.played], ['turn', 0, 0]);
  assert.equal(cast(g), false, '只能用一次');
  assert.equal(ready('minister').act(1, { do: 'ult', to: 0 }), false, '不是你的回合');
  assert.equal(cast(ready('minister'), 0), false, '不能叫自己休息');
});
test('絕招：南瓜類', () => {
  let g = ready('girl'); g.players[2].red = 6; assert.ok(cast(g, 2)); assert.equal(g.players[2].red, 2);
  g = ready('doctor'); g.players[0].red = 6; g.players[0].naps = 1; assert.ok(cast(g, 0)); assert.deepEqual([g.players[0].red, g.players[0].naps], [0, 0]);
  g = ready('housewife'); g.players.forEach((p) => { p.red = 3; }); assert.ok(cast(g)); assert.ok(g.players.every((p) => p.red === 1));
  g = ready('judge'); g.players[1].red = 4; assert.ok(cast(g, 1)); assert.deepEqual([g.step.type, g.step.target], ['reveal', 1]);
  g.players[1].tryals.forEach((t) => { t.type = 'town'; }); g.players[2].tryals[0].type = 'witch';
  assert.ok(g.act(0, { do: 'flip', idx: 0 })); assert.deepEqual([g.step.type, g.step.seat, g.step.played], ['turn', 0, 0], '審判完還可以繼續這回合');
  g = ready('strong'); assert.equal(cast(g, 1), false, '沒有南瓜不能丟'); g.players[0].red = 5; assert.ok(cast(g, 1)); assert.deepEqual([g.players[0].red, g.players[1].red], [2, 3]);
  g = ready('judge'); g.players[1].blue.push(g.card('piety')); assert.equal(cast(g, 1), false, '信徒不會被指控');
});
test('絕招：卡片類', () => {
  let g = ready('tailor'); const mine = g.players[0].hand; assert.ok(cast(g, 1)); assert.equal(g.players[1].hand, mine);
  g = ready('beggar'); assert.ok(cast(g, 1)); assert.deepEqual([g.players[0].hand.length, g.players[1].hand.length], [5, 1]);
  g = ready('officer'); assert.ok(cast(g, 1)); assert.equal(g.players[1].hand.length, 1);
  g = ready('maid'); assert.ok(cast(g, 1)); assert.deepEqual([g.players[0].hand.length, g.players[1].hand.length], [5, 4]);
  g = ready('farmer'); assert.ok(cast(g)); assert.deepEqual(g.players.map((p) => p.hand.length), [5, 4, 4, 4, 4]);
  assert.ok(g.players.every((p) => p.hand.every((c) => c.type !== 'night' && c.type !== 'conspiracy')));
});
test('絕招：保護、休息、偷看、躲起來', () => {
  let g = ready('minister'); assert.ok(cast(g, 1)); assert.equal(g.players[1].naps, 1);
  g = ready('teller'); assert.ok(cast(g, 1)); assert.equal(g.view(0).saw.seat, 1); assert.equal(g.view(1).saw, null, '別人看不到');
  assert.ok(!JSON.stringify(g.drain()).includes('type'), '事件裡沒有洩漏身分');
  g = ready('child'); assert.ok(cast(g)); assert.ok(!g.targets(1, 'accuse').includes(0)); g.startTurn(0); assert.ok(g.targets(1, 'accuse').includes(0));
  g = ready('priest'); assert.ok(cast(g, 0));
  g.players.forEach((p, i) => { p.tryals.forEach((t, k) => { t.type = i === 1 && !k ? 'witch' : 'town'; }); p.wasWitch = i === 1; });
  g.victim = 0; g.finishNight({}); assert.ok(g.players[0].alive); assert.equal(g.players[0].bless, false);
});
