// 全部手繪的 SVG 圖示：粗黑線、平塗加一塊亮面，和 3D 角色的動漫描邊一致。
const K = '#2a1b3d';
const wrap = (b, vb = '0 0 64 64') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" width="64" height="64" stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">${b}</svg>`;
const shine = (d) => `<path d="${d}" stroke="#fff" stroke-width="3.5" opacity=".75"/>`;
const face = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="none" fill="${K}"><ellipse cx="-6" cy="0" rx="2.4" ry="3.2"/><ellipse cx="6" cy="0" rx="2.4" ry="3.2"/><path d="M-3.5 5q3.5 3.6 7 0" fill="none" stroke="${K}" stroke-width="2.4"/></g>`;

const art = {
  accuse: `<path d="M32 17c-2-6 1-10 6-11" stroke-width="5" stroke="#4d8b3b"/><path d="M32 17c-2-6 1-10 6-11" stroke-width="0"/><ellipse cx="16" cy="37" rx="11" ry="17" fill="#f2761f"/><ellipse cx="48" cy="37" rx="11" ry="17" fill="#f2761f"/><ellipse cx="32" cy="37" rx="15" ry="20" fill="#ff9533"/><path d="M20 33l4-6 5 6zM35 33l5-6 4 6zM21 42q11 12 22 0l-5 1-2-2-4 3-4-3-2 2z" fill="${K}" stroke-width="1.5"/>${shine('M12 28q1-5 4-6')}`,
  evidence: `<path d="M41 41l14 14" stroke-width="10"/><path d="M42 42l12 12" stroke="#c9713a" stroke-width="5"/><circle cx="27" cy="27" r="19" fill="#bfeaf2"/><circle cx="27" cy="27" r="19" stroke="#ffcb45" stroke-width="5"/><circle cx="27" cy="27" r="21.5"/><circle cx="27" cy="27" r="16"/><g fill="${K}" stroke="none"><ellipse cx="27" cy="31" rx="5" ry="4"/><circle cx="20.500" cy="25" r="2.600"/><circle cx="27" cy="22" r="2.800"/><circle cx="33.500" cy="25" r="2.600"/></g>${shine('M15 22q3-6 8-7')}`,
  witness: `<path d="M4 33Q32 4 60 33 32 60 4 33z" fill="#fff"/><circle cx="32" cy="32" r="13" fill="#e2483d"/><circle cx="32" cy="32" r="6" fill="${K}"/><circle cx="37" cy="27" r="3.500" fill="#fff" stroke="none"/><path d="M12 15l5 6M32 7v7M52 15l-5 6"/>`,
  alibi: `<path d="M8 12h48a4 4 0 014 4v26a4 4 0 01-4 4H32L18 58l1-12H8a4 4 0 01-4-4V16a4 4 0 014-4z" fill="#8fe0b4"/><path d="M32 40S18 32 18 24a7 7 0 0114-2 7 7 0 0114 2c0 8-14 16-14 16z" fill="#ff6f81"/>${shine('M10 24v-5h5')}`,
  stocks: `<path d="M19 30v-9a13 13 0 0126 0v9" stroke-width="10"/><path d="M19 30v-9a13 13 0 0126 0v9" stroke="#c9cede" stroke-width="4.500"/><rect x="9" y="28" width="46" height="31" rx="8" fill="#ffc845"/><path d="M19 41q4 4 8 0M37 41q4 4 8 0M29 50h6" stroke-width="3"/>${shine('M15 40v-6h6')}`,
  scapegoat: `<path d="M17 24C5 20 4 8 12 5c-1 7 4 10 12 12M47 24c12-4 13-16 5-19 1 7-4 10-12 12" fill="#c99a5d"/><path d="M16 28L4 32l10 6M48 28l12 4-10 6" fill="#f4e6d2"/><path d="M32 13c13 0 17 9 16 20-1 9-5 13-8 17-2 3-5 4-8 4s-6-1-8-4c-3-4-7-8-8-17-1-11 3-20 16-20z" fill="#fff8ec"/><path d="M27 54l5 8 5-8" fill="#c99a5d"/>${face(32, 32, 1.200)}<path d="M29 46h6" />`,
  robbery: `<path d="M22 19c-4-5-3-10-3-10s5 3 8 1 5-3 8-1 8-1 8-1 1 6-3 11" fill="#c98a4b"/><path d="M22 20h20c12 9 16 20 14 30-1 6-6 9-24 9S9 56 8 50c-2-10 2-21 14-30z" fill="#d99a55"/><path d="M21 21h22" stroke="#e2483d" stroke-width="5"/><circle cx="32" cy="40" r="10" fill="#ffd65a"/><path d="M32 34v12M28 37q4-3 8 0M28 43q4 3 8 0" stroke-width="2.500"/>`,
  arson: `<path d="M33 4c3 11 20 17 20 36 0 13-9 20-21 20S11 53 11 40c0-9 5-13 8-19 3 3 4 6 4 9 7-5 11-14 10-26z" fill="#ff6a2b"/><path d="M33 28c2 7 10 9 10 19 0 7-5 11-11 11s-11-4-11-11c0-5 3-7 4-10 2 1 3 3 3 5 3-3 5-8 5-14z" fill="#ffd14a"/>${face(32, 46, .8)}`,
  curse: `<path d="M25 6h14v14l13 25c4 8 0 13-7 13H19c-7 0-11-5-7-13l13-25z" fill="#e9dcff"/><path d="M18 36q7-5 14 0t14 0l6 10c3 7 0 11-7 11H19c-7 0-10-4-7-11z" fill="#9b59d6"/><path d="M22 6h20" stroke-width="7"/><path d="M23 6h18" stroke="#c98a4b" stroke-width="3"/><circle cx="25" cy="48" r="3" fill="#d9b3ff" stroke-width="2"/><circle cx="37" cy="44" r="4" fill="#d9b3ff" stroke-width="2"/><circle cx="48" cy="20" r="2.500" fill="#9b59d6" stroke-width="2"/>`,
  asylum: `<path d="M12 30h40v28H12z" fill="#ffe3a8"/><path d="M4 33L32 8l28 25-5 4-23-20L9 37z" fill="#4f8fe0"/><path d="M26 58V45a6 6 0 0112 0v13z" fill="#a65f35"/><path d="M32 39s-6-4-6-8a3.300 3.300 0 016-1 3.300 3.300 0 016 1c0 4-6 8-6 8z" fill="#ff6f81" stroke-width="2"/>`,
  piety: `<ellipse cx="32" cy="12" rx="17" ry="6" stroke-width="8"/><ellipse cx="32" cy="12" rx="17" ry="6" stroke="#ffd65a" stroke-width="4"/><circle cx="32" cy="37" r="17" fill="#ffe0c2"/><path d="M15 36c0-14 9-17 17-17s17 3 17 17c-6-2-8-7-9-10-4 6-15 9-25 10z" fill="#8b5a3c"/><path d="M22 41q3 3 6 0M36 41q3 3 6 0M29 48q3 3 6 0"/><circle cx="20" cy="46" r="2.500" fill="#ff9fa8" stroke="none"/><circle cx="44" cy="46" r="2.500" fill="#ff9fa8" stroke="none"/>`,
  match: `<path d="M23 42S5 31 5 19a9 9 0 0118-3 9 9 0 0118 3c0 12-18 23-18 23z" fill="#ff5d78"/><path d="M42 58S26 48 26 37a8 8 0 0116-3 8 8 0 0116 3c0 11-16 21-16 21z" fill="#ff9db0"/>${shine('M11 18q1-3 4-3')}${face(23, 23, .8)}${face(42, 41, .7)}`,
  cat: `<path d="M11 26L10 6l14 9h16l14-9-1 20c5 6 5 15 1 22-4 7-12 10-22 10s-18-3-22-10c-4-7-4-16 1-22z" fill="#3c2f52"/><path d="M15 15l5 4M49 15l-5 4" stroke="#ff9db0"/><ellipse cx="21" cy="35" rx="6" ry="7.500" fill="#ffd94f"/><ellipse cx="43" cy="35" rx="6" ry="7.500" fill="#ffd94f"/><path d="M21 31v8M43 31v8" stroke-width="4"/><path d="M29 44h6l-3 3zM32 47q-3 5-7 2M32 47q3 5 7 2" stroke="#ff9db0" fill="#ff9db0" stroke-width="2"/>`,
  conspiracy: `<circle cx="32" cy="32" r="27" fill="#5b3f8f"/><path d="M32 13a19 19 0 0117 11M50 32a19 19 0 01-9 16M32 51a19 19 0 01-17-11M14 32a19 19 0 019-16" stroke="#c9f5a4" stroke-width="5"/><path d="M52 16l-2 10-9-3M44 53l-8-5 5-8M12 48l2-10 9 3M20 11l8 5-5 8" stroke="#c9f5a4" stroke-width="4"/><path d="M26 26h12v14H26z" fill="#fff3d6" stroke-width="2.500"/>`,
  night: `<circle cx="32" cy="32" r="28" fill="#33306b"/><path d="M39 9a24 24 0 100 46 20 20 0 010-46z" fill="#ffe27a"/><path d="M19 32q3 3 6 0M22 41q3 2 5 0" stroke-width="2.500"/><path d="M47 20l2 4 4 1-3 3 1 5-4-3-4 3 1-5-3-3 4-1z" fill="#fff" stroke="none"/>`,
  witch: `<path d="M34 3c7 5 10 13 5 14l8 23H17l12-30c1-4 3-6 5-7z" fill="#7a3fc0"/><ellipse cx="32" cy="42" rx="29" ry="9" fill="#7a3fc0"/><path d="M18 37q14 6 28 0l-2-7q-12 5-24 0z" fill="#ffb52e"/><rect x="27" y="31" width="10" height="8" rx="1.500" fill="#fff3d6" stroke-width="2.500"/><path d="M15 50q3 11 17 11t17-11q-17 5-34 0z" fill="#8fd46a"/><path d="M27 55q5 4 10 0" stroke-width="2.500"/>`,
  constable: `<path d="M32 3l8 10 13-1-1 13 9 7-9 8 1 13-13-1-8 10-8-10-13 1 1-13-9-8 9-7-1-13 13 1z" fill="#ffcb45"/><circle cx="32" cy="32" r="14" fill="#fff0b8"/>${face(32, 31, 1.150)}`,
  town: `<path d="M32 60C14 48 4 37 4 23A14 14 0 0132 17a14 14 0 0128 6c0 14-10 25-28 37z" fill="#6cc4ea"/>${shine('M11 23q1-6 6-7')}${face(32, 30, 1.500)}`,
  gavel: `<path d="M30 30l25 25" stroke-width="10"/><path d="M30 30l24 24" stroke="#d99a55" stroke-width="5"/><g transform="rotate(-45 24 24)"><rect x="6" y="13" width="36" height="20" rx="4" fill="#b8703d"/><path d="M13 13v20M35 13v20" stroke="#ffcb45" stroke-width="4"/></g>`,
  shield: `<path d="M32 4l24 8v18c0 16-10 25-24 30C18 55 8 46 8 30V12z" fill="#ffcb45"/><path d="M32 12l16 5v13c0 11-6 17-16 21z" fill="#ffe59a" stroke="none"/><path d="M22 31l8 8 14-15" stroke-width="6"/>`,
  back: `<path d="M34 9c5 4 8 10 4 11l6 18H20l9-24c1-3 3-4 5-5z" fill="#ffb52e"/><ellipse cx="32" cy="41" rx="23" ry="7" fill="#ffb52e"/><path d="M19 52l2 2M43 52l2 2M32 54v3" stroke="#ffb52e"/>`,
  // 介面用
  home: `<path d="M8 31L32 10l24 21M15 28v26h34V28" fill="#fff"/><path d="M27 54V40h10v14" fill="#ffb52e"/>`,
  mic: `<rect x="22" y="5" width="20" height="33" rx="10" fill="#fff"/><path d="M13 29c0 24 38 24 38 0M32 47v11M22 58h20"/>`,
  cam: `<rect x="5" y="16" width="37" height="33" rx="8" fill="#fff"/><path d="M42 29l16-9v25l-16-9z" fill="#fff"/><circle cx="18" cy="28" r="4" fill="${K}"/>`,
  sound: `<path d="M7 24h11l15-13v42L18 40H7z" fill="#fff"/><path d="M42 23q7 9 0 18M50 15q13 17 0 34"/>`,
  music: `<path d="M23 47V13l32-6v34"/><path d="M23 23l32-6V7l-32 6z" fill="#8f5bd6"/><ellipse cx="15" cy="48" rx="9" ry="7" fill="#8f5bd6"/><ellipse cx="47" cy="42" rx="9" ry="7" fill="#8f5bd6"/>`,
  voice: `<path d="M9 8h46a4 4 0 014 4v28a4 4 0 01-4 4H33L20 57V44H9a4 4 0 01-4-4V12a4 4 0 014-4z" fill="#fff"/><path d="M19 22v8M28 17v18M37 21v10M46 24v4" stroke-width="4.500"/>`,
  help: `<circle cx="32" cy="32" r="26" fill="#fff"/><path d="M23 25c0-13 19-12 18-1 0 7-9 7-9 14M32 47v.5" stroke-width="6"/>`,
  play: `<path d="M19 10l34 22-34 22z" fill="#fff"/>`,
  friends: `<circle cx="22" cy="21" r="11" fill="#fff"/><circle cx="45" cy="25" r="9" fill="#fff"/><path d="M4 55c0-26 36-26 36 0zM40 55h19c0-17-13-20-19-15" fill="#fff"/>`,
  door: `<path d="M14 58V14a8 8 0 018-8h20a8 8 0 018 8v44z" fill="#fff"/><circle cx="41" cy="34" r="2.500" fill="${K}"/><path d="M6 58h52"/>`,
  ok: `<path d="M9 34l15 15 31-34" stroke-width="13"/><path d="M9 34l15 15 31-34" stroke="#fff" stroke-width="7"/>`,
  no: `<path d="M14 14l36 36M50 14L14 50" stroke-width="13"/><path d="M14 14l36 36M50 14L14 50" stroke="#fff" stroke-width="7"/>`,
  cards: `<rect x="10" y="14" width="26" height="38" rx="5" fill="#ffb52e" transform="rotate(-12 23 33)"/><rect x="27" y="12" width="26" height="38" rx="5" fill="#fff" transform="rotate(9 40 31)"/><path d="M40 24v14M33 31h14" stroke-width="5"/>`,
  next: `<path d="M8 25h26V11l24 21-24 21V39H8z" fill="#fff"/>`,
  smile: `<circle cx="32" cy="32" r="26" fill="#ffd65a"/><path d="M19 36q13 20 26 0z" fill="#fff"/><path d="M21 22v5M43 22v5" stroke-width="5"/>`,
  copy: `<path d="M26 36q-9-9 0-18l7-7q9-7 17 1t1 17l-6 6M38 28q9 9 0 18l-7 7q-9 7-17-1t-1-17l6-6" stroke-width="6"/>`,
  finger: `<path d="M23 60c-4-8-13-15-15-21-1-5 5-7 8-3l5 6V11c0-7 9-7 9 0v16c1-4 8-4 8 1 2-3 8-2 8 3 2-2 7-1 7 4v11c0 7-3 10-5 14z" fill="#fff"/>${shine('M25.5 13v14').replace('#fff', '#ffe0c2')}`,
  crown: `<path d="M8 50L5 18l15 12L32 9l12 21 15-12-3 32z" fill="#ffcb45"/>`,
  bot: `<rect x="11" y="20" width="42" height="34" rx="10" fill="#c9d6ee"/><path d="M32 20V9"/><circle cx="32" cy="8" r="4" fill="#ff6f81"/>${face(32, 35, 1.300)}`,
};

export const svg = (id) => wrap(art[id] || art.back);
export const dataUrl = (id) => `data:image/svg+xml;utf8,${encodeURIComponent(svg(id))}`;
export const ICON_IDS = Object.keys(art);
