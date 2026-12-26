// 卡片、角色與兩種模式的設定。這裡是唯一的資料來源，引擎與畫面都讀這裡。
// 名稱沿用桌遊 Salem 1692 台灣中文版的用語，說明文字為自行撰寫。

export const CARDS = {
  accuse: { color: 'red', pts: 1, name: '指控', tip: '在朋友面前放 1 顆南瓜' },
  evidence: { color: 'red', pts: 3, name: '證據', tip: '在朋友面前放 3 顆南瓜' },
  witness: { color: 'red', pts: 7, name: '目擊', tip: '在朋友面前放 7 顆南瓜' },
  alibi: { color: 'green', name: '辯護', tip: '幫朋友拿掉 3 顆南瓜' },
  stocks: { color: 'green', name: '拘留', tip: '朋友休息一次' },
  scapegoat: { color: 'green', two: true, name: '嫁禍', tip: '把一人面前的東西，全搬給另一人' },
  robbery: { color: 'green', two: true, name: '搶劫', tip: '把一人的手牌，全送給另一人' },
  arson: { color: 'green', name: '縱火', tip: '朋友的手牌全部燒掉' },
  curse: { color: 'green', name: '詛咒', tip: '拿掉朋友面前的一張藍卡' },
  asylum: { color: 'blue', name: '避難', tip: '晚上不怕女巫' },
  piety: { color: 'blue', name: '信徒', tip: '不會被指控' },
  match: { color: 'blue', name: '情侶', tip: '兩人綁在一起，一個變幽靈，另一個也會' },
  cat: { color: 'blue', name: '黑貓', tip: '傳染時，要先翻開一張身分卡' },
  conspiracy: { color: 'black', name: '傳染', tip: '每個人拿走左邊朋友的一張身分卡' },
  night: { color: 'black', name: '夜晚', tip: '女巫出來施魔法' },
};

export const TRYALS = {
  witch: { name: '女巫' },
  constable: { name: '警長' },
  town: { name: '村民' },
};

// 15 位角色。perk 是桌遊原本的能力，只在完整版啟用
// ult 是我們自己加的「絕招」：每局一次，開房間時可以關掉
export const FOLK = [
  { id: 'girl', name: '少女', perk: '要審判別人時，先拿 2 張卡',
    ult: { name: '花花抱抱', ico: 'flower', tip: '拿掉一個人的 4 顆南瓜', color: '#ff7fa6' } },
  { id: 'judge', name: '法官', perk: '少 1 顆南瓜就能審判別人',
    ult: { name: '法官鐵槌', ico: 'gavel', tip: '讓一個人多幾顆南瓜', color: '#7a4bd0' } },
  { id: 'minister', name: '部長', perk: '別人對你用證據，只算 1 顆南瓜',
    ult: { name: '緊急公文', ico: 'scroll', tip: '叫一個人休息一次', color: '#3f62b8' } },
  { id: 'doctor', name: '醫生', perk: '辯護可以當成目擊來用',
    ult: { name: '神奇藥水', ico: 'curse', tip: '把一個人的南瓜全部清掉', color: '#28a7b8' } },
  { id: 'housewife', name: '家庭主婦', perk: '別人被審判翻牌時，你拿 1 張卡',
    ult: { name: '大掃除', ico: 'broom', tip: '每個人的南瓜都變少', color: '#e8683f' } },
  { id: 'teller', name: '說書人', perk: '一次機會：偷看牌堆，決定先抽哪張',
    ult: { name: '水晶球', ico: 'crystal', tip: '偷看一個人的一張身分卡', color: '#8a3fd6' } },
  { id: 'priest', name: '牧師', perk: '兩次機會：從用過的卡裡挑 2 張',
    ult: { name: '星星祝福', ico: 'piety', tip: '今晚保護一個人', color: '#d8a02a' } },
  { id: 'tailor', name: '裁縫', perk: '擁有右邊那位朋友的能力',
    ult: { name: '快速換裝', ico: 'scissors', tip: '和一個人交換全部手牌', color: '#3a86d8' } },
  { id: 'maid', name: '女僕', perk: '黑貓和情侶對你沒有用',
    ult: { name: '下午茶', ico: 'tea', tip: '自己拿 2 張卡，朋友拿 1 張', color: '#b04a9a' } },
  { id: 'beggar', name: '乞丐', perk: '搶劫和縱火對你沒有用',
    ult: { name: '給我糖果', ico: 'candy', tip: '從一個人那裡拿 2 張卡', color: '#7a9a3a' } },
  { id: 'strong', name: '大力士', perk: '要 8 顆南瓜才能審判你',
    ult: { name: '大力丟', ico: 'accuse', tip: '把自己的南瓜丟給別人', color: '#e0442e' } },
  { id: 'landlord', name: '地主', perk: '抽到兩張指控時，再抽 1 張',
    ult: { name: '收租金', ico: 'coin', tip: '自己拿 3 張卡', color: '#2f8a55' } },
  { id: 'officer', name: '官員', perk: '一次機會：自首時不用翻牌',
    ult: { name: '突擊搜查', ico: 'evidence', tip: '丟掉一個人的 2 張卡', color: '#2f5fd0' } },
  { id: 'child', name: '小孩', perk: '你審判別人後，自己的南瓜全部清掉',
    ult: { name: '躲貓貓', ico: 'wind', tip: '下次輪到你以前，不會被指控', color: '#2fa8d0' } },
  { id: 'farmer', name: '農民', perk: '有人變幽靈時，你拿走他的卡',
    ult: { name: '大豐收', ico: 'wheat', tip: '大家拿 1 張卡，自己拿 2 張', color: '#d08a2a' } },
];
export const folkOf = (id) => FOLK.find((f) => f.id === id) || FOLK[0];

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 12;

export const MODES = {
  kid: { name: '簡單版', limit: 3, evidence: 2 },
  classic: { name: '完整版', limit: 7, evidence: 3 },
};

export function tryalSetup(mode, n) {
  const each = mode === 'kid' ? 3 : n <= 7 ? 5 : n <= 9 ? 4 : 3;
  return { each, witches: n <= 5 ? 1 : 2, constables: 1 };
}

export function buildDeck(mode, n) {
  const make = (o) => Object.entries(o).flatMap(([t, c]) => Array(c).fill(t));
  if (mode === 'kid') {
    return make({ accuse: 6 + n * 3, evidence: 1 + Math.ceil(n / 2), alibi: Math.ceil(n * 0.8), stocks: Math.ceil(n / 2) });
  }
  return make({
    accuse: 35, evidence: 5, witness: 1, alibi: 3, stocks: 3, scapegoat: 2, robbery: 1,
    arson: 1, curse: 1, asylum: 1, piety: 1, match: 2,
  });
}

// 每個事件動畫大約多久（毫秒），房主用來安排電腦玩家與倒數，畫面用來播放
export const EVENT_MS = {
  deal: 900, turn: 500, draw: 450, play: 1250, reveal: 3000, die: 1700, napped: 1100, perk: 900, ult: 3300,
  nightfall: 5200, nightcall: 3600, sunrise: 3000, safe: 1700, conspiracy: 1900, swapped: 1200, cat: 1100, over: 600,
  floor: 2600, talkend: 1300,
};
