// 防回音：不戴耳機時，喇叭放出來的朋友聲音會被自己的麥克風收回去，對方就聽到自己的回音。
// 瀏覽器的回音消除擋不乾淨的部分，由這裡處理：朋友在說話、而我這邊只有喇叭漏回來的聲音時，就先不送出。
// 四款遊戲各自有一份這個檔案，互不引用；改這一份不會動到其他遊戲。

const TAIL = 380; // 朋友停下來後，喇叭和房間還會響一小段
const QUIET = 0.008; // 比這還小就算沒人在說話
const LEARN = 8000; // 用最近這麼久的聲音，估計喇叭漏回來多少

export class Gate {
  constructor() { this.far = []; this.near = []; this.leaks = []; this.both = []; this.until = 0; }

  /** mine、far 是這一刻的音量（0–1）。回傳現在能不能把我的聲音送出去。 */
  step(now, mine, far) {
    const top = (list, v, ms) => { list.push([now, v]); while (list[0][0] < now - ms) list.shift(); return Math.max(...list.map((x) => x[1])); };
    const f = top(this.far, far, TAIL);
    const m = top(this.near, mine, 100);
    this.both.push([mine, far]);
    if (this.both.length > 100) this.both.shift();
    if (f < QUIET) return true;
    // 朋友剛停的那一下不拿來學，不然會以為喇叭不漏音
    const loud = this.far.some(([t, v]) => t >= now - 240 && t <= now - 80 && v > f * 0.5);
    const bar = f * this.#bar(now, loud ? m / f : null);
    if (m > QUIET * 1.25 && m > bar) this.until = now + 260; // 我真的在說話，可以插嘴
    return now < this.until;
  }

  /** 要比朋友的聲音大多少才算我在說話。漏音越少（例如戴耳機）門檻越低，小聲說話也送得出去。 */
  #bar(now, leak) {
    if (leak !== null) this.leaks.push([now, leak]);
    while (this.leaks[0]?.[0] < now - LEARN) this.leaks.shift();
    const n = this.leaks.length;
    if (n < 25) return 0.7;
    // 說話總有停頓，停頓時剩下的就是漏音，所以看比較小的那些
    const low = this.leaks.map((x) => x[1]).sort((a, b) => a - b)[Math.floor(n * 0.2)];
    const bar = Math.min(0.7, Math.max(0.12, low * 4));
    return bar > 0.12 && this.#alike() < 0.5 ? 0.12 : bar;
  }

  /** 麥克風的大小聲和朋友的有多像（0–1）。回音會跟著朋友起伏，自己說話不會。 */
  #alike() {
    const list = this.both;
    if (list.length < 60) return 1;
    let best = 0;
    for (let lag = 0; lag <= 10; lag++) { // 回音最多晚 0.4 秒
      const n = list.length - lag;
      let a = 0, b = 0, aa = 0, bb = 0, ab = 0;
      for (let i = lag; i < list.length; i++) {
        const x = list[i][0], y = list[i - lag][1];
        a += x; b += y; aa += x * x; bb += y * y; ab += x * y;
      }
      const va = aa / n - (a / n) ** 2, vb = bb / n - (b / n) ** 2;
      if (va > aa / n / 1000 && vb > bb / n / 1000) best = Math.max(best, (ab / n - (a / n) * (b / n)) / Math.sqrt(va * vb));
    }
    return best;
  }
}

/** 量麥克風目前的音量；用複製的音軌量，閘門關上時才知道我又開口了。 */
export class Meter {
  constructor(ctx, track) {
    this.ctx = ctx;
    this.track = track.clone();
    this.track.enabled = true;
    this.src = ctx.createMediaStreamSource(new MediaStream([this.track]));
    this.node = ctx.createAnalyser();
    this.node.fftSize = 1024;
    this.src.connect(this.node);
    this.data = new Uint8Array(1024);
  }
  /** 量不到時回傳 null。 */
  read() {
    if (this.ctx.state !== 'running') return null;
    this.node.getByteTimeDomainData(this.data);
    let sum = 0;
    for (const v of this.data) sum += (v - 128) ** 2;
    return Math.sqrt(sum / this.data.length) / 128;
  }
  stop() { this.src.disconnect(); this.track.stop(); }
}

/** 這條連線的朋友現在多大聲（0–1）。 */
export function farLevel(pc) {
  let top = 0;
  const now = performance.now();
  for (const r of pc?.getReceivers?.() ?? []) {
    if (r.track?.kind !== 'audio') continue;
    for (const { timestamp: t, audioLevel } of r.getSynchronizationSources?.() ?? []) {
      const at = t > 1e11 ? t - performance.timeOrigin : t; // 各家瀏覽器的起點不同
      if (now - at < 500) top = Math.max(top, audioLevel ?? 0);
    }
  }
  return top;
}

/** 同一台裝置開兩個視窗時，只有最後用的那個收音和播放，不然兩個視窗會互相傳成回音。 */
export function oneWindow(name, changed) {
  const me = { active: true };
  if (!window.BroadcastChannel) return me;
  const line = new BroadcastChannel(name);
  const claim = () => { line.postMessage(1); if (!me.active) { me.active = true; changed(); } };
  line.onmessage = () => { if (me.active) { me.active = false; changed(); } };
  addEventListener('focus', claim);
  addEventListener('pointerdown', claim, true);
  if (document.hasFocus()) claim();
  return me;
}
