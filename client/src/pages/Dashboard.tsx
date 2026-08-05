import { trpc } from "@/lib/trpc";
import { Users, BookOpen, Building2, Calendar, UserPlus, AlertCircle, Mail, TrendingUp, ArrowUpRight, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const COLORS = ["#6366f1", "#06b6d4", "#8b5cf6", "#f59e0b", "#ec4899", "#10b981", "#ef4444"];

const GRADIENT_SETS = [
  { from: "from-indigo-50", to: "to-indigo-100/50", icon: "bg-indigo-100", iconText: "text-indigo-600", accent: "text-indigo-600" },
  { from: "from-cyan-50", to: "to-cyan-100/50", icon: "bg-cyan-100", iconText: "text-cyan-600", accent: "text-cyan-600" },
  { from: "from-violet-50", to: "to-violet-100/50", icon: "bg-violet-100", iconText: "text-violet-600", accent: "text-violet-600" },
  { from: "from-amber-50", to: "to-amber-100/50", icon: "bg-amber-100", iconText: "text-amber-600", accent: "text-amber-600" },
  { from: "from-emerald-50", to: "to-emerald-100/50", icon: "bg-emerald-100", iconText: "text-emerald-600", accent: "text-emerald-600" },
];

function KpiCard({ icon: Icon, label, value, gradient, delay }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  gradient: typeof GRADIENT_SETS[0];
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      whileHover={{ y: -3, scale: 1.01 }}
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${gradient.from} ${gradient.to} border border-white/60 p-5 shadow-sm hover:shadow-md transition-shadow`}
    >
      <div className="relative z-10 flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">{label}</p>
          <p className={`text-2xl font-bold ${gradient.accent}`}>{value.toLocaleString()}</p>
        </div>
        <div className={`w-10 h-10 rounded-xl ${gradient.icon} flex items-center justify-center shadow-sm`}>
          <Icon className={`w-5 h-5 ${gradient.iconText}`} />
        </div>
      </div>
      {/* Decorative circle */}
      <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-white/30 blur-sm" />
    </motion.div>
  );
}

function HealthBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-slate-600 font-medium">{label}</span>
        <span className={`font-bold ${value >= 80 ? "text-emerald-600" : value >= 50 ? "text-amber-600" : "text-red-600"}`}>{value}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 1.2, ease: [0.23, 1, 0.32, 1] }}
          className={`h-2 rounded-full ${color}`}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = trpc.dashboard.stats.useQuery(undefined, { staleTime: 60_000 });
  const { data: health } = trpc.teachers.dataHealth.useQuery(undefined, { staleTime: 60_000 });
  const { data: branchData } = trpc.dashboard.branchComparison.useQuery(undefined, { staleTime: 60_000 });
  const { data: funnel } = trpc.dashboard.recruitmentFunnel.useQuery(undefined, { staleTime: 60_000 });

  const funnelLabel: Record<string, string> = {
    draft: "草稿", pending: "待確認", confirmed: "已確認", disputed: "異議",
    applied: "已投遞", screening: "篩選中", interview: "面試中", offer: "已發Offer", hired: "已錄用", rejected: "未錄取",
  };

  const emailRate = health ? Math.round((health.emailComplete / Math.max(health.total, 1)) * 100) : 0;
  const branchRate = health ? Math.round((health.branchComplete / Math.max(health.total, 1)) * 100) : 0;
  const rateRate = health ? Math.round((health.hourlyRateComplete / Math.max(health.total, 1)) * 100) : 0;

  const confirmPieData = stats ? [
    { name: "草稿", count: stats.confirmFunnel.draft },
    { name: "待確認", count: stats.confirmFunnel.pending },
    { name: "已確認", count: stats.confirmFunnel.confirmed },
    { name: "異議", count: stats.confirmFunnel.disputed },
  ].filter(d => d.count > 0) : [];

  if (isLoading) {
    return (
      <>
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
            <p className="text-sm text-slate-400">載入儀表板...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md shadow-indigo-200">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">戰情儀表板</h1>
              <p className="text-xs text-slate-500">排課系統營運全覽</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs font-medium text-emerald-700">系統正常</span>
          </div>
        </motion.div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard icon={Users} label="在職教師" value={stats?.totalTeachers ?? 0} gradient={GRADIENT_SETS[0]} delay={0.05} />
          <KpiCard icon={BookOpen} label="開設課程" value={stats?.totalCourses ?? 0} gradient={GRADIENT_SETS[1]} delay={0.1} />
          {(stats?.totalStudents ?? 0) > 0 ? (
            <KpiCard icon={Building2} label="在校學生" value={stats?.totalStudents ?? 0} gradient={GRADIENT_SETS[2]} delay={0.15} />
          ) : (
            <div className="relative rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-4 flex flex-col items-center justify-center gap-1 opacity-60">
              <Building2 className="w-5 h-5 text-slate-400" />
              <span className="text-xs font-medium text-slate-500">在校學生</span>
              <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">尚未啟用</span>
            </div>
          )}
          {(stats?.totalCandidates ?? 0) > 0 ? (
            <KpiCard icon={UserPlus} label="待處理候選人" value={stats?.totalCandidates ?? 0} gradient={GRADIENT_SETS[3]} delay={0.2} />
          ) : (
            <div className="relative rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-4 flex flex-col items-center justify-center gap-1 opacity-60">
              <UserPlus className="w-5 h-5 text-slate-400" />
              <span className="text-xs font-medium text-slate-500">待處理候選人</span>
              <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">尚未啟用</span>
            </div>
          )}
          <KpiCard icon={Calendar} label="排課數量" value={stats?.totalSchedules ?? 0} gradient={GRADIENT_SETS[4]} delay={0.25} />
        </div>

        {/* Alerts + Health */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* 待辦提醒 */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50/80 to-orange-50/40 p-5 shadow-sm"
          >
            <div className="text-sm font-semibold text-amber-700 mb-3 flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
              </div>
              待辦提醒
            </div>
            <div className="space-y-2.5 text-sm">
              <Link href="/schedules" className="flex justify-between items-center text-slate-700 hover:text-amber-700 transition-colors group rounded-lg px-2 py-1.5 -mx-2 hover:bg-amber-50">
                <span>未確認排課</span>
                <span className="font-bold text-amber-600 flex items-center gap-1">
                  {stats?.confirmFunnel.draft ?? 0}
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </Link>
              {(stats?.totalCandidates ?? 0) > 0 && (
                <Link href="/recruitment" className="flex justify-between items-center text-slate-700 hover:text-amber-700 transition-colors group rounded-lg px-2 py-1.5 -mx-2 hover:bg-amber-50">
                  <span>待處理候選人</span>
                  <span className="font-bold text-amber-600 flex items-center gap-1">
                    {stats?.totalCandidates ?? 0}
                    <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </span>
                </Link>
              )}
              <Link href="/teachers" className="flex justify-between items-center text-slate-700 hover:text-amber-700 transition-colors group rounded-lg px-2 py-1.5 -mx-2 hover:bg-amber-50">
                <span>缺 Email 教師</span>
                <span className="font-bold text-amber-600 flex items-center gap-1">
                  {health?.missingEmail?.length ?? 0}
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </Link>
              {stats?.pendingConfirmations ? (
                <Link href="/schedules" className="flex justify-between items-center text-slate-700 hover:text-amber-700 transition-colors group rounded-lg px-2 py-1.5 -mx-2 hover:bg-amber-50">
                  <span>待教師確認排課</span>
                  <span className="font-bold text-amber-600 flex items-center gap-1">
                    {stats.pendingConfirmations}
                    <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </span>
                </Link>
              ) : null}
            </div>
          </motion.div>

          {/* 教師資料健康度 */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
          >
            <div className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center">
                <Mail className="w-3.5 h-3.5 text-blue-600" />
              </div>
              教師資料健康度
            </div>
            <div className="space-y-4">
              <HealthBar label="Email 完整率" value={emailRate} color="bg-gradient-to-r from-emerald-400 to-emerald-500" />
              <HealthBar label="分校完整率" value={branchRate} color="bg-gradient-to-r from-blue-400 to-blue-500" />
              <HealthBar label="時薪完整率" value={rateRate} color="bg-gradient-to-r from-violet-400 to-violet-500" />
            </div>
            {health && health.missingEmail.length > 0 && (
              <div className="mt-4 text-xs text-slate-500 bg-slate-50 rounded-lg p-2">
                缺 Email：{health.missingEmail.slice(0, 5).join("、")}{health.missingEmail.length > 5 ? `…等 ${health.missingEmail.length} 位` : ""}
              </div>
            )}
          </motion.div>
        </div>

        {/* Charts Row */}
        <div className="grid lg:grid-cols-3 gap-4">
          {/* 分校長條圖 */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, ease: [0.23, 1, 0.32, 1] }}
            className="lg:col-span-2 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
          >
            <div className="text-sm font-semibold text-slate-700 mb-4">各分校 課程數 / 教師數 / 排課數</div>
            {branchData && branchData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={branchData} barCategoryGap="20%">
                  <XAxis dataKey="branch" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "white",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
                    }}
                    cursor={{ fill: "rgba(99, 102, 241, 0.04)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="courses" name="課程" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="teachers" name="教師" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="schedules" name="排課" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-slate-400 text-sm">暫無分校數據</div>
            )}
          </motion.div>

          {/* 排課確認狀態圓餅圖 */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
          >
            <div className="text-sm font-semibold text-slate-700 mb-4">排課確認狀態</div>
            {confirmPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={confirmPieData}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    strokeWidth={2}
                    stroke="white"
                  >
                    {confirmPieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "white",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-slate-400 text-sm">暫無確認數據</div>
            )}
          </motion.div>
        </div>

        {/* Recruitment Funnel */}
        {funnel && funnel.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
          >
            <div className="text-sm font-semibold text-slate-700 mb-4">招募漏斗</div>
            <div className="flex gap-2 flex-wrap">
              {funnel.map((item, i) => (
                <motion.div
                  key={item.stage}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 + i * 0.05, ease: [0.23, 1, 0.32, 1] }}
                  className="flex-1 min-w-[100px] rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50/50 to-white p-3 text-center hover:shadow-sm transition-shadow"
                >
                  <div className="text-2xl font-bold" style={{ color: COLORS[i % COLORS.length] }}>{item.count}</div>
                  <div className="text-xs text-slate-500 mt-1 font-medium">{funnelLabel[item.stage] ?? item.stage}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, ease: [0.23, 1, 0.32, 1] }}
          className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
        >
          <h2 className="text-sm font-semibold text-slate-700 mb-4">快速操作</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "新增教師", icon: Users, path: "/teachers", color: "from-indigo-50 to-blue-50", iconColor: "text-indigo-600" },
              { label: "課表管理", icon: Calendar, path: "/branch-timetable", color: "from-cyan-50 to-teal-50", iconColor: "text-cyan-600" },
              { label: "招聘管理", icon: UserPlus, path: "/recruitment", color: "from-violet-50 to-purple-50", iconColor: "text-violet-600" },
              { label: "面試評分", icon: BookOpen, path: "/recruitment", color: "from-amber-50 to-orange-50", iconColor: "text-amber-600" },
            ].map((action) => (
              <Link
                key={action.label}
                href={action.path}
                className={`flex flex-col items-center gap-2.5 p-4 rounded-xl bg-gradient-to-br ${action.color} border border-white/60 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] group`}
              >
                <action.icon className={`w-6 h-6 ${action.iconColor} group-hover:scale-110 transition-transform`} />
                <span className="text-xs font-medium text-slate-600 group-hover:text-slate-800">{action.label}</span>
              </Link>
            ))}
          </div>
        </motion.div>
      </div>
    </>
  );
}
