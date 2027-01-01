# 女巫鎮

可愛又神秘的 3D 連線推理派對遊戲。電腦、平板、手機打開網頁就能玩，不用安裝。

**馬上玩：https://richardkuo8696.github.io/witch-town/**

- 4 到 12 人，人不夠時由電腦玩家補滿，也可以一個人玩
- 開房間後分享連結、QR code 或 4 位數號碼，朋友就能加入
- 可以開麥克風與相機，邊玩邊看到彼此（預設關閉）
- **簡單版**：點卡片，再點朋友。全程有圖示、語音和小手指提示，不識字也能玩
- **完整版**：全部卡片與 15 位角色能力

## 怎麼連線

網頁放在 GitHub Pages。玩家之間用 WebRTC 直接連線，配對使用 [PeerJS](https://peerjs.com) 的公用伺服器。
規則由開房間的人的瀏覽器執行，每個人只會收到自己該看到的牌。房主重新整理可以繼續玩，朋友會自動連回來。

## 開發

```sh
npm install
npm run dev     # 開發
npm test        # 規則與房間測試
npm run build   # 產生 dist/
```

推送到 `main` 會自動測試並部署到 GitHub Pages。

| 檔案 | 內容 |
| --- | --- |
| `src/cards.js` | 卡片、角色、模式設定 |
| `src/engine.js` | 遊戲規則 |
| `src/bots.js` | 電腦玩家 |
| `src/room.js`、`src/net.js`、`src/call.js` | 房間、連線、視訊 |
| `src/scene/` | 3D 小鎮、角色、鏡頭與特效 |
| `src/main.js`、`src/cine.js` | 介面與動漫過場 |

## 來源

玩法參考桌遊 Salem 1692（Façade Games）。本專案為非官方的私人作品，圖像、音效與說明文字皆為自行製作。
字型為 [Huninn 粉圓](https://github.com/justfont/Huninn)（SIL OFL 1.1）。
