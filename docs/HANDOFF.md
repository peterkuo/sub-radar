# 訂閱制支出雷達 Sub Radar（`sub-radar`）專案交接

- **狀態**：**本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**（嚴守新 App 首發 GH 單線解耦規範，本開發對話未執行 `gh repo create`、未推送 GitHub、未修改 `webApps` 公開目錄）。
- **目前版號**：`v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta` + 不可點擊純文字 `by TaiOne`）。
- **預計發布目的地**：
  - GitHub Repository：`peterkuo/sub-radar`（公開，分支 `main`）
  - GitHub Pages 來源：`main` 根目錄
  - 正式網址：`https://peterkuo.github.io/sub-radar/`
  - GoatCounter 統計路徑：`/sub-radar/`（`https://taione.goatcounter.com/count`）
  - 公開目錄：`https://peterkuo.github.io/webApps/`（**待 GH 發布員投遞 `directory-queue`**）

## 目標與使用情境

- 來源：Top 100 評審榜 #016（對標 Rocket Money / Bobby / Subby）。
- 80/20 核心：免綁銀行帳密、無筆數上限，手動建立影音／雲端／AI／SaaS 訂閱清單、多幣別折算月費／年費／未來 30 天支出、一鍵匯出 RFC 5545 `.ics` 續約提醒行事曆與一鍵 JSON 備份還原。
- 主要裝置：全裝置 RWD（桌面 `1280×800` 雙欄平衡佈局、手機 `390×844` 首屏完整容納總覽卡＋主操作＋首批訂閱卡片）。

## 使用者已確認偏好、專案例外與設計取捨

- 當次授權：使用者明確授權直接完成實作、自動化測試驗收、本機 Git 首次提交、填妥 18 語目錄名稱與交接文件、登記 Local `catalog.mjs` 並釋放鎖；禁止本對話執行 GH 建倉與推送。
- **Beta 標記**：`v001 · Beta`（依 `publishing.md` 沿用三位數版號）。產品 UI 完整支援 `en`＋`zh-TW`，共享外殼完整 18 語系；轉正（移除 `Beta`）前須通過 5 角色黑盒假人驗貨（Persona QA）並一次補齊 18 語系操作文案。
- **R053 分享二分**：歸類為純個人理財工具，分享按鈕置於「？」說明頁頂端，不增加主頁按鈕。
- **R100 頂列減肥**：主頁頂列僅保留標誌＋名稱＋`v001 · Beta by TaiOne`＋`?`，語系下拉選單 `#language` 收折於「？」頂端（`min-width: max(7.4rem, 112px)`）。
- **離線匯率透明度**：內建 2026-12 離線參考匯率（USD = 1 基準），標明近似值並開放於「？」→「匯率設定」本機微調，嚴格零外部 API / CDN。
- **硬地區標記**：屬 (C) 可泛化全球工具，**不標記** `data-region`。

## 檔案分工、資料保存、版本與快取

- `index.html` / `style.css`：RWD 溫潤無印帳本風格介面、Top Layer `#toast` Undo 通知、安全區頂端留白。
- `radar.js`：純前端領域引擎（多幣別換算、月／年／季／週／自訂天數折算、動態範例資料、分類統計、RFC 5545 `.ics` 75-octet 折行＋`VALARM` 匯出、JSON 備份驗證清理）。
- `app.js`：介面控制器、`localStorage` 安全讀寫（`sub-radar.data`、`sub-radar.language`，`schemaVersion: 1`）、損毀 JSON 自救列、5 秒 Undo、分享與鍵盤快捷鍵。
- `app-text.js`：繁中（`zh-TW`）與英文（`en`）完整產品文案，以及 18 語系 `otherApps` 連結文字。
- `locales.js`：18 語系共用外殼翻譯（說明、更新、離線、歷史版本、回饋、署名）。
- `site.js` / `sw.js` / `download.js` / `versions.js`：瀏覽器自動查版與獨立安裝版手動更新快取隔離、GoatCounter 正式站統計隔離、離線單檔下載、按需歷史版本清單。
- `tools/icons.mjs`：純 Node 產製 `180 / 192 / 512` 專屬雷達 PNG 圖示。
- `tools/directory-names.json`：18 語系公開目錄名稱已填妥並通過驗證。
- `offline.html`：由 `node tools/prepare-preview.mjs` 產生之單檔離線版（保留語言切換、匯率、JSON 備份、`otherApps`、`feedback` 連結與 MIT 授權全文）。

## 本機預覽、測試與建置指令

```powershell
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

（日後交由 **GH 發布員** 建倉推送 `main`、啟用 Pages、線上驗收與投遞 `directory-queue`。）

## 已測項目與結果、待辦與實機待測

- `node tools/prepare-preview.mjs`：已產生 `v001` 與 `offline.html`（PASS）。
- `node --test tools/verify.mjs`：**21/21 PASS**（含 18 語系外殼與 `en`/`zh-TW` 產品文案、18 語目錄名稱驗證、SW 快取隔離、GoatCounter 隱私隔離、離線單檔零外部依賴、`radar.js` 匯率／週期／`.ics` RFC 5545／損毀 JSON 容錯單元測試）。
- `node ..\webapp-kit\tools\stability-lint.mjs .`：**PASS（0 error, 0 warn）**。
- `node tools/stability-smoke.mjs sub-radar`：**PASS（5/5 gates）**。
- 無頭瀏覽器 E2E（桌面 `1280×800`＋手機 `390×844`＋`file://` `offline.html` `ar` RTL）：**17/17 PASS，0 `console.error` / `pageerror`**，並完成桌面與手機視覺截圖檢視（已修正 `[hidden]` 被 `.text-btn` 覆寫、繁中 `TWD` 顯示 `NT$`、KPI 三欄視覺節奏與範例提示列單行排版）。
- **待 GH 發布員**：建倉 `peterkuo/sub-radar`、推送 `main`、啟用 GitHub Pages、核對線上 `/sub-radar/` 與 GoatCounter 請求、投遞 `directory-queue` 並確認 `webApps` 公開清單同步。
- **待實機驗證**：iPhone/iPad Safari 加入主畫面圖示名稱與 `.ics` 匯入 Apple 行事曆、Android Chrome 安裝與 `.ics` 匯入 Google 日曆、離線單檔實機重開。
- **轉正（移除 Beta）前待辦**：補齊完整 18 語系產品操作文案並執行 5 角色黑盒假人驗貨（Persona QA）。

## 共通規範查核紀錄

- 查核日期：2026-12-26（開工前已完整閱讀 `webApp/AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`docs/TASTE.md`、`languages.md`、`legal.md` 及 `design.md` 相關章節；`audit.mjs report sub-radar` 尚未入帳屬正常新專案）。
- Local 測試清單：完成後已於 `webapp-kit` 執行 `node tools/catalog.mjs --add sub-radar` 與 `--refresh` 登記。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T15:58:34.201Z
- **GitHub 儲存庫**：https://github.com/peterkuo/sub-radar（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/sub-radar/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs sub-radar --sync --queue` 投遞至 `webApps` 待合批收錄。
