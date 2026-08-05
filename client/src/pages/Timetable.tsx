import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Calendar, Users, ArrowLeftRight, BarChart3, Clock, MapPin, GripVertical } from "lucide-react";
import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const DAYS = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];
const DAY_COLORS = [
  "", 
  "from-blue-500/20 to-blue-600/10",
  "from-emerald-500/20 to-emerald-600/10",
  "from-violet-500/20 to-violet-600/10",
  "from-amber-500/20 to-amber-600/10",
  "from-rose-500/20 to-rose-600/10",
  "from-cyan-500/20 to-cyan-600/10",
  "from-pink-500/20 to-pink-600/10",
];

const TIME_SLOTS = [
  "09:00", "10:00", "11:00", "12:00", "13:00", "13:30",
  "14:00", "15:00", "16:00", "17:00", "18:00", "18:40",
  "19:00", "20:00", "21:00",
];

type ScheduleItem = {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  status: string;
  courseName: string;
  courseSubject: string;
  courseGrade: string | null;
  courseBranch: string | null;
  teacherName: string;
  classroomName: string;
  classroomBranch: string | null;
  courseId: number;
  teacherId: number;
  classroomId: number;
};

function getTimePosition(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h - 9) * 60 + m; // offset from 09:00
}

function getSubjectColor(subject: string): string {
  const colors: Record<string, string> = {
    "數學": "bg-blue-500/30 border-blue-400/50 text-blue-200",
    "英文": "bg-emerald-500/30 border-emerald-400/50 text-emerald-200",
    "國文": "bg-amber-500/30 border-amber-400/50 text-amber-200",
    "理化": "bg-violet-500/30 border-violet-400/50 text-violet-200",
    "自然": "bg-violet-500/30 border-violet-400/50 text-violet-200",
    "社會": "bg-rose-500/30 border-rose-400/50 text-rose-200",
    "物理": "bg-indigo-500/30 border-indigo-400/50 text-indigo-200",
    "化學": "bg-teal-500/30 border-teal-400/50 text-teal-200",
  };
  for (const [key, val] of Object.entries(colors)) {
    if (subject.includes(key)) return val;
  }
  return "bg-primary/20 border-primary/40 text-primary";
}

export default function TimetablePage() {
  const [semester, setSemester] = useState<string | undefined>(undefined);
  const [branch, setBranch] = useState<string>("");
  const [grade, setGrade] = useState<string>("");
  const [activeTab, setActiveTab] = useState("timetable");
  const [editDialog, setEditDialog] = useState(false);
  const [editItem, setEditItem] = useState<ScheduleItem | null>(null);
  const [editForm, setEditForm] = useState({ dayOfWeek: 1, startTime: "", endTime: "" });
  const [draggedId, setDraggedId] = useState<number | null>(null);

  const { data: semestersData } = trpc.schedules.semesters.useQuery();
  const activeSemester = semester ?? semestersData?.[0]?.semester ?? '115-9';
  const { data: rawTimetableData, refetch } = trpc.timetable.full.useQuery({ semester: activeSemester, branch: branch || undefined });
  // Client-side grade filter for flexibility
  const timetableData = useMemo(() => {
    if (!rawTimetableData) return undefined;
    if (!grade) return rawTimetableData;
    return rawTimetableData.filter(item => item.courseGrade?.includes(grade));
  }, [rawTimetableData, grade]);
  const { data: branches } = trpc.timetable.branches.useQuery({ semester: activeSemester });
  const { data: teacherStats } = trpc.timetable.teacherStats.useQuery({ semester: activeSemester, branch: branch || undefined });

  const moveMutation = trpc.timetable.move.useMutation({
    onSuccess: () => {
      refetch();
      setEditDialog(false);
      toast.success("調課成功！已更新課表");
    },
    onError: (err) => toast.error(sanitizeError(err)),
  });

  const handleEditClick = useCallback((item: ScheduleItem) => {
    setEditItem(item);
    setEditForm({ dayOfWeek: item.dayOfWeek, startTime: item.startTime, endTime: item.endTime });
    setEditDialog(true);
  }, []);

  const handleMove = () => {
    if (!editItem) return;
    moveMutation.mutate({
      scheduleId: editItem.id,
      dayOfWeek: editForm.dayOfWeek,
      startTime: editForm.startTime,
      endTime: editForm.endTime,
    });
  };

  // Group schedules by day for timetable view
  const schedulesByDay = useMemo(() => {
    const map = new Map<number, ScheduleItem[]>();
    for (let d = 1; d <= 7; d++) map.set(d, []);
    (timetableData ?? []).forEach(item => {
      const list = map.get(item.dayOfWeek) ?? [];
      list.push(item as ScheduleItem);
      map.set(item.dayOfWeek, list);
    });
    return map;
  }, [timetableData]);

  // Calculate lanes for overlapping items within each day
  const laneMap = useMemo(() => {
    const map = new Map<number, { lane: number; totalLanes: number }>();
    schedulesByDay.forEach((items) => {
      // Sort by start time
      const sorted = [...items].sort((a, b) => a.startTime.localeCompare(b.startTime));
      // Assign lanes using greedy interval scheduling
      const lanes: { endTime: string; id: number }[][] = [];
      sorted.forEach(item => {
        let placed = false;
        for (let l = 0; l < lanes.length; l++) {
          const lastInLane = lanes[l][lanes[l].length - 1];
          const lastEnd = items.find(i => i.id === lastInLane.id)?.endTime || "";
          if (item.startTime >= lastEnd) {
            lanes[l].push({ endTime: item.endTime, id: item.id });
            placed = true;
            break;
          }
        }
        if (!placed) {
          lanes.push([{ endTime: item.endTime, id: item.id }]);
        }
      });
      // Now determine totalLanes for each overlapping group
      sorted.forEach(item => {
        const laneIdx = lanes.findIndex(lane => lane.some(e => e.id === item.id));
        // Find all items that overlap with this one
        const overlapping = sorted.filter(other =>
          other.startTime < item.endTime && other.endTime > item.startTime
        );
        const maxLanes = Math.max(...overlapping.map(o => {
          const oLane = lanes.findIndex(lane => lane.some(e => e.id === o.id));
          return oLane + 1;
        }));
        map.set(item.id, { lane: laneIdx, totalLanes: maxLanes });
      });
    });
    return map;
  }, [schedulesByDay]);

  // Branch stats summary
  const branchSummary = useMemo(() => {
    if (!timetableData) return { total: 0, byBranch: new Map<string, number>() };
    const byBranch = new Map<string, number>();
    timetableData.forEach(item => {
      const b = item.courseBranch || "未分類";
      byBranch.set(b, (byBranch.get(b) ?? 0) + 1);
    });
    return { total: timetableData.length, byBranch };
  }, [timetableData]);

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Calendar className="w-6 h-6 text-primary" />
              課表管理
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              視覺化課表 · 師資配置分析 · 快速調課
            </p>
          </motion.div>
          <div className="flex gap-2 flex-wrap items-center">
            <Select value={activeSemester} onValueChange={v => setSemester(v)}>
              <SelectTrigger className="w-40 bg-secondary/50">
                <SelectValue placeholder="選擇學期" />
              </SelectTrigger>
              <SelectContent>
                {(semestersData ?? []).map(s => (
                  <SelectItem key={s.semester} value={s.semester}>
                    {s.semester}（{s.count} 筆）
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={branch || "all"} onValueChange={v => setBranch(v === "all" ? "" : v)}>
              <SelectTrigger className="w-32 bg-secondary/50">
                <SelectValue placeholder="全部分校" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部分校</SelectItem>
                {(branches ?? []).map(b => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={grade || "all"} onValueChange={v => setGrade(v === "all" ? "" : v)}>
              <SelectTrigger className="w-32 bg-secondary/50">
                <SelectValue placeholder="全部年級" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部年級</SelectItem>
                <SelectItem value="暑期先修">暑期先修</SelectItem>
                <SelectItem value="國一">國一</SelectItem>
                <SelectItem value="國二">國二</SelectItem>
                <SelectItem value="國三">國三</SelectItem>
                <SelectItem value="高一">高一</SelectItem>
                <SelectItem value="高二">高二</SelectItem>
                <SelectItem value="高三">高三</SelectItem>
                <SelectItem value="加強班">加強班</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Summary Cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-3"
        >
          <div className="glass rounded-xl p-4 card-3d">
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="w-4 h-4 text-chart-1" />
              <span className="text-xs text-muted-foreground">總排課數</span>
            </div>
            <p className="text-2xl font-bold">{branchSummary.total}</p>
          </div>
          <div className="glass rounded-xl p-4 card-3d">
            <div className="flex items-center gap-2 mb-1">
              <MapPin className="w-4 h-4 text-chart-2" />
              <span className="text-xs text-muted-foreground">涵蓋分校</span>
            </div>
            <p className="text-2xl font-bold">{branchSummary.byBranch.size}</p>
          </div>
          <div className="glass rounded-xl p-4 card-3d">
            <div className="flex items-center gap-2 mb-1">
              <Users className="w-4 h-4 text-chart-3" />
              <span className="text-xs text-muted-foreground">授課教師</span>
            </div>
            <p className="text-2xl font-bold">{teacherStats?.length ?? 0}</p>
          </div>
          <div className="glass rounded-xl p-4 card-3d">
            <div className="flex items-center gap-2 mb-1">
              <ArrowLeftRight className="w-4 h-4 text-chart-4" />
              <span className="text-xs text-muted-foreground">跨校支援</span>
            </div>
            <p className="text-2xl font-bold">{teacherStats?.filter(t => t.crossBranch).length ?? 0}</p>
          </div>
        </motion.div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-secondary/50 w-full justify-start">
            <TabsTrigger value="timetable" className="gap-2">
              <Calendar className="w-4 h-4" />視覺化課表
            </TabsTrigger>
            <TabsTrigger value="teachers" className="gap-2">
              <BarChart3 className="w-4 h-4" />師資配置
            </TabsTrigger>
          </TabsList>

          {/* Timetable Grid View */}
          <TabsContent value="timetable" className="mt-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="glass rounded-xl overflow-hidden"
            >
              <div className="overflow-x-auto">
                <div className="min-w-[900px]">
                  {/* Day Headers */}
                  <div className="grid grid-cols-7 border-b border-border">
                    {[1, 2, 3, 4, 5, 6, 7].map(day => (
                      <div key={day} className={`p-3 text-center font-medium text-sm bg-gradient-to-b ${DAY_COLORS[day]}`}>
                        {DAYS[day]}
                        <span className="block text-xs text-muted-foreground mt-0.5">
                          {(schedulesByDay.get(day) ?? []).length} 堂
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Time Grid */}
                  <div className="grid grid-cols-7 relative" style={{ minHeight: "720px" }}>
                    {[1, 2, 3, 4, 5, 6, 7].map(day => (
                      <div
                        key={day}
                        className="border-r border-border/30 relative p-1"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const id = Number(e.dataTransfer.getData("scheduleId"));
                          if (id && id !== draggedId) return;
                          if (id) {
                            const item = timetableData?.find(i => i.id === id);
                            if (item && item.dayOfWeek !== day) {
                              moveMutation.mutate({
                                scheduleId: id,
                                dayOfWeek: day,
                                startTime: item.startTime,
                                endTime: item.endTime,
                              });
                            }
                          }
                          setDraggedId(null);
                        }}
                      >
                        {(schedulesByDay.get(day) ?? []).map((item, idx) => {
                          const top = getTimePosition(item.startTime);
                          const height = getTimePosition(item.endTime) - top;
                          const isDragging = draggedId === item.id;
                          const laneInfo = laneMap.get(item.id) || { lane: 0, totalLanes: 1 };
                          const laneWidth = 100 / laneInfo.totalLanes;
                          const laneLeft = laneInfo.lane * laneWidth;
                          return (
                            <motion.div
                              key={item.id}
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: idx * 0.02 }}
                              draggable
                              onDragStart={(e: any) => {
                                setDraggedId(item.id);
                                e.dataTransfer.setData("scheduleId", String(item.id));
                                e.dataTransfer.effectAllowed = "move";
                              }}
                              onDragEnd={() => setDraggedId(null)}
                              className={[
                                `absolute rounded-lg border p-1 cursor-grab active:cursor-grabbing transition-all hover:shadow-lg hover:z-10`,
                                getSubjectColor(item.courseSubject),
                                isDragging ? "opacity-40 scale-95" : "",
                              ].join(" ")}
                              style={{
                                top: `${(top / 720) * 100}%`,
                                height: `${Math.max((height / 720) * 100, 5)}%`,
                                left: `${laneLeft}%`,
                                width: `${laneWidth - 1}%`,
                              }}
                              onClick={() => handleEditClick(item)}
                              title={`${item.courseName}\n${item.teacherName}\n${item.startTime}-${item.endTime}\n\n拖拉可換日`}
                            >
                              <div className="text-[10px] font-semibold truncate leading-tight">
                                {item.courseName.replace(`${item.courseBranch}-`, "")}
                              </div>
                              {laneInfo.totalLanes <= 2 && (
                                <div className="text-[9px] opacity-80 truncate">
                                  {item.teacherName}
                                </div>
                              )}
                              <div className="text-[9px] opacity-60 truncate">
                                {item.startTime}-{item.endTime}
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    ))}

                    {/* Time Labels (left overlay) */}
                    <div className="absolute left-0 top-0 bottom-0 w-0 pointer-events-none">
                      {TIME_SLOTS.map(time => {
                        const pos = getTimePosition(time);
                        return (
                          <div
                            key={time}
                            className="absolute -left-0 text-[9px] text-muted-foreground/50"
                            style={{ top: `${(pos / 720) * 100}%` }}
                          >
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Branch Distribution */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="glass rounded-xl p-4 mt-4"
            >
              <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                分校排課分布
              </h3>
              <div className="flex flex-wrap gap-2">
                {Array.from(branchSummary.byBranch.entries()).map(([b, count]) => (
                  <Badge
                    key={b}
                    variant="secondary"
                    className="cursor-pointer hover:bg-primary/20 transition-colors"
                    onClick={() => setBranch(b === branch ? "" : b)}
                  >
                    {b}: {count} 堂
                  </Badge>
                ))}
              </div>
            </motion.div>
          </TabsContent>

          {/* Teacher Stats View */}
          <TabsContent value="teachers" className="mt-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Teacher Stats Table */}
              <div className="glass rounded-xl overflow-hidden">
                <div className="p-4 border-b border-border/50">
                  <h3 className="font-medium flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-primary" />
                    師資授課時數統計
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="p-3 text-left font-medium text-muted-foreground">教師</th>
                        <th className="p-3 text-left font-medium text-muted-foreground">所屬分校</th>
                        <th className="p-3 text-center font-medium text-muted-foreground">堂數</th>
                        <th className="p-3 text-center font-medium text-muted-foreground">總時數</th>
                        <th className="p-3 text-center font-medium text-muted-foreground">跨校</th>
                        <th className="p-3 text-left font-medium text-muted-foreground">授課分校</th>
                        <th className="p-3 text-left font-medium text-muted-foreground">時數分布</th>
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence>
                        {(teacherStats ?? []).map((teacher, i) => (
                          <motion.tr
                            key={teacher.teacherId}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.03 }}
                            className="border-b border-border/30 hover:bg-secondary/30 transition-colors"
                          >
                            <td className="p-3 font-medium">{teacher.name}</td>
                            <td className="p-3 text-muted-foreground">{teacher.branch || "-"}</td>
                            <td className="p-3 text-center">{teacher.sessionCount}</td>
                            <td className="p-3 text-center">
                              <span className="font-semibold text-primary">{teacher.totalHours}h</span>
                            </td>
                            <td className="p-3 text-center">
                              {teacher.crossBranch ? (
                                <Badge variant="default" className="bg-amber-500/20 text-amber-300 border-amber-400/30">
                                  跨校
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-1">
                                {teacher.branchList.map(b => (
                                  <Badge key={b} variant="outline" className="text-[10px] px-1.5 py-0">
                                    {b}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                            <td className="p-3 w-40">
                              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all"
                                  style={{ width: `${Math.min((teacher.totalHours / 30) * 100, 100)}%` }}
                                />
                              </div>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cross-Branch Teachers Highlight */}
              {(teacherStats ?? []).filter(t => t.crossBranch).length > 0 && (
                <div className="glass rounded-xl p-4">
                  <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <ArrowLeftRight className="w-4 h-4 text-amber-400" />
                    跨校支援教師
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(teacherStats ?? []).filter(t => t.crossBranch).map(teacher => (
                      <motion.div
                        key={teacher.teacherId}
                        className="bg-secondary/30 rounded-lg p-3 border border-amber-400/20"
                        whileHover={{ scale: 1.02 }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm">{teacher.name}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {teacher.branchList.length} 校
                          </Badge>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {teacher.branchList.map(b => (
                            <span key={b} className="text-[10px] bg-amber-500/10 text-amber-300 px-1.5 py-0.5 rounded">
                              {b}
                            </span>
                          ))}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-1">
                          {teacher.sessionCount} 堂 · {teacher.totalHours}h/週
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </TabsContent>
        </Tabs>

        {/* Edit/Move Dialog */}
        <Dialog open={editDialog} onOpenChange={setEditDialog}>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <GripVertical className="w-5 h-5 text-primary" />
                調課 / 編輯時段
              </DialogTitle>
            </DialogHeader>
            {editItem && (
              <div className="space-y-4 mt-4">
                <div className="glass rounded-lg p-3">
                  <p className="text-sm font-medium">{editItem.courseName}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    教師：{editItem.teacherName} · 教室：{editItem.classroomName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    目前：{DAYS[editItem.dayOfWeek]} {editItem.startTime}-{editItem.endTime}
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="text-sm text-muted-foreground">調整至</label>
                  <Select value={String(editForm.dayOfWeek)} onValueChange={v => setEditForm(p => ({ ...p, dayOfWeek: Number(v) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7].map(d => (
                        <SelectItem key={d} value={String(d)}>{DAYS[d]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground">開始時間</label>
                      <Input type="time" value={editForm.startTime} onChange={e => setEditForm(p => ({ ...p, startTime: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">結束時間</label>
                      <Input type="time" value={editForm.endTime} onChange={e => setEditForm(p => ({ ...p, endTime: e.target.value }))} />
                    </div>
                  </div>
                </div>

                {/* 衝堂檢測提示 */}
                {editItem && timetableData && (() => {
                  const conflicts = timetableData.filter(item =>
                    item.id !== editItem.id &&
                    item.dayOfWeek === editForm.dayOfWeek &&
                    item.startTime < editForm.endTime &&
                    item.endTime > editForm.startTime &&
                    (item.teacherId === editItem.teacherId || item.classroomId === editItem.classroomId)
                  );
                  if (conflicts.length === 0) return null;
                  return (
                    <div className="rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-sm">
                      <p className="font-medium text-red-400 mb-1">⚠️ 衝堂警告</p>
                      {conflicts.map(c => (
                        <p key={c.id} className="text-xs text-red-300">
                          {c.courseName} ({c.teacherName}) {c.startTime}-{c.endTime}
                        </p>
                      ))}
                    </div>
                  );
                })()}

                <Button
                  className="w-full gap-2"
                  onClick={handleMove}
                  disabled={moveMutation.isPending}
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  {moveMutation.isPending ? "調課中..." : "確認調課"}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
