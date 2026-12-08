# 專案說明（給 Claude Code）

Orion-HR 獵戶座智慧人力平台：程優的排課系統。功能有排課與衝突偵測、排課戰情室、老師打卡與鐘點費結算、老師自助門戶、寄給老師的排課確認、家長端、招募。全程繁體中文。

## 技術與指令

React 19＋Tailwind 4（`client/`）、Express＋tRPC 11（`server/`）、Drizzle＋MySQL（`drizzle/`）。套件管理用 pnpm，Node 22。

| 指令 | 用途 |
|---|---|
| `pnpm install --frozen-lockfile` | 安裝 |
| `pnpm dev` | 本機啟動 |
| `pnpm check` | 型別檢查 |
| `pnpm test` | 單元測試（Vitest，測試檔在 `server/*.test.ts`） |
| `pnpm build` | 建置 |
| `pnpm db:push` | 產生並執行資料庫 migration。**不要對正式資料庫執行**，先讀 `docs/schema-drift.md` |

送出變更前依序跑 `pnpm check`、`pnpm test`、`pnpm build`。這三步就是 CI（`.github/workflows/ci.yml`）檢查的內容。

## 檔案位置

- `server/routers.ts`：tRPC 主檔，各功能在 `server/routers/`（`schedules`、`warroom`、`payroll`、`teacherPortal` 等）。
- `server/db.ts`：資料庫查詢函式。
- `server/_core/`：框架層（OAuth、tRPC 權限、LLM）。非必要不改。
- `drizzle/schema.ts`：資料表定義。
- `client/src/pages/`：各功能頁面；路由在 `client/src/App.tsx`。
- `shared/`：前後端共用的型別與排課驗證。

## 動手前先讀

| 要做的事 | 先讀 |
|---|---|
| 任何重構或接續上一輪的工作 | `docs/roadmap.md`（寫了哪些刻意沒做、為什麼） |
| 動資料表或 migration | `docs/schema-drift.md` |
| 動權限或 `adminProcedure` | `docs/rbac-migration.md` |
| 鐘點費、打卡 | `docs/payroll-module.md` |
| 合約簽署、證照、評鑑 | `docs/teacher-portal-module.md` |
| LLM、排程、儲存、登入的平台相依 | `docs/decoupling.md` |
| 排程或定期工作 | `references/periodic-updates.md`（不用 `setInterval`、`node-cron` 這類程序內計時器） |
| 交給 Manus 部署 | `docs/manus-deployment-guide.md` |

`README.md` 是 Manus 網站範本的通用說明，不是這個專案的說明。

## 規則

1. 這個 Repo 在 GitHub 上是公開的。不提交 `.env`、金鑰、學生與老師的個資、正式資料庫的匯出檔。
2. 環境變數（`DATABASE_URL`、`JWT_SECRET`、`CRON_SECRET` 等）只放 `.env`，不寫進程式碼或文件。
3. 不直接推到 `main`。開分支、發 PR，等 CI 通過。
4. 新增或修改 tRPC procedure 時，在 `server/` 補對應的測試。
5. 限管理者的操作用 `adminProcedure`，不用 `protectedProcedure`。
