import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, makeRng } from '../src/engine.js';
import { Bot } from '../src/bots.js';
import { MIN_PLAYERS, MAX_PLAYERS, FOLK, tryalSetup } from '../src/cards.js';

const seats = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, folk: FOLK[(i * 4 + 3) % 15].id }));

function census(g) {
  return g.deck.length + g.discard.length + g.players.reduce((n, p) => n + p.hand.length + p.blue.length, 0);
}
function run(n, mode, perks, seed) {
  const g = new Game({ players: seats(n), mode, perks, seed });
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
  for (const [s, to] of [[0, 2], [1, 2], [2, 3], [3, 2]]) assert.ok(g.act(s, { do: 'pick', to }));
  assert.ok(g.players[2].alive);
  assert.ok(g.drain().some((e) => e.t === 'safe' && e.why === 'shield'));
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
