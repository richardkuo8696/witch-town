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

// 15 位角色。能力只在完整版啟用
export const FOLK = [
  { id: 'girl', name: '少女', perk: '要審判別人時，先拿 2 張卡' },
  { id: 'judge', name: '法官', perk: '少 1 顆南瓜就能審判別人' },
  { id: 'minister', name: '部長', perk: '別人對你用證據，只算 1 顆南瓜' },
  { id: 'doctor', name: '醫生', perk: '辯護可以當成目擊來用' },
  { id: 'housewife', name: '家庭主婦', perk: '別人被審判翻牌時，你拿 1 張卡' },
  { id: 'teller', name: '說書人', perk: '一次機會：偷看牌堆，決定先抽哪張' },
  { id: 'priest', name: '牧師', perk: '兩次機會：從用過的卡裡挑 2 張' },
  { id: 'tailor', name: '裁縫', perk: '擁有右邊那位朋友的能力' },
  { id: 'maid', name: '女僕', perk: '黑貓和情侶對你沒有用' },
  { id: 'beggar', name: '乞丐', perk: '搶劫和縱火對你沒有用' },
  { id: 'strong', name: '大力士', perk: '要 8 顆南瓜才能審判你' },
  { id: 'landlord', name: '地主', perk: '抽到兩張指控時，再抽 1 張' },
  { id: 'officer', name: '官員', perk: '一次機會：自首時不用翻牌' },
  { id: 'child', name: '小孩', perk: '你審判別人後，自己的南瓜全部清掉' },
  { id: 'farmer', name: '農民', perk: '有人變幽靈時，你拿走他的卡' },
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
  deal: 900, turn: 500, draw: 450, play: 1250, reveal: 3000, die: 1700, napped: 1100, perk: 900,
  nightfall: 2600, sunrise: 2200, safe: 1700, conspiracy: 1900, swapped: 1200, cat: 1100, over: 600,
};
