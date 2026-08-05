# RBAC 修復 — 部署前必讀

## 改了什麼

`server/_core/trpc.ts` 的 `adminProcedure` 原本只檢查「有沒有登入」，沒有檢查角色，等於任何登入者（包含 teacher、parent、預設的 user）都能執行本該限管理者的操作（刪除教師、批次改分校、寄發確認信、產生面試評分、匯出 CSV 等）。現在改成只有 `super_admin` / `hr_admin` / `scheduler_admin` 三種角色能通過 `adminProcedure`。

同時把 `students.list` / `create` / `update` / `delete` 從 `protectedProcedure` 收緊為 `adminProcedure`（原本任何登入者都能看到/修改完整學生名冊，沒有 per-parent 的資料隔離）。

## ⚠️ 部署前必須做的事：確認現職人員角色

`users.role` 欄位預設值是 `"user"`。在這次修復之前，因為 RBAC 沒在檢查，**現職的分校主任、人資等實際在用管理功能的帳號，很可能目前資料庫裡的 role 還是預設的 `"user"`**——只有專案 owner（`ENV.ownerOpenId` 對應的帳號）會在登入時被 `server/db.ts` 的 `upsertUser` 自動設成 `super_admin`，其他人不會自動變更。

**部署這個修復之前，先查一次目前所有帳號的角色**：

```sql
SELECT id, name, email, role FROM users ORDER BY role, name;
```

**把實際在用管理功能的帳號手動升級**，例如：

```sql
-- 人資
UPDATE users SET role = 'hr_admin' WHERE email = '人資的email';

-- 分校主任 / 排課負責人
UPDATE users SET role = 'scheduler_admin' WHERE email = '主任的email';
```

角色對應建議：

| 角色 | 對象 | 可用範圍 |
|---|---|---|
| `super_admin` | 系統管理者/老板 | 全部功能（含稽核日誌） |
| `hr_admin` | 人資 | 教師/招聘/評鑑相關管理功能 |
| `scheduler_admin` | 分校主任/排課負責人 | 排課/課表/教室管理功能 |
| `teacher` | 老師本人帳號 | 未來的老師自助門戶（合約/證照/評鑑/打卡） |
| `parent` | 家長帳號 | 家長入口（目前封存） |
| `user` | 預設值，未分類 | 僅登入，無管理權限 |

**如果部署前沒先做這一步**：所有現職使用管理功能但 role 還是 `"user"` 的帳號，會在這個修復上線的瞬間被鎖出後台（收到 `FORBIDDEN` 錯誤），必須請 owner 手動改資料庫才能恢復。這不是這次修復本身的 bug，是這個系統一直以來就沒有真正落地角色管理的既有債留到現在才要還。
