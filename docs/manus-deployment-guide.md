# 交給 Manus 部署 — 操作說明

這份文件是寫給**在 Manus 上處理這個專案的 Manus agent** 看的（把這份文件內容貼給 Manus，或直接把整包 zip 上傳給 Manus 並附上這份說明）。

## 這包是什麼

這是 Orion-HR 排課系統的更新版本，內容是在原本的 Manus 專案基礎上做的一輪研究分析＋優化：修安全漏洞、拆分過大的程式檔案、新增「老師打卡＋鐘點費自動結算」與「老師自助門戶」兩個全新模組。**沒有動 OAuth／Storage／Manus SDK 這些平台整合，繼續留在 Manus 上部署不需要換登入機制或檔案儲存。**

## ⚠️ 部署前，Manus agent 請先做這件事

**這個 zip 裡沒有你現有專案的即時資料庫連線**，所以你必須自己先確認現況，不要盲目套用下面的步驟：

1. 先確認這個 zip 是要**取代現有的 Orion-HR 專案**（有 6+ 分校、146 位教師、400+ 筆排課的真實資料），還是部署到**全新的空專案**。
2. 如果是取代現有專案：**先備份現有資料庫**，然後執行 `drizzle-kit introspect`（或直接查 `SHOW TABLES` / `DESCRIBE`）確認現有 schema 現況，跟這包裡 `drizzle/schema.ts` 比對。**不要盲目執行 `drizzle/0000` 跟 `drizzle/0001` 這兩個舊 migration**——它們是很久以前的舊基準，現有資料庫大概早就超過這兩個檔案描述的狀態了（詳見 `docs/schema-drift.md`）。只有 `drizzle/0003_teacher_payroll_portal_tables.sql` 是這次新增的表，這個可以安全執行（純新增表格＋幫 `classrooms` 加兩個選填欄位，不會動到現有資料）。
3. 如果是全新空專案：`0000 → 0001 → 0002 → 0003` 依序執行 `drizzle-kit migrate` 即可。

## ⚠️ 部署後，第一件事：確認角色權限，否則現職人員會被鎖出後台

這次修復了一個嚴重的權限漏洞（原本任何登入者都能執行管理功能，現在改成真的檢查角色）。**如果現職的分校主任、人資帳號目前 `role` 欄位還是預設值 `"user"`，這次更新上線後他們會直接被擋在管理功能外面。**

部署完成後**立刻**執行：
```sql
SELECT id, name, email, role FROM users ORDER BY role, name;
```
把實際在用管理功能的帳號手動升級（`hr_admin`／`scheduler_admin`／`super_admin`）。完整說明跟角色對應建議在 `docs/rbac-migration.md`。

## 標準部署流程（確認完上面兩點之後）

1. 解壓縮這個 zip，取代（或建立）Manus 專案的程式碼。
2. `pnpm install`
3. 依上面「部署前」的判斷執行對應的 migration。
4. `pnpm check`（確認 TypeScript 零錯誤）
5. `pnpm test`（確認 137 個測試全過）
6. `pnpm build`
7. 部署上線。
8. 立刻執行上面「部署後」的角色權限確認。
9. 確認每日摘要 Heartbeat cron 還在（這次沒有動 Manus Heartbeat 那條路徑，應該原本設定的還在），如果沒有可參考 `references/periodic-updates.md` 重建。

## 這次新增的功能，上線後需要人資額外設定才會生效

- **教室地理座標**：`classrooms.latitude`/`longitude` 目前全部是空的。要讓打卡的地理圍籬防弊機制生效，需要人資或分校主任手動把各分校教室的實際座標填進去（沒填的教室不會強制檢查地點，只是防弊功能不會啟動，不影響打卡本身）。
- **老師費率**：`teacherRates` 目前是空表，需要先幫每位老師建立至少一筆預設費率（`courseId` 留空＝適用該老師所有課程），「鐘點費結算」才能算出金額。
- **老師帳號綁定**：打卡跟自助門戶都是靠 `teachers.userId` 對應到登入帳號的 `users.id`，需要確認每位老師的帳號都已經綁定（`teachers` 表的 `userId` 欄位不能是空的）。

## 更多細節

- `docs/roadmap.md` — 這次做了什麼、刻意沒做什麼、為什麼
- `docs/payroll-module.md` / `docs/teacher-portal-module.md` — 兩個新模組的設計細節
- `docs/decoupling.md` — LLM/Cron/Storage/OAuth 各自現況（這次繼續留在 Manus 上部署的話，這份文件大部分項目都不用管，Manus 原生的 OAuth/Storage/LLM/Heartbeat 繼續正常運作）
