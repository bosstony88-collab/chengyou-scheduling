/**
 * HelpGuide — 圖文操作手冊（站內說明頁）
 * 涵蓋所有核心功能的操作步驟、快捷鍵說明、系統架構圖
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BookOpen, Calendar, Users, Building2, Monitor,
  Search, Keyboard, ArrowRight, CheckCircle,
  AlertTriangle, Download, Grid3X3, TrendingUp,
  Shield, Database, Bell, FileSpreadsheet, BarChart3,
  Layers, Zap, Brain, ArchiveRestore, ClipboardCheck
} from "lucide-react";

interface GuideSection {
  id: string;
  title: string;
  icon: React.ReactNode;
  color: string;
  steps: { title: string; description: string; tip?: string }[];
}

const guides: GuideSection[] = [
  {
    id: "timetable",
    title: "分校課表管理",
    icon: <Calendar className="w-5 h-5" />,
    color: "from-blue-500 to-indigo-500",
    steps: [
      { title: "選擇分校與學期", description: "使用頁面頂部的下拉選單切換分校和學期。系統會自動載入對應的課表資料。", tip: "可使用「科部」篩選器切換文理/美語課表" },
      { title: "檢視課表", description: "課表以週曆格式呈現，每個色塊代表一堂課。色塊顯示課程名稱、教師和時間。紅色脈衝標記表示有衝堂。" },
      { title: "點擊查看詳情", description: "點擊任何課程色塊，彈出詳情對話框，顯示完整課程資訊、教師、教室、容量等。" },
      { title: "編輯排課", description: "在詳情對話框中點擊「編輯」按鈕，可修改教師、教室或時段。系統會即時檢測衝突。", tip: "跨校選擇教師/教室時會顯示視覺提示標籤" },
      { title: "新增排課", description: "點擊工具列的「+ 新增」按鈕，選擇課程、教師、教室和時段，系統自動進行衝突預檢。" },
      { title: "複製課表", description: "點擊「複製到月份」按鈕，選擇目標月份（可多選），一鍵複製當前課表。" },
      { title: "匯出 PDF", description: "點擊「PDF」按鈕匯出當前課表為 PDF 檔案，方便列印或分享。" },
    ],
  },
  {
    id: "warroom",
    title: "排課戰情室",
    icon: <Monitor className="w-5 h-5" />,
    color: "from-cyan-500 to-blue-500",
    steps: [
      { title: "進入戰情室", description: "從側邊欄點擊「排課戰情室」進入。頁面顯示 10 大 KPI 指標卡片。" },
      { title: "L1 — KPI 卡片", description: "每張卡片顯示一個關鍵指標（如衝堂數、教室使用率、教師負荷等）。顏色代表嚴重度：綠色正常、黃色警告、紅色危急。" },
      { title: "L2 — 下鑽明細", description: "點擊任何 KPI 卡片展開 L2 明細表格，顯示該指標的詳細項目列表。", tip: "展開後可點擊「匯出 CSV」下載明細" },
      { title: "L3 — 單筆詳情", description: "在 L2 明細中，點擊任何一行的操作按鈕，彈出 L3 詳情彈窗，顯示該實體的完整排課明細。" },
      { title: "熱力圖互動", description: "教室使用率熱力圖中，點擊任何有課的格子，可查看該教室的完整排課明細。" },
      { title: "趨勢圖", description: "12 週課時趨勢圖顯示課時（青色線）和成本（紫色線）。黃色虛線為目標線。可點擊圖例切換成本顯示。" },
      { title: "TV 模式", description: "點擊「TV 模式」按鈕進入全螢幕大屏展示。支援自訂面板輪播和固定分校。按 Esc 或點擊退出按鈕返回。", tip: "點擊齒輪圖示可自訂 TV 面板組合和輪播間隔" },
      { title: "告警推播", description: "系統可自動偵測衝堂數、低招生課程等異常，超過閾值時自動推送通知給管理者。" },
    ],
  },
  {
    id: "precheck",
    title: "AI 排課預檢",
    icon: <Brain className="w-5 h-5" />,
    color: "from-purple-500 to-pink-500",
    steps: [
      { title: "現有排課預檢", description: "選擇學期後點擊「執行預檢」，系統自動分析教師衝堂、教室衝堂、教師超載、教室容量不足、閒置教師等問題。" },
      { title: "問題分級", description: "問題分為三級：紅色（嚴重錯誤）、黃色（警告）、藍色（資訊提示）。每個問題附帶詳細說明。" },
      { title: "健康度評分", description: "系統根據問題數量計算排課健康度百分比，以進度條視覺化呈現。" },
      { title: "批次匯入預檢", description: "切換到「批次匯入預檢」Tab，貼上 CSV 格式排課資料，系統即時檢測格式錯誤和內部衝突。", tip: "CSV 格式：教師名, 課程名, 教室名, 星期(1-7), 開始時間, 結束時間" },
      { title: "匯出 CSV", description: "預檢完成後可匯出完整排課 CSV，方便離線分析或備份。" },
    ],
  },
  {
    id: "dataquality",
    title: "資料品質儀表板",
    icon: <Database className="w-5 h-5" />,
    color: "from-emerald-500 to-teal-500",
    steps: [
      { title: "進入儀表板", description: "從側邊欄點擊「資料品質」進入。頁面顯示五大品質維度的即時評分。" },
      { title: "五大維度", description: "完整性（缺值率）、一致性（衝突率）、時效性（過期率）、準確性（格式錯誤率）、唯一性（重複率）。" },
      { title: "總體健康分數", description: "頁面頂部顯示加權後的總體資料品質分數（0-100），以圓環圖視覺化呈現。" },
      { title: "趨勢追蹤", description: "每個維度下方顯示近期趨勢箭頭，綠色上升代表改善，紅色下降代表惡化。" },
      { title: "問題定位", description: "點擊任何維度卡片，展開具體問題清單，可直接跳轉到對應管理頁面修正。" },
    ],
  },
  {
    id: "cancelled",
    title: "停用排課管理",
    icon: <ArchiveRestore className="w-5 h-5" />,
    color: "from-slate-500 to-gray-600",
    steps: [
      { title: "進入管理頁面", description: "從側邊欄點擊「停用排課」進入。頁面列出所有已停用/已刪除的排課記錄。" },
      { title: "篩選條件", description: "使用學期和分校下拉選單篩選特定範圍的停用排課。" },
      { title: "選取排課", description: "勾選要恢復的排課記錄，或使用全選功能一次選取所有項目。" },
      { title: "批次恢復", description: "點擊「恢復選取」按鈕，系統將選取的排課狀態恢復為草稿，重新納入排課系統。", tip: "恢復後的排課狀態為「草稿」，需重新確認後才會生效" },
    ],
  },
  {
    id: "query",
    title: "快速查詢",
    icon: <Search className="w-5 h-5" />,
    color: "from-emerald-500 to-green-500",
    steps: [
      { title: "選擇查詢模式", description: "頁面提供「教師查詢」和「教室查詢」兩個 Tab。" },
      { title: "教師查詢", description: "選擇分校 → 選擇教師（聯動下拉），系統顯示該教師的完整週課表。" },
      { title: "教室查詢", description: "選擇分校 → 選擇教室（按分校分組），系統顯示該教室的完整週課表。" },
      { title: "列印課表", description: "查詢結果頁面點擊「列印」按鈕，使用瀏覽器列印功能輸出。" },
    ],
  },
  {
    id: "resources",
    title: "師資/課程/教室管理",
    icon: <Users className="w-5 h-5" />,
    color: "from-violet-500 to-purple-500",
    steps: [
      { title: "瀏覽列表", description: "每個管理頁面提供搜尋框和新增按鈕。列表支援分頁和即時搜尋。" },
      { title: "新增資料", description: "點擊「新增」按鈕開啟表單對話框，填寫必要欄位後儲存。" },
      { title: "編輯/刪除", description: "每筆資料行右側有操作按鈕，支援編輯和軟刪除。" },
      { title: "資料健康度", description: "教師管理頁面頂部顯示資料健康度面板，標示缺少 email 或聯絡資料的教師數量。", tip: "支援 CSV 批次匯入教師聯絡資料" },
    ],
  },
  {
    id: "recruitment",
    title: "招聘管理",
    icon: <Users className="w-5 h-5" />,
    color: "from-orange-500 to-red-500",
    steps: [
      { title: "漏斗看板", description: "候選人以看板形式呈現，拖拉即可變更階段（應徵→面試→錄取→報到）。" },
      { title: "AI 面試評分", description: "在候選人詳情中啟動 AI 評分，系統使用 LLM 進行多維度評估並生成雷達圖。" },
      { title: "候選人比較", description: "勾選多位候選人後點擊「比較」，並排顯示雷達圖和各維度分數。" },
    ],
  },
  {
    id: "audit",
    title: "稽核日誌",
    icon: <ClipboardCheck className="w-5 h-5" />,
    color: "from-amber-500 to-yellow-600",
    steps: [
      { title: "進入稽核頁面", description: "從側邊欄點擊「稽核日誌」進入。頁面以時間倒序列出所有系統操作記錄。" },
      { title: "操作追蹤", description: "每筆日誌記錄操作者、動作類型（新增/修改/刪除）、影響實體和時間戳記。" },
      { title: "詳情展開", description: "點擊任何日誌行可展開查看操作前後的資料差異（diff）。" },
      { title: "篩選與搜尋", description: "使用頂部篩選器按操作類型、實體類型或時間範圍篩選日誌。" },
    ],
  },
];

const shortcuts = [
  { keys: ["⌘", "K"], description: "全域搜尋（快速切換功能模組）" },
  { keys: ["Esc"], description: "退出 TV 模式 / 關閉對話框" },
  { keys: ["⌘", "P"], description: "列印當前頁面" },
  { keys: ["⌘", "/"], description: "開啟操作手冊" },
];

const systemArchitecture = [
  { layer: "前端", items: ["React 19", "Tailwind CSS 4", "tRPC Client", "Framer Motion"] },
  { layer: "後端", items: ["Express 4", "tRPC 11", "Drizzle ORM", "Node.js"] },
  { layer: "資料庫", items: ["TiDB (MySQL)", "Drizzle Migrations", "S3 Storage"] },
  { layer: "整合", items: ["Manus OAuth", "Gmail API", "LLM API", "通知推播"] },
];

export default function HelpGuide() {
  const [activeGuide, setActiveGuide] = useState("timetable");

  return (
    <div className="max-w-5xl mx-auto space-y-6 p-4 md:p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3"
      >
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <BookOpen className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">圖文操作手冊</h1>
          <p className="text-sm text-slate-400">Orion-HR 獵戶座智慧人力平台 — 完整功能操作指南</p>
        </div>
      </motion.div>

      {/* Screenshot Notice */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.05 }}
      >
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">截圖待補</p>
            <p className="text-xs text-amber-600 mt-0.5">
              各模組操作截圖將由管理員登入系統後實際擷取並嵌入，確保呈現真實畫面而非模擬圖。
              目前以文字步驟說明為主，截圖將於下次更新時補齊。
            </p>
          </div>
        </div>
      </motion.div>

      {/* System Architecture */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
        <Card className="border-slate-100 overflow-hidden">
          <CardHeader className="pb-3 bg-gradient-to-r from-slate-50 to-slate-100">
            <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
              <Layers className="w-4 h-4" /> 系統架構
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {systemArchitecture.map((arch, i) => (
                <div key={i} className="p-3 rounded-lg bg-gradient-to-b from-slate-50 to-white border border-slate-100">
                  <Badge variant="outline" className="mb-2 text-[10px]">{arch.layer}</Badge>
                  <div className="space-y-1">
                    {arch.items.map((item, j) => (
                      <p key={j} className="text-xs text-slate-600">{item}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Shortcuts */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
        <Card className="p-4 border-slate-100">
          <h3 className="text-sm font-semibold text-slate-600 mb-3 flex items-center gap-2">
            <Keyboard className="w-4 h-4" /> 快捷鍵
          </h3>
          <div className="flex flex-wrap gap-4">
            {shortcuts.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="flex gap-0.5">
                  {s.keys.map((k, ki) => (
                    <kbd key={ki} className="px-2 py-0.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded text-slate-600">
                      {k}
                    </kbd>
                  ))}
                </div>
                <span className="text-xs text-slate-500">{s.description}</span>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* Guide Tabs */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
        <Tabs value={activeGuide} onValueChange={setActiveGuide}>
          <TabsList className="flex flex-wrap h-auto gap-1 bg-slate-50 p-1.5 rounded-xl">
            {guides.map(g => (
              <TabsTrigger key={g.id} value={g.id} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5">
                {g.icon}
                <span className="hidden md:inline">{g.title}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <AnimatePresence mode="wait">
            {guides.map(g => (
              <TabsContent key={g.id} value={g.id} className="mt-4">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <Card className="border-slate-100 overflow-hidden">
                    <div className={`h-1.5 bg-gradient-to-r ${g.color}`} />
                    <CardContent className="p-6">
                      <h2 className="text-lg font-bold text-slate-800 mb-5 flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${g.color} flex items-center justify-center text-white`}>
                          {g.icon}
                        </div>
                        {g.title}
                      </h2>
                      <div className="space-y-4">
                        {g.steps.map((step, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="flex gap-4 group"
                          >
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-100 to-indigo-50 border border-indigo-200 flex items-center justify-center">
                              <span className="text-sm font-bold text-indigo-600">{i + 1}</span>
                            </div>
                            <div className="flex-1 pb-4 border-b border-slate-50 last:border-0">
                              <h4 className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-2">
                                {step.title}
                                <ArrowRight className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </h4>
                              <p className="text-sm text-slate-500 leading-relaxed">{step.description}</p>
                              {step.tip && (
                                <div className="mt-2 flex items-start gap-1.5 text-xs text-amber-600 bg-amber-50 rounded-md px-2.5 py-1.5">
                                  <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                                  <span>{step.tip}</span>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </TabsContent>
            ))}
          </AnimatePresence>
        </Tabs>
      </motion.div>

      {/* Feature Summary */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}>
        <Card className="p-6 border-slate-100">
          <h3 className="text-sm font-semibold text-slate-600 mb-4 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-500" /> 系統功能總覽
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { icon: <Calendar className="w-4 h-4" />, label: "分校課表管理", desc: "視覺化週課表、衝突檢測、PDF 匯出" },
              { icon: <Monitor className="w-4 h-4" />, label: "排課戰情室", desc: "10 大 KPI、三層下鑽、TV 大屏模式" },
              { icon: <Brain className="w-4 h-4" />, label: "AI 排課預檢", desc: "智能衝突分析、批次匯入預檢" },
              { icon: <Database className="w-4 h-4" />, label: "資料品質儀表板", desc: "五維度品質評分、趨勢追蹤" },
              { icon: <ArchiveRestore className="w-4 h-4" />, label: "停用排課管理", desc: "批次恢復已停用排課" },
              { icon: <Search className="w-4 h-4" />, label: "快速查詢", desc: "教師/教室課表即時查詢" },
              { icon: <Users className="w-4 h-4" />, label: "師資管理", desc: "教師 CRUD、資料健康度、CSV 匯入" },
              { icon: <BookOpen className="w-4 h-4" />, label: "課程管理", desc: "課程 CRUD、科目分類、招生追蹤" },
              { icon: <Building2 className="w-4 h-4" />, label: "教室管理", desc: "教室 CRUD、容量管理、使用率分析" },
              { icon: <Grid3X3 className="w-4 h-4" />, label: "熱力圖", desc: "教室使用率時段交叉矩陣" },
              { icon: <TrendingUp className="w-4 h-4" />, label: "趨勢分析", desc: "12 週課時/成本趨勢圖" },
              { icon: <Bell className="w-4 h-4" />, label: "告警推播", desc: "異常指標自動通知管理者" },
              { icon: <Shield className="w-4 h-4" />, label: "權限控管", desc: "管理員/一般用戶分級權限" },
              { icon: <ClipboardCheck className="w-4 h-4" />, label: "稽核日誌", desc: "全操作追蹤、差異比對" },
              { icon: <Download className="w-4 h-4" />, label: "匯出功能", desc: "PDF 課表、CSV 明細、列印" },
            ].map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 + i * 0.02 }}
                className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-all hover:shadow-sm"
              >
                <div className="text-slate-400 mt-0.5">{f.icon}</div>
                <div>
                  <p className="text-sm font-medium text-slate-700">{f.label}</p>
                  <p className="text-xs text-slate-400">{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* Version Info */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
        <div className="text-center py-4">
          <p className="text-xs text-slate-400">
            Orion-HR v2.9 — Phase 29 修復版 — 最後更新：2026/07/14
          </p>
        </div>
      </motion.div>
    </div>
  );
}
