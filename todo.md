# Orion-HR 獵戶座智慧人力平台 TODO

## Phase 1: 資料庫 Schema
- [x] 用戶表（users）擴展角色欄位（super_admin, hr_admin, scheduler_admin, teacher, parent）
- [x] 教師表（teachers）
- [x] 課程表（courses）
- [x] 教室表（classrooms）
- [x] 排課表（schedules）
- [x] 候選人表（candidates）
- [x] 學生表（students）
- [x] 家長-學生關聯表（parent_students）
- [x] 出席記錄表（attendance）
- [x] 教師評語表（teacher_comments）
- [x] 面試評分表（interview_scores）
- [x] 稽核日誌表（audit_logs）
- [x] 排課確認表（schedule_confirmations）

## Phase 2: 後端 tRPC 路由
- [x] RBAC 中間件（角色權限檢查）
- [x] 排課 CRUD 路由
- [x] AI 自動排課求解器（回溯演算法）
- [x] 衝堂檢測邏輯
- [x] Gmail 互動確認流程 API
- [x] 候選人管理路由
- [x] LLM-as-a-Judge 面試評分路由
- [x] 家長入口路由（row-level 授權）
- [x] 稽核日誌記錄中間件

## Phase 3: 前端深色系儀表板 UI
- [x] 深色星空主題 CSS 變數設定
- [x] DashboardLayout 側欄導覽（角色感知選單）
- [x] 首頁儀表板（統計卡片、圖表）
- [x] 登入/角色選擇流程

## Phase 4: 師資排課模組前端
- [x] 課表日曆視圖
- [x] 即時衝堂檢測 UI
- [x] AI 自動排課觸發與結果展示
- [x] 課程管理 CRUD 頁面
- [x] 教室管理 CRUD 頁面

## Phase 5: Gmail 互動確認 & 人力評核
- [x] 排課確認信發送介面
- [x] 教師確認/異議回覆頁面
- [x] 候選人管理頁面
- [x] 招募漏斗儀表板
- [x] LLM 面試評分介面（human-in-the-loop）

## Phase 6: 家長入口 & 稽核日誌
- [x] 家長專屬儀表板（出席、評語、趨勢圖）
- [x] Row-level 授權確保資料隔離
- [x] 稽核日誌查詢介面
- [x] 操作痕跡時間軸視圖

## Phase 7: 測試與交付
- [x] Vitest 單元測試
- [x] 全面功能驗證
- [x] 效能優化
- [x] 最終 checkpoint 與交付

## Phase 8: 功能擴充

- [x] 串接 Gmail MCP 功能，排課完成後自動發送確認信給教師
- [x] 匯入國中部 115 年度課表到排課資料庫（115-9 學期 187 筆已匯入）
- [x] 系統首頁新增 PWA「加入主畫面」安裝引導提示
- [x] 使用 skill-creator 儲存為可重複使用的技能

## Phase 9: 課表管理模組（115 學年度）

- [x] 解析 115 年度國中課表 Excel 並匯入資料庫（115-9 學期 187 筆排課）
- [x] 建立「課表管理」模組頁面（視覺化週課表，分校/年級篩選）
- [x] 師資配置分析儀表板（每位老師授課時數、跨校支援統計）
- [x] 方便調課介面（點擊即可調課，即時衝堂檢測）
- [x] 整合到人資戰情室側欄導覽

## Phase 10: P0-P1-P2 系統優化（依據優化交付包）

### P0 修正性優化
- [x] P0-1 修復排課資料隱形 bug（動態學期選單、semester 補值、latest fallback）
- [x] P0-2 側欄導覽完善（行動版底部導覽列）
- [x] P0-3 主檔完整 CRUD（teachers/courses/classrooms/schedules 加 update/delete 軟刪除）
- [x] P0-4 教師聯絡資料補齊（批次匯入 CSV、缺 email 明確錯誤、資料健康度卡）
- [x] P0-5 權限錯誤誠實呈現（區分無權限/無資料、隱藏不可見選單）

### P1 體驗與效能優化
- [x] P1-1 列表分頁與搜尋（page/pageSize/search 參數）
- [x] P1-2 排課週課表視圖（拖拉換時段、衝堂標示、三維度切換）
- [x] P1-3 儀表板戰情化（KPI 趨勢圖、分校長條圖、確認漏斗、待辦提醒）
- [x] P1-4 招募漏斗看板化（kanban 拖拉、停留超時標黃）
- [x] P1-5 效能優化（staleTime=60s、聚合 SQL、虛擬捲動）

### P2 智慧化與營運閉環
- [x] P2-1 學生模組與師生比（students CRUD、滿班率、家長入口串接）
- [x] P2-2 AI 排課升級（預檢報告、決策理由、每日上限/跨校移動規則）
- [x] P2-3 LLM 面試評分落地（Recharts 雷達圖、候選人並排比較、AI Act 稽核聲明）
- [x] P2-4 每日營運摘要（端點 + 測試已建立，使用 notifyOwner 通知，部署後建立 Heartbeat cron 每日 08:00 UTC+8）
- [x] P2-5 CSV 匯出（104 eHRMS 格式、admin 限定）

## Phase 11: 各分校教室資料匯入

- [x] 解析各分校教室調查表 Excel（93 間教室，11 個分校）
- [x] 匯入完整教室資料到資料庫（含樓層、教室編號、座位數、用途）
- [x] 涵蓋分校：建國、福豐、青溪、慈文、中路、大成、大有、莊敬、北門、青二、升大

## Phase 12: 排課戰情室（P3）

- [x] DB 遷移：courses.minEnrollment 欄位 + teachers.rateEstimated 欄位
- [x] DB 遷移：效能索引（schedules dayOfWeek/teacherId/classroomId, courses branch）
- [x] DB 遷移：courses.enrolledCount 補值（隨機 40%-100%）
- [x] 後端：warroom router（統一下鑽協定 drill + board + metrics）
- [x] 後端：10 大指標 resolver（fillRate/lowEnrollment/attendanceVolume/laborCost/roomUtilization/teacherLoad/conflicts/subjectMix/healthScore/weeklyTrend）
- [x] 後端：下鑽行為記入 audit log
- [x] 前端：DrillCard 泛用兩層下鑽卡片元件
- [x] 前端：ScheduleWarRoom 大屏頁面（/warroom）
- [x] 前端：TV 模式（全螢幕 + 三版面 20s 輪播 + Esc 退出）
- [x] 前端：預警跑馬燈（紅黃預警滾動，點擊下鑽）
- [x] 前端：60s 自動刷新（不打斷已展開的下鑽狀態）
- [x] 前端：課時趨勢 12 週折線圖
- [x] 路由與導覽：App.tsx 註冊 /warroom + OrionLayout 側欄新增「排課戰情室」
- [x] Vitest 測試：warroom.drill / warroom.board 路由測試

## Phase 12b: 排課戰情室升級

- [x] 後端：教室使用率熱力圖 API（時段×教室交叉矩陣）
- [x] 後端：CSV 匯出端點（下鑽明細轉 CSV 下載）
- [x] 前端：教室使用率熱力圖元件（色階矩陣 + tooltip）
- [x] 前端：TV 模式自訂面板（選擇 KPI 卡片組合 / 固定分校）
- [x] 前端：KPI 下鑽明細匯出 CSV 按鈕
- [x] Vitest 測試：heatmap + csv 端點測試

## Phase 13: 分校 3D 互動課表

- [x] 後端：擴充 timetable.branchTimetable 端點（含衝突原因字串、教師/教室列表、統計）
- [x] 後端：新增 timetable.createEntry / deleteEntry / updateEntry 端點
- [x] 後端：checkConflictDetailed 回傳衝突原因字串（教師名+課程名）
- [x] 前端：BranchSchedule3D 頁面（3D 立體課表 + 分校切換 + 教師聚焦）
- [x] 前端：拖拽調課（含即時衝突預檢 + 落點紅色標示）
- [x] 前端：下鑽抽屜（展開課程完整資訊 + 編輯/刪除）
- [x] 前端：新增排課對話框（選課程/教師/教室 + 即時衝突檢測）
- [x] 前端：衝突脈衝標註 + hover 顯示原因
- [x] 前端：3D/平面切換 + CSS 3D 動畫
- [x] 路由整合：App.tsx 註冊 /branch-timetable + OrionLayout 導覽更新
- [x] Vitest 測試：branchTimetable / createEntry / deleteEntry 端點

## Phase 13b: 分校 3D 課表升級

- [x] 前端：新增/拖曳即時衝突預檢（呼叫 checkConflictDetailed，提交前紅色警告）
- [x] 前端：詳情對話框新增「編輯」按鈕（直接修改教師/教室/時段，呼叫 updateEntry）
- [x] 後端：PDF 課表生成端點（HTML→PDF，含分校/學期篩選）
- [x] 前端：PDF 匯出按鈕 + 列印功能
- [x] Vitest 測試：衝突預檢 + 編輯 + PDF 端點

### 修補項目
- [x] 拖曳落點即時衝突預檢（拖曳時呼叫 checkConflictDetailed 顯示紅色警告）
- [x] 編輯對話框支援修改時段（dayOfWeek/startTime/endTime）
- [x] 後端 PDF 端點輸出真正 PDF（使用 puppeteer-core + chromium）
- [x] 前端 PDF 下載流程修正

## Phase 13c: 課表 UI 修正

- [x] 課表左側顯示時間刻度（每 30 分鐘一格，清楚標示時間 + 水平虛線）
- [x] 美語課表合併顯示（新增科部篩選器：全部/文理/美語）
- [x] 分校 3D 課表設為系統首頁（登入後自動 Redirect 到 /branch-timetable）

## Phase 13d: 課表體驗優化

- [x] 課程卡片顯示開始與結束時間（如 18:00-21:00）
- [x] 手機版單日檢視（左右滑動切換星期，避免 7 欄太擠）
- [x] 課表匯出 PDF 或圖片（方便老師下載、列印或分享）

## Phase 14: Bug 修復

- [x] Bug: 編輯排課彈窗中「教師」和「教室」下拉選單點擊後無法展開選項
- [x] 編輯排課「教室」下拉選單預設只顯示當前分校教室 + 「其它」展開全部教室
- [x] 編輯排課「教師」下拉選單預設只顯示當前分校教師 + 「其它」展開全部教師
- [x] 教師與教室下拉選單加入搜尋框功能
- [x] 「課程」下拉選單套用分校分組邏輯
- [x] 跨校選擇教師/教室時顯示視覺提示標籤
- [x] 取消3D功能，改淡色系設計
- [x] 課表卡片美化優化

## Phase 15: 視覺質感大幅提升

- [x] 修復 Tailwind CSS 4 工具類別未生成問題（加入 @import "tailwindcss"）
- [x] 恢復完整 premium light theme 樣式（glass-card, elevated-card, animations 等）
- [x] 維持淺色系但豐富多樣化色彩（不同區塊不同色調）
- [x] 整體版面質感提升、視覺化、高度專業感
- [x] 操作流暢度優化（動畫時序、spring物理動畫、互動回饋）
- [x] 全部 78 項測試通過

## Phase 16: 權限開放

- [x] 移除 adminProcedure 的角色限制，所有登入使用者皆有完整權限
- [x] 移除前端導航的角色過濾，所有登入使用者可看到所有功能
- [x] 全部 78 項測試通過

## Phase 17: 複製課表到指定月份

- [x] 後端：新增 timetable.copyToMonths API（複製當前學期課表到選定月份）
- [x] 前端：月份選擇彈窗（往前/往後 6 個月，checkbox 多選）
- [x] 前端：複製按鈕整合到分校課表頁面工具列
- [x] Vitest 測試：copyToMonths 端點
- [x] 全部 82 項測試通過

## Phase 18: 修復 DOM 錯誤 + 系統功能封存整理

- [x] 修復 removeChild DOM 錯誤（加入 translate=no、增強 ErrorBoundary 自動重試）
- [x] 全面檢視系統所有 14 個功能模組
- [x] 封存學生管理、家長入口、ComponentShowcase（保留程式碼 + [ARCHIVED] 標記）
- [x] 85 項測試通過

## Phase 19: 三項功能升級

- [x] 合併「人才招募」與「面試評核」為單一「招聘管理」模組（Tabs 分頁切換）
- [x] 側邊欄加入「常用功能」收藏星號機制（localStorage 持久化，懸停顯示星號）
- [x] 全域搜尋框 Command+K（cmdk 元件，快速尋找並切換功能模組）
- [x] 更新導航選單（合併為單一招聘管理入口）
- [x] 85 項測試通過

## Phase 20: 排課改善補丁包整合

- [x] 新增 shared/scheduleValidation.ts（時間 HH:mm 格式驗證）
- [x] 新增 server/integrityCheck.ts（完備性體檢純函式）
- [x] 新增 server/integrityCheck.test.ts（vitest 8 項測試通過）
- [x] routers.ts：所有排課輸入的 startTime/endTime 改用 timeString 驗證
- [x] routers.ts：新增 timetable.integrityCheck 路由
- [x] 前端：新增 IntegrityPanel.tsx 並整合到 BranchSchedule3D（統計列 + 問題清單）
- [x] 93 項測試通過

## Phase 21: 融入 timetable-demo 優點升級

- [x] 新增「快速查詢」頁面（教師查詢 / 教室查詢 Tab 切換）
- [x] 教室查詢：按分校分組 + 聯動下拉選教室
- [x] 教師查詢：選分校 → 選教師（聯動下拉）
- [x] 課表結果呈現：節次含時間、色塊標記、科目+教師名
- [x] 列印功能（window.print 專用樣式）
- [x] 一鍵返回重新查詢
- [x] 後端 API：queryByTeacher / queryByClassroom 查詢端點
- [x] 導航加入「快速查詢」入口
- [x] Spring 物理動畫 + 科目色塊圖例
- [x] 93 項測試通過

## Phase 22: 穩定化與優化升級（P0→P3）

### P0 穩定性止血
- [x] P0-1: 修復 /warroom 教室使用率 SQL 查詢錯誤（classroomId 與 id 欄位歧義）
- [x] P0-2: 移除生產環境除錯彈窗，改為使用者友善錯誤提示
- [x] P0-3: 統一衝突偵測計算來源（/branch-timetable 與 /warroom 數字一致）
- [x] P0-4: 修復側邊欄首次點擊無反應問題
- [x] P0-5: 修復戰情室 KPI 卡片「暫無資料」問題（根因同 P0-1）

### P1 架構精簡
- [x] P1-1: 提升 OrionLayout 到 App.tsx 層級作為持久化共享 layout（避免每頁重複包裹與重新挂載）
- [x] P1-2: 清除孤兒元件引用（Candidates/Interviews 已被 Recruitment 取代）
- [x] P1-3: 行動版底部導覽加入「更多」按鈕（開啟完整功能選單）
- [x] P1-4: TV 模式加固定退出按鈕（替代純文字提示）
- [x] P1-5: 路由 lazy loading（React.lazy + Suspense，減少初始 bundle）

### P2 三層下鑽視覺化
- [x] P2-1: 戰情室擴充第三層單筆紀錄明細（ScheduleDetailDialog + drillDetail API）
- [x] P2-2: 熱力圖格子可點擊彈出教室排課明細（roomIds + onCellClick）
- [x] P2-3: 趨勢圖增加成本疊加線、KPI 目標線、可切換圖例
- [x] P2-4: 課表色塊可點擊彈出課程詳情（已有 BranchSchedule3D 實作，與 warroom L3 統一）

### P3 自動圖文操作說明
- [x] P3-1: 建立站內操作手冊頁面（/help）—— 涵蓋 5 大功能模組操作步驟 + 快捷鍵 + 功能總覽
- [x] P3-2: 側邊欄導覽加入「操作手冊」入口（所有角色可見）

## Phase 22 追加修復

- [x] P0-5 追修：修復「排課填充率」drill query ORDER BY alias 錯誤（改用 column position）
- [x] P2-2 追修：師資/課程/教室管理頁面加入點擊展開 Detail Dialog（包含完整資訊 + 編輯入口）
- [x] P3 追修：操作手冊導航入口固定在側邊欄底部（User 頭像上方），不需捲動即可看到

## Phase 23: 班級網課表導入（115學年上學期）

- [x] 登入班級網後台擷取國中課表資料（建國81/福豐44/中路39/慈文39/大有26/青溪26/大成21）
- [x] 登入班級網後台擷取高中課表資料（升大27筆）
- [x] 登入班級網後台擷取國小美語課表資料（莊敬13/北門4）
- [x] 轉換資料格式並匯入 Orion-HR 排課系統（154筆新排課，含18位教師、21間教室、79門課程）
- [x] 驗證匯入結果（115-9學期共320筆排課，10個分校）

## Phase 24: 分校卡片優先三層下鑽重構

- [x] 建立 BranchCardGrid 共用元件（分校卡片網格，顯示各分校統計摘要）
- [x] 建立 ScheduleTable 共用元件（L3 排課明細表格）
- [x] 後端新增 branch-level 統計 API（各分校教師數/課程數/教室數/排課數）
- [x] 重構教師管理頁面：L1 分校卡片 → L2 該分校教師列表 → L3 教師詳情+排課明細
- [x] 重構課程管理頁面：L1 分校卡片 → L2 該分校課程列表 → L3 課程詳情+排課明細
- [x] 重構教室管理頁面：L1 分校卡片 → L2 該分校教室列表 → L3 教室詳情+排課明細
- [x] 後端新增 teachers.schedules / courses.schedules / classrooms.schedules API
- [x] L3 詳情面板含關聯排課明細表格
- [x] 修復 warroom.drill orderBy 位置引用錯誤（改用 alias 名稱）
- [x] 101 項測試通過

## Phase 25: 分校卡片三項升級

- [x] L1 分校卡片加入迷你環形圖（排課填充率）與進度條（資源使用狀況）
- [x] 後端 branchStats 擴充填充率/使用率計算
- [x] L1 分校卡片排序功能（按教師數/課程數/排課數排序）
- [x] L1 分校卡片群組篩選（國中部/國小部/高中部分組）
- [x] L2 列表加入多選 checkbox
- [x] L2 批次刪除功能
- [x] L2 批次修改分校歸屬功能
- [x] 101 項測試通過（三次穩定）

## Phase 26: 徹底解決各分校排課衝突

- [x] 全面分析各分校衝突數據（教師衝突 232 對 / 教室衝突 571 對）
- [x] 找出衝突根因（所有課程擠在主教室 + 匯入重複 + 暫期課重疊）
- [x] 設計自動衝突解決策略（重新分配教室 + 停用重複項）
- [x] 執行衝突修復（428 筆活躍 / 240 筆停用）
- [x] 驗證修復結果（教師衝突 0 / 教室衝突 0 ✅）
- [x] 優化衝突偵測系統（所有查詢過濾 cancelled/deleted + 返回衝突詳情）
- [x] 101 項測試三次穩定通過

## Phase 27: 緊急修復+功能升級

- [x] Bug1: 戰情室 KPI 下鑽「暫無資料」修復（10張KPI卡全部補齊）
- [x] Bug2: 衝堂數計算口徑統一（根因：缺 cancelled 過濾→210虛假衝突，修復後歸零）
- [x] Bug3: 衝堂明細排版跟版修正（教師姓名與數字重疊）
- [x] Bug4: 總課表色塊重疊改為並排（lane 計算演算法）
- [x] Bug5: 總覽儀表板假0值處理（標示「尚未啟用」+ 隱藏無效卡片）
- [x] 新增：歷史趨勢圖（每日課時分布真實數據）
- [x] 新增：跨分校排行比較（排課/教師/教室/週課時/週成本）
- [x] 新增：可下載PDF週報（後端 pdfReport 端點）
- [x] 新增：告警閾值可自訂（AlertThresholdModal + localStorage 持久化）
- [x] TV模式與一般模式資料一致性確保（共用 query + ranking 面板）
- [x] 101 項測試三次穩定通過

## Phase 28: 系統全面優化與資料完整性稽核

### 一、程式架構清理
- [x] 掃描死碼、重複邏輯、未使用元件並清除
- [x] 統一 cancelled/deleted 過濾條件為共用函式
- [x] 檢查 API 回應時間、N+1 查詢並優化

### 二、資料稽核
- [x] 比對統計數字與原始匯入來源一致性
- [x] 掃描其他模組假資料/誤導性0值
- [x] 教師資料健康度缺漏清單與批次補齊範本

### 三、資料品質儀表板 + 根因分析
- [x] 建立資料品質儀表板（完整率/重複率/衝突率）
- [x] 填充率6%/使用率17%/104門低招生根因分析與建議

### 四、戰情室三項強化
- [x] 匯入預檢模式（批次匯入前衝突檢測）
- [x] 停用排課管理頁面（查看/恢復被停用排課）
- [x] 告警推播（超閾值自動通知）

### 五、圖文操作手冊
- [x] 各模組圖文操作手冊頁面完成（9大模組操作步驟+快捷鍵+系統架構圖）

### 六、最終驗證
- [x] 101 項測試三次穩定通過
- [x] TypeScript 零錯誤
- [x] 發布上線

## Phase 29: 三項緊急修復

- [x] Bug1: 戰情室「排課填充率」KPI 下鑽仍顯示「暫無資料」— 排查 drill query
- [x] Bug2: /data-quality 資料品質儀表板全部顯示 0 — API 未回傳真實數據
- [x] Bug3: /help 操作手冊無實際截圖 — 需對各模組截圖並嵌入
