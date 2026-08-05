import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DatabaseZap, ShieldCheck, AlertTriangle, TrendingUp, Building2,
  CheckCircle2, XCircle, Lightbulb, BarChart3, Activity
} from "lucide-react";

const SEMESTERS = ["115-9", "115-2", "114-9", "114-2"];

export default function DataQuality() {
  const [semester, setSemester] = useState("115-9");
  const [branch, setBranch] = useState<string>("");

  const { data: branches } = trpc.warroom.branches.useQuery();
  const { data, isLoading } = trpc.warroom.dataQuality.useQuery(
    { semester, branch: branch || undefined },
    { refetchInterval: 30000 }
  );

  const overallScore = useMemo(() => {
    if (!data) return 0;
    const avgCompleteness = data.completeness.length
      ? data.completeness.reduce((s, c) => s + c.rate, 0) / data.completeness.length
      : 0;
    const conflictPenalty = data.conflicts * 10;
    const fillBonus = data.fillRate > 50 ? 10 : 0;
    return Math.max(0, Math.min(100, Math.round(avgCompleteness - conflictPenalty + fillBonus)));
  }, [data]);

  const scoreColor = overallScore >= 80 ? "text-emerald-400" : overallScore >= 60 ? "text-amber-400" : "text-red-400";
  const scoreBg = overallScore >= 80 ? "from-emerald-500/20 to-emerald-500/5" : overallScore >= 60 ? "from-amber-500/20 to-amber-500/5" : "from-red-500/20 to-red-500/5";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="w-12 h-12 border-2 border-teal-200 rounded-full" />
            <div className="absolute inset-0 w-12 h-12 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-sm text-slate-400">載入資料品質分析...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl shadow-lg shadow-teal-500/20">
            <DatabaseZap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">資料品質儀表板</h1>
            <p className="text-xs text-slate-500">即時監控系統資料完整性與健康狀態</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Select value={semester} onValueChange={setSemester}>
            <SelectTrigger className="w-32 h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SEMESTERS.map(s => (
                <SelectItem key={s} value={s}>{s} 學期</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={branch || "__all__"} onValueChange={v => setBranch(v === "__all__" ? "" : v)}>
            <SelectTrigger className="w-32 h-9 text-xs">
              <SelectValue placeholder="全部分校" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">全部分校</SelectItem>
              {(branches || []).map(b => (
                <SelectItem key={b} value={b}>{b}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* Overall Score */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
      >
        <Card className={`relative overflow-hidden border-0 shadow-xl bg-gradient-to-r ${scoreBg}`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-white/40 to-transparent" />
          <CardContent className="relative p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 mb-1">整體資料品質分數</p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-5xl font-black ${scoreColor}`}>{overallScore}</span>
                  <span className="text-lg text-slate-400">/100</span>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  {overallScore >= 80 ? "✨ 資料品質優良" : overallScore >= 60 ? "⚠️ 部分欄位需補齊" : "🔴 資料品質需要立即改善"}
                </p>
              </div>
              <div className="hidden md:block">
                <div className="relative w-28 h-28">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-200/50" />
                    <circle
                      cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8"
                      strokeDasharray={`${overallScore * 2.64} 264`}
                      strokeLinecap="round"
                      className={scoreColor}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ShieldCheck className={`w-8 h-8 ${scoreColor}`} />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "衝突數", value: data?.conflicts || 0, unit: "組", icon: AlertTriangle, color: data?.conflicts === 0 ? "emerald" : "red" },
          { label: "排課填充率", value: data?.fillRate || 0, unit: "%", icon: BarChart3, color: (data?.fillRate || 0) >= 50 ? "emerald" : "amber" },
          { label: "教室使用率", value: data?.roomUtil || 0, unit: "%", icon: Building2, color: (data?.roomUtil || 0) >= 40 ? "emerald" : "amber" },
          { label: "低招生課程", value: data?.lowEnrollCount || 0, unit: "門", icon: Activity, color: (data?.lowEnrollCount || 0) <= 20 ? "emerald" : "amber" },
        ].map((kpi, i) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.05 }}
          >
            <Card className="border border-slate-100 shadow-md hover:shadow-lg transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <kpi.icon className={`w-4 h-4 text-${kpi.color}-500`} />
                  <span className="text-xs text-slate-500">{kpi.label}</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className={`text-2xl font-bold text-${kpi.color}-600`}>{kpi.value}</span>
                  <span className="text-xs text-slate-400">{kpi.unit}</span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Completeness Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="border border-slate-100 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-teal-500" />
              教師資料完整率
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(data?.completeness || []).map((item, i) => (
              <motion.div
                key={item.field}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35 + i * 0.05 }}
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-700">{item.field}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">
                      缺失 {item.missing}/{item.total}
                    </span>
                    <Badge
                      variant={item.rate >= 80 ? "default" : item.rate >= 50 ? "secondary" : "destructive"}
                      className="text-xs px-1.5 py-0"
                    >
                      {item.rate}%
                    </Badge>
                  </div>
                </div>
                <div className="relative">
                  <Progress value={item.rate} className="h-2.5" />
                  {item.rate < 50 && (
                    <XCircle className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-red-400" />
                  )}
                </div>
              </motion.div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      {/* Recommendations */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <Card className="border border-slate-100 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-amber-500" />
              改善建議
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(data?.recommendations || []).map((rec, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.55 + i * 0.05 }}
                  className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100"
                >
                  <TrendingUp className="w-4 h-4 text-teal-500 mt-0.5 shrink-0" />
                  <span className="text-sm text-slate-700">{rec}</span>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
