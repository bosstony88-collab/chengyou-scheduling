import { useState, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Printer, ArrowLeft, Search, User, Building2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// 節次時間對照表
const PERIODS = [
  { label: "第一節", time: "08:20-09:05" },
  { label: "第二節", time: "09:15-10:00" },
  { label: "第三節", time: "10:10-10:55" },
  { label: "第四節", time: "11:05-11:50" },
  { label: "午休", time: "12:00-13:00" },
  { label: "第五節", time: "13:10-13:55" },
  { label: "第六節", time: "14:05-14:50" },
  { label: "第七節", time: "15:00-15:45" },
  { label: "第八節", time: "15:55-16:40" },
  { label: "第九節", time: "16:50-17:35" },
  { label: "晚一", time: "18:30-19:15" },
  { label: "晚二", time: "19:25-20:10" },
  { label: "晚三", time: "20:20-21:05" },
];

const DAYS = ["一", "二", "三", "四", "五", "六", "日"];

// 科目色塊映射
const SUBJECT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "國文": { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
  "英文": { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  "數學": { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
  "理化": { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  "自然": { bg: "bg-green-50", text: "text-green-700", border: "border-green-200" },
  "社會": { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  "美語": { bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200" },
  "作文": { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },
};

function getSubjectColor(subject: string) {
  for (const [key, colors] of Object.entries(SUBJECT_COLORS)) {
    if (subject.includes(key)) return colors;
  }
  return { bg: "bg-slate-50", text: "text-slate-700", border: "border-slate-200" };
}

// 將時間映射到節次
function timeToperiodIndex(startTime: string): number {
  const idx = PERIODS.findIndex(p => p.time.split("-")[0] === startTime);
  if (idx >= 0) return idx;
  // 嘗試模糊匹配
  const [h, m] = startTime.split(":").map(Number);
  const minutes = h * 60 + m;
  for (let i = 0; i < PERIODS.length; i++) {
    const [ph, pm] = PERIODS[i].time.split("-")[0].split(":").map(Number);
    const pMinutes = ph * 60 + pm;
    if (Math.abs(minutes - pMinutes) <= 15) return i;
  }
  // 按時間順序插入
  for (let i = 0; i < PERIODS.length; i++) {
    const [ph, pm] = PERIODS[i].time.split("-")[0].split(":").map(Number);
    if (minutes < ph * 60 + pm) return Math.max(0, i - 1);
  }
  return PERIODS.length - 1;
}

export default function QuickQuery() {
  const [tab, setTab] = useState<"teacher" | "classroom">("classroom");
  const [selectedBranch, setSelectedBranch] = useState<string>("");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>("");
  const [showResult, setShowResult] = useState(false);
  const [queriedTeacherId, setQueriedTeacherId] = useState<number | null>(null);
  const [queriedClassroomId, setQueriedClassroomId] = useState<number | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // 取得學期列表
  const { data: semesters } = trpc.semesters.list.useQuery();
  const currentSemester = semesters?.[0]?.semester ?? "115-9";

  // 取得教師列表
  const { data: teachersData } = trpc.teachers.list.useQuery({ all: true });
  const teachersList = useMemo(() => {
    if (!teachersData) return [];
    const list = Array.isArray(teachersData) ? teachersData : teachersData.items ?? [];
    return list.filter((t: any) => t.status === "active");
  }, [teachersData]);

  // 取得教室列表
  const { data: classroomsData } = trpc.classrooms.list.useQuery({});
  const classroomsList = useMemo(() => {
    if (!classroomsData) return [];
    return classroomsData.filter((c: any) => c.isActive);
  }, [classroomsData]);

  // 按分校分組教師
  const teachersByBranch = useMemo(() => {
    const groups: Record<string, typeof teachersList> = {};
    teachersList.forEach((t: any) => {
      const branch = t.branch || "未指定";
      if (!groups[branch]) groups[branch] = [];
      groups[branch].push(t);
    });
    return groups;
  }, [teachersList]);

  // 按分校分組教室
  const classroomsByBranch = useMemo(() => {
    const groups: Record<string, typeof classroomsList> = {};
    classroomsList.forEach((c: any) => {
      const branch = c.branch || "未指定";
      if (!groups[branch]) groups[branch] = [];
      groups[branch].push(c);
    });
    return groups;
  }, [classroomsList]);

  // 取得所有分校
  const branches = useMemo(() => {
    const set = new Set<string>();
    teachersList.forEach((t: any) => t.branch && set.add(t.branch));
    classroomsList.forEach((c: any) => c.branch && set.add(c.branch));
    return Array.from(set).sort();
  }, [teachersList, classroomsList]);

  // 篩選後的教師/教室
  const filteredTeachers = useMemo(() => {
    if (!selectedBranch) return teachersList;
    return teachersList.filter((t: any) => t.branch === selectedBranch);
  }, [teachersList, selectedBranch]);

  const filteredClassrooms = useMemo(() => {
    if (!selectedBranch) return classroomsList;
    return classroomsList.filter((c: any) => c.branch === selectedBranch);
  }, [classroomsList, selectedBranch]);

  // 查詢結果
  const { data: teacherResult, isLoading: teacherLoading } = trpc.timetable.queryByTeacher.useQuery(
    { semester: currentSemester, teacherId: queriedTeacherId! },
    { enabled: showResult && queriedTeacherId !== null }
  );

  const { data: classroomResult, isLoading: classroomLoading } = trpc.timetable.queryByClassroom.useQuery(
    { semester: currentSemester, classroomId: queriedClassroomId! },
    { enabled: showResult && queriedClassroomId !== null }
  );

  const handleQuery = () => {
    if (tab === "teacher" && selectedTeacherId) {
      setQueriedTeacherId(Number(selectedTeacherId));
      setQueriedClassroomId(null);
      setShowResult(true);
    } else if (tab === "classroom" && selectedClassroomId) {
      setQueriedClassroomId(Number(selectedClassroomId));
      setQueriedTeacherId(null);
      setShowResult(true);
    }
  };

  const handleBack = () => {
    setShowResult(false);
    setQueriedTeacherId(null);
    setQueriedClassroomId(null);
  };

  const handlePrint = () => {
    window.print();
  };

  // 建構課表格子資料
  const timetableGrid = useMemo(() => {
    const entries = tab === "teacher" ? teacherResult?.entries : classroomResult?.entries;
    if (!entries) return {};
    const grid: Record<string, any> = {};
    entries.forEach((entry: any) => {
      const periodIdx = timeToperiodIndex(entry.startTime);
      const key = `${periodIdx}-${entry.dayOfWeek}`;
      grid[key] = entry;
    });
    return grid;
  }, [tab, teacherResult, classroomResult]);

  const isLoading = teacherLoading || classroomLoading;
  const resultTitle = tab === "teacher"
    ? teacherResult?.teacher ? `${teacherResult.teacher.name} 老師課表` : "查無資料"
    : classroomResult?.classroom ? `${classroomResult.classroom.name} 教室課表` : "查無資料";
  const resultSubtitle = tab === "teacher"
    ? teacherResult?.teacher?.branch ? `分校：${teacherResult.teacher.branch}` : ""
    : classroomResult?.classroom?.branch ? `分校：${classroomResult.classroom.branch}　容量：${classroomResult.classroom.capacity} 人` : "";

  return (
    <>
      <div className="p-4 md:p-6 max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          {!showResult ? (
            <motion.div
              key="query"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              {/* 查詢面板 */}
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                  <Search className="w-6 h-6 text-indigo-500" />
                  快速查詢
                </h1>
                <p className="text-slate-500 mt-1">選擇教師或教室，即時查看課表安排</p>
              </div>

              <Card className="shadow-lg border-0 bg-white/80 backdrop-blur">
                <CardContent className="p-6">
                  <Tabs value={tab} onValueChange={(v) => { setTab(v as any); setSelectedBranch(""); setSelectedTeacherId(""); setSelectedClassroomId(""); }}>
                    <TabsList className="grid w-full grid-cols-2 mb-6">
                      <TabsTrigger value="classroom" className="flex items-center gap-2">
                        <Building2 className="w-4 h-4" />
                        教室查詢
                      </TabsTrigger>
                      <TabsTrigger value="teacher" className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        教師查詢
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="classroom" className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-slate-600 mb-2 block">選擇分校</label>
                          <Select value={selectedBranch} onValueChange={(v) => { setSelectedBranch(v); setSelectedClassroomId(""); }}>
                            <SelectTrigger>
                              <SelectValue placeholder="全部分校" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">全部分校</SelectItem>
                              {branches.map(b => (
                                <SelectItem key={b} value={b}>{b}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-600 mb-2 block">選擇教室</label>
                          <Select value={selectedClassroomId} onValueChange={setSelectedClassroomId}>
                            <SelectTrigger>
                              <SelectValue placeholder="請選擇教室" />
                            </SelectTrigger>
                            <SelectContent>
                              {selectedBranch && selectedBranch !== "all" ? (
                                filteredClassrooms.map((c: any) => (
                                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                                ))
                              ) : (
                                Object.entries(classroomsByBranch).map(([branch, rooms]) => (
                                  <div key={branch}>
                                    <div className="px-2 py-1.5 text-xs font-semibold text-slate-400 uppercase">{branch}</div>
                                    {(rooms as any[]).map((c: any) => (
                                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                                    ))}
                                  </div>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </TabsContent>

                    <TabsContent value="teacher" className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-slate-600 mb-2 block">選擇分校</label>
                          <Select value={selectedBranch} onValueChange={(v) => { setSelectedBranch(v); setSelectedTeacherId(""); }}>
                            <SelectTrigger>
                              <SelectValue placeholder="全部分校" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">全部分校</SelectItem>
                              {branches.map(b => (
                                <SelectItem key={b} value={b}>{b}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-600 mb-2 block">選擇教師</label>
                          <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
                            <SelectTrigger>
                              <SelectValue placeholder="請選擇教師" />
                            </SelectTrigger>
                            <SelectContent>
                              {selectedBranch && selectedBranch !== "all" ? (
                                filteredTeachers.map((t: any) => (
                                  <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                                ))
                              ) : (
                                Object.entries(teachersByBranch).map(([branch, teachers]) => (
                                  <div key={branch}>
                                    <div className="px-2 py-1.5 text-xs font-semibold text-slate-400 uppercase">{branch}</div>
                                    {(teachers as any[]).map((t: any) => (
                                      <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                                    ))}
                                  </div>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>

                  <div className="mt-6 flex justify-center">
                    <Button
                      size="lg"
                      onClick={handleQuery}
                      disabled={tab === "teacher" ? !selectedTeacherId : !selectedClassroomId}
                      className="px-8 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white shadow-lg"
                    >
                      <Search className="w-4 h-4 mr-2" />
                      查詢課表
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* 學期資訊 */}
              <div className="mt-4 text-center">
                <Badge variant="outline" className="text-slate-500">
                  當前學期：{currentSemester}
                </Badge>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              {/* 結果面板 */}
              <div className="flex items-center justify-between mb-4 print:hidden">
                <Button variant="ghost" onClick={handleBack} className="flex items-center gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  返回查詢
                </Button>
                <Button variant="outline" onClick={handlePrint} className="flex items-center gap-2">
                  <Printer className="w-4 h-4" />
                  列印課表
                </Button>
              </div>

              <div ref={printRef}>
                <Card className="shadow-lg border-0 bg-white/90 backdrop-blur">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-xl text-slate-800">{resultTitle}</CardTitle>
                        {resultSubtitle && <p className="text-sm text-slate-500 mt-1">{resultSubtitle}</p>}
                      </div>
                      <Badge className="bg-indigo-100 text-indigo-700">{currentSemester}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4">
                    {isLoading ? (
                      <div className="flex items-center justify-center h-64">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr>
                              <th className="border border-slate-200 bg-slate-50 p-2 w-24 text-center font-semibold text-slate-600">
                                節次
                              </th>
                              {DAYS.map(day => (
                                <th key={day} className="border border-slate-200 bg-slate-50 p-2 text-center font-semibold text-slate-600 min-w-[100px]">
                                  星期{day}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {PERIODS.map((period, pIdx) => (
                              <tr key={pIdx} className={period.label === "午休" ? "bg-slate-50/50" : ""}>
                                <td className="border border-slate-200 p-1.5 text-center">
                                  <div className="font-medium text-slate-700 text-xs">{period.label}</div>
                                  <div className="text-[10px] text-slate-400">{period.time}</div>
                                </td>
                                {DAYS.map((_, dayIdx) => {
                                  const key = `${pIdx}-${dayIdx + 1}`;
                                  const entry = timetableGrid[key];
                                  if (!entry) {
                                    return <td key={dayIdx} className="border border-slate-100 p-1"></td>;
                                  }
                                  const subject = entry.courseSubject || entry.courseName || "";
                                  const colors = getSubjectColor(subject);
                                  return (
                                    <td key={dayIdx} className={`border border-slate-100 p-1`}>
                                      <motion.div
                                        initial={{ scale: 0.9, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        transition={{ delay: pIdx * 0.02 + dayIdx * 0.03, type: "spring", stiffness: 400, damping: 25 }}
                                        className={`rounded-md p-1.5 ${colors.bg} border ${colors.border} cursor-default hover:shadow-md transition-shadow`}
                                      >
                                        <div className={`font-semibold text-xs ${colors.text} truncate`}>
                                          {entry.courseName}
                                        </div>
                                        <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                          {tab === "classroom" ? entry.teacherName : entry.classroomName}
                                        </div>
                                      </motion.div>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* 無資料提示 */}
                    {!isLoading && Object.keys(timetableGrid).length === 0 && (
                      <div className="text-center py-12 text-slate-400">
                        <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p>此學期尚無排課資料</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* 圖例 */}
                {Object.keys(timetableGrid).length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    {Object.entries(SUBJECT_COLORS).map(([subject, colors]) => (
                      <div key={subject} className={`flex items-center gap-1.5 px-2 py-1 rounded ${colors.bg} border ${colors.border}`}>
                        <div className={`w-2.5 h-2.5 rounded-sm ${colors.bg} border ${colors.border}`}></div>
                        <span className={`text-xs ${colors.text}`}>{subject}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 列印樣式 */}
      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          body { background: white !important; }
          nav, aside, header { display: none !important; }
        }
      `}</style>
    </>
  );
}
