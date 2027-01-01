import '@fontsource/huninn/400.css';
import './style.css';
import qrcode from 'qrcode-generator';
import { CARDS, TRYALS, FOLK, MODES, MIN_PLAYERS, MAX_PLAYERS, folkOf } from './cards.js';
import { h, icon, iconBtn, btn } from './dom.js';
import { store } from './store.js';
import { sfx, say, wake, applySound, setMood, setupSound, setMic, setTelling, quiet, elsewhere, context, judge, hao } from './audio.js';
import { markWeak } from './device.js';
import { Stage, wait } from './scene/stage.js';
import { band, reveal, iris, ultCut, call as chant } from './cine.js';
import { LocalSession, HostSession, GuestSession, newCode, validCode, savedRoom, claimTab } from './net.js';
import { Dream } from './dream.js';
import { Call } from './call.js';
import { EMOTES } from './room.js';

const ui = document.getElementById('ui');
const stage = new Stage(document.getElementById('view'));
// 顯示卡忙不過來、畫面被系統收走時：等一下看會不會自己回來，不會就請玩家重開（改用省電畫質）
let lostTimer = 0;
stage.canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  markWeak();
  lostTimer = setTimeout(() => window.__fail('畫面休息了一下', '按下面的按鈕，會用比較省電的畫面重新打開'), 4000);
});
stage.canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostTimer); document.getElementById('oops')?.remove(); });
const face = (id, mood) => stage.faces[mood ? `${id}-${mood}` : id] || stage.faces[id];
if (!FOLK.some((f) => f.id === store.folk)) store.folk = FOLK[Math.floor(Math.random() * FOLK.length)].id;

let session = null, screen = '', lobby = null, view = null, shown = null, modal = null;
let queue = [], pumping = false, sel = null, handKeys = [], labels = [], netMeta = { peers: [], off: [], mics: [] }, talk = null, dark = false;
let hintTimer = 0, finger = null, stepShown = 0, deadline = 0, lock = null, myNet = 'open';

// 手機（直拿、橫放）用比較清爽的畫面：不常用的按鈕收進選單，資訊要看再點開
const small = matchMedia('(max-width: 699px), (max-height: 520px)');
const online = () => session && !(session instanceof LocalSession);
const profile = () => ({ name: store.name, folk: store.folk });

function toast(text) { ui.querySelector('.toast')?.remove(); const t = h('div.toast', text); ui.append(t); setTimeout(() => t.remove(), 2600); }
function clearUI() { G?.dream.stop(); ui.replaceChildren(); modal = null; hideFinger(); }

// 點到任何按鈕都有聲音，也順便啟動音效（手機需要先碰一下螢幕）
addEventListener('pointerdown', (e) => { wake(); if (e.target.closest?.('button')) sfx.tap(); }, { passive: true });
addEventListener('contextmenu', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ───────── 視訊 ─────────
const media = new Map(); // peerId → <video>
let told = false; // 房主知道我有沒有開麥克風
const hearing = () => !quiet() && store.friends;
const call = new Call({
  audio: context,
  hearing,
  active: () => !elsewhere(),
  onStream(id, s) {
    let v = media.get(id);
    if (!s) { v?.remove(); media.delete(id); }
    else {
      if (!v) { v = h('video', { autoplay: true, playsinline: true }); v.playsInline = true; media.set(id, v); }
      v.srcObject = s;
      muteFriends();
    }
    placeVideos();
  },
  onState() {
    setMic(call.mic);
    if (told !== call.mic) { told = call.mic; session?.mic?.(told); }
    const id = call.peer?.id;
    if (id) {
      if (call.cam) {
        const v = media.get(id) || h('video', { autoplay: true, playsinline: true });
        v.muted = true; v.playsInline = true; v.srcObject = call.stream;
        media.set(id, v);
      } else { media.get(id)?.remove(); media.delete(id); }
    }
    placeVideos();
    document.querySelectorAll('[data-mic]').forEach((b) => { b.classList.toggle('on', call.mic); b.classList.toggle('off', !call.mic); });
    document.querySelectorAll('[data-cam]').forEach((b) => { b.classList.toggle('on', call.cam); b.classList.toggle('off', !call.cam); });
  },
});
// 自己的影像永遠靜音；朋友的聲音可以關掉（在同一個房間玩時用得到）
function muteFriends() { media.forEach((v, id) => { v.muted = id === call.peer?.id || !hearing(); }); }
setupSound({ onQuiet: muteFriends, gate: (on) => call.hush(on) });
document.addEventListener('visibilitychange', () => { applySound(); muteFriends(); });
async function toggleCall(kind) {
  try { await call.toggle(kind); } catch { toast(kind === 'mic' ? '請允許使用麥克風' : '請允許使用相機'); }
}
// 狼人殺的語音規則：現在我的聲音可以送給誰
function voiceTo() {
  if (screen !== 'game' || !view || !lobby?.turns || view.step.type === 'over') return null;
  const seats = (f) => new Set(netMeta.peers.filter((id, i) => id && i !== view.me && f(shown.players[i], i)));
  if (talk?.seat === view.me) return null; // 輪到我說話（遺言也是），大家都聽得到
  if (!shown.players[view.me].alive) return seats((p) => !p.alive); // 出局後只能跟其他幽靈聊天
  if (dark) return view.step.type === 'night' && view.step.part === 'witch' && view.iAmWitch ? seats((p, i) => p.alive && view.witches.includes(i)) : new Set(); // 晚上靜音，女巫同伴可以小聲討論
  return talk ? new Set() : null; // 別人發言時先聽，其他時候自由聊天
}
function applyVoice() {
  const to = voiceTo();
  call.allow(to);
  document.querySelectorAll('[data-mic]').forEach((b) => b.classList.toggle('rest', !!to));
}
function callButtons() {
  if (!online()) return [];
  const m = iconBtn('mic', '麥克風', () => toggleCall('mic'), call.mic ? 'on' : 'off');
  const c = iconBtn('cam', '相機', () => toggleCall('cam'), call.cam ? 'on' : 'off');
  m.dataset.mic = c.dataset.cam = '';
  return [m, c];
}
function placeVideos() {
  const peers = screen === 'game' ? netMeta.peers : lobby?.members.map((m) => m.peer) || [];
  const spare = document.getElementById('spare') || document.body.appendChild(h('div', { id: 'spare', style: 'position:fixed;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none' }));
  peers.forEach((id, i) => {
    const v = media.get(id);
    const slot = screen === 'game' ? labels[i]?.cam : ui.querySelector(`[data-seat="${i}"] .pic`);
    const has = v?.srcObject?.getVideoTracks().length > 0;
    if (screen === 'game' && slot) slot.classList.toggle('hide', !has);
    if (!v) return;
    const home = has && slot ? slot : spare;
    if (v.parentElement !== home) { home.append(v); v.play?.().catch(() => {}); }
  });
}

// ───────── 首頁 ─────────
const soundBtn = () => iconBtn('sound', '聲音設定', showSound, store.sound || store.music || store.voice ? '' : 'off');
const SOUNDS = [['music', '背景音樂'], ['sound', '音效'], ['voice', '朗讀']];
// 音樂、音效、朗讀分開開關
function showSound() {
  const rows = [...SOUNDS, ...(online() ? [['friends', '朋友的聲音']] : [])].map(([k, name]) => {
    const b = h('button.switch', { role: 'switch', onclick: () => { store[k] = !store[k]; paint(); applySound(); muteFriends(); if (k === 'voice' && store.voice) say('我會唸給你聽'); } }, icon(k), h('span', name), h('u'));
    const paint = () => { b.classList.toggle('on', store[k]); b.setAttribute('aria-checked', store[k]); document.querySelectorAll("[aria-label='聲音設定']").forEach((x) => x.classList.toggle('off', !store.sound && !store.music && !store.voice)); };
    paint();
    return b;
  });
  openModal([h('h2', '聲音'), ...rows, screen === 'game' && btn('help', '怎麼玩', () => showHelp(view.mode), 'white')]);
  keepModal();
}
const menuBtn = () => iconBtn('menu', '選單', showMenu);
function showMenu() {
  const game = screen === 'game', go = (fn) => () => { closeModal(); fn(); };
  const row = (ico, text, fn) => h('button.opt', { onclick: go(fn) }, icon(ico), h('span', text));
  openModal([h('h2', '選單'), h('div.opts',
    game && row('back', '我的身分卡', showMine),
    online() && row('cam', call.cam ? '關掉相機' : '打開相機', () => toggleCall('cam')),
    row('sound', '聲音設定', showSound),
    row('help', '怎麼玩', () => showHelp(game ? view.mode : lobby.mode)),
    game ? row('door', '離開遊戲', askLeave) : row('home', '回首頁', goHome))]);
  keepModal();
}
function showTitle() {
  screen = 'title';
  clearUI();
  setMood('title');
  stage.clear();
  stage.parade(innerHeight > innerWidth ? ['girl', 'teller', 'farmer'] : ['girl', 'judge', 'teller', 'strong', 'child', 'farmer']);
  stage.setPad({ top: 60, bottom: 160, left: 10, right: 10 });
  const old = savedRoom();
  ui.append(h('div.title',
    h('div.logo', { 'aria-label': '女巫鎮' }, h('span', '女'), h('span', '巫'), h('span', '鎮')),
    h('div.go',
      old && btn('next', '繼續玩', () => { wake(); host(old); }, 'big mint pulse'),
      btn('play', '自己玩', playAlone, `big orange ${old ? '' : 'pulse'}`),
      btn('friends', '和朋友玩', showOnline, 'big'))),
  h('div.corner', soundBtn(), iconBtn('help', '怎麼玩', () => showHelp())));
}
function closeModal() { modal?.remove(); modal = null; }
// 遊戲往前走時只收掉遊戲自己開的視窗；玩家自己打開的（說明、離開、看別人）不要突然不見
const closeStep = () => { if (!modal?.dataset.keep) closeModal(); };
const keepModal = () => { modal.dataset.keep = '1'; };
function openModal(panel, { closable = true, light = false } = {}) {
  closeModal();
  const p = h('div.panel', ...panel);
  if (closable) p.prepend(iconBtn('no', '關閉', () => { sfx.back(); closeModal(); }, 'x rose'));
  modal = h('div.veil', p);
  if (closable) modal.onclick = (e) => { if (e.target === e.currentTarget) { sfx.back(); closeModal(); } }; // 點旁邊也能關
  if (light) modal.classList.add('light');
  ui.append(modal);
  return modal;
}

function playAlone() {
  startSession((onMsg) => new LocalSession(onMsg, profile()));
}
function showOnline() {
  say('要開新房間，還是輸入朋友的號碼？');
  // 不用文字輸入框：中文輸入法（注音）會把數字鍵變成注音符號，手機鍵盤也會擋住畫面
  let code = '';
  const boxes = Array.from({ length: 4 }, () => h('b'));
  const go = btn('door', '進去', () => join(code), 'big mint', { disabled: true });
  const put = (next) => {
    code = next.replace(/\D/g, '').slice(0, 4);
    boxes.forEach((el, i) => { el.textContent = code[i] || ''; el.classList.toggle('now', i === code.length); });
    go.disabled = !validCode(code);
    go.classList.toggle('pulse', validCode(code));
  };
  const key = (label, fn, name = label) => h('button.key', { onclick: fn, 'aria-label': name }, label);
  const digit = (d) => key(d, () => { put(code + d); say(d); });
  const pad = h('div.keys', [...'123456789'].map(digit), key('⟲', () => put(''), '全部清除'), digit('0'), key('⌫', () => put(code.slice(0, -1)), '刪除'));
  put('');
  openModal([btn('home', '開新房間', () => host(), 'big orange'), h('p', '或是輸入朋友的房間號碼'), h('div.boxes', { 'aria-label': '房間號碼' }, boxes), pad, go]);
  modal.classList.add('code');
  modal.keypad = { type: (d) => put(code + d), back: () => put(code.slice(0, -1)), enter: () => validCode(code) && join(code) };
}
// 實體鍵盤：看按鍵位置而不是文字，輸入法開著也能打數字
addEventListener('keydown', (e) => {
  const k = modal?.keypad;
  if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
  const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
  if (d) k.type(d);
  else if (e.code === 'Backspace') k.back();
  else if (e.code === 'Enter' || e.code === 'NumpadEnter') k.enter();
  else return;
  e.preventDefault();
});
addEventListener('paste', (e) => {
  const text = e.clipboardData?.getData('text') || '';
  const found = /(?:#|^|\D)(\d{4})(?!\d)/.exec(text)?.[1];
  if (modal?.keypad && found) for (const d of found) modal.keypad.type(d);
});
function startSession(make) {
  session?.close();
  queue = []; view = shown = lobby = null; stepShown = 0;
  session = make((m) => onMessage(m));
}
function connectBox(text) { openModal([h('h2', text), h('div', { style: 'width:110px' }, icon('conspiracy')), btn('home', '回首頁', goHome, 'white')], { closable: false }); }
function host(resume = null) {
  connectBox('正在打開小鎮大門');
  startSession((onMsg) => new HostSession({ code: newCode(), profile: profile(), resume, onMsg, onStatus, onPeer: (p) => call.attach(p) }));
}
function join(code) {
  if (!validCode(code)) return;
  connectBox('正在走進小鎮');
  startSession((onMsg) => new GuestSession({ code, profile: profile(), onMsg, onStatus, onPeer: (p) => { call.attach(p); call.setPeers(netMeta.peers); } }));
}
function onStatus(s) {
  myNet = s;
  const text = { noroom: '找不到這個房間，請檢查號碼', full: '房間滿了', started: '遊戲已經開始了，等下一局再來', kick: '你離開了房間', closed: '房主關門了', failed: '連不上，請檢查網路後再試一次' }[s];
  if (text) { goHome(); toast(text); say(text); } else if (s === 'reconnecting') toast('正在重新連線');
}
function goHome() {
  session?.close();
  session = null;
  call.stop();
  media.forEach((v) => v.remove());
  media.clear();
  queue = []; view = shown = lobby = null;
  netMeta = { peers: [], off: [], mics: [] }; talk = null; dark = false;
  history.replaceState(null, '', location.pathname + location.search);
  lock?.release?.().catch(() => {}); lock = null;
  showTitle();
}

// ───────── 訊息 ─────────
function onMessage(m) {
  if (m.k === 'lobby') {
    lobby = m;
    applyVoice();
    if (online()) { netMeta.peers = m.members.map((x) => x.peer); call.setPeers(netMeta.peers); }
    if (!m.playing) { queue = []; view = shown = null; deadline = 0; showLobby(); }
  } else if (m.k === 'game') {
    queue.push({ ...m, at: performance.now() });
    netMeta = { peers: m.peers, off: m.off, mics: m.mics || [] };
    if (online()) call.setPeers(m.peers);
    if (!pumping) pump();
  } else if (m.k === 'emote' && screen === 'game') bubble(m.seat, m.e);
}
async function pump() {
  pumping = true;
  try {
    while (queue.length) {
      const m = queue.shift();
      const mine = session;
      if (screen !== 'game') { dark = false; talk = null; showGame(m.view); }
      // 落後太多（例如切回畫面時）就直接跳到最新狀態
      const skip = queue.length > 3 || document.hidden;
      setTelling(true);
      if (!skip) for (const e of m.events) { try { await animate(e, m.view); } catch (err) { console.error(err); } if (session !== mine || screen !== 'game') break; }
      setTelling(false);
      if (session !== mine || screen !== 'game') continue;
      if (m.resync) stepShown = 0; // 重新連上或動作沒送到：把該選的視窗再打開
      view = m.view;
      talk = m.talk || null;
      dark = ['night', 'confess'].includes(view.step.type);
      shown = structuredClone(view);
      deadline = m.left ? performance.now() + m.left - (performance.now() - m.at) : 0;
      render();
      applyVoice();
    }
  } finally { pumping = false; setTelling(false); }
}

// ───────── 大廳 ─────────
// 大廳只建一次，之後只更新有變的地方：按到一半的按鈕、打到一半的名字都不會被打斷
let L$ = null;
function makeRoles(el, done) {
  el.append(...FOLK.map((f) => h('button', { 'data-folk': f.id, onclick: () => { store.folk = f.id; session.profile({ folk: f.id }); say(f.name); done?.(); } }, h('div.pic', h('img', { src: face(f.id), alt: '' })), f.name)));
  return el;
}
function paintRoles(el) {
  const mine = lobby.members[lobby.you].folk;
  for (const b of el.children) {
    const id = b.dataset.folk;
    const taken = id !== mine && lobby.members.some((m) => m.folk === id);
    b.classList.toggle('sel', id === mine);
    b.classList.toggle('taken', taken);
    b.disabled = taken;
  }
}
const perkText = () => {
  const f = folkOf(lobby.members[lobby.you].folk);
  return [lobby.mode === 'classic' ? f.perk : !lobby.ults && `你是${f.name}`, lobby.ults && h('div', h('b', `絕招「${f.ult.name}」`), f.ult.tip)].filter(Boolean);
};
function showRoles() {
  say('你想當誰？');
  // 簡單版點了就好；完整版留在視窗裡，可以先看能力
  const grid = makeRoles(h('div.rolegrid'), () => lobby.mode === 'kid' && closeModal());
  const perk = h('p.perk');
  openModal([h('h2', '選角色'), grid, perk, btn('ok', '好了', closeModal, 'mint')]);
  modal.refresh = () => { paintRoles(grid); perk.replaceChildren(...perkText()); };
  modal.refresh();
}
function nameInput() {
  let timer = 0, fresh = false;
  const save = () => { clearTimeout(timer); store.name = el.value.trim(); session?.profile({ name: store.name }); };
  const el = h('input', {
    maxlength: 8, placeholder: '你的名字', 'aria-label': '你的名字', autocomplete: 'off', enterkeyhint: 'done',
    oninput: (e) => { clearTimeout(timer); if (!e.isComposing) timer = setTimeout(save, 350); },
    onchange: save,
    onfocus: () => { fresh = true; },
    onclick: () => { if (fresh) el.select(); fresh = false; }, // 點一下就選取全部，直接打新名字
    onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) el.blur(); },
  });
  el.value = store.name;
  el.addEventListener('compositionend', () => { timer = setTimeout(save, 350); });
  return el;
}
function buildLobby() {
  const isHost = !!session.host;
  clearUI();
  screen = 'lobby';
  setMood('title');
  stage.clear();
  say(isHost ? '選一個角色，再按開始。' : '選一個角色，等房主開始。');
  if (lobby.code) history.replaceState(null, '', `${location.pathname}${location.search}#${lobby.code}`);
  const link = `${location.origin}${location.pathname}#${lobby.code}`;
  const ph = small.matches;
  const E = (L$ = {
    ph,
    seats: h('div.seats'), seatKey: '', size: h('span'), perk: h('div.perk'), face: h('img', { alt: '' }),
    roles: makeRoles(h('div.roles')),
    modes: h('div.modes', Object.entries(MODES).map(([k, m]) => h('button', { 'data-mode': k, disabled: !isHost, onclick: () => { session.room.setMode(k); say(k === 'kid' ? '簡單版，點一張卡片，再點一個朋友。' : '完整版，有全部的卡片和角色能力。'); } }, icon(k === 'kid' ? 'smile' : 'night'), h('span', m.name), h('small', k === 'kid' ? '小朋友也會玩' : '全部卡片和能力')))),
  });
  E.ults = h('button.switch', { role: 'switch', disabled: !isHost, onclick: () => { session.room.setUlts(!lobby.ults); say(lobby.ults ? '角色絕招打開了，每個人可以用一次。' : '角色絕招關掉了。'); } }, icon('ult'), h('span', '角色絕招', h('small', '每個人一局可以用一次')), h('u'));
  E.turns = online() && h('button.switch', { role: 'switch', disabled: !isHost, onclick: () => { session.room.setTurns(!lobby.turns); say(lobby.turns ? '狼人殺語音打開了，天亮後輪流說話，晚上安靜。' : '自由聊天，隨時都可以說話。'); } }, icon('mic'), h('span', '狼人殺語音', h('small', '天亮後輪流說話，晚上安靜')), h('u'));
  const step = (sign, label, d) => { const b = iconBtn('ok', label, () => session.room.setFill(lobby.size + d)); b.textContent = sign; return b; };
  const pick = h('button.rolebtn', { onclick: showRoles, 'aria-label': '選角色' }, h('div.pic', E.face), h('span', '選角色'));
  if (ph) {
    const more = () => { openModal([h('h2', '遊戲設定'), E.ults, E.turns, !isHost && h('p', '房主可以更改設定')]); keepModal(); };
    const showQr = () => { openModal([h('h2', '邀請朋友'), qr(link), h('div.bigcode', lobby.code), h('p', '用手機相機掃一下，或輸入號碼'), btn('copy', '分享連結', () => share(link), 'mint')]); modal.classList.add('inv'); };
    ui.append(h('div.lobby.ph',
      h('div.bar', menuBtn(), lobby.code ? h('button.invite', { onclick: showQr, 'aria-label': '邀請朋友' }, h('span', '房號'), h('b', lobby.code), icon('copy')) : h('span'), online() ? callButtons()[0] : h('span.rnd.ghost')),
      h('div.hero', h('button.rolebtn', { onclick: showRoles, 'aria-label': '選角色' }, E.face, h('span', '換角色'))),
      h('div.sheet',
        h('div.me-row', nameInput()),
        E.seats,
        isHost && h('div.count', step('−', '少一位', -1), E.size, step('+', '多一位', 1)),
        h('div.set', E.modes, iconBtn('gear', '遊戲設定', more)),
        h('div.foot', isHost ? btn('play', '開始', () => session.room.start(), 'big orange') : btn(null, '等房主開始', null, 'white', { disabled: true })))));
    requestAnimationFrame(heroPad);
    return;
  }
  const invite = lobby.code && h('div.sheet.invite', qr(link), h('div', h('span', '房間號碼'), h('b', lobby.code), btn('copy', '分享連結', () => share(link), 'mint')));
  ui.append(h('div.lobby',
    h('div.bar', iconBtn('home', '回首頁', goHome), h('div.row', ...callButtons(), soundBtn(), iconBtn('help', '怎麼玩', () => showHelp(lobby.mode)))),
    h('div.mid',
      h('div.stack.a', invite, h('div.sheet', E.seats, isHost && h('div.count', step('−', '少一位', -1), E.size, step('+', '多一位', 1)))),
      h('div.stack.b', h('div.sheet.mine', h('div.me-row', pick, nameInput()), E.roles, E.perk), h('div.sheet', E.modes, E.ults, E.turns))),
    h('div.foot', isHost ? btn('play', '開始', () => session.room.start(), 'big orange pulse') : btn(null, '等房主開始', null, 'white', { disabled: true }))));
}
// 手機大廳：自己的角色站在空出來的地方
function heroPad() {
  const el = screen === 'lobby' && ui.querySelector('.hero');
  if (!el) return;
  const b = el.getBoundingClientRect();
  stage.setPad({ top: b.top, bottom: innerHeight - b.bottom + 62, left: b.left, right: innerWidth - b.right });
}
addEventListener('resize', () => setTimeout(() => {
  if (screen !== 'lobby' || !L$) return;
  if (L$.ph !== small.matches) { screen = ''; showLobby(); } else heroPad();
}, 80));
function showLobby() {
  if (screen !== 'lobby') buildLobby();
  const L = lobby, isHost = !!session.host;
  const key = JSON.stringify([L.size, L.you, L.members.map((m) => [m.name, m.folk, m.on])]);
  if (L$.seatKey !== key) {
    L$.seatKey = key;
    const bots = Math.max(0, L.size - L.members.length);
    L$.seats.replaceChildren(...Array.from({ length: L$.ph ? L.members.length + (bots ? 1 : 0) : Math.max(L.size, L.members.length) }, (_, i) => {
      const m = L.members[i];
      if (!m) return h('div.seat.bot', h('div.pic', icon('bot')), h('span', L$.ph ? `電腦 ${bots}` : '電腦'));
      const s = h('div.seat', { 'data-seat': i }, h('div.pic', h('img', { src: face(m.folk), alt: folkOf(m.folk).name })), h('span', m.name), i === 0 && online() && Object.assign(icon('crown'), { className: 'tag' }), isHost && i > 0 && iconBtn('no', '請他離開', () => session.room.kick(i), 'out'));
      if (i === L.you) s.classList.add('me');
      if (!m.on) s.classList.add('away');
      return s;
    }));
  }
  const mine = L.members[L.you].folk;
  if (L$.ph && L$.hero !== mine) { const first = !L$.hero; L$.hero = mine; stage.parade([mine], true); if (!first) stage.folk[0].play(`${mine}-idle`); }
  L$.face.src = face(mine);
  L$.size.textContent = `${L.size} 人`;
  L$.perk.replaceChildren(...perkText());
  L$.ults.classList.toggle('on', L.ults);
  L$.ults.setAttribute('aria-checked', L.ults);
  if (L$.turns) { L$.turns.classList.toggle('on', L.turns); L$.turns.setAttribute('aria-checked', L.turns); }
  for (const b of L$.modes.children) b.classList.toggle('sel', b.dataset.mode === L.mode);
  paintRoles(L$.roles);
  modal?.refresh?.();
  placeVideos();
}
const qrCache = {};
function qr(link) {
  if (!qrCache[link]) { const q = qrcode(0, 'M'); q.addData(link); q.make(); qrCache[link] = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const d = h('div.qr', { 'aria-label': '掃描加入' });
  d.innerHTML = qrCache[link];
  return d;
}
async function share(link) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: '女巫鎮', text: '一起來玩女巫鎮！', url: link });
    else { await navigator.clipboard.writeText(link); toast('連結複製好了，傳給朋友吧'); }
  } catch (e) { if (e.name !== 'AbortError') toast(link); }
}

// ───────── 遊戲畫面 ─────────
let G = null;
function showGame(v) {
  clearUI();
  screen = 'game';
  view = v;
  shown = structuredClone(v);
  sel = null; handKeys = []; stepShown = 0;
  stage.setPlayers(v.players.map((p) => p.folk), v.me);
  const phase = h('div.phase', h('i.i'), h('span'), h('u'));
  labels = v.players.map((p, i) => {
    const el = h('div.lab', {}, h('div.cam.hide'), h('div.chips'), h('div.nm', h('b.no', i + 1), h('span', p.name), h('em')), h('div.ids'));
    if (i === v.me) el.children[0].classList.add('mine-cam');
    return { el, cam: el.children[0], chips: el.children[1], nm: el.children[2], ids: el.children[3] };
  });
  G = {
    phase, labs: h('div', labels.map((l) => l.el)), hand: h('div.hand'), say: h('button.sayb', { onclick: () => G.line && say(G.line, { force: true }) }), act: h('div.act'),
    ident: h('div.ident', (() => { const b = h('button', { 'aria-label': '我的身分卡', onclick: () => showMine() }); b.append(icon('back')); return b; })()),
  };
  G.low = h(v.mode === 'kid' ? 'div.low.kid' : 'div.low', G.say, G.hand, G.ident, G.act);
  G.top = h(online() ? 'div.top.net' : 'div.top', h('div.grp', menuBtn(), iconBtn('door', '離開', askLeave), soundBtn(), iconBtn('help', '怎麼玩', () => showHelp(view.mode))), phase, h('div.grp', ...callButtons(), iconBtn('smile', '表情', toggleEmotes)));
  G.dream = new Dream();
  ui.append(h('div.hud', G.labs, G.dream.el, G.top, G.low));
  measure();
  placeVideos();
  navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
  stage.camPos.set(0, 9, 24);
  stage.unfocus();
}
let measured = 0;
function measure() {
  if (!G) return;
  fan();
  const low = G.low.getBoundingClientRect(), top = G.top.getBoundingClientRect();
  const flat = innerHeight <= 520 && innerWidth > innerHeight;
  
  ui.style.setProperty('--low', `${low.height}px`);
  stage.setPad({ top: flat ? (labels.length > 8 ? 78 : 58) : top.bottom + 44, bottom: Math.max(90, low.height + (flat ? 4 : -14)), left: flat ? 80 : 14, right: flat ? 80 : 14 });
  measured = innerWidth * 1e4 + innerHeight;
}
addEventListener('resize', () => setTimeout(() => screen === 'game' && measure(), 60));
stage.onFrame = () => {
  if (screen !== 'game' || !labels.length) return;
  if (measured !== innerWidth * 1e4 + innerHeight) measure();
  const away = stage.look !== stage.home;
  if (G.away !== away) { G.away = away; G.labs.style.opacity = away ? 0 : 1; }
  labels.forEach((l, i) => {
    const p = stage.headXY(i, i === view.me ? 0.1 : 0.22);
    const w = l.w || (l.w = l.el.offsetWidth), hh = l.h || (l.h = l.el.offsetHeight);
    const x = Math.max(4, Math.min(innerWidth - w - 4, p.x - w / 2));
    const y = Math.max(4, p.y - hh);
    const key = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    if (l.at !== key) l.el.style.transform = l.at = key;
  });
};
stage.canvas.addEventListener('pointerup', (e) => {
  if (screen !== 'game' || !view) return;
  const i = stage.hitTest(e.clientX, e.clientY);
  if (i >= 0) tapSeat(i);
});

function renderLabels() {
  G.labs.parentElement.classList.toggle('many', shown.players.length > 8);
  G.labs.parentElement.classList.toggle('calls', netMeta.mics.some(Boolean)); // 有人開麥克風時才需要號碼
  shown.players.forEach((p, i) => {
    const l = labels[i];
    const cls = ['lab'];
    if (i === view.me) cls.push('self');
    if (!p.alive) cls.push('dead');
    if (shown.step.type === 'turn' && shown.step.seat === i) cls.push('turn');
    if (pickable.includes(i)) cls.push('can');
    if (i !== view.me && shown.witches.includes(i)) cls.push('mate');
    if (netMeta.off[i]) cls.push('off');
    if (talk?.seat === i) cls.push('talk');
    l.el.className = cls.join(' ');
    const chips = [];
    if (p.red) chips.push(h('div.reds', Object.assign(icon('accuse'), { className: '' }), `${p.red}/${p.limit}`));
    for (const b of p.blue) if (b !== 'cat') chips.push(icon(b));
    for (let k = 0; k < Math.min(2, p.naps); k++) chips.push(icon('stocks'));
    if (p.alive && p.bless) chips.push(icon('shield'));
    if (p.alive && p.hide) chips.push(icon('wind'));
    const need = p.limit - p.red, em = l.nm.lastChild;
    em.replaceChildren(...(p.alive && p.red && i !== view.me ? [icon('accuse'), `${p.red}`] : []));
    em.className = need <= 2 ? 'hot' : '';
    l.ids.classList.toggle('same', !p.tryals.some((t) => t.up)); // 還沒翻過牌，手機上先不顯示
    l.chips.replaceChildren(...chips);
    l.ids.replaceChildren(...(p.alive ? p.tryals.map((t) => { const c = h('i'); if (t.up) c.className = `up ${t.type}`; return c; }) : []));
    l.w = l.h = 0;
  });
  stage.setPumpkins(shown.players.map((p) => (p.alive ? p.red : 0)));
  const cat = shown.players.findIndex((p) => p.alive && p.blue.includes('cat'));
  stage.setCat(cat < 0 ? null : cat);
  shown.players.forEach((p, i) => { if (!p.alive) stage.folk[i].makeGhost(); if (!p.alive && p.tryals.some((t) => t.type === 'witch')) stage.folk[i].wasWitch = true; });
}

let pickable = [];
// 送出動作；acted 記住是在哪個畫面送的，還沒回覆前不會再問一次
let acted = null;
const act = (a) => { acted = view; session.act(a); };
const MUST = ['peek', 'reveal', 'conspiracy', 'confess'];
const isMine = () => !talk && view.step.waiting.includes(view.me);
const myTurn = () => !talk && view.step.type === 'turn' && view.step.seat === view.me;

function speak(ico, text, { voice = text, hot = false } = {}) {
  if (G.line === text && G.ico === ico) return;
  G.line = text; G.ico = ico;
  G.say.replaceChildren(ico.startsWith?.('data:') ? h('i.i', h('img', { src: ico, alt: '' })) : icon(ico), h('span', text), h('b.sec'), h('u'));
  tick();
  G.say.classList.remove('hot');
  if (hot) { void G.say.offsetWidth; G.say.classList.add('hot'); }
  if (voice) say(voice);
}
function setPhase(ico, text, img) {
  const [i, s] = G.phase.children;
  if (img) i.replaceChildren(h('img', { src: img, alt: '' })); else i.replaceChildren(...icon(ico).childNodes);
  s.textContent = text;
}

// 輪流發言：遊戲停著，等這位說完
function renderTalk() {
  const me = talk.seat === view.me, p = view.players[talk.seat], last = talk.kind === 'last';
  closeStep(); hideFinger();
  sel = null; pickable = []; stage.setPicks([]);
  stage.world.target = 0;
  setMood('dusk');
  G.dream.open();
  G.low.classList.remove('asleep', 'wide-act');
  stage.spot(talk.seat);
  setPhase(null, me ? '你說話' : p.name, face(p.folk));
  G.act.replaceChildren();
  speak('mic', me ? (last ? '說說你的遺言' : '輪到你說話') : `${talk.seat + 1}號 ${p.name}${last ? '的遺言' : '正在說話'}`, { voice: null, hot: me });
  if (me) { G.low.classList.add('wide-act'); G.act.append(btn('ok', '說完了', () => { session.act({ do: 'pass' }); G.act.replaceChildren(); }, 'mint pulse')); }
  G.phase.children[2].style.visibility = 'visible';
  renderHand();
  renderLabels();
  measure();
}
function render() {
  if (talk) return renderTalk();
  const v = view, s = v.step, me = v.players[v.me];
  const fresh = stepShown !== s.no;
  if (fresh) { sel = null; stepShown = s.no; if (modal?.dataset.keep === 'info' && isMine()) closeModal(); closeStep(); hideFinger(); }
  pickable = [];
  const night = ['night', 'confess', 'dawn'].includes(s.type);
  stage.world.target = night ? 1 : 0;
  setMood(night ? 'night' : s.type === 'over' ? 'end' : 'dusk');
  stage.folk.forEach((f, i) => { if (!f.ghost) f.mood = s.type === 'night' && i !== v.me ? 'sleep' : s.type === 'over' ? (v.winner === 'town') !== v.witches.includes(i) ? 'happy' : 'sad' : 'calm'; });
  stage.spot(s.type === 'turn' ? s.seat : null);
  const mine = isMine();
  G.act.replaceChildren();
  G.low.classList.remove('wide-act');
  if (s.type !== 'night' && s.type !== 'confess') G.dream.open();
  G.low.classList.toggle('asleep', s.type === 'night' || s.type === 'confess');

  switch (s.type) {
    case 'peek':
      setPhase('back', '看身分卡');
      if (mine) { if (fresh) showPeek(); } else speak('back', '等大家看完身分卡');
      break;
    case 'dawn':
      setPhase('cat', '黎明');
      if (mine) { pickable = alive(true); speak(s.role === 'witch' ? 'witch' : 'cat', s.role === 'witch' ? '把黑貓送給誰？' : '點一個朋友', { voice: '黎明到了，點一個朋友。', hot: true }); } else speak('cat', '等大家選好');
      if (s.role !== 'witch') pickable = pickable.filter((i) => i !== v.me);
      break;
    case 'turn': {
      const p = v.players[s.seat];
      setPhase(null, mine ? '輪到你' : p.name, face(p.folk));
      if (mine) renderTurn(fresh);
      else speak(face(p.folk), `輪到${p.name}`, { voice: null });
      break;
    }
    case 'reveal':
      setPhase('gavel', '審判');
      if (mine) { if (fresh) showPick(s.target, 'gavel', '翻開一張身分卡', (idx) => act({ do: 'flip', idx })); } else speak('gavel', `${v.players[s.by].name}要翻身分卡`, { voice: null });
      break;
    case 'conspiracy':
      setPhase('conspiracy', '傳染');
      if (mine) { if (fresh) showPick(s.from, 'conspiracy', '拿走一張身分卡', (idx) => act({ do: 'take', idx })); } else speak('conspiracy', '等大家選好', { voice: null });
      break;
    case 'night':
      setPhase('night', '夜晚');
      if (mine) {
        G.dream.open();
        pickable = alive();
        speak(...(s.role === 'witch' ? ['witch', '要對誰施魔法？'] : ['constable', '要保護誰？']), { voice: null, hot: true }); // 旁白大家都一樣，不能洩漏身分
      } else doze();
      break;
    case 'confess':
      setPhase('shield', '自首');
      if (fresh) judge(...closing(), '要自首的人，請翻開一張身分卡。');
      if (!mine) doze(); else if (G.dream.game) G.dream.shut('none');
      if (mine) { if (fresh) showConfess(); }
      break;
    case 'over':
      setPhase(v.winner === 'town' ? 'town' : 'witch', '結束');
      if (fresh) showEnd();
      break;
  }
  G.phase.children[2].style.visibility = deadline ? 'visible' : 'hidden';
  renderHand();
  renderLabels();
  stage.setPicks(pickable);
  measure();
  scheduleHint();
}
// 上一個被叫到的人要先閉眼
function closing() { const w = G.called; G.called = null; return w ? [w === 'witch' ? '女巫請閉眼。' : '警長請閉眼。'] : []; }
const who = (i) => `${hao(i)}，${view.players[i].name}`;
// 還沒輪到的人閉著眼睛作夢；幽靈也一起玩
function doze() {
  const sheep = view.step.part === 'constable';
  G.dream.shut(sheep ? 'sheep' : 'stars');
  speak('night', sheep ? '點點小綿羊，幫牠跳過去' : '閉上眼睛，抓星星', { voice: null });
}
const alive = (self = false) => view.players.map((p, i) => (p.alive && (self || i !== view.me) ? i : -1)).filter((i) => i >= 0);

// 倒數：電腦版在上面，手機版在說明泡泡裡
function tick() {
  const left = deadline ? Math.max(0, deadline - performance.now()) : 0;
  const size = `scaleX(${Math.min(1, left / 40e3)})`;
  G.phase.children[2].style.transform = size;
  const [sec, bar] = [...G.say.children].slice(-2);
  if (!bar) return;
  bar.style.transform = size;
  sec.textContent = talk && left ? Math.ceil(left / 1000) : '';
}
setInterval(() => {
  if (screen !== 'game' || !view || !G) return;
  // 一定要選的視窗如果被別的視窗蓋掉了，關掉以後要再出現，不然全部人都會卡住
  if (!pumping && !modal && MUST.includes(view.step.type) && isMine() && acted !== view) { stepShown = 0; render(); }
  if (!deadline) return;
  tick();
  const left = Math.max(0, deadline - performance.now());
  if (talk && !pumping) G.phase.children[1].textContent = `${talk.seat === view.me ? '你說話' : view.players[talk.seat].name} ${Math.ceil(left / 1000)}`; // 發言倒數
}, 500);

function renderTurn(fresh) {
  const s = view.step, kid = view.mode === 'kid';
  const usable = view.hand.some((c) => c.targets?.length || c.alt?.length);
  if (fresh && !s.played) { sfx.turn(); stage.folk[view.me].play('hop'); }
  const my = folkOf(view.players[view.me].folk);
  if (sel?.ult) {
    pickable = sel.targets;
    speak(my.ult.ico, `${my.ult.name}：點一個人`, { voice: `${my.ult.name}。${my.ult.tip}。點一個人。`, hot: true });
    G.act.append(iconBtn('no', '取消', () => { sfx.back(); sel = null; render(); }, 'rose'));
    return;
  }
  if (sel) {
    const d = CARDS[sel.as || sel.type];
    pickable = sel.first !== undefined ? alive().filter((i) => i !== sel.first) : sel.targets;
    const text = d.two && sel.first === undefined ? '先點要被拿走的人' : d.two ? '再點要給誰' : '點一個朋友';
    speak(sel.as || sel.type, `${d.name}：${text}`, { voice: `${d.name}。${sel.first === undefined ? d.tip + '。' : ''}${text}。`, hot: true });
    G.act.append(iconBtn('no', '取消', () => { sfx.back(); sel = null; render(); }, 'rose'));
    return;
  }
  if (s.ult) {
    const b = iconBtn(my.ult.ico, `絕招：${my.ult.name}，${my.ult.tip}`, () => {
      if (s.ult.to) { sel = { ult: true, targets: s.ult.to }; sfx.select(); render(); } else { say(`${my.ult.name}。`); act({ do: 'ult' }); }
    }, 'ultb');
    b.style.setProperty('--b', my.ult.color);
    b.append(Object.assign(icon('ult'), { className: 'i tag' }));
    G.act.append(b);
  }
  if (kid) {
    if (usable) speak('finger', '點一張卡片', { voice: '輪到你了，點一張卡片。', hot: true });
    else speak('next', '這次休息一下', { voice: '沒有卡片可以用，按箭頭。', hot: true });
    if (!usable) G.act.append(iconBtn('next', '好', () => act({ do: 'end' }), 'on btn-pulse'));
    return;
  }
  G.low.classList.add('wide-act');
  if (s.played) {
    speak('finger', '還可以出卡，或按結束', { voice: usable ? '還可以出卡，或按結束。' : '按結束。', hot: true });
    G.act.append(btn('ok', '結束', () => act({ do: 'end' }), 'mint'));
  } else {
    speak('finger', '抽 2 張卡，或點卡片', { voice: '輪到你了，抽卡，或是點卡片。', hot: true });
    if (s.arrange) G.act.append(iconBtn('evidence', '偷看牌堆', () => showArrange()));
    if (s.recall) G.act.append(iconBtn('scapegoat', '拿用過的卡', () => showRecall()));
    G.act.append(btn('cards', '抽卡', () => act({ do: 'draw' }), 'orange'));
  }
}

// 相同的卡疊在一起，手牌再多也清楚
function renderHand() {
  const groups = [];
  for (const c of view.hand) { const g = groups.find((x) => x.type === c.type); if (g) g.n++; else groups.push({ ...c, n: 1 }); }
  const order = Object.keys(CARDS);
  groups.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  const playing = myTurn();
  const keys = groups.map((g) => `${g.type}${g.n}`);
  G.hand.replaceChildren(...groups.map((g) => {
    const d = CARDS[g.type];
    const el = h('button.card', { 'data-type': g.type, 'aria-label': `${d.name}，${d.tip}`, onclick: () => tapCard(g) }, icon(g.type), h('span', d.name), g.n > 1 && h('b.n', g.n));
    el.classList.add(d.color);
    if (!playing || !(g.targets?.length || g.alt?.length)) el.classList.add('dim');
    if (sel?.type === g.type) el.classList.add('sel');
    if (!handKeys.includes(`${g.type}${g.n}`)) el.classList.add('new');
    return el;
  }));
  handKeys = keys;
  fan();
  G.hand.style.visibility = view.players[view.me].alive ? '' : 'hidden';
}
// 手機：牌放不下就像拿在手上一樣疊起來，每張都看得到、點得到
function fan() {
  const n = G.hand.children.length;
  const acts = [...G.act.children].filter((e) => e.offsetWidth);
  G.low.style.setProperty('--actw', `${acts.reduce((t, e) => t + e.offsetWidth + 10, 8)}px`); // 橫放時手牌要讓出按鈕的位置
  const room = G.hand.clientWidth - 16;
  const cw = Math.max(50, Math.min(74, (room + 5) / Math.max(1, n) - 5));
  if (small.matches) G.hand.style.setProperty('--cw', `${(innerHeight <= 520 ? Math.min(60, cw) : cw).toFixed(1)}px`); else G.hand.style.removeProperty('--cw');
  const w = G.hand.children[0]?.offsetWidth || 0;
  const gap = small.matches && n > 1 ? Math.max(-w * 0.3, Math.min(6, (room - n * w) / (n - 1))) : null;
  for (const c of [...G.hand.children].slice(1)) c.style.marginLeft = gap === null ? '' : `${gap.toFixed(1)}px`;
}
function tapCard(g) {
  const d = CARDS[g.type];
  if (!myTurn() || !(g.targets?.length || g.alt?.length)) { say(`${d.name}。${d.tip}。`); speak(g.type, d.tip, { voice: null }); return; }
  if (sel?.type === g.type) { sel = null; return render(); }
  if (g.alt?.length) { // 醫生：辯護可以當目擊
    const use = (as) => { closeModal(); sel = { ...g, as, targets: as ? g.alt : g.targets }; sfx.select(); render(); };
    openModal([h('h2', '要怎麼用？'), h('div.pickrow', g.targets.length > 0 && cardEl('alibi', () => use()), cardEl('witness', () => use('witness')))]);
    return;
  }
  sel = { ...g };
  sfx.select();
  render();
}
function cardEl(type, onclick, extra = '') {
  const d = CARDS[type] || TRYALS[type];
  const el = h(onclick ? 'button.card' : 'div.card', { onclick, 'aria-label': d.name }, icon(type), h('span', d.name));
  el.className += ` ${d.color || type} ${extra}`;
  return el;
}

function tapSeat(i) {
  if (modal) return;
  const s = view.step;
  if (!pickable.includes(i)) return showPlayer(i);
  if (s.type !== 'night') sfx.select(); // 晚上選人不出聲
  if (s.type === 'night' || s.type === 'dawn') {
    pickable = []; stage.setPicks([]); hideFinger();
    act({ do: 'pick', to: i });
    if (s.type === 'night') { doze(); renderLabels(); }
    return;
  }
  if (!sel) return;
  if (sel.ult) { sel = null; pickable = []; stage.setPicks([]); hideFinger(); return act({ do: 'ult', to: i }); }
  if (CARDS[sel.type].two && sel.first === undefined) { sel.first = i; return render(); }
  const a = { do: 'play', card: sel.id, to: sel.first ?? i };
  if (sel.first !== undefined) a.to2 = i;
  if (sel.as) a.as = sel.as;
  sel = null; pickable = []; stage.setPicks([]); hideFinger();
  act(a);
}

// ───────── 小手指提示：不認字也知道要點哪裡 ─────────
function hideFinger() { clearTimeout(hintTimer); finger?.remove(); finger = null; }
function scheduleHint() {
  hideFinger();
  if (!isMine() || view.step.type === 'over') return;
  hintTimer = setTimeout(placeFinger, view.mode === 'kid' ? 2200 : 7000);
}
function placeFinger() {
  if (modal?.dataset.keep) return;
  let x, y;
  const at = (el) => { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height * 0.55; };
  const inModal = modal?.querySelector('.pickrow button.card:not(.used), .btn');
  if (inModal) at(inModal);
  else if (modal) return;
  else if (pickable.length) {
    const i = [...pickable].sort((a, b) => view.players[b].red - view.players[a].red)[0];
    const p = stage.headXY(i, -0.9);
    x = p.x; y = p.y;
  } else {
    const c = [...G.hand.children].find((e) => !e.classList.contains('dim')) || G.act.querySelector('.btn, .rnd');
    if (!c) return;
    at(c);
  }
  finger?.remove();
  finger = h('div.finger', { style: `left:${x}px;top:${Math.min(y, innerHeight - 52)}px` }, icon('finger'));
  ui.append(finger);
}

// ───────── 彈出視窗 ─────────
function tryalCard(t, onclick, showType) {
  if (showType && t.type) return cardEl(t.type, onclick, t.up ? 'used' : '');
  if (t.up) return cardEl(t.type, null, 'used');
  const el = h(onclick ? 'button.card' : 'div.card', { onclick, 'aria-label': '蓋著的身分卡' }, icon('back'));
  el.classList.add('bk');
  return el;
}
function showPeek() {
  const my = view.players[view.me].tryals;
  judge('遊戲開始。', '請確認自己的身分。');
  const row = h('div.pickrow', my.map((t) => tryalCard(t, open)));
  const title = h('h2', '點開你的身分卡');
  const hint = h('p', '不要給別人看喔');
  let done = false;
  function open() {
    if (done) return;
    done = true;
    hideFinger();
    sfx.flip();
    row.replaceChildren(...my.map((t) => cardEl(t.type, null, 'new')));
    const role = view.iAmWitch ? 'witch' : my.some((t) => t.type === 'constable') ? 'constable' : 'town';
    title.textContent = `你是${TRYALS[role].name}`;
    hint.textContent = { witch: '晚上施魔法，不要被發現！', constable: '晚上可以保護一個朋友', town: '一起找出女巫！' }[role];
    modal.firstChild.append(btn('ok', '記住了', () => { closeModal(); act({ do: 'ready' }); }, 'big mint'));
    setTimeout(() => finger || placeFinger(), 2500);
  }
  openModal([title, row, hint], { closable: false });
  speak('back', '看看你的身分卡', { voice: null });
}
function showMine() {
  const p = view.players[view.me];
  openModal([h('h2', '我的身分卡'), h('div.pickrow', p.tryals.map((t) => cardEl(t.type, null, t.up ? 'used' : ''))), h('p', view.iAmWitch ? '你是女巫這一隊' : p.tryals.some((t) => t.type === 'constable' && !t.up) ? '你是警長，要找出女巫' : '你是村民，要找出女巫')]);
  const m = modal;
  setTimeout(() => modal === m && closeModal(), 5000); // 自動蓋起來，避免被旁邊的人看到
}
function showPick(seat, ico, text, done) {
  const p = view.players[seat];
  speak(ico, text, { voice: null });
  say(`${text.replace('一張', '一張')}。點一張。`);
  openModal([h('div.who', h('div.pic', h('img', { src: face(p.folk, ico === 'gavel' ? 'shock' : ''), alt: '' })), h('span', p.name)), h('h2', text), h('div.pickrow', p.tryals.map((t, i) => tryalCard(t, () => { closeModal(); hideFinger(); done(i); })))], { closable: false, light: true });
}
function showConfess() {
  const me = view.players[view.me];
  speak('shield', '要自首嗎？', { voice: null });
  const pass = (idx) => () => { closeModal(); hideFinger(); act({ do: 'brave', idx }); };
  openModal([h('h2', '要自首嗎？'), h('p', '翻開一張，今晚就不怕女巫'), h('div.pickrow', me.tryals.map((t, i) => tryalCard(t, pass(i), true))), h('div.row', view.step.skipFlip && btn('shield', '不翻牌自首', pass(-2), 'mint'), btn('no', '不要', pass(-1), 'rose'))], { closable: false });
}
function showArrange() {
  say('想先抽哪一張？');
  openModal([h('h2', '想先抽哪一張？'), h('div.pickrow', view.step.arrange.map((c) => cardEl(c.type, () => { closeModal(); act({ do: 'top', id: c.id }); })))]);
}
function showRecall() {
  say('選兩張用過的卡。');
  const picked = new Set();
  const go = btn('ok', '拿走', () => { closeModal(); act({ do: 'recall', ids: [...picked] }); }, 'mint', { disabled: true });
  const row = h('div.pickrow', view.step.recall.slice(-40).map((c) => { const el = cardEl(c.type, () => { if (picked.has(c.id)) picked.delete(c.id); else if (picked.size < 2) picked.add(c.id); el.classList.toggle('sel', picked.has(c.id)); go.disabled = !picked.size; }); return el; }));
  openModal([h('h2', '選兩張用過的卡'), row, go]);
}
function showPlayer(i) {
  const p = view.players[i], f = folkOf(p.folk);
  say(`${p.name}，${f.name}。`);
  openModal([h('div.who', h('div.pic', h('img', { src: face(p.folk), alt: '' })), h('div', p.name === f.name ? p.name : `${p.name}（${f.name}）`, p.alive && h('div.reds', icon('accuse'), `${p.red}/${p.limit}`))), view.perks && h('p', f.perk), view.ults && h('p.perk', h('b', `絕招「${f.ult.name}」`), p.ulted ? '用過了' : f.ult.tip),
    h('div.pickrow', { style: '--cw:64px' }, p.tryals.map((t) => tryalCard(t, null, i === view.me ? false : true))),
    p.blue.length > 0 && h('div.gloss', [...new Set(p.blue)].map(glossRow))]);
  modal.dataset.keep = 'info';
}
function askLeave() {
  say('要離開遊戲嗎？');
  openModal([h('h2', '要離開遊戲嗎？'), h('div.row', btn('door', '離開', goHome, 'rose'), btn('play', '繼續玩', closeModal, 'mint'))]);
  keepModal();
}
function toggleEmotes() {
  const old = ui.querySelector('.emo');
  if (old) return old.remove();
  const el = h('div.emo', EMOTES.map((e) => h('button', { onclick: () => { session.emote(e); el.remove(); } }, e)));
  ui.append(el);
}
function bubble(seat, e) {
  const l = labels[seat];
  if (!l) return;
  l.el.querySelector('.bub')?.remove();
  const b = h('div.bub', e);
  l.el.append(b);
  sfx.pop();
  stage.folk[seat]?.play(e === '😱' || e === '😭' ? 'shake' : e === '🤔' ? `${view.players[seat].folk}-idle` : e === '😆' ? 'cheer' : 'hop');
  setTimeout(() => b.remove(), 2200);
}
const glossRow = (t) => h('button', { onclick: () => say(`${CARDS[t].name}。${CARDS[t].tip}。`) }, icon(t), h('span', CARDS[t].name, h('small', CARDS[t].tip)));

function showHelp(mode = null) {
  const steps = [
    [['town', 'witch'], '有人是女巫，把他找出來！'],
    [['accuse', 'finger'], '輪到你，先點卡片，再點朋友。'],
    [['accuse', 'gavel'], '南瓜滿了，就翻開他的身分卡。'],
    [['night', 'constable'], '晚上女巫會施魔法，警長會保護人。'],
    ...(online() ? [[['mic', 'ok'], '開麥克風的人，天亮後輪流說話，說完按「說完了」。']] : []),
  ];
  const list = mode === 'kid' ? ['accuse', 'evidence', 'alibi', 'stocks', 'conspiracy', 'night'] : Object.keys(CARDS);
  openModal([h('h2', '怎麼玩'), h('div.steps', steps.map(([ics, t]) => h('button', { onclick: () => say(t) }, h('div.pics', ics.map((i) => icon(i))), h('span', t)))),
    h('h2', '卡片'), h('div.gloss', list.map(glossRow)),
    h('h2', '角色和絕招'), h('p', '絕招每局可以用一次，開房間時可以關掉'), h('div.gloss', FOLK.map((f) => h('button', { onclick: () => say(`${f.name}。${mode === 'kid' ? '' : `${f.perk}。`}絕招，${f.ult.name}。${f.ult.tip}。`) }, h('div.pic', h('img', { src: face(f.id), alt: '' })), h('span', f.name, mode !== 'kid' && h('small', f.perk), h('small', `絕招「${f.ult.name}」${f.ult.tip}`)))))]);
  keepModal();
  if (!mode) say(steps.map((s) => s[1]).join(''));
}
function showEnd() {
  const v = view;
  const town = v.winner === 'town';
  const win = town !== v.iAmWitch;
  win ? (sfx.win(), sfx.cheer()) : sfx.lose();
  stage.folk.forEach((f, i) => { if (town !== v.witches.includes(i)) f.play('cheer'); });
  for (let i = 0; i < 4; i++) setTimeout(() => screen === 'game' && stage.burst(stage.home.at.clone().set((i - 1.5) * 2.4, 3.4, 0), [0xffd65a, 0xff6f81, 0x7fe0ab, 0x6cc4ea][i], 18, 5, 0.7), i * 260);
  const text = town ? '村民贏了！' : '女巫贏了！';
  speak(town ? 'town' : 'witch', text, { voice: null });
  band({ text, ico: town ? 'town' : 'witch', color: town ? '#3f9ad0' : '#7a3fc0', long: true });
  judge('遊戲結束。', town ? '村民獲勝。' : '女巫獲勝。');
  setTimeout(() => {
    if (screen !== 'game' || view.step.type !== 'over') return;
    openModal([h('h2', text), h('div.end', v.players.map((p, i) => {
      const w = v.witches.includes(i);
      const s = h('div.seat', h('div.pic', h('img', { src: face(p.folk, (town !== w) ? 'happy' : 'shock'), alt: '' })), h('span', p.name), w && Object.assign(icon('witch'), { className: 'tag' }));
      if (w) s.classList.add('w');
      return s;
    })), h('div.row', session.host ? btn('play', '再玩一次', () => session.room.again(), 'big orange pulse') : h('p', '等房主再開一局'), btn('home', '離開', goHome, 'white'))], { closable: false });
  }, 1900);
}

// ───────── 事件動畫 ─────────
async function animate(e, next) {
  const P = shown.players;
  const pos = (i, y = 1.3) => stage.seats[i].clone().setY(y);
  switch (e.t) {
    case 'deal':
      G.hand.replaceChildren();
      setPhase('home', '女巫鎮');
      sfx.whoosh();
      stage.folk.forEach((f, i) => setTimeout(() => f.play('hop'), i * 70));
      renderLabels();
      return wait(900);
    case 'turn':
      closeStep(); hideFinger();
      stage.world.target = 0;
      stage.folk.forEach((f) => { if (!f.ghost) f.mood = 'calm'; });
      shown.step = { type: 'turn', seat: e.seat, waiting: [] };
      pickable = [];
      stage.setPicks([]);
      stage.spot(e.seat);
      setPhase(null, e.seat === view.me ? '輪到你' : P[e.seat].name, face(P[e.seat].folk));
      renderLabels();
      return wait(300);
    case 'draw':
      sfx.draw();
      stage.folk[e.seat].play('hop');
      if (e.seat !== view.me) stage.throwFromPot(e.seat, Math.min(3, e.n));
      return wait(420);
    case 'play': {
      const d = CARDS[e.card];
      const a = P[e.from], b = P[e.to];
      closeStep(); hideFinger();
      stage.setPicks([]);
      const line = d.color === 'red' ? `${a.name}指控${b.name}` : `${a.name}用了${d.name}`;
      speak(e.card, line, { voice: line });
      stage.folk[e.from].play('throw');
      sfx.whoosh();
      await wait(280);
      await stage.throwIcon(e.from, e.to, e.card, { count: d.color === 'red' ? Math.min(3, e.pts) : 1, spin: d.color === 'red' });
      const kind = ['alibi', 'asylum', 'piety', 'match'].includes(e.card);
      stage.flash(pos(e.to), kind ? 0x9dffb0 : 0xfff0c0, 5);
      stage.burst(pos(e.to), d.color === 'red' ? 0xff9a3c : kind ? 0x8dffb0 : 0xc79bff, 14, 3.4);
      if (d.color === 'red') {
        sfx.splat();
        stage.shake(0.25);
        stage.folk[e.to].play('hit');
        b.red += e.pts;
      } else if (e.card === 'stocks') { sfx.nap(); stage.folk[e.to].play('shake'); b.naps++; }
      else if (kind) { e.card === 'match' ? sfx.love() : sfx.good(); stage.folk[e.to].play('hop'); }
      else if (e.card === 'cat') { sfx.meow(); stage.folk[e.to].play('shake'); }
      else { ({ arson: sfx.fire, robbery: sfx.coins, curse: sfx.potion, scapegoat: sfx.goat }[e.card] || sfx.slash)(); stage.folk[e.to].play('hit'); }
      if (e.to2 !== undefined) { await stage.throwIcon(e.to, e.to2, e.card); stage.burst(pos(e.to2), 0xc79bff, 12, 3); stage.folk[e.to2].play('hit'); }
      renderLabels();
      return wait(e.to2 === undefined ? 420 : 120);
    }
    case 'reveal': {
      closeStep(); hideFinger();
      const p = P[e.seat];
      stage.focus(e.seat);
      setPhase(e.cause === 'brave' ? 'shield' : 'gavel', e.cause === 'brave' ? '自首' : '審判');
      speak(e.cause === 'brave' ? 'shield' : 'gavel', p.name + (e.cause === 'brave' ? '自首' : '被審判'), { voice: null });
      const mood = e.cause === 'brave' ? 'bold' : 'shock';
      stage.folk[e.seat].play('shake');
      const t = p.tryals[e.idx];
      const cine = reveal({ type: e.type, img: face(p.folk, mood) });
      setTimeout(() => judge(`他的身分卡是，${TRYALS[e.type].name}。`), 2100);
      await cine;
      if (t) { t.up = true; t.type = e.type; }
      p.red = 0;
      if (e.type === 'witch') { stage.folk[e.seat].wearHat(); stage.burst(pos(e.seat, 2), 0xb060ff, 26, 5, 0.9); }
      renderLabels();
      stage.unfocus();
      return;
    }
    case 'die': {
      const p = P[e.seat];
      stage.focus(e.seat, 1300);
      await wait(350);
      sfx.ghost();
      stage.flash(pos(e.seat), 0xbfe0ff, 7);
      stage.burst(pos(e.seat), 0xbfe0ff, 24, 4, 0.8);
      p.alive = false; p.red = 0; p.blue = [];
      renderLabels();
      speak('witch', `${p.name}變成幽靈了`, { voice: null });
      judge(e.cause === 'night' ? `昨晚出局的是，${who(e.seat)}。` : `${who(e.seat)}，出局。`);
      return wait(1250);
    }
    case 'napped':
      speak('stocks', `${P[e.seat].name}休息一次`);
      sfx.nap();
      stage.folk[e.seat].mood = 'sleep';
      P[e.seat].naps = Math.max(0, P[e.seat].naps - 1);
      renderLabels();
      return wait(1100);
    case 'perk':
      speak(face(P[e.seat].folk), `${folkOf(P[e.seat].folk).name}用了能力`);
      sfx.good();
      stage.folk[e.seat].play(`${P[e.seat].folk}-idle`);
      stage.burst(pos(e.seat, 1.6), folkOf(P[e.seat].folk).ult.color, 12, 2.6, 0.55);
      return wait(900);
    case 'ult': {
      const f = folkOf(e.folk), u = f.ult, name = P[e.seat].name;
      closeStep(); hideFinger(); stage.setPicks([]);
      speak(u.ico, `${name}：${u.name}`, { voice: `${name}，${u.name}！` });
      await ultCut({ img: face(e.folk, 'bold'), name: u.name, who: name, ico: u.ico, color: u.color });
      P[e.seat].ulted = true;
      stage.focus(e.seat, 950);
      stage.folk[e.seat].play(`${e.folk}-ult`);
      stage.swirl(e.seat, u.color);
      sfx.whoosh();
      await wait(900);
      const good = ['girl', 'doctor', 'priest', 'maid', 'housewife', 'farmer', 'landlord', 'child'].includes(e.folk);
      const everyone = ['housewife', 'farmer'].includes(e.folk);
      const hit = everyone ? shown.players.map((p, i) => (p.alive ? i : -1)).filter((i) => i >= 0) : [e.to ?? e.seat];
      await Promise.all(hit.filter((i) => i !== e.seat).map((i) => stage.throwIcon(e.seat, i, u.ico, { spin: e.folk === 'strong' })));
      hit.forEach((i) => {
        stage.flash(pos(i), u.color, everyone ? 3.5 : 6);
        stage.burst(pos(i), u.color, everyone ? 8 : 22, 4, 0.7);
        if (i !== e.seat) stage.folk[i].play(good ? 'cheer' : e.folk === 'teller' ? 'shake' : 'hit');
      });
      if (e.folk === 'judge' || e.folk === 'strong') { sfx.gavel(); stage.shake(0.35); } else if (good) sfx.good(); else sfx.star();
      e.red.forEach((n, i) => { P[i].red = n; });
      if (e.folk === 'minister') P[e.to].naps++;
      if (e.folk === 'doctor') P[e.to].naps = 0;
      if (e.folk === 'priest') P[e.to].bless = true;
      if (e.folk === 'child') P[e.seat].hide = true;
      renderLabels();
      if (e.folk === 'teller' && e.seat === next.me && next.saw) {
        say(`${P[next.saw.seat].name}有一張${TRYALS[next.saw.type].name}。`);
        openModal([h('div.who', h('div.pic', h('img', { src: face(P[next.saw.seat].folk), alt: '' })), h('span', P[next.saw.seat].name)), h('h2', '你偷偷看到'), h('div.pickrow', cardEl(next.saw.type, null, 'new')), h('p', '只有你看得到')], { closable: false });
        await wait(2200);
        closeModal();
      }
      return wait(450);
    }
    case 'cat':
      speak('cat', `黑貓跟著${P[e.seat].name}`);
      sfx.meow();
      P[e.seat].blue.push('cat');
      renderLabels();
      stage.folk[e.seat].play('shake');
      return wait(1100);
    case 'nightfall':
      closeStep(); hideFinger(); stage.setPicks([]); stage.spot(null);
      setPhase('night', '夜晚');
      setMood('night');
      sfx.night();
      speak('night', '天黑請閉眼', { voice: null });
      dark = true; applyVoice();
      judge('天黑，請閉眼。');
      await iris(() => { stage.world.target = 1; stage.world.k = 0.8; stage.folk.forEach((f) => { if (!f.ghost) f.mood = 'sleep'; }); stage.world.fly_by(); stage.look = { pos: stage.home.pos.clone().setY(3.2), at: stage.home.at.clone().setY(8.5).setZ(-20) }; stage.camPos.copy(stage.look.pos); stage.camAt.copy(stage.look.at); });
      await band({ text: '夜晚', ico: 'night', color: '#2a2f7a', edge: '#8fa4ff', lines: false });
      await wait(300);
      G.low.classList.add('asleep');
      G.dream.shut('none');
      sfx.lullaby();
      await chant('night', '天黑請閉眼', 1900);
      stage.unfocus();
      return;
    // 每一台裝置的畫面字幕、旁白、聲音都一樣，只有被叫到的人眼睛會張開
    case 'nightcall': {
      const witch = e.who === 'witch';
      pickable = []; stage.setPicks([]); hideFinger();
      G.dream.shut('none');
      sfx.owl();
      judge(...closing(), ...(witch ? ['女巫請睜眼。', '請選擇要施魔法的人。'] : ['警長請睜眼。', '請選擇要保護的人。']));
      G.called = e.who;
      if (!witch) await chant('witch', '女巫請閉眼', 1500);
      sfx.call();
      if (next.step.part === e.who && next.step.role) G.dream.open(); else G.dream.shut(witch ? 'stars' : 'sheep');
      return chant(witch ? 'witch' : 'constable', witch ? '女巫請睜眼' : '警長請睜眼', 1800);
    }
    case 'sunrise':
      closeStep(); hideFinger(); stage.setPicks([]);
      setPhase('sun', '天亮了');
      sfx.rooster();
      judge(...closing(), '天亮了，請睜眼。');
      dark = false;
      G.dream.shut('none');
      stage.world.target = 0;
      setMood('dusk');
      stage.folk.forEach((f) => { if (!f.ghost) { f.mood = 'calm'; f.play('hop'); } });
      G.dream.open();
      G.low.classList.remove('asleep');
      setTimeout(() => sfx.morning(), 700);
      await wait(650);
      await band({ text: '天亮了', ico: 'sun', color: '#ff9a4a', edge: '#fff3d6', long: true });
      return;
    case 'safe':
      stage.focus(e.seat, 1400);
      await wait(250);
      sfx.shield();
      stage.flash(pos(e.seat), 0xffe27a, 6);
      stage.burst(pos(e.seat), 0xffe27a, 22, 4, 0.7);
      stage.folk[e.seat].play('cheer');
      speak('shield', `${P[e.seat].name}平安沒事`, { voice: null });
      judge('昨晚，是平安夜。');
      return wait(1400);
    case 'conspiracy':
      closeStep(); hideFinger();
      setPhase('conspiracy', '傳染');
      sfx.wind();
      judge('傳染。', '請拿走左邊玩家的一張身分卡。');
      stage.folk.forEach((f) => f.play('shake'));
      stage.shake(0.5);
      await band({ text: '傳染', ico: 'conspiracy', color: '#4a8f5a', edge: '#c9f5a4', long: true });
      return;
    case 'swapped': {
      sfx.whoosh();
      const was = view.iAmWitch;
      const got = next.players[next.me].tryals.find((t) => t.id === next.got);
      if (got && next.players[next.me].alive && next.step.type !== 'over') {
        openModal([h('h2', !was && next.iAmWitch ? '你變成女巫了！' : '你拿到這張'), h('div.pickrow', cardEl(got.type, null, 'new'))], { closable: false });
        await wait(1900);
        closeModal();
      } else await wait(600);
      return;
    }
    case 'floor': {
      const last = e.kind === 'last';
      closeStep(); hideFinger(); stage.setPicks([]);
      talk = null; dark = false;
      stage.spot(e.seat);
      stage.focus(e.seat, 1700);
      sfx.call();
      judge(`${who(e.seat)}，${last ? '請發表遺言' : '請發言'}。`);
      return chant('mic', `${e.seat + 1}號 ${P[e.seat].name}${last ? ' 遺言' : ' 請發言'}`, 2500);
    }
    case 'talkend':
      talk = null;
      judge('發言結束。');
      return chant('ok', '發言結束', 1200);
    case 'over': return wait(300);
  }
}

// ───────── 開始 ─────────
const hash = location.hash.slice(1);
function boot() {
  showTitle();
  if (!validCode(hash)) return;
  const old = savedRoom();
  if (old && JSON.parse(old).code === hash) host(old); // 房主重新整理
  else openModal([h('h2', '朋友邀請你來玩'), h('div', { style: 'width:120px' }, icon('friends')), btn('door', '進去', () => join(hash), 'big mint pulse')]);
}
claimTab().then(boot, boot);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) window.speechSynthesis?.cancel();
  else if (screen === 'game' && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
});
if (import.meta.env.DEV) Object.assign(window, { __stage: stage, __app: () => ({ view, lobby, session, screen, queue, pumping, call, media, myNet }) });
requestAnimationFrame(() => { window.__ready = true; document.getElementById('oops')?.remove(); const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 500); });
