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
