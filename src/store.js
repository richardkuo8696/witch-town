// 記住玩家的名字、角色與聲音設定（音樂、音效、朗讀各自開關）
const KEY = 'witch-town';
const base = { name: '', folk: '', music: true, sound: true, voice: true, friends: true, seen: false };
let data = base;
try { data = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 用預設值 */ }
export const store = new Proxy(data, {
  set(t, k, v) { t[k] = v; try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* 私密瀏覽 */ } return true; },
});
