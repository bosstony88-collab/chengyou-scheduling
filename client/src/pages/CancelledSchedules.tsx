import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArchiveRestore, RotateCcw, Calendar, Clock, Building2, User, BookOpen, Filter
} from "lucide-react";
import { toast } from "sonner";

const SEMESTERS = ["115-9", "115-2", "114-9", "114-2"];

export default function CancelledSchedules() {
  const [semester, setSemester] = useState("115-9");
  const [branch, setBranch] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const { data: branches } = trpc.warroom.branches.useQuery();
  const { data: schedules, isLoading, refetch } = trpc.schedules.listCancelled.useQuery(
    { semester, branch: branch || undefined }
  );
  const restoreMutation = trpc.schedules.restoreCancelled.useMutation({
    onSuccess: (result) => {
      toast.success(`成功恢復 ${result.restored} 筆排課`);
      setSelectedIds([]);
      refetch();
    },
    onError: (err) => toast.error("恢復失敗：" + err.message),
  });

  const handleSelectAll = () => {
    if (!schedules) return;
    if (selectedIds.length === schedules.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(schedules.map(s => s.id));
    }
  };

  const handleRestore = () => {
    if (selectedIds.length === 0) {
      toast.warning("請先選擇要恢復的排課");
      return;
    }
    restoreMutation.mutate({ ids: selectedIds });
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-slate-500 to-gray-600 rounded-xl shadow-lg shadow-slate-500/20">
            <ArchiveRestore className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">停用排課管理</h1>
            <p className="text-xs text-slate-500">查看與恢復已停用的排課記錄</p>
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

      {/* Action Bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex items-center justify-between bg-slate-50 rounded-lg p-3 border border-slate-100"
      >
        <div className="flex items-center gap-3">
          <Checkbox
            checked={schedules && selectedIds.length === schedules.length && schedules.length > 0}
            onCheckedChange={handleSelectAll}
          />
          <span className="text-sm text-slate-600">
            {selectedIds.length > 0 ? `已選 ${selectedIds.length} 筆` : `共 ${schedules?.length || 0} 筆停用排課`}
          </span>
        </div>
        <Button
          size="sm"
          onClick={handleRestore}
          disabled={selectedIds.length === 0 || restoreMutation.isPending}
          className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          恢復選取 ({selectedIds.length})
        </Button>
      </motion.div>

      {/* Schedule List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-400">載入停用排課...</p>
          </div>
        </div>
      ) : !schedules || schedules.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <ArchiveRestore className="w-12 h-12 text-slate-300 mb-3" />
            <p className="text-slate-500 font-medium">目前沒有停用的排課</p>
            <p className="text-xs text-slate-400 mt-1">所有排課均為活躍狀態</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {schedules.map((schedule, i) => (
            <motion.div
              key={schedule.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.02 }}
            >
              <Card className={`border transition-all cursor-pointer hover:shadow-md ${
                selectedIds.includes(schedule.id) ? "border-emerald-300 bg-emerald-50/50 shadow-sm" : "border-slate-100"
              }`}>
                <CardContent className="p-3 flex items-center gap-3">
                  <Checkbox
                    checked={selectedIds.includes(schedule.id)}
                    onCheckedChange={() => toggleSelect(schedule.id)}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-slate-800 truncate">
                        {schedule.courseName || "未知課程"}
                      </span>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {schedule.branch || "未分配"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {schedule.teacherName || "未指派"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {schedule.classroomName || "未指派"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        週{["日","一","二","三","四","五","六"][schedule.dayOfWeek] || schedule.dayOfWeek}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {schedule.startTime}-{schedule.endTime}
                      </span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="text-[10px] bg-slate-100 text-slate-500">
                    已停用
                  </Badge>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
