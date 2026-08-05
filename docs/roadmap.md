# 後續優化路線圖（本輪未做完的部分）

這次遷移+優化做了：repo 初始化、P0 安全修復（RBAC/PDF驗證/SQL injection）、CI、migration 基準重建、`server/routers.ts` 拆檔（1381行→78行主檔+13個feature檔）、衝突偵測數字來源統一（`db.countConflictPairs`）。

以下是研究時發現、但這輪刻意沒動的項目，附上沒做的理由，避免下次又重新分析一次：

## 還沒拆的大檔案

- **`server/routers/warroom.ts`**（現約1170行）：戰情室的 10 大 KPI resolver（board/drill/heatmap/dataQuality）都在一個檔案裡。建議拆成 `board.ts`／`drill.ts`／`heatmap.ts`／`dataQuality.ts`。這次沒拆是因為優先度給了 P2 新功能（打卡/鐘點費、老師自助門戶），這個檔案雖然大但目前所有測試都綁在同一個 import 路徑上，拆檔風險可控，適合下一輪單獨處理。
- **`server/routers/timetable.ts`**（現約476行）：課表管理模組，內部其實可再分成核心 CRUD、衝突偵測相關（`branchTimetable`/`checkConflictDetailed`/`integrityCheck`）、快速查詢（`queryByTeacher`/`queryByClassroom`）三塊。需要用 tRPC 的 `mergeRouters` 把三個子router合併回同一個 `timetable.*` 命名空間才不會動到前端呼叫方式——這次沒做是因為想先用測試驗證這個手法在本專案是否會影響 `_def.procedures` 的扁平化 key（有風險但可驗證，下一輪可以直接嘗試再跑測試確認）。
- **前端巨型元件**：`BranchSchedule3D.tsx`（1033行）、`ScheduleWarRoom.tsx`（1094行）都是「資料抓取+拖曳邏輯+對話框+圖表」全部塞在一個元件裡。這次沒動是因為前端重構必須實際在瀏覽器測過拖曳/衝突預檢等互動流程才能確保沒有視覺/行為回歸，而這個環境沒有可視化驗證的即時回饋（見下方測試現狀）。

## 還沒做的資料模型變更

- **`branch` 正規化**：`teachers`/`courses`/`classrooms`/`candidates`/`students` 五張表各自存一個 `varchar(64) branch`，沒有共用的 `branches` 表或外鍵。這是造成「戰情室 vs 分校統計」兩邊分校歸屬可能對不起來的根因之一。這次沒動是因為這個改動牽動幾乎每一張表，且需要拿到真實 production 資料做遷移驗證（哪些分校名稱有打錯字、大小寫不一致等），沒有 DB 存取沒辦法安全做完。
- **軟刪除模式統一**：`deletedAt`／`status='cancelled'`／`isActive`／完全沒有刪除路徑，四種模式並存。同樣需要先確認 production 現況才能安全統一。

## 前端重複邏輯還沒收斂

`Teachers.tsx`／`Courses.tsx`／`Classrooms.tsx` 三個頁面約 90% 邏輯重複（L1分校卡片→L2列表→L3詳情的三層下鑽），適合收斂成一個 `useEntityCrud(config)` + `<EntityManagerPage>`。`DAYS`／`getTimePosition`／科目色彩對照表也在多個頁面各自重複定義，該搬進 `shared/`。這些都是前端檔案內部的事，風險集中在「有沒有肉眼/瀏覽器驗證過畫面沒壞」，這次同樣因為缺乏瀏覽器即時驗證手段而沒動。

## Manus 平台去耦合（P3，部分完成——詳見 docs/decoupling.md）

- ✅ **LLM**：本來就是 OpenAI 相容協定，拿掉隱性的 Manus 網址備援後，換供應商只需要改環境變數，不用碰程式碼。
- ✅ **Cron**：`/api/scheduled/dailyDigest` 現在有共享密鑰的獨立驗證路徑（`server/_core/cronAuth.ts`），跟原本的 Manus Heartbeat 並存不衝突，附了一份 GitHub Actions workflow 範例。
- ⚠️ **Storage**：目前沒有任何功能真的在用檔案上傳，但首頁操作手冊下載連結指向 Manus storage，完全離開平台後會 404，需要手動處理（詳見 decoupling.md）。
- 🔴 **OAuth**：唯一還沒動、也不該我自己動的部分——整站認證都靠它，換掉會影響現職所有人怎麼登入。需要你先決定登入方式（自建 Email+密碼／接 Google OAuth）、部署平台、正式資料庫，這三個問過了還沒收到回覆，先維持現狀避免貿然弄壞唯一能用的驗證機制。

## 測試現狀的誠實提醒

現有 111 個測試裡，約一半是「這個 tRPC procedure 存在嗎」的殼測試，沒有驗證行為；前端完全零測試（沒有 component test，沒有 e2e）。拖曳排課這個全站互動風險最高的功能目前完全沒有任何自動化測試覆蓋。下一輪如果要動前端巨型元件，強烈建議先補上 Playwright e2e 測試再動手，否則沒有辦法確認重構後行為沒變。
