# Sub Radar 專案知識庫（`sub-radar`）

## 🎯 願景、憲法與真人原話（神聖不可動）

- （2026-12-26 建案原話與需求規格）Top 100 評審榜 #016「訂閱制支出雷達 Sub Radar」，對標 Rocket Money / Bobby / Subby。核心方向：拒絕強制綁銀行帳密、拒絕免費版限加 3–5 筆；改為純前端手動建立影音／SaaS 訂閱清單、多幣別折算月年費、匯出續約提醒 `.ics` 行事曆，並附開箱預設範例、一鍵 JSON 備份與 PWA 加入主畫面引導。
- 零後端、免登入、零廣告、3 秒即開；嚴防 iOS Safari 記憶體與相容性問題；首發標記 `v001 · Beta`，嚴守 GH 單線發布解耦規範。

## 💡 給人看的技術真相與決策依據

- **離線匯率非即時牌價**：因嚴守「零外部執行期依賴／零 API / 零 CDN」，內建 2026-12 靜態參考匯率（USD = 1 基準），並開放使用者在「？」→「匯率設定」自行調整並存於本機。好處是斷網與數年後依然可用，代價是不自動追隨外匯波動。
- **`.ics` 提醒需匯入行事曆才會推播**：純網頁無法在關閉後靠後端發通知，改採 RFC 5545 標準 `.ics` 檔（含 `RRULE` 與 `VALARM`、75-octet 折行），交給系統行事曆（Apple Calendar / Google Calendar / Outlook）可靠提醒。
- **Beta 語系分層策略**：共用外殼與 `tools/directory-names.json` 已完整備齊 18 語系；操作文案先完成高品質 `en` 與 `zh-TW`，避免開發期重複翻譯成本，待轉正前與 Persona QA 一併補齊 18 語系。

## ⭐ 核心決策與踩坑解法

- `offline.html` 打包工具會移除 `<!-- web:install --> ... <!-- /web:install -->`，因此 `#language` 語系選單、分享按鈕、匯率微調與 JSON 備份必須放在該區塊**之外**，確保單檔離線版保留完整功能。
- `#version` 僅顯示 `v001 · Beta`（從 `version.js` 讀取 `v001` 加上 UI Beta 標記），`version.js` 本體絕不夾帶 `Beta` 或 `by TaiOne`，確保 `sw.js`、`catalog.mjs` 與 `publish.mjs` 數值版號解析一致。
- R098 `#toast` 採用 `popover="manual"` Top Layer 設計，搭配 `#toastUndo`，讓使用者在原生 `<dialog>` 開啟中或剛關閉時都能看到提示與 5 秒復原按鈕。

## 📥 近期收件區

- （2026-12-26）首版 `v001 · Beta` 實作完成，待 GH 發布員單線建倉與 Pages 發布，並待實機驗證 iOS/Android `.ics` 匯入。
