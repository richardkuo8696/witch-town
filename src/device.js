// 這台裝置有多少力氣？決定畫質，也記得上次是不是撐不住。
export const touch = matchMedia('(pointer: coarse)').matches;
const q = new URLSearchParams(location.search);
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* 無痕模式 */ } };

const android = /Android/.test(navigator.userAgent);
const small = navigator.deviceMemory <= 3 || (android && navigator.hardwareConcurrency <= 4);
// 上次開到一半就被系統關掉（記憶體不夠）的話，這次直接用省電畫質
if (touch && get('witch-town-alive')) set('witch-town-weak', '1');
export const markWeak = () => set('witch-town-weak', '1');
export const weak = q.has('weak') || (touch && small) || !!get('witch-town-weak');
export const lite = touch || weak || q.has('lite');

// 開著的時候留一個記號，正常離開或切到背景就擦掉
const mark = () => set('witch-town-alive', document.hidden ? '' : '1');
mark();
document.addEventListener('visibilitychange', mark);
addEventListener('pagehide', () => set('witch-town-alive', ''));
addEventListener('pageshow', mark);
