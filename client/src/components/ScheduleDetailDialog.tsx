/**
 * ScheduleDetailDialog — 排課明細彈窗
 * 用於第三層下鑽：點擊 L2 明細行後顯示該筆紀錄的完整詳情
 * 支援教師/教室/課程/衝堂等多種 context
 */
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { Clock, MapPin, User, BookOpen, AlertTriangle, Calendar, ExternalLink } from "lucide-react";
import { useLocation } from "wouter";

interface ScheduleDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The drill row context: which entity to show details for */
  context: {
    type: "teacher" | "classroom" | "course" | "conflict" | "schedule";
    id: number;
    label?: string;
  } | null;
  semester: string;
}

const dayNames = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];

export function ScheduleDetailDialog({ open, onOpenChange, context, semester }: ScheduleDetailDialogProps) {
  const [, navigate] = useLocation();

  // Fetch schedules for the given entity
  const detailQuery = trpc.warroom.drillDetail.useQuery(
    { type: context?.type || "teacher", entityId: context?.id || 0, semester },
    { enabled: open && !!context }
  );

  const data = detailQuery.data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {context?.type === "teacher" && <User className="w-5 h-5 text-violet-500" />}
            {context?.type === "classroom" && <MapPin className="w-5 h-5 text-emerald-500" />}
            {context?.type === "course" && <BookOpen className="w-5 h-5 text-cyan-500" />}
            {context?.type === "conflict" && <AlertTriangle className="w-5 h-5 text-rose-500" />}
            <span>{context?.label || "明細"}</span>
          </DialogTitle>
        </DialogHeader>

        {detailQuery.isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-indigo-200 border-t-indigo-500 rounded-full animate-spin" />
          </div>
        )}

        {data && (
          <div className="space-y-4 mt-2">
            {/* Summary Stats */}
            {data.summary && (
              <div className="grid grid-cols-3 gap-3">
                {data.summary.map((stat: { label: string; value: string | number }, i: number) => (
                  <div key={i} className="text-center p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-lg font-bold text-slate-800">{stat.value}</p>
                    <p className="text-xs text-slate-400">{stat.label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Schedule List */}
            {data.schedules && data.schedules.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-600 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  排課明細 ({data.schedules.length} 筆)
                </h4>
                <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                  {data.schedules.map((s: any, i: number) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 rounded-lg bg-white border border-slate-100 hover:border-indigo-200 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-1.5 h-8 rounded-full flex-shrink-0 ${
                          s.hasConflict ? "bg-rose-500" : "bg-emerald-400"
                        }`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">
                            {s.courseName || "未命名課程"}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                            <span className="flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />
                              {dayNames[s.dayOfWeek]} {s.startTime}-{s.endTime}
                            </span>
                            {s.teacherName && (
                              <span className="flex items-center gap-0.5">
                                <User className="w-3 h-3" />
                                {s.teacherName}
                              </span>
                            )}
                            {s.classroomName && (
                              <span className="flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {s.classroomName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {s.hasConflict && (
                          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">衝堂</Badge>
                        )}
                        {s.grade && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{s.grade}</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.schedules && data.schedules.length === 0 && (
              <div className="text-center py-6 text-slate-400 text-sm">
                本學期無排課紀錄
              </div>
            )}

            {/* Action Button */}
            <div className="flex justify-end pt-2">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  onOpenChange(false);
                  navigate("/branch-timetable");
                }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                前往課表管理
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
