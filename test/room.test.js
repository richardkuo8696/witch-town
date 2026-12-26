import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, cleanName } from '../src/room.js';

const guest = (r, token, extra = {}) => { const box = []; const m = r.join({ token: `token-${token}-xxxx`, name: '', folk: 'girl', send: (x) => box.push(x), ...extra }); return { m, box }; };

test('角色不重複，沒取名字就用角色名稱', () => {
  const r = new Room();
  const a = guest(r, 'a').m, b = guest(r, 'b').m;
  assert.equal(a.name, '少女');
  assert.notEqual(a.folk, b.folk);
  assert.equal(cleanName('<b>哈囉'), 'b哈囉');
});

test('開局後不能加入，但斷線的人可以回來', () => {
  const r = new Room();
  guest(r, 'a');
  const b = guest(r, 'b');
  r.start(1);
  assert.equal(guest(r, 'c').m, null);
  r.leave(b.m);
  assert.ok(r.isBot(1), '離線時由電腦代打');
  assert.equal(guest(r, 'b').m, b.m);
  assert.ok(!r.isBot(1));
  r.stopTimers();
});

test('存檔可以還原並繼續玩', () => {
  const r = new Room({ code: '123456' });
  guest(r, 'a');
  r.start(7);
  const back = Room.restore(r.snapshot());
  r.stopTimers();
  const { m, box } = guest(back, 'a');
  assert.ok(back.game.act(0, { do: 'ready' }));
  assert.equal(box.find((x) => x.k === 'game').view.me, 0);
  assert.equal(m.name, '少女');
  back.stopTimers();
});

// ── 狼人殺語音：輪流發言 ──
function table(t, mics, opt = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e6 });
  const r = new Room();
  const g = ['a', 'b', 'c'].map((x, i) => guest(r, x, { mic: mics[i] }));
  if (opt.off) r.setTurns(false);
  r.start(3);
  r.stopTimers();
  r.game.drain();
  g.forEach((x) => { x.box.length = 0; });
  return { r, g, last: (i) => g[i].box.at(-1) };
}
const morning = (r, dead = null) => {
  r.game.round = 3;
  r.game.emit('sunrise');
  if (dead !== null) { r.game.players[dead].alive = false; r.game.emit('die', { seat: dead, cause: 'night' }); }
  r.game.turn = 1;
  r.game.emit('turn', { seat: 1 });
  r.game.setStep({ type: 'turn', seat: 1, played: 0 });
  r.flush();
};

test('發言：天亮後從下一位開始，只輪到開麥克風的人，說完才繼續遊戲', (t) => {
  const { r, g, last } = table(t, [true, true, false]);
  morning(r);
  assert.deepEqual(last(0).talk, { seat: 1, kind: 'talk' });
  assert.ok(!last(0).events.some((e) => e.t === 'turn'), '「輪到誰」要等說完再播');
  const no = r.game.step.no;
  r.act(g[1].m, { do: 'end' });
  assert.equal(r.game.step.no, no, '發言時遊戲先停著');
  t.mock.timers.tick(8000);
  r.act(g[0].m, { do: 'pass' });
  assert.equal(r.speaker(), 1, '別人不能幫他結束');
  r.act(g[1].m, { do: 'pass' });
  assert.equal(r.speaker(), 0);
  t.mock.timers.tick(2600 + 30e3); // 時間到自動換人
  assert.equal(r.talk, null);
  assert.deepEqual(last(2).events.map((e) => e.t), ['talkend', 'turn']);
  r.stopTimers();
});
test('發言：第二晚以後夜裡出局沒有遺言，白天出局有', (t) => {
  const { r, g } = table(t, [true, true, false]);
  morning(r, 0);
  assert.deepEqual(r.talk.q, [{ seat: 1, kind: 'talk' }]);
  r.leave(g[1].m);
  assert.equal(r.talk, null, '說話的人斷線就換下一位');
  g[1].m.on = true;
  r.game.emit('die', { seat: 1, cause: 'witch' });
  r.flush();
  assert.deepEqual(r.talk.q, [{ seat: 1, kind: 'last' }]);
  r.setMic(g[1].m, false);
  assert.equal(r.talk, null, '關掉麥克風就算說完');
  r.stopTimers();
});
test('發言：沒人開麥克風、關掉選項時，跟以前一樣', (t) => {
  const { r } = table(t, [false, false, false]);
  morning(r);
  assert.equal(r.talk, null);
  r.stopTimers();
  t.mock.timers.reset();
  const x = table(t, [true, true, true], { off: true });
  morning(x.r);
  assert.equal(x.r.talk, null);
  x.r.stopTimers();
});
