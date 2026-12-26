import '@fontsource/huninn/400.css';
import './style.css';
import qrcode from 'qrcode-generator';
import { CARDS, TRYALS, FOLK, MODES, MIN_PLAYERS, MAX_PLAYERS, folkOf } from './cards.js';
import { h, icon, iconBtn, btn } from './dom.js';
import { store } from './store.js';
import { sfx, say, wake, applySound, setMood } from './audio.js';
import { Stage, wait } from './scene/stage.js';
import { band, reveal, iris } from './cine.js';
import { LocalSession, HostSession, GuestSession, newCode, validCode, savedRoom } from './net.js';
import { Call } from './call.js';
import { EMOTES } from './room.js';

const ui = document.getElementById('ui');
const stage = new Stage(document.getElementById('view'));
const face = (id, mood) => stage.faces[mood ? `${id}-${mood}` : id] || stage.faces[id];
if (!FOLK.some((f) => f.id === store.folk)) store.folk = FOLK[Math.floor(Math.random() * FOLK.length)].id;

let session = null, screen = '', lobby = null, view = null, shown = null, modal = null;
let queue = [], pumping = false, sel = null, handKeys = [], labels = [], netMeta = { peers: [], off: [] };
let hintTimer = 0, finger = null, stepShown = 0, deadline = 0, lock = null, myNet = 'open';

const online = () => session && !(session instanceof LocalSession);
const profile = () => ({ name: store.name, folk: store.folk });

function toast(text) { ui.querySelector('.toast')?.remove(); const t = h('div.toast', text); ui.append(t); setTimeout(() => t.remove(), 2600); }
function clearUI() { ui.replaceChildren(); modal = null; hideFinger(); }

// 點到任何按鈕都有聲音，也順便啟動音效（手機需要先碰一下螢幕）
addEventListener('pointerdown', (e) => { wake(); if (e.target.closest?.('button')) sfx.tap(); }, { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ───────── 視訊 ─────────
const media = new Map(); // peerId → <video>
const call = new Call({
  onStream(id, s) {
    let v = media.get(id);
    if (!s) { v?.remove(); media.delete(id); }
    else {
      if (!v) { v = h('video', { autoplay: true, playsinline: true }); v.playsInline = true; media.set(id, v); }
      v.srcObject = s;
    }
    placeVideos();
  },
  onState() {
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
async function toggleCall(kind) {
  try { await call.toggle(kind); } catch { toast(kind === 'mic' ? '請允許使用麥克風' : '請允許使用相機'); }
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
function soundButtons() {
  const s = iconBtn('sound', '聲音', () => { store.sound = !store.sound; applySound(); s.classList.toggle('off', !store.sound); }, store.sound ? '' : 'off');
  const v = iconBtn('voice', '朗讀', () => { store.voice = !store.voice; applySound(); v.classList.toggle('off', !store.voice); if (store.voice) say('我會唸給你聽'); }, store.voice ? '' : 'off');
  return [s, v];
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
  h('div.corner', ...soundButtons(), iconBtn('help', '怎麼玩', () => showHelp())));
}
function closeModal() { modal?.remove(); modal = null; }
function openModal(panel, { closable = true, light = false } = {}) {
  closeModal();
  const p = h('div.panel', ...panel);
  if (closable) p.prepend(iconBtn('no', '關閉', () => { sfx.back(); closeModal(); }, 'x rose'));
  modal = h('div.veil', p);
  if (light) modal.classList.add('light');
  ui.append(modal);
  return modal;
}

function playAlone() {
  startSession((onMsg) => new LocalSession(onMsg, profile()));
}
function showOnline() {
  say('要開新房間，還是輸入朋友的號碼？');
  const input = h('input.code', { inputmode: 'numeric', maxlength: 6, placeholder: '000000', autocomplete: 'off', 'aria-label': '房間號碼' });
  const go = btn('door', '進去', () => join(input.value), 'mint', { disabled: true });
  input.oninput = () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); go.disabled = !validCode(input.value); };
  input.onkeydown = (e) => e.key === 'Enter' && validCode(input.value) && join(input.value);
  openModal([h('h2', '和朋友玩'), btn('home', '開新房間', () => host(), 'big orange'), h('p', '或是輸入朋友的房間號碼'), input, go]);
}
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
  netMeta = { peers: [], off: [] };
  history.replaceState(null, '', location.pathname + location.search);
  lock?.release?.().catch(() => {}); lock = null;
  showTitle();
}

// ───────── 訊息 ─────────
function onMessage(m) {
  if (m.k === 'lobby') {
    lobby = m;
    if (online()) { netMeta.peers = m.members.map((x) => x.peer); call.setPeers(netMeta.peers); }
    if (!m.playing) { queue = []; view = shown = null; showLobby(); }
  } else if (m.k === 'game') {
    queue.push({ ...m, at: performance.now() });
    netMeta = { peers: m.peers, off: m.off };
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
      if (screen !== 'game') { showGame(m.view); }
      // 落後太多（例如切回畫面時）就直接跳到最新狀態
      const skip = queue.length > 3 || document.hidden;
      if (!skip) for (const e of m.events) { await animate(e, m.view); if (session !== mine || screen !== 'game') break; }
      if (session !== mine || screen !== 'game') continue;
      view = m.view;
      shown = structuredClone(view);
      deadline = m.left ? performance.now() + m.left - (performance.now() - m.at) : 0;
      render();
    }
  } finally { pumping = false; }
}

// ───────── 大廳 ─────────
let lobbyEls = null;
function showLobby() {
  const L = lobby;
  const mine = L.members[L.you];
  const isHost = !!session?.host;
  if (screen !== 'lobby') {
    clearUI();
    screen = 'lobby';
    setMood('title');
    stage.clear();
    lobbyEls = null;
    say(isHost ? '選一個角色，再按開始。' : '選一個角色，等房主開始。');
    if (L.code) history.replaceState(null, '', `${location.pathname}${location.search}#${L.code}`);
  }
  if (modal && !modal.dataset.keep) closeModal();
  if (store.folk !== mine.folk) store.folk = mine.folk;
  const keep = lobbyEls && { roles: lobbyEls.roles.scrollLeft, mid: lobbyEls.mid.scrollTop, name: document.activeElement === lobbyEls.name };
  const name = lobbyEls?.name || h('input', { maxlength: 8, placeholder: '你的名字', value: store.name, 'aria-label': '你的名字', autocomplete: 'off', onchange: () => { store.name = name.value.trim(); session?.profile(profile()); }, onkeydown: (e) => e.key === 'Enter' && name.blur() });
  const seats = [];
  for (let i = 0; i < Math.max(L.size, L.members.length); i++) {
    const m = L.members[i];
    const s = m
      ? h('div.seat', { 'data-seat': i }, h('div.pic', h('img', { src: face(m.folk), alt: folkOf(m.folk).name })), h('span', m.name), i === 0 && online() && Object.assign(icon('crown'), { className: 'tag' }), isHost && i > 0 && iconBtn('no', '請他離開', () => session.room.kick(i), 'out'))
      : h('div.seat.bot', h('div.pic', icon('bot')), h('span', '電腦'));
    if (i === L.you) s.classList.add('me');
    if (m && !m.on) s.style.opacity = 0.5;
    seats.push(s);
  }
  const roles = h('div.roles', FOLK.map((f) => {
    const b = h('button', { onclick: () => { store.folk = f.id; session.profile(profile()); say(f.name); } }, h('div.pic', h('img', { src: face(f.id), alt: '' })), f.name);
    if (f.id === mine.folk) b.classList.add('sel');
    else if (L.members.some((m) => m.folk === f.id)) b.classList.add('taken');
    return b;
  }));
  const link = `${location.origin}${location.pathname}#${L.code}`;
  const invite = L.code && h('div.sheet.invite', qr(link), h('div', h('span', '房間號碼'), h('b', L.code), btn('copy', '分享連結', () => share(link), 'mint')));
  const modes = h('div.modes', Object.entries(MODES).map(([k, m]) => {
    const b = h('button', { disabled: !isHost, onclick: () => { session.room.setMode(k); say(k === 'kid' ? '簡單版，點一張卡片，再點一個朋友。' : '完整版，有全部的卡片和角色能力。'); } }, icon(k === 'kid' ? 'smile' : 'night'), m.name, h('small', k === 'kid' ? '小朋友也會玩' : '全部卡片和能力'));
    if (L.mode === k) b.classList.add('sel');
    return b;
  }));
  const count = isHost && h('div.count', iconBtn('no', '少一位', () => session.room.setFill(L.size - 1)), h('span', `${L.size} 人`), iconBtn('ok', '多一位', () => session.room.setFill(L.size + 1)));
  if (count) { count.children[0].textContent = '−'; count.children[2].textContent = '+'; }
  const mid = h('div.mid',
    h('div.stack.a', invite, h('div.sheet', h('div.seats', seats), count)),
    h('div.stack.b', h('div.sheet', h('div.me-row', name), roles, h('div.perk', L.mode === 'classic' ? folkOf(mine.folk).perk : `你是${folkOf(mine.folk).name}`)), h('div.sheet', modes)));
  const foot = h('div.foot', isHost ? btn('play', '開始', () => session.room.start(), 'big orange pulse') : btn(null, '等房主開始', null, 'white', { disabled: true }));
  const root = h('div.lobby', h('div.bar', iconBtn('home', '回首頁', goHome), h('div.row', ...callButtons(), ...soundButtons(), iconBtn('help', '怎麼玩', () => showHelp(L.mode)))), mid, foot);
  ui.querySelector('.lobby')?.remove();
  ui.prepend(root);
  lobbyEls = { name, roles, mid };
  if (keep) { roles.scrollLeft = keep.roles; mid.scrollTop = keep.mid; if (keep.name) name.focus(); }
  else { const s = roles.querySelector('.sel'); if (s) roles.scrollLeft = s.getBoundingClientRect().left - roles.getBoundingClientRect().left - roles.clientWidth / 2 + 40; }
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
    const el = h('div.lab', {}, h('div.cam.hide'), h('div.chips'), h('div.nm', p.name), h('div.ids'));
    if (i === v.me) el.children[0].classList.add('mine-cam');
    return { el, cam: el.children[0], chips: el.children[1], nm: el.children[2], ids: el.children[3] };
  });
  G = {
    phase, labs: h('div', labels.map((l) => l.el)), hand: h('div.hand'), say: h('button.sayb', { onclick: () => G.line && say(G.line, { force: true }) }), act: h('div.act'),
    ident: h('div.ident', (() => { const b = h('button', { 'aria-label': '我的身分卡', onclick: () => showMine() }); b.append(icon('back')); return b; })()),
  };
  G.low = h(v.mode === 'kid' ? 'div.low.kid' : 'div.low', G.say, G.hand, G.ident, G.act);
  G.top = h(online() ? 'div.top.net' : 'div.top', h('div.grp', iconBtn('door', '離開', askLeave), iconBtn('help', '怎麼玩', () => showHelp(view.mode))), phase, h('div.grp', ...callButtons(), iconBtn('smile', '表情', toggleEmotes)));
  ui.append(h('div.hud', G.labs, G.top, G.low));
  measure();
  placeVideos();
  navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
  stage.camPos.set(0, 9, 24);
  stage.unfocus();
}
let measured = 0;
function measure() {
  if (!G) return;
  const low = G.low.getBoundingClientRect(), top = G.top.getBoundingClientRect();
  const flat = innerHeight <= 520 && innerWidth > innerHeight;
  
  ui.style.setProperty('--low', `${low.height}px`);
  stage.setPad({ top: top.bottom + (flat ? 40 : 44), bottom: Math.max(90, low.height + (flat ? 30 : -14)), left: flat ? 80 : 14, right: flat ? 80 : 14 });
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
  shown.players.forEach((p, i) => {
    const l = labels[i];
    const cls = ['lab'];
    if (i === view.me) cls.push('self');
    if (!p.alive) cls.push('dead');
    if (shown.step.type === 'turn' && shown.step.seat === i) cls.push('turn');
    if (pickable.includes(i)) cls.push('can');
    if (i !== view.me && shown.witches.includes(i)) cls.push('mate');
    if (netMeta.off[i]) cls.push('off');
    l.el.className = cls.join(' ');
    const chips = [];
    if (p.red) chips.push(h('div.reds', Object.assign(icon('accuse'), { className: '' }), `${p.red}/${p.limit}`));
    for (const b of p.blue) if (b !== 'cat') chips.push(icon(b));
    for (let k = 0; k < Math.min(2, p.naps); k++) chips.push(icon('stocks'));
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
const isMine = () => view.step.waiting.includes(view.me);
const myTurn = () => view.step.type === 'turn' && view.step.seat === view.me;

function speak(ico, text, { voice = text, hot = false } = {}) {
  if (G.line === text && G.ico === ico) return;
  G.line = text; G.ico = ico;
  G.say.replaceChildren(ico.startsWith?.('data:') ? h('i.i', h('img', { src: ico, alt: '' })) : icon(ico), h('span', text));
  G.say.classList.remove('hot');
  if (hot) { void G.say.offsetWidth; G.say.classList.add('hot'); }
  if (voice) say(voice);
}
function setPhase(ico, text, img) {
  const [i, s] = G.phase.children;
  if (img) i.replaceChildren(h('img', { src: img, alt: '' })); else i.replaceChildren(...icon(ico).childNodes);
  s.textContent = text;
}

function render() {
  const v = view, s = v.step, me = v.players[v.me];
  const fresh = stepShown !== s.no;
  if (fresh) { sel = null; stepShown = s.no; closeModal(); hideFinger(); }
  pickable = [];
  const night = ['night', 'confess', 'dawn'].includes(s.type);
  stage.world.target = night ? 1 : 0;
  setMood(night ? 'night' : s.type === 'over' ? 'end' : 'dusk');
  stage.folk.forEach((f, i) => { if (!f.ghost) f.mood = s.type === 'night' && i !== v.me ? 'sleep' : s.type === 'over' ? (v.winner === 'town') !== v.witches.includes(i) ? 'happy' : 'sad' : 'calm'; });
  stage.spot(s.type === 'turn' ? s.seat : null);
  const mine = isMine();
  G.act.replaceChildren();
  G.low.classList.remove('wide-act');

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
      if (mine) { if (fresh) showPick(s.target, 'gavel', '翻開一張身分卡', (idx) => session.act({ do: 'flip', idx })); } else speak('gavel', `${v.players[s.by].name}要翻身分卡`, { voice: null });
      break;
    case 'conspiracy':
      setPhase('conspiracy', '傳染');
      if (mine) { if (fresh) showPick(s.from, 'conspiracy', '拿走一張身分卡', (idx) => session.act({ do: 'take', idx })); } else speak('conspiracy', '等大家選好', { voice: null });
      break;
    case 'night':
      setPhase('night', '夜晚');
      if (mine) {
        pickable = alive();
        const t = { witch: ['witch', '要對誰施魔法？'], constable: ['constable', '要保護誰？'], wish: ['town', '點一個朋友，祝他好夢'] }[s.role];
        speak(t[0], t[1], { voice: '天黑了，點一個朋友。', hot: true }); // 語音不洩漏身分
      } else speak('night', me.alive ? '噓，等大家選好' : '你是幽靈，靜靜看', { voice: null });
      break;
    case 'confess':
      setPhase('shield', '自首');
      if (mine) { if (fresh) showConfess(); } else speak('shield', '等大家選好', { voice: null });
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
const alive = (self = false) => view.players.map((p, i) => (p.alive && (self || i !== view.me) ? i : -1)).filter((i) => i >= 0);

setInterval(() => {
  if (screen !== 'game' || !deadline || !G) return;
  const left = Math.max(0, deadline - performance.now());
  G.phase.children[2].style.transform = `scaleX(${Math.min(1, left / 40e3)})`;
}, 500);

function renderTurn(fresh) {
  const s = view.step, kid = view.mode === 'kid';
  const usable = view.hand.some((c) => c.targets?.length || c.alt?.length);
  if (fresh && !s.played) { sfx.turn(); stage.folk[view.me].play('hop'); }
  if (sel) {
    const d = CARDS[sel.as || sel.type];
    pickable = sel.first !== undefined ? alive().filter((i) => i !== sel.first) : sel.targets;
    const text = d.two && sel.first === undefined ? '先點要被拿走的人' : d.two ? '再點要給誰' : '點一個朋友';
    speak(sel.as || sel.type, `${d.name}：${text}`, { voice: `${d.name}。${sel.first === undefined ? d.tip + '。' : ''}${text}。`, hot: true });
    G.act.append(iconBtn('no', '取消', () => { sfx.back(); sel = null; render(); }, 'rose'));
    return;
  }
  if (kid) {
    if (usable) speak('finger', '點一張卡片', { voice: '輪到你了，點一張卡片。', hot: true });
    else speak('next', '這次休息一下', { voice: '沒有卡片可以用，按箭頭。', hot: true });
    if (!usable) G.act.append(iconBtn('next', '好', () => session.act({ do: 'end' }), 'on btn-pulse'));
    return;
  }
  G.low.classList.add('wide-act');
  if (s.played) {
    speak('finger', '還可以出卡，或按結束', { voice: usable ? '還可以出卡，或按結束。' : '按結束。', hot: true });
    G.act.append(btn('ok', '結束', () => session.act({ do: 'end' }), 'mint'));
  } else {
    speak('finger', '抽 2 張卡，或點卡片', { voice: '輪到你了，抽卡，或是點卡片。', hot: true });
    if (s.arrange) G.act.append(iconBtn('evidence', '偷看牌堆', () => showArrange()));
    if (s.recall) G.act.append(iconBtn('scapegoat', '拿用過的卡', () => showRecall()));
    G.act.append(btn('cards', '抽卡', () => session.act({ do: 'draw' }), 'orange'));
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
  G.hand.style.visibility = view.players[view.me].alive ? '' : 'hidden';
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
  if (modal && !modal.classList.contains('light')) return;
  const s = view.step;
  if (!pickable.includes(i)) return showPlayer(i);
  sfx.select();
  if (s.type === 'night' || s.type === 'dawn') {
    pickable = []; stage.setPicks([]); hideFinger();
    session.act({ do: 'pick', to: i });
    return;
  }
  if (!sel) return;
  if (CARDS[sel.type].two && sel.first === undefined) { sel.first = i; return render(); }
  const a = { do: 'play', card: sel.id, to: sel.first ?? i };
  if (sel.first !== undefined) a.to2 = i;
  if (sel.as) a.as = sel.as;
  sel = null; pickable = []; stage.setPicks([]); hideFinger();
  session.act(a);
}

// ───────── 小手指提示：不認字也知道要點哪裡 ─────────
function hideFinger() { clearTimeout(hintTimer); finger?.remove(); finger = null; }
function scheduleHint() {
  hideFinger();
  if (!isMine() || view.step.type === 'over') return;
  hintTimer = setTimeout(placeFinger, view.mode === 'kid' ? 2200 : 7000);
}
function placeFinger() {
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
  say('看看你的身分卡，不要告訴別人喔。');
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
    modal.firstChild.append(btn('ok', '記住了', () => { closeModal(); session.act({ do: 'ready' }); }, 'big mint'));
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
  say('要自首嗎？翻開自己的一張身分卡，今天晚上就很安全。不要的話，按叉叉。');
  speak('shield', '要自首嗎？', { voice: null });
  const pass = (idx) => () => { closeModal(); hideFinger(); session.act({ do: 'brave', idx }); };
  openModal([h('h2', '要自首嗎？'), h('p', '翻開一張，今晚就不怕女巫'), h('div.pickrow', me.tryals.map((t, i) => tryalCard(t, pass(i), true))), h('div.row', view.step.skipFlip && btn('shield', '不翻牌自首', pass(-2), 'mint'), btn('no', '不要', pass(-1), 'rose'))], { closable: false });
}
function showArrange() {
  say('想先抽哪一張？');
  openModal([h('h2', '想先抽哪一張？'), h('div.pickrow', view.step.arrange.map((c) => cardEl(c.type, () => { closeModal(); session.act({ do: 'top', id: c.id }); })))]);
}
function showRecall() {
  say('選兩張用過的卡。');
  const picked = new Set();
  const go = btn('ok', '拿走', () => { closeModal(); session.act({ do: 'recall', ids: [...picked] }); }, 'mint', { disabled: true });
  const row = h('div.pickrow', view.step.recall.slice(-40).map((c) => { const el = cardEl(c.type, () => { if (picked.has(c.id)) picked.delete(c.id); else if (picked.size < 2) picked.add(c.id); el.classList.toggle('sel', picked.has(c.id)); go.disabled = !picked.size; }); return el; }));
  openModal([h('h2', '選兩張用過的卡'), row, go]);
}
function showPlayer(i) {
  const p = view.players[i], f = folkOf(p.folk);
  say(`${p.name}，${f.name}。`);
  openModal([h('div.who', h('div.pic', h('img', { src: face(p.folk), alt: '' })), h('div', p.name === f.name ? p.name : `${p.name}（${f.name}）`)), view.perks && h('p', f.perk),
    h('div.pickrow', { style: '--cw:64px' }, p.tryals.map((t) => tryalCard(t, null, i === view.me ? false : true))),
    p.blue.length > 0 && h('div.gloss', [...new Set(p.blue)].map(glossRow))]);
}
function askLeave() {
  say('要離開遊戲嗎？');
  openModal([h('h2', '要離開遊戲嗎？'), h('div.row', btn('door', '離開', goHome, 'rose'), btn('play', '繼續玩', closeModal, 'mint')), h('div.row', ...soundButtons(), iconBtn('help', '怎麼玩', () => showHelp(view.mode)))]);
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
  stage.folk[seat]?.play(e === '😱' || e === '😭' ? 'shake' : 'hop');
  setTimeout(() => b.remove(), 2200);
}
const glossRow = (t) => h('button', { onclick: () => say(`${CARDS[t].name}。${CARDS[t].tip}。`) }, icon(t), h('span', CARDS[t].name, h('small', CARDS[t].tip)));

function showHelp(mode = null) {
  const steps = [
    [['town', 'witch'], '有人是女巫，把他找出來！'],
    [['accuse', 'finger'], '輪到你，先點卡片，再點朋友。'],
    [['accuse', 'gavel'], '南瓜滿了，就翻開他的身分卡。'],
    [['night', 'constable'], '晚上女巫會施魔法，警長會保護人。'],
  ];
  const list = mode === 'kid' ? ['accuse', 'evidence', 'alibi', 'stocks', 'conspiracy', 'night'] : Object.keys(CARDS);
  openModal([h('h2', '怎麼玩'), h('div.steps', steps.map(([ics, t]) => h('button', { onclick: () => say(t) }, h('div.pics', ics.map((i) => icon(i))), h('span', t)))),
    h('h2', '卡片'), h('div.gloss', list.map(glossRow)),
    mode !== 'kid' && h('h2', '角色'), mode !== 'kid' && h('div.gloss', FOLK.map((f) => h('button', { onclick: () => say(`${f.name}。${f.perk}。`) }, h('div.pic', h('img', { src: face(f.id), alt: '' })), h('span', f.name, h('small', f.perk)))))]);
  modal.dataset.keep = '1';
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
  say(`${text}${win ? '你好棒！' : '下次再加油！'}`);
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
      closeModal(); hideFinger();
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
      closeModal(); hideFinger();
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
      closeModal(); hideFinger();
      const p = P[e.seat];
      stage.focus(e.seat);
      setPhase(e.cause === 'brave' ? 'shield' : 'gavel', e.cause === 'brave' ? '自首' : '審判');
      speak(e.cause === 'brave' ? 'shield' : 'gavel', p.name + (e.cause === 'brave' ? '自首' : '被審判'), { voice: null });
      const mood = e.cause === 'brave' ? 'bold' : 'shock';
      stage.folk[e.seat].play('shake');
      const t = p.tryals[e.idx];
      const cine = reveal({ type: e.type, img: face(p.folk, mood) });
      setTimeout(() => say(e.type === 'witch' ? '是女巫！' : e.type === 'constable' ? '是警長！' : '是村民。'), 2100);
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
      speak('witch', `${p.name}變成幽靈了`, { voice: `${p.name}變成小幽靈了。` });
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
      stage.folk[e.seat].play('hop');
      return wait(900);
    case 'cat':
      speak('cat', `黑貓跟著${P[e.seat].name}`);
      sfx.meow();
      P[e.seat].blue.push('cat');
      renderLabels();
      stage.folk[e.seat].play('shake');
      return wait(1100);
    case 'nightfall':
      closeModal(); hideFinger(); stage.setPicks([]); stage.spot(null);
      setPhase('night', '夜晚');
      setMood('night');
      sfx.night();
      say('天黑了，女巫出來了。');
      await iris(() => { stage.world.target = 1; stage.world.k = 0.8; stage.folk.forEach((f) => { if (!f.ghost) f.mood = 'sleep'; }); stage.world.fly_by(); stage.look = { pos: stage.home.pos.clone().setY(3.2), at: stage.home.at.clone().setY(8.5).setZ(-20) }; stage.camPos.copy(stage.look.pos); stage.camAt.copy(stage.look.at); });
      await band({ text: '夜晚', ico: 'night', color: '#2a2f7a', edge: '#8fa4ff', lines: false });
      await wait(450);
      stage.unfocus();
      return;
    case 'sunrise':
      closeModal(); hideFinger(); stage.setPicks([]);
      setPhase('constable', '天亮了');
      sfx.morning();
      say('天亮了。');
      stage.world.target = 0;
      setMood('dusk');
      stage.folk.forEach((f) => { if (!f.ghost) { f.mood = 'calm'; f.play('hop'); } });
      await band({ text: '天亮了', ico: 'constable', color: '#ff9a4a', edge: '#fff3d6', long: true });
      return;
    case 'safe':
      stage.focus(e.seat, 1400);
      await wait(250);
      sfx.shield();
      stage.flash(pos(e.seat), 0xffe27a, 6);
      stage.burst(pos(e.seat), 0xffe27a, 22, 4, 0.7);
      stage.folk[e.seat].play('cheer');
      speak('shield', `${P[e.seat].name}平安沒事`, { voice: `女巫來了，可是${P[e.seat].name}平安沒事！` });
      return wait(1400);
    case 'conspiracy':
      closeModal(); hideFinger();
      setPhase('conspiracy', '傳染');
      sfx.wind();
      say('傳染！每個人拿走左邊朋友的一張身分卡。');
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
    case 'over': return wait(300);
  }
}

// ───────── 開始 ─────────
const hash = location.hash.slice(1);
showTitle();
if (validCode(hash)) {
  const old = savedRoom();
  if (old && JSON.parse(old).code === hash) host(old); // 房主重新整理
  else openModal([h('h2', '朋友邀請你來玩'), h('div', { style: 'width:120px' }, icon('friends')), btn('door', '進去', () => join(hash), 'big mint pulse')]);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) speechSynthesis?.cancel();
  else if (screen === 'game' && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
});
if (import.meta.env.DEV) Object.assign(window, { __stage: stage, __app: () => ({ view, session, screen, queue, pumping, call, media, myNet }) });
requestAnimationFrame(() => { const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 500); });
