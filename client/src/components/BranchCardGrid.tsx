/**
 * BranchCardGrid — 分校卡片網格元件（升級版）
 * L1 層：顯示各分校的統計摘要卡片 + 迷你環形圖 + 進度條 + 排序/篩選
 */
import { motion, AnimatePresence } from "framer-motion";
import { Building2, Users, BookOpen, DoorOpen, Calendar, ArrowRight, ArrowUpDown, Filter } from "lucide-react";
import { ReactNode, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface BranchStat {
  branch: string;
  teacherCount: number;
  courseCount: number;
  classroomCount: number;
  scheduleCount: number;
  fillRate?: number;
  utilization?: number;
}

interface BranchCardGridProps {
  stats: BranchStat[];
  isLoading?: boolean;
  entity: 'teachers' | 'courses' | 'classrooms';
  onBranchClick: (branch: string) => void;
  headerExtra?: ReactNode;
}

const ENTITY_CONFIG = {
  teachers: {
    icon: Users,
    label: "教師",
    color: "violet",
    gradient: "from-violet-500 to-purple-600",
    lightGradient: "from-violet-50 to-purple-50",
    border: "border-violet-200",
    text: "text-violet-700",
    countKey: "teacherCount" as const,
  },
  courses: {
    icon: BookOpen,
    label: "課程",
    color: "blue",
    gradient: "from-blue-500 to-indigo-600",
    lightGradient: "from-blue-50 to-indigo-50",
    border: "border-blue-200",
    text: "text-blue-700",
    countKey: "courseCount" as const,
  },
  classrooms: {
    icon: DoorOpen,
    label: "教室",
    color: "emerald",
    gradient: "from-emerald-500 to-teal-600",
    lightGradient: "from-emerald-50 to-teal-50",
    border: "border-emerald-200",
    text: "text-emerald-700",
    countKey: "classroomCount" as const,
  },
};

// Branch group definitions
const BRANCH_GROUPS: Record<string, { label: string; branches: string[] }> = {
  all: { label: "全部分校", branches: [] },
  junior: { label: "國中部", branches: ["建國", "福豐", "青溪", "慈文", "大有", "中路", "大成"] },
  elementary: { label: "國小部", branches: ["莊敬", "北門", "青二", "慈文", "大有", "中路", "大成"] },
  senior: { label: "高中部", branches: ["升大"] },
};

type SortKey = 'scheduleCount' | 'teacherCount' | 'courseCount' | 'classroomCount' | 'fillRate' | 'utilization';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "scheduleCount", label: "排課數" },
  { value: "teacherCount", label: "教師數" },
  { value: "courseCount", label: "課程數" },
  { value: "classroomCount", label: "教室數" },
  { value: "fillRate", label: "填充率" },
  { value: "utilization", label: "使用率" },
];

export function BranchCardGrid({ stats, isLoading, entity, onBranchClick, headerExtra }: BranchCardGridProps) {
  const config = ENTITY_CONFIG[entity];
  const Icon = config.icon;
  const [sortBy, setSortBy] = useState<SortKey>('scheduleCount');
  const [groupFilter, setGroupFilter] = useState('all');

  const filteredAndSorted = useMemo(() => {
    let filtered = stats;
    if (groupFilter !== 'all') {
      const group = BRANCH_GROUPS[groupFilter];
      if (group) {
        filtered = stats.filter(s => group.branches.includes(s.branch));
      }
    }
    return [...filtered].sort((a, b) => (b[sortBy] ?? 0) - (a[sortBy] ?? 0));
  }, [stats, sortBy, groupFilter]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-52 rounded-2xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary bar + Sort/Filter controls */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${config.lightGradient} flex items-center justify-center border ${config.border}`}>
            <Icon className={`w-5 h-5 ${config.text}`} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-700">
              {groupFilter === 'all' ? `共 ${stats.length} 個分校` : `${BRANCH_GROUPS[groupFilter]?.label} (${filteredAndSorted.length} 校)`}
            </p>
            <p className="text-xs text-slate-400">
              {config.label}合計 {filteredAndSorted.reduce((s, b) => s + b[config.countKey], 0)} 筆
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Group filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <Select value={groupFilter} onValueChange={setGroupFilter}>
              <SelectTrigger className="h-8 text-xs w-[100px] border-slate-200">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(BRANCH_GROUPS).map(([key, { label }]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Sort */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
              <SelectTrigger className="h-8 text-xs w-[90px] border-slate-200">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {headerExtra}
        </div>
      </motion.div>

      {/* Branch Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <AnimatePresence mode="popLayout">
          {filteredAndSorted.map((stat, i) => (
            <motion.div
              key={stat.branch}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: i * 0.03, type: "spring", stiffness: 300, damping: 24 }}
              onClick={() => onBranchClick(stat.branch)}
              className="group relative rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-lg hover:border-slate-200 transition-all duration-200 cursor-pointer overflow-hidden active:scale-[0.97]"
            >
              {/* Top accent bar */}
              <div className={`h-1.5 bg-gradient-to-r ${config.gradient}`} />

              <div className="p-5">
                {/* Branch name + mini ring */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <h3 className="text-base font-bold text-slate-800">{stat.branch}</h3>
                  </div>
                  <MiniRing value={stat.fillRate ?? 0} size={36} color={config.color} />
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <StatCell
                    icon={<Users className="w-3.5 h-3.5 text-violet-500" />}
                    label="教師"
                    value={stat.teacherCount}
                    highlight={entity === 'teachers'}
                  />
                  <StatCell
                    icon={<BookOpen className="w-3.5 h-3.5 text-blue-500" />}
                    label="課程"
                    value={stat.courseCount}
                    highlight={entity === 'courses'}
                  />
                  <StatCell
                    icon={<DoorOpen className="w-3.5 h-3.5 text-emerald-500" />}
                    label="教室"
                    value={stat.classroomCount}
                    highlight={entity === 'classrooms'}
                  />
                  <StatCell
                    icon={<Calendar className="w-3.5 h-3.5 text-amber-500" />}
                    label="排課"
                    value={stat.scheduleCount}
                    highlight={false}
                  />
                </div>

                {/* Progress bars */}
                <div className="space-y-2">
                  <ProgressBar label="排課填充率" value={stat.fillRate ?? 0} color="blue" />
                  <ProgressBar label="教室使用率" value={stat.utilization ?? 0} color="emerald" />
                </div>

                {/* Arrow indicator */}
                <div className="flex justify-end mt-2">
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all" />
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {filteredAndSorted.length === 0 && (
        <div className="text-center py-12 text-slate-400">
          <Building2 className="w-10 h-10 mx-auto mb-2 opacity-40" />
          <p>此群組無分校資料</p>
        </div>
      )}
    </div>
  );
}

// ─── Mini Ring Chart (SVG) ───────────────────────────────────
function MiniRing({ value, size, color }: { value: number; size: number; color: string }) {
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  const colorMap: Record<string, string> = {
    violet: "#8b5cf6",
    blue: "#3b82f6",
    emerald: "#10b981",
  };
  const strokeColor = colorMap[color] || "#8b5cf6";

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
        />
      </svg>
      <span className="absolute text-[9px] font-bold text-slate-600">{value}%</span>
    </div>
  );
}

// ─── Progress Bar ────────────────────────────────────────────
function ProgressBar({ label, value, color }: { label: string; value: number; color: string }) {
  const bgMap: Record<string, string> = {
    blue: "bg-blue-500",
    emerald: "bg-emerald-500",
    violet: "bg-violet-500",
    amber: "bg-amber-500",
  };
  const barColor = bgMap[color] || "bg-blue-500";

  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-slate-400 w-16 shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${barColor}`}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
        />
      </div>
      <span className="text-[10px] font-medium text-slate-500 w-8 text-right">{value}%</span>
    </div>
  );
}

// ─── Stat Cell ───────────────────────────────────────────────
function StatCell({ icon, label, value, highlight }: { icon: ReactNode; label: string; value: number; highlight: boolean }) {
  return (
    <div className={`flex items-center gap-2 p-2 rounded-lg ${highlight ? 'bg-slate-50 ring-1 ring-slate-200' : ''}`}>
      {icon}
      <div>
        <p className={`text-sm font-bold ${highlight ? 'text-slate-900' : 'text-slate-700'}`}>{value}</p>
        <p className="text-[10px] text-slate-400">{label}</p>
      </div>
    </div>
  );
}
