import test from 'node:test';
import assert from 'node:assert/strict';
import { Gate } from '../src/gate.js';

// 像真人說話一樣有大有小、有停頓的音量
const talk = (seed) => (t) => { const s = Math.sin(t / 130 + seed) + Math.sin(t / 310 + seed * 2) + Math.sin(t / 770 + seed * 3); return s > -0.6 ? 0.03 + 0.05 * (s + 0.6) : 0; };
const friend = talk(1), me = talk(4);
/** 朋友一直說話；我說話的音量是 own 倍，喇叭漏回來 leak 倍、晚 0.12 秒。回傳我「真的在說話」或「只有回音」時送出的比例。 */
function run(g, from, to, { own = 0, leak = 0 }) {
  let sent = 0, all = 0;
  for (let t = from; t < to; t += 40) {
    const mine = own * me(t), echo = leak * friend(t - 120);
    const ok = g.step(t, Math.hypot(mine, echo, 0.002), friend(t));
    const w = own ? mine ** 2 : echo ** 2;
    all += w; if (ok) sent += w;
  }
  return sent / all;
}

test('朋友沒說話時，我的聲音一直送得出去', () => {
  const g = new Gate();
  for (let t = 0; t < 4000; t += 40) assert.ok(g.step(t, me(t), 0));
});
test('只有喇叭的回音：從一開始就擋住，朋友停下後很快恢復', () => {
  for (const leak of [0.05, 0.1, 0.2, 0.35]) assert.ok(run(new Gate(), 0, 20000, { leak }) < 0.02, `漏音 ${leak}`);
  const g = new Gate();
  run(g, 0, 3000, { leak: 0.3 });
  assert.ok(!g.step(3040, 0.02, 0), '房間裡的餘音也要擋');
  assert.ok(g.step(3500, 0.001, 0));
});
test('兩個人同時說話：我的聲音幾乎都送得出去，小聲也一樣', () => {
  for (const [own, leak] of [[1, 0], [1, 0.2], [0.5, 0], [0.5, 0.1], [0.3, 0]]) {
    const g = new Gate();
    run(g, 0, 3000, { own, leak });
    assert.ok(run(g, 3000, 23000, { own, leak }) > 0.9, `音量 ${own}、漏音 ${leak}`);
  }
});
test('喇叭突然轉大聲：幾秒內就重新擋住', () => {
  const g = new Gate();
  run(g, 0, 8000, { leak: 0.02 });
  run(g, 8000, 16000, { leak: 0.35 });
  assert.ok(run(g, 16000, 26000, { leak: 0.35 }) < 0.02);
});
