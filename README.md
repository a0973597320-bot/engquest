# EngQuest 英文冒險

RPG 闖關制・雙模式（🌱 菜雞復健 / 💼 多益實戰）英文學習 PWA。Vite + React + TypeScript + Tailwind + Lucide + vite-plugin-pwa。

## 開發
```bash
npm install
npm run dev        # 開發
npm run build      # 型別檢查 + 打包（含 PWA）
npx vite-node scripts/check-content.ts   # 題庫資料完整性檢查
```

## Supabase（選用）
1. 複製 `.env.example` 為 `.env`，填入 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`。
2. 在 Supabase SQL Editor 執行 `supabase_schema.sql`（含 RLS 與 `leaderboard_profiles`）。
3. 未設定時自動使用「本機訪客模式」，可建立多個互相獨立的本機角色存檔槽。

## 目錄
```
src/
  types.ts                 資料型別
  utils/sfx.ts             Web Audio 合成音效引擎（零音檔）
  utils/speech.ts          Web Speech 朗讀（en-US 優先、先 cancel、雙人對話變音）
  utils/storage.ts         localStorage 分槽（engquest_save_${profileId}）
  data/vocab/              詞庫（noob 90 / toeic 60），格式見 helpers.ts
  data/chapters/           章節檔（每章 30 字 + 26 題手工題 + 劇情/Boss）
  data/index.ts            內容註冊 + 自動擴充章節 autoGenerateChapters
  engine/questions.ts      動態干擾項引擎、Boss 組題（弱題優先）、復仇戰組題
  engine/importer.ts       CSV/JSON 匯入與格式驗證、範本
  lib/supabase.ts          雲端同步 / 排行榜
  store/GameContext.tsx    存檔狀態（以 profileId 為 key 重掛載，確保隔離）
  screens/ components/     畫面與戰鬥特效
supabase_schema.sql
```

## 擴充 NGSL 3,000 字
設定頁 → 選模式 → 匯入單字表（CSV/JSON）。系統自動去重，每滿 30 字生成一章（第 1、2、4 關各 10 字連斬；第 3、5 關 Boss 驗收）。
