# 老師自助門戶模組

三個子功能，資料表與路由都各自獨立（`teacherContracts`/`teacherCertificates`/`teacherEvaluations`，`server/routers/teacherPortal.ts`），前端在 `/teacher-portal`（老師自己看）。

## 合約電子簽署

**這是內部留存等級的簽署**（老師登入後輸入全名確認「已閱讀並同意」，系統記錄伺服器端時間戳＋IP＋UserAgent＋帳號 ID），不是具對外強法律效力的電子簽章。如果未來需要簽署對外具強法律效力的正式合約，建議另外接第三方電子簽章服務（例如需要驗證身分、防止事後否認的場景），這次範圍內先用這個輕量版本滿足內部人資留存需求。

## 證照到期提醒

**故意不存「是否到期」這個狀態欄位**——只存 `expiryDate`，到期/即將到期/已過期一律用 `computeCertExpiryState()` 現算（`server/routers/teacherPortal.ts`）。這是刻意的設計決定：這個系統其他舊模組（Dashboard、DataQuality）已經因為存快取狀態、資料沒即時更新而出過「假0值/誤導性數字」的問題（見 `docs/roadmap.md` 的測試現狀提醒與原始研究報告），這裡不重蹈覆轍。`verificationStatus` 欄位只代表人資是否已經核實過這張證照是真的，跟到期與否是兩件事，不要混在一起。

## 教學評鑑

雙向留痕：評鑑人（分校主任/人資）打分＋寫評語，老師可以在自己的門戶回覆。跟既有的 `interviewScores`（面試評分）共用同一套 `rubricScores` json 結構，沒有另外發明新格式。

## 還沒做的部分

- 沒有建立「新增合約/證照/評鑑」的獨立管理介面給人資用——目前 `teacherPortal.contracts.create`／`certificates.create`／`evaluations.create` 這些 `adminProcedure` 都已經寫好且有 RBAC 保護，但前端只做了老師自己看的頁面，人資端要新增資料目前只能透過 API 直接呼叫（或之後在 Teachers.tsx 的 L3 詳情面板加分頁整合，那邊已經有既有的「詳情+編輯」互動模式可以延用）。
- 證照到期預警（`teacherPortal.certificates.expiringSoon`）目前只是一個可查詢的 API，沒有接上既有的 `alerts`/`notifyOwner` 通知管道做成真正的主動推播——如果要做到「證照快過期主動通知」，可以把這個查詢掛進現有的每日摘要 cron（`server/scheduledHandlers.ts`）。
