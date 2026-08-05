# Migration 基準重建說明

## 問題

原始專案的 `drizzle/migrations` 只有兩個檔案（`0000_abnormal_rockslide.sql`、`0001_overrated_norrin_radd.sql`），兩者的 timestamp 只差 3 分鐘，明顯是同一次 session 產生的。但 `todo.md` 記錄了後續 29 個開發階段的資料表變更（`deletedAt` 軟刪除欄位、`enrolledCount`/`minEnrollment`、`rateEstimated` 等），這些變更全部**沒有對應的 migration 檔案**——代表當時是直接對資料庫做 `drizzle-kit push` 或手動 ALTER，從來沒有 `generate` 過。

`0001` 的 schema snapshot 跟目前的 `drizzle/schema.ts`已經對不起來（比對細節見研究報告，例如 `users.role` 當時只有兩個值，現在有六個）。

## 這次做了什麼

用 `drizzle-kit generate` 對現在的 `drizzle/schema.ts` 重新產生一份 migration（`0002_baseline_from_schema.sql`），內容是把資料庫從「0001 的狀態」補到「現在 schema.ts 描述的狀態」所需要的 ALTER 語句。這不是憑空寫的，是工具直接比對 schema 定義算出來的。

## 使用時機——這點很重要

- **全新資料庫**（例如新環境、測試環境、CI）：依序跑 `0000 → 0001 → 0002`，會得到跟現在 `schema.ts` 完全一致的結構。安全。
- **現職 production 資料庫**：**不要直接跑 `0002`**。production 資料庫很可能早就透過當年的人工 push 已經有這些欄位了，直接重跑 `ALTER TABLE ADD COLUMN` 會因為欄位已存在而報錯。正確做法：先對 production 執行 `drizzle-kit introspect` 看真實現況，跟 `0002` 逐條比對後，只把 production 真的缺的部分手動處理，並且從那個時間點開始，往後所有 schema 變更**都必須**經過 `drizzle-kit generate` 產生 migration 檔案，不要再直接 push /手動 ALTER，否則同樣的漂移會再發生一次。
