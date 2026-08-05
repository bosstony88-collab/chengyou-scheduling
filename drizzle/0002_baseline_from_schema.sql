-- 見 docs/schema-drift.md：這是 0001 之後累積的 schema 漂移，靠 drizzle-kit
-- generate 從 drizzle/schema.ts 反推出來的補齊 ALTER，不是憑空編的。
-- 對全新資料庫（0000→0001→0002 依序執行）是安全的。
-- 若目標是既有 production 資料庫，先用 drizzle-kit introspect 確認現況，
-- 這些欄位很可能已經透過人工 push 存在，直接重跑會撞 "column already exists"。
ALTER TABLE `classrooms` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `courses` ADD `enrolledCount` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `courses` ADD `minEnrollment` int;--> statement-breakpoint
ALTER TABLE `courses` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `schedules` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `teachers` ADD `rateEstimated` boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE `teachers` ADD `deletedAt` timestamp;