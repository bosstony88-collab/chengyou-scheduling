/**
 * ScheduleTable — 排課明細表格元件
 * L3 層：顯示某實體（教師/課程/教室）的所有排課明細
 */
import { motion } from "framer-motion";
import { Calendar, Clock, MapPin, User, BookOpen, Badge as BadgeIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const DAY_LABELS: Record<number, string> = {
  1: "週一", 2: "週二", 3: "週三", 4: "週四", 5: "週五", 6: "週六", 7: "週日",
};

interface ScheduleRow {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  semester: string;
  status: string;
  // Teacher schedules show course + classroom
  courseName?: string | null;
  courseSubject?: string | null;
  courseGrade?: string | null;
  classroomName?: string | null;
  classroomBranch?: string | null;
  // Course schedules show teacher + classroom
  teacherName?: string | null;
  teacherDepartment?: string | null;
}

interface ScheduleTableProps {
  schedules: ScheduleRow[];
  isLoading?: boolean;
  /** Which fields to show (depends on context) */
  context: 'teacher' | 'course' | 'classroom';
}

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "草稿", variant: "secondary" },
  confirmed: { label: "已確認", variant: "default" },
  published: { label: "已發布", variant: "default" },
  cancelled: { label: "已取消", variant: "destructive" },
};

export function ScheduleTable({ schedules, isLoading, context }: ScheduleTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!schedules || schedules.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <Calendar className="w-8 h-8 text-slate-200 mb-2" />
        <p className="text-sm text-slate-400">尚無排課記錄</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden border border-slate-100 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/50">
              <th className="text-left p-3 font-medium text-slate-500 text-xs">學期</th>
              <th className="text-left p-3 font-medium text-slate-500 text-xs">星期</th>
              <th className="text-left p-3 font-medium text-slate-500 text-xs">時段</th>
              {context !== 'course' && <th className="text-left p-3 font-medium text-slate-500 text-xs">課程</th>}
              {context !== 'teacher' && <th className="text-left p-3 font-medium text-slate-500 text-xs">教師</th>}
              {context !== 'classroom' && <th className="text-left p-3 font-medium text-slate-500 text-xs">教室</th>}
              <th className="text-left p-3 font-medium text-slate-500 text-xs">狀態</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((row, i) => (
              <motion.tr
                key={row.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.02 }}
                className="border-b border-slate-50 hover:bg-indigo-50/20 transition-colors"
              >
                <td className="p-3 text-slate-500 text-xs font-mono">{row.semester}</td>
                <td className="p-3">
                  <Badge variant="outline" className="text-xs">
                    {DAY_LABELS[row.dayOfWeek] || `Day ${row.dayOfWeek}`}
                  </Badge>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-1 text-slate-600">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span className="text-xs font-mono">{row.startTime} - {row.endTime}</span>
                  </div>
                </td>
                {context !== 'course' && (
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="w-3 h-3 text-blue-400" />
                      <span className="text-slate-700 text-xs font-medium">{row.courseName}</span>
                      {row.courseGrade && <span className="text-[10px] text-slate-400">({row.courseGrade})</span>}
                    </div>
                  </td>
                )}
                {context !== 'teacher' && (
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3 h-3 text-violet-400" />
                      <span className="text-slate-700 text-xs font-medium">{row.teacherName}</span>
                    </div>
                  </td>
                )}
                {context !== 'classroom' && (
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-emerald-400" />
                      <span className="text-slate-700 text-xs font-medium">{row.classroomName}</span>
                    </div>
                  </td>
                )}
                <td className="p-3">
                  <Badge variant={STATUS_MAP[row.status]?.variant || "secondary"} className="text-[10px]">
                    {STATUS_MAP[row.status]?.label || row.status}
                  </Badge>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
