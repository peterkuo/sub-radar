# sub-radar 專案規則

此為獨立的 GitHub Pages Web App。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新，再依固定順序讀 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一、二層且絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- 版號用小寫 `v` 加至少三位十進位整數（`version.js` 維持 `const RELEASE = 'v001';`），試作期於頁首版號旁顯示低調的 `v001 · Beta`，`by TaiOne` 為同列不可點擊之純文字署名（R042）。
- 分享按鈕依 R053 歸類為「純個人理財工具」，置於「？」說明頁頂端，不增加主頁按鈕。
- 非語文學習型 App 依 R100 將 `#language` 語系選單收折於「？」說明頁頂端，維持手機窄螢幕頂列清爽。
- 所有 `localStorage` 讀寫（`sub-radar.data`、`sub-radar.language`）須包在 `try/catch` 並帶 `schemaVersion: 1`，損毀 JSON 須安全降級並顯示自救列。
- 嚴格零外部執行期依賴（無外部字體／CSS／JS CDN、無銀行 API、無上傳），匯率採本機可微調參考值（預設 2026-12）。
- 公開收錄前維持 `tools/directory-names.json` 18 語系名稱完整有效，並於「？」說明頁保留 `otherApps` 與 `feedback` 連結（僅允許這兩個精確前綴通過離線白名單檢查）。
- 本 App 首發採 GH 單線發布解耦：開發對話完成本機驗收、乾淨 `git commit`、登記 Local `catalog.mjs` 與釋放鎖，由常駐窗口「GH 發布員」單線建倉、推送與啟用 Pages。

## 本專案特有需求

- 核心賣點（Top 100 #016）：免綁銀行帳密、無筆數上限、開箱預載範例、多幣別月年費折算、RFC 5545 `.ics` 續約行事曆匯出與一鍵 JSON 備份。
- **Beta 期語系說明**：共用外殼（說明、安裝、離線、歷史、回饋、`otherApps`）完整支援 18 語系；產品操作文案於 Beta 期完整提供繁體中文（`zh-TW`）與英文（`en`），其餘語系暫以英文備援，待轉正式版（Persona QA）前一次補齊 18 語系。
