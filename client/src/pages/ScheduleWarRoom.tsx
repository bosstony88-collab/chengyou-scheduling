/**
 * 排課戰情室 — 大屏頁面
 * ─────────────────────────────────────────────────────────────
 * 功能：
 * 1. 10 大 KPI 卡片（兩層下鑽）
 * 2. 預警跑馬燈（紅/黃預警滾動，點擊下鑽）
 * 3. TV 模式（全螢幕 + 自訂面板 + Esc 退出）
 * 4. 60s 自動刷新（不打斷已展開的下鑽狀態）
 * 5. 12 週課時趨勢折線圖
 * 6. 教室使用率熱力圖（時段×教室交叉矩陣）
 * 7. KPI 下鑽明細匯出 CSV
 */
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { DrillCard } from "@/components/DrillCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Monitor, Maximize, RefreshCw, AlertTriangle, TrendingUp,
  Activity, Download, Settings2, Grid3X3, X, BarChart3, FileText, Bell
} from "lucide-react";
import { ScheduleDetailDialog } from "@/components/ScheduleDetailDialog";

// ─── TV Mode Panel Enum ──────────────────────────────────────
type TvPanel = "kpi" | "trend" | "alerts" | "heatmap" | "ranking";

// ─── TV Config (persisted in localStorage) ───────────────────
interface TvConfig {
  panels: TvPanel[];
  intervalSec: number;
  fixedBranch?: string;
}

const DEFAULT_TV_CONFIG: TvConfig = { panels: ["kpi", "trend", "alerts", "heatmap", "ranking"], intervalSec: 20 };

function loadTvConfig(): TvConfig {
  try {
    const raw = localStorage.getItem("warroom-tv-config");
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_TV_CONFIG;
}

function saveTvConfig(cfg: TvConfig) {
  localStorage.setItem("warroom-tv-config", JSON.stringify(cfg));
}

export default function ScheduleWarRoom() {
  const [semester, setSemester] = useState("115-9");
  const [branch, setBranch] = useState<string | undefined>(undefined);
  const [tvMode, setTvMode] = useState(false);
  const [tvConfig, setTvConfig] = useState<TvConfig>(loadTvConfig);
  const [tvPanelIdx, setTvPanelIdx] = useState(0);
  const [activeDrill, setActiveDrill] = useState<string | null>(null);
  const [showTvSettings, setShowTvSettings] = useState(false);
  const tvTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ─── L3 Drill Detail ──────────────────────────────────────
  const [detailContext, setDetailContext] = useState<{
    type: "teacher" | "classroom" | "course" | "conflict" | "schedule";
    id: number;
    label?: string;
  } | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const handleL3Drill = useCallback((row: { id: number; label: string; value: number; detail: string; severity: string; actionHint?: string }) => {
    // Determine entity type from activeDrill KPI context
    let type: "teacher" | "classroom" | "course" | "conflict" | "schedule" = "schedule";
    if (activeDrill === "teacherLoad" || activeDrill === "laborCost") type = "teacher";
    else if (activeDrill === "fillRate" || activeDrill === "roomUtilization") type = "classroom";
    else if (activeDrill === "lowEnrollment" || activeDrill === "subjectMix") type = "course";
    else if (activeDrill === "conflicts") type = "conflict";
    setDetailContext({ type, id: row.id, label: row.label });
    setDetailOpen(true);
  }, [activeDrill]);

  // ─── Data Fetching ──────────────────────────────────────────
  const effectiveBranch = tvMode && tvConfig.fixedBranch ? tvConfig.fixedBranch : branch;

  const boardQuery = trpc.warroom.board.useQuery(
    { semester, branch: effectiveBranch },
    { refetchInterval: 60000, refetchIntervalInBackground: true }
  );

  const drillQuery = trpc.warroom.drill.useQuery(
    { kpiId: activeDrill || "", semester, branch: effectiveBranch },
    { enabled: !!activeDrill }
  );

  const trendQuery = trpc.warroom.weeklyTrend.useQuery(
    { semester, branch: effectiveBranch },
    { refetchInterval: 60000 }
  );

  const heatmapQuery = trpc.warroom.heatmap.useQuery(
    { semester, branch: effectiveBranch },
    { refetchInterval: 60000 }
  );

  const branchesQuery = trpc.warroom.branches.useQuery();

  // ─── Branch Ranking ──────────────────────────────────────
  const rankingQuery = trpc.warroom.branchRanking.useQuery(
    { semester },
    { refetchInterval: 60000 }
  );

  // ─── Alert Thresholds (localStorage) ───────────────────
  const [alertThresholds, setAlertThresholds] = useState(() => {
    try {
      const raw = localStorage.getItem("warroom-alert-thresholds");
      if (raw) return JSON.parse(raw);
    } catch {}
    return { conflictMax: 0, lowEnrollMax: 3, fillRateMin: 50, teacherLoadMax: 25, roomUtilMin: 40 };
  });
  const [showThresholdSettings, setShowThresholdSettings] = useState(false);

  // ─── PDF Weekly Report ─────────────────────────────────
  const [pdfLoading, setPdfLoading] = useState(false);
  const handlePdfDownload = useCallback(async () => {
    setPdfLoading(true);
    try {
      const branches = branchesQuery.data || [];
      const targetBranch = effectiveBranch || branches[0] || "中路";
      const resp = await fetch(`/api/timetable/pdf?semester=${semester}&branch=${encodeURIComponent(targetBranch)}&format=html`);
      const html = await resp.text();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `weekly_report_${targetBranch}_${semester}.html`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("週報下載成功");
    } catch (e) {
      toast.error("週報下載失敗");
    } finally {
      setPdfLoading(false);
    }
  }, [semester, effectiveBranch, branchesQuery.data]);

  // ─── CSV Export ────────────────────────────────────────────
  const [exportingKpi, setExportingKpi] = useState<string | null>(null);
  const csvQuery = trpc.warroom.exportCsv.useQuery(
    { kpiId: exportingKpi || "", semester, branch: effectiveBranch },
    { enabled: !!exportingKpi }
  );

  useEffect(() => {
    if (csvQuery.data && exportingKpi) {
      const blob = new Blob(["\uFEFF" + csvQuery.data.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = csvQuery.data.filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV 匯出成功");
      setExportingKpi(null);
    }
  }, [csvQuery.data, exportingKpi]);

  const handleExportCsv = useCallback((kpiId: string) => {
    setExportingKpi(kpiId);
  }, []);

  // ─── TV Mode Logic ─────────────────────────────────────────
  const activeTvPanels = tvConfig.panels.length > 0 ? tvConfig.panels : ["kpi"];

  useEffect(() => {
    if (tvMode && activeTvPanels.length > 1) {
      tvTimerRef.current = setInterval(() => {
        setTvPanelIdx(prev => (prev + 1) % activeTvPanels.length);
      }, tvConfig.intervalSec * 1000);
    }
    return () => {
      if (tvTimerRef.current) clearInterval(tvTimerRef.current);
    };
  }, [tvMode, tvConfig.intervalSec, activeTvPanels.length]);

  // Esc to exit TV mode
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && tvMode) setTvMode(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [tvMode]);

  // Fullscreen API
  useEffect(() => {
    if (tvMode) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    }
  }, [tvMode]);

  const handleDrill = useCallback((kpiId: string) => {
    setActiveDrill(prev => prev === kpiId ? null : kpiId);
  }, []);

  // ─── Alert Marquee ─────────────────────────────────────────
  const alerts = boardQuery.data?.alerts || [];

  // ─── Trend Data ────────────────────────────────────────────
  const trendData = trendQuery.data?.weeks || [];
  const maxHours = Math.max(...trendData.map(w => w.hours), 1);

  // ─── Current TV Panel ──────────────────────────────────────
  const currentTvPanel = activeTvPanels[tvPanelIdx % activeTvPanels.length] || "kpi";

  // ─── TV Settings Handler ───────────────────────────────────
  const handleTvConfigSave = (cfg: TvConfig) => {
    setTvConfig(cfg);
    saveTvConfig(cfg);
    setShowTvSettings(false);
    toast.success("TV 面板設定已儲存");
  };

  // ─── Render ────────────────────────────────────────────────
  if (tvMode) {
    return (
      <div className="fixed inset-0 z-[9999] bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 overflow-hidden">
        {/* TV Header */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-white/5">
          <div className="flex items-center gap-3">
            <Monitor className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-white">排課戰情室</h1>
            <Badge variant="outline" className="text-cyan-400 border-cyan-400/30">TV MODE</Badge>
            {tvConfig.fixedBranch && (
              <Badge variant="outline" className="text-amber-400 border-amber-400/30">{tvConfig.fixedBranch}</Badge>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground">
              {new Date().toLocaleString("zh-TW")} | {tvConfig.intervalSec}s 輪播
            </span>
            <Button size="sm" variant="ghost" onClick={() => setTvMode(false)} className="text-white/60 hover:text-white hover:bg-white/10 border border-white/10">
              <X className="w-4 h-4 mr-1" /> 退出 TV
            </Button>
          </div>
        </div>

        {/* TV Panel Indicators */}
        <div className="flex justify-center gap-2 py-2">
          {activeTvPanels.map((p, i) => (
            <button
              key={p}
              className={`w-2 h-2 rounded-full transition-all ${i === (tvPanelIdx % activeTvPanels.length) ? "bg-cyan-400 w-6" : "bg-white/20"}`}
              onClick={() => setTvPanelIdx(i)}
            />
          ))}
        </div>

        {/* TV Content */}
        <div className="flex-1 p-6 overflow-auto" style={{ height: "calc(100vh - 100px)" }}>
          {currentTvPanel === "kpi" && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 animate-in fade-in duration-500">
              {boardQuery.data?.cards.map(card => (
                <DrillCard key={card.id} card={card} onDrill={handleDrill}
                  drillRows={activeDrill === card.id ? drillQuery.data?.rows : undefined}
                  drillTitle={activeDrill === card.id ? drillQuery.data?.title : undefined}
                  actionLabel={activeDrill === card.id ? drillQuery.data?.actionLabel : undefined}
                  isLoading={activeDrill === card.id && drillQuery.isLoading}
                  onAction={handleL3Drill}
                />
              ))}
            </div>
          )}

          {currentTvPanel === "trend" && (
            <div className="animate-in fade-in duration-500">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" />
    每日課時分布
              </h2>
              <TrendChart data={trendData} maxHours={maxHours} />
            </div>
          )}

          {currentTvPanel === "alerts" && (
            <div className="animate-in fade-in duration-500 space-y-4">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                預警清單
              </h2>
              {alerts.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground">
                  <Activity className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>目前無預警事項，系統運作正常</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {alerts.map((alert, i) => (
                    <Card key={i} className={`p-4 border ${alert.includes("🔴") ? "border-rose-500/30 bg-rose-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
                      <p className="text-lg font-medium">{alert}</p>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {currentTvPanel === "heatmap" && (
            <div className="animate-in fade-in duration-500">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Grid3X3 className="w-5 h-5 text-cyan-400" />
                教室使用率熱力圖
              </h2>
              <HeatmapChart data={heatmapQuery.data} onCellClick={(ri, roomName) => {
                const roomId = heatmapQuery.data?.roomIds?.[ri];
                if (roomId) {
                  setDetailContext({ type: "classroom", id: roomId, label: roomName });
                  setDetailOpen(true);
                }
              }} />
            </div>
          )}

          {currentTvPanel === "ranking" && (
            <div className="animate-in fade-in duration-500">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-cyan-400" />
                跨分校排行比較
              </h2>
              {rankingQuery.data && rankingQuery.data.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="text-left py-2 px-3 text-muted-foreground">排名</th>
                        <th className="text-left py-2 px-3 text-muted-foreground">分校</th>
                        <th className="text-right py-2 px-3 text-muted-foreground">排課</th>
                        <th className="text-right py-2 px-3 text-muted-foreground">教師</th>
                        <th className="text-right py-2 px-3 text-muted-foreground">教室</th>
                        <th className="text-right py-2 px-3 text-muted-foreground">週課時</th>
                        <th className="text-right py-2 px-3 text-muted-foreground">週成本</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankingQuery.data.map((r, i) => (
                        <tr key={r.branch} className="border-b border-white/5 hover:bg-white/[0.03]">
                          <td className="py-2 px-3">
                            <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                              i === 0 ? "bg-amber-500/20 text-amber-400" :
                              i === 1 ? "bg-slate-400/20 text-slate-300" :
                              i === 2 ? "bg-orange-600/20 text-orange-400" :
                              "bg-white/5 text-muted-foreground"
                            }`}>{i + 1}</span>
                          </td>
                          <td className="py-2 px-3 font-medium text-white">{r.branch}</td>
                          <td className="py-2 px-3 text-right font-mono">{r.schedCount}</td>
                          <td className="py-2 px-3 text-right font-mono">{r.teacherCount}</td>
                          <td className="py-2 px-3 text-right font-mono">{r.classroomCount}</td>
                          <td className="py-2 px-3 text-right font-mono">{r.weeklyHours}h</td>
                          <td className="py-2 px-3 text-right font-mono text-violet-400">${r.weeklyCost.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-20 text-muted-foreground">無分校資料</div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Normal Mode ───────────────────────────────────────────
  return (
    <div className="space-y-6 p-4 md:p-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Activity className="w-6 h-6 text-cyan-400" />
            排課戰情室
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            即時監控排課健康度 · 10 大 KPI 兩層下鑽 · 60 秒自動刷新
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Branch Filter */}
          <Select value={branch || "all"} onValueChange={(v) => setBranch(v === "all" ? undefined : v)}>
            <SelectTrigger className="w-[140px] h-9">
              <SelectValue placeholder="全部分校" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部分校</SelectItem>
              {branchesQuery.data?.map(b => (
                <SelectItem key={b} value={b}>{b}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Semester */}
          <Select value={semester} onValueChange={setSemester}>
            <SelectTrigger className="w-[120px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="115-9">115-9</SelectItem>
              <SelectItem value="115-2">115-2</SelectItem>
              <SelectItem value="114-9">114-9</SelectItem>
            </SelectContent>
          </Select>

          {/* Refresh */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => { boardQuery.refetch(); trendQuery.refetch(); heatmapQuery.refetch(); }}
            className="gap-1"
          >
            <RefreshCw className={`w-4 h-4 ${boardQuery.isFetching ? "animate-spin" : ""}`} />
            刷新
          </Button>

          {/* PDF Weekly Report */}
          <Button
            size="sm"
            variant="outline"
            onClick={handlePdfDownload}
            disabled={pdfLoading}
            className="gap-1"
          >
            <FileText className="w-4 h-4" />
            {pdfLoading ? "產生中..." : "PDF 週報"}
          </Button>

          {/* Alert Threshold Settings */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowThresholdSettings(true)}
            className="gap-1"
          >
            <Bell className="w-4 h-4" />
            告警設定
          </Button>

          {/* TV Settings */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowTvSettings(true)}
            className="gap-1"
          >
            <Settings2 className="w-4 h-4" />
            TV 設定
          </Button>

          {/* TV Mode */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => { setTvPanelIdx(0); setTvMode(true); }}
            className="gap-1 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
          >
            <Maximize className="w-4 h-4" />
            TV 模式
          </Button>
        </div>
      </div>

      {/* Alert Marquee */}
      {alerts.length > 0 && (
        <div className="relative overflow-hidden rounded-lg border border-amber-500/20 bg-amber-500/5 py-2 px-4">
          <div className="flex items-center gap-2 animate-marquee whitespace-nowrap">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            {alerts.map((alert, i) => (
              <button
                key={i}
                className="inline-flex items-center gap-4 text-sm cursor-pointer hover:underline transition-all"
                onClick={() => {
                  if (alert.includes("衝堂")) handleDrill("conflicts");
                  else if (alert.includes("低於開班線") || alert.includes("併班")) handleDrill("lowEnrollment");
                  else if (alert.includes("填充率")) handleDrill("fillRate");
                  else if (alert.includes("超負荷") || alert.includes("教師平均負荷")) handleDrill("teacherLoad");
                  else if (alert.includes("教室使用率")) handleDrill("roomUtilization");
                }}
              >
                <span className={alert.includes("🔴") ? "text-rose-400 font-medium" : "text-amber-400"}>
                  {alert}
                </span>
                {i < alerts.length - 1 && <span className="text-white/10">│</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading State */}
      {boardQuery.isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <Card key={i} className="h-32 animate-pulse bg-white/5 border-white/10" />
          ))}
        </div>
      )}

      {/* Error State */}
      {boardQuery.isError && (
        <Card className="p-8 text-center border-rose-500/20 bg-rose-500/5">
          <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto mb-2" />
          <p className="text-rose-400 font-medium">載入失敗</p>
          <p className="text-sm text-muted-foreground mt-1">系統暫時無法載入資料，請稍後重試</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => boardQuery.refetch()}>重新載入</Button>
        </Card>
      )}

      {/* KPI Grid with CSV Export */}
      {boardQuery.data && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">KPI 指標</h2>
            {activeDrill && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExportCsv(activeDrill)}
                className="gap-1"
                disabled={!!exportingKpi}
              >
                <Download className="w-4 h-4" />
                匯出 CSV
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {boardQuery.data?.cards.map(card => (
              <DrillCard
                key={card.id}
                card={card}
                onDrill={handleDrill}
                drillRows={activeDrill === card.id ? drillQuery.data?.rows : undefined}
                drillTitle={activeDrill === card.id ? drillQuery.data?.title : undefined}
                actionLabel={activeDrill === card.id ? drillQuery.data?.actionLabel : undefined}
                isLoading={activeDrill === card.id && drillQuery.isLoading}
                onAction={handleL3Drill}
              />
            ))}
          </div>
        </div>
      )}

      {/* Heatmap Section */}
      <Card className="p-6 border-white/5 bg-white/[0.02]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Grid3X3 className="w-5 h-5 text-cyan-400" />
            教室使用率熱力圖
          </h3>
          <Badge variant="outline" className="text-xs">時段 × 教室</Badge>
        </div>
        {heatmapQuery.isLoading ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground">載入中...</div>
        ) : (
          <HeatmapChart data={heatmapQuery.data} onCellClick={(ri, roomName) => {
            const roomId = heatmapQuery.data?.roomIds?.[ri];
            if (roomId) {
              setDetailContext({ type: "classroom", id: roomId, label: roomName });
              setDetailOpen(true);
            }
          }} />
        )}
      </Card>

      {/* Trend Chart */}
      <Card className="p-6 border-white/5 bg-white/[0.02]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
每日課時分布
          </h3>
          <Badge variant="outline" className="text-xs">
            更新於 {boardQuery.data?.updatedAt ? new Date(boardQuery.data.updatedAt).toLocaleTimeString("zh-TW") : "--"}
          </Badge>
        </div>
        <TrendChart data={trendData} maxHours={maxHours} />
      </Card>

      {/* Branch Ranking */}
      <Card className="p-6 border-white/5 bg-white/[0.02]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            跨分校排行比較
          </h3>
          <Badge variant="outline" className="text-xs">學期 {semester}</Badge>
        </div>
        {rankingQuery.isLoading ? (
          <div className="h-32 flex items-center justify-center text-muted-foreground">載入中...</div>
        ) : rankingQuery.data && rankingQuery.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left py-2 px-3 text-muted-foreground font-medium">排名</th>
                  <th className="text-left py-2 px-3 text-muted-foreground font-medium">分校</th>
                  <th className="text-right py-2 px-3 text-muted-foreground font-medium">排課數</th>
                  <th className="text-right py-2 px-3 text-muted-foreground font-medium">教師數</th>
                  <th className="text-right py-2 px-3 text-muted-foreground font-medium">教室數</th>
                  <th className="text-right py-2 px-3 text-muted-foreground font-medium">週課時</th>
                  <th className="text-right py-2 px-3 text-muted-foreground font-medium">週成本</th>
                  <th className="py-2 px-3 text-muted-foreground font-medium">佔比</th>
                </tr>
              </thead>
              <tbody>
                {rankingQuery.data.map((r, i) => {
                  const maxSched = Math.max(...rankingQuery.data!.map(x => x.schedCount), 1);
                  const pct = Math.round((r.schedCount / maxSched) * 100);
                  return (
                    <tr key={r.branch} className="border-b border-white/5 hover:bg-white/[0.03] transition-colors">
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                          i === 0 ? "bg-amber-500/20 text-amber-400" :
                          i === 1 ? "bg-slate-400/20 text-slate-300" :
                          i === 2 ? "bg-orange-600/20 text-orange-400" :
                          "bg-white/5 text-muted-foreground"
                        }`}>{i + 1}</span>
                      </td>
                      <td className="py-2.5 px-3 font-medium">{r.branch}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{r.schedCount}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{r.teacherCount}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{r.classroomCount}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{r.weeklyHours}h</td>
                      <td className="py-2.5 px-3 text-right font-mono text-violet-400">${r.weeklyCost.toLocaleString()}</td>
                      <td className="py-2.5 px-3 w-32">
                        <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-muted-foreground">無分校資料</div>
        )}
      </Card>

      {/* Footer info */}
      <div className="text-center text-xs text-muted-foreground py-2">
        資料每 60 秒自動刷新 · 點擊 KPI 卡片展開下鑽明細 · TV 模式支援自訂面板輪播
      </div>

      {/* TV Settings Modal */}
      {showTvSettings && (
        <TvSettingsModal
          config={tvConfig}
          branches={branchesQuery.data || []}
          onSave={handleTvConfigSave}
          onClose={() => setShowTvSettings(false)}
        />
      )}

      {/* Alert Threshold Settings Modal */}
      {showThresholdSettings && (
        <AlertThresholdModal
          thresholds={alertThresholds}
          onSave={(t) => {
            setAlertThresholds(t);
            localStorage.setItem("warroom-alert-thresholds", JSON.stringify(t));
            setShowThresholdSettings(false);
            toast.success("告警閾值已儲存");
          }}
          onClose={() => setShowThresholdSettings(false)}
        />
      )}

      {/* L3 Drill Detail Dialog */}
      <ScheduleDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        context={detailContext}
        semester={semester}
      />
    </div>
  );
}

// ─── TV Settings Modal ───────────────────────────────────────
function TvSettingsModal({ config, branches, onSave, onClose }: {
  config: TvConfig;
  branches: string[];
  onSave: (cfg: TvConfig) => void;
  onClose: () => void;
}) {
  const [panels, setPanels] = useState<TvPanel[]>(config.panels);
  const [intervalSec, setIntervalSec] = useState(config.intervalSec);
  const [fixedBranch, setFixedBranch] = useState(config.fixedBranch || "");

  const allPanels: { id: TvPanel; label: string }[] = [
    { id: "kpi", label: "KPI 卡片" },
    { id: "trend", label: "課時趨勢圖" },
    { id: "alerts", label: "預警清單" },
    { id: "heatmap", label: "教室熱力圖" },
    { id: "ranking", label: "分校排行" },
  ];

  const togglePanel = (id: TvPanel) => {
    setPanels(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  };

  return (
    <div className="fixed inset-0 z-[9998] bg-black/60 flex items-center justify-center animate-in fade-in duration-200">
      <Card className="w-full max-w-md p-6 space-y-5 relative">
        <button onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground">
          <X className="w-5 h-5" />
        </button>
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Settings2 className="w-5 h-5 text-cyan-400" />
          TV 模式設定
        </h3>

        {/* Panel Selection */}
        <div className="space-y-3">
          <p className="text-sm font-medium">輪播面板（勾選要顯示的）</p>
          {allPanels.map(p => (
            <label key={p.id} className="flex items-center gap-3 cursor-pointer">
              <Checkbox
                checked={panels.includes(p.id)}
                onCheckedChange={() => togglePanel(p.id)}
              />
              <span className="text-sm">{p.label}</span>
            </label>
          ))}
        </div>

        {/* Interval */}
        <div className="space-y-2">
          <p className="text-sm font-medium">輪播間隔（秒）</p>
          <Select value={String(intervalSec)} onValueChange={v => setIntervalSec(Number(v))}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10 秒</SelectItem>
              <SelectItem value="15">15 秒</SelectItem>
              <SelectItem value="20">20 秒</SelectItem>
              <SelectItem value="30">30 秒</SelectItem>
              <SelectItem value="60">60 秒</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Fixed Branch */}
        <div className="space-y-2">
          <p className="text-sm font-medium">固定分校（TV 模式鎖定顯示）</p>
          <Select value={fixedBranch || "all"} onValueChange={v => setFixedBranch(v === "all" ? "" : v)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="全部分校" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部分校（跟隨篩選）</SelectItem>
              {branches.map(b => (
                <SelectItem key={b} value={b}>{b}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Save */}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={() => onSave({ panels, intervalSec, fixedBranch: fixedBranch || undefined })}>
            儲存設定
          </Button>
        </div>
      </Card>
    </div>
  );
}

// ─── Alert Threshold Modal ───────────────────────
interface AlertThresholds {
  conflictMax: number;
  lowEnrollMax: number;
  fillRateMin: number;
  teacherLoadMax: number;
  roomUtilMin: number;
}

function AlertThresholdModal({ thresholds, onSave, onClose }: {
  thresholds: AlertThresholds;
  onSave: (t: AlertThresholds) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<AlertThresholds>(thresholds);

  const fields: { key: keyof AlertThresholds; label: string; unit: string; hint: string }[] = [
    { key: "conflictMax", label: "衝堂上限", unit: "組", hint: "超過此數即觸發紅色警報" },
    { key: "lowEnrollMax", label: "低招生上限", unit: "門", hint: "招生人數低於最低開班數的課程數" },
    { key: "fillRateMin", label: "填充率下限", unit: "%", hint: "低於此值即觸發黃色警報" },
    { key: "teacherLoadMax", label: "教師週課時上限", unit: "h", hint: "超過此值即觸發過勞警報" },
    { key: "roomUtilMin", label: "教室使用率下限", unit: "%", hint: "低於此值即觸發閃置警報" },
  ];

  return (
    <div className="fixed inset-0 z-[9998] bg-black/60 flex items-center justify-center animate-in fade-in duration-200">
      <Card className="w-full max-w-md p-6 space-y-5 relative">
        <button onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground">
          <X className="w-5 h-5" />
        </button>
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Bell className="w-5 h-5 text-amber-400" />
          告警閾值設定
        </h3>
        <p className="text-xs text-muted-foreground">設定各指標的告警觸發條件，超過或低於閾值時將顯示紅/黃警報</p>
        <div className="space-y-4">
          {fields.map(f => (
            <div key={f.key} className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">{f.label}</label>
                <span className="text-xs text-muted-foreground">{f.hint}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={form[f.key]}
                  onChange={e => setForm(prev => ({ ...prev, [f.key]: Number(e.target.value) }))}
                  className="flex-1 h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
                />
                <span className="text-sm text-muted-foreground w-8">{f.unit}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={() => onSave(form)}>儲存設定</Button>
        </div>
      </Card>
    </div>
  );
}

// ─── Heatmap Chart Component ─────────────────────────────────
function HeatmapChart({ data, onCellClick }: { data: { rooms: string[]; slots: string[]; matrix: number[][]; roomIds?: number[] } | undefined; onCellClick?: (roomIdx: number, roomName: string) => void }) {
  const [hoveredCell, setHoveredCell] = useState<{ room: number; slot: number } | null>(null);

  if (!data || data.rooms.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-muted-foreground">
        <p>無教室資料</p>
      </div>
    );
  }

  const { rooms, slots, matrix } = data;

  // 色階：0=深藍(空), 1=淺綠, 2+=紅
  function cellColor(val: number): string {
    if (val === 0) return "bg-slate-800/60";
    if (val === 1) return "bg-emerald-600/70";
    if (val === 2) return "bg-amber-500/70";
    return "bg-rose-500/80";
  }

  function cellTitle(val: number): string {
    if (val === 0) return "空堂";
    return `${val} 堂課`;
  }

  // 只顯示日期標頭（每 6 格一個）
  const dayHeaders = ["週一", "週二", "週三", "週四", "週五"];

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[700px]">
        {/* Column Headers */}
        <div className="flex">
          <div className="w-32 flex-shrink-0" />
          {dayHeaders.map((day, di) => (
            <div key={day} className="flex-1 text-center">
              <span className="text-xs font-medium text-muted-foreground">{day}</span>
              <div className="flex mt-1">
                {["08", "09", "10", "13", "14", "15"].map((h, hi) => (
                  <div key={hi} className="flex-1 text-center">
                    <span className="text-[9px] text-muted-foreground/60">{h}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Rows */}
        <div className="space-y-[2px] mt-1">
          {rooms.map((room, ri) => (
            <div key={ri} className="flex items-center gap-1">
              <div className="w-32 flex-shrink-0 text-xs text-muted-foreground truncate pr-2 text-right">
                {room}
              </div>
              <div className="flex flex-1 gap-[1px]">
                {matrix[ri].map((val, si) => (
                  <div
                    key={si}
                    className={`flex-1 h-5 rounded-[2px] transition-all duration-150 cursor-pointer hover:ring-1 hover:ring-cyan-400/50 ${cellColor(val)}`}
                    title={`${room} | ${slots[si]} | ${cellTitle(val)}`}
                    onMouseEnter={() => setHoveredCell({ room: ri, slot: si })}
                    onMouseLeave={() => setHoveredCell(null)}
                    onClick={() => val > 0 && onCellClick?.(ri, room)}
                    style={{ opacity: hoveredCell && (hoveredCell.room !== ri && hoveredCell.slot !== si) ? 0.4 : 1 }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 justify-center">
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-slate-800/60 border border-white/10" />
            <span className="text-xs text-muted-foreground">空堂</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-emerald-600/70" />
            <span className="text-xs text-muted-foreground">1 堂</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-amber-500/70" />
            <span className="text-xs text-muted-foreground">2 堂</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-rose-500/80" />
            <span className="text-xs text-muted-foreground">3+ 堂</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Trend Chart Component ───────────────────────────────────
function TrendChart({ data, maxHours }: { data: { week: number; hours: number; cost: number }[]; maxHours: number }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [showCost, setShowCost] = useState(true);

  if (data.length === 0) {
    return <div className="h-48 flex items-center justify-center text-muted-foreground">載入中...</div>;
  }

  const chartW = 800;
  const chartH = 250;
  const padX = 50;
  const padY = 24;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  // Target line (80% of max hours as "ideal" target)
  const targetHours = Math.round(maxHours * 0.8);
  const targetY = padY + innerH - (targetHours / maxHours) * innerH;

  // Cost secondary axis
  const maxCost = Math.max(...data.map(w => w.cost), 1);

  const points = data.map((w, i) => ({
    x: padX + (i / Math.max(data.length - 1, 1)) * innerW,
    y: padY + innerH - (w.hours / maxHours) * innerH,
    costY: padY + innerH - (w.cost / maxCost) * innerH,
    ...w,
  }));

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${chartH - padY} L ${points[0].x} ${chartH - padY} Z`;
  const costPath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.costY}`).join(" ");

  return (
    <div className="relative w-full">
      {/* Legend */}
      <div className="flex items-center gap-4 mb-2 justify-end">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-0.5 bg-cyan-400 rounded" />
          <span className="text-[10px] text-muted-foreground">課時</span>
        </div>
        <button
          className={`flex items-center gap-1.5 transition-opacity ${showCost ? "opacity-100" : "opacity-40"}`}
          onClick={() => setShowCost(!showCost)}
        >
          <div className="w-3 h-0.5 bg-violet-400 rounded" />
          <span className="text-[10px] text-muted-foreground">成本</span>
        </button>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-0.5 bg-amber-400 rounded" style={{ borderTop: "1px dashed" }} />
          <span className="text-[10px] text-muted-foreground">目標 ({targetHours}h)</span>
        </div>
      </div>

      <div style={{ aspectRatio: `${chartW}/${chartH}` }}>
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map(frac => {
            const y = padY + innerH * (1 - frac);
            return (
              <g key={frac}>
                <line x1={padX} y1={y} x2={chartW - padX} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
                <text x={padX - 8} y={y + 4} textAnchor="end" fill="rgba(255,255,255,0.4)" fontSize="10">
                  {Math.round(maxHours * frac)}h
                </text>
                {showCost && (
                  <text x={chartW - padX + 8} y={y + 4} textAnchor="start" fill="rgba(167,139,250,0.5)" fontSize="9">
                    ${Math.round(maxCost * frac / 1000)}k
                  </text>
                )}
              </g>
            );
          })}

          {/* Target line */}
          <line x1={padX} y1={targetY} x2={chartW - padX} y2={targetY}
            stroke="#fbbf24" strokeWidth="1" strokeDasharray="6 3" opacity="0.6" />

          {/* Area fill gradient */}
          <defs>
            <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#trendGrad)" />

          {/* Cost line (secondary) */}
          {showCost && (
            <path d={costPath} fill="none" stroke="#a78bfa" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4 2" opacity="0.7" />
          )}

          {/* Hours Line */}
          <path d={linePath} fill="none" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Data points + X labels */}
          {points.map((p, i) => (
            <g key={i}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: "pointer" }}
            >
              <circle cx={p.x} cy={p.y} r={hovered === i ? 6 : 4}
                fill={hovered === i ? "#67e8f9" : "#22d3ee"}
                stroke="#0f172a" strokeWidth="2" />
              {showCost && (
                <circle cx={p.x} cy={p.costY} r={hovered === i ? 4 : 2.5}
                  fill={hovered === i ? "#c4b5fd" : "#a78bfa"}
                  stroke="#0f172a" strokeWidth="1.5" />
              )}
              <text x={p.x} y={chartH - 4} textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="9">
                W{p.week}
              </text>
            </g>
          ))}

          {/* Hover tooltip */}
          {hovered !== null && (
            <g>
              {/* Vertical guide line */}
              <line x1={points[hovered].x} y1={padY} x2={points[hovered].x} y2={chartH - padY}
                stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
              <rect x={points[hovered].x - 65} y={points[hovered].y - 52} width="130" height="42" rx="6"
                fill="#1e293b" stroke="#334155" strokeWidth="1" />
              <text x={points[hovered].x} y={points[hovered].y - 36} textAnchor="middle" fill="#f1f5f9" fontSize="11" fontWeight="600">
                第{data[hovered].week}週: {data[hovered].hours}hr
              </text>
              <text x={points[hovered].x} y={points[hovered].y - 22} textAnchor="middle" fill="#a78bfa" fontSize="9">
                成本 ${data[hovered].cost.toLocaleString()}
              </text>
              <text x={points[hovered].x} y={points[hovered].y - 10} textAnchor="middle" fill="#fbbf24" fontSize="9">
                {data[hovered].hours >= targetHours ? "✓ 達標" : `差 ${targetHours - data[hovered].hours}h`}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
