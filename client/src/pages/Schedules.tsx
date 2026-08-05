import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Wand2, Mail, Send, CheckCircle } from "lucide-react";
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const DAYS = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];

export default function SchedulesPage() {
  const [semester, setSemester] = useState<string | undefined>(undefined);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [form, setForm] = useState({ courseId: 0, teacherId: 0, classroomId: 0, dayOfWeek: 1, startTime: "18:40", endTime: "20:10" });

  const { data: semestersData } = trpc.schedules.semesters.useQuery();
  const { data: schedulesData, refetch } = trpc.schedules.list.useQuery({ semester });
  const schedulesList = schedulesData?.items ?? (Array.isArray(schedulesData) ? schedulesData : []);
  const activeSemester = schedulesData?.semester ?? semester ?? '115-9';
  const { data: rawTeachers } = trpc.teachers.list.useQuery();
  const teachersList = Array.isArray(rawTeachers) ? rawTeachers : rawTeachers?.items ?? [];
  const { data: rawCourses } = trpc.courses.list.useQuery();
  const coursesList = Array.isArray(rawCourses) ? rawCourses : rawCourses?.items ?? [];
  const { data: classroomsList } = trpc.classrooms.list.useQuery();

  const createMutation = trpc.schedules.create.useMutation({
    onSuccess: () => { refetch(); setDialogOpen(false); toast.success("排課新增成功"); },
    onError: (err) => toast.error(sanitizeError(err)),
  });

  const autoScheduleMutation = trpc.schedules.autoSchedule.useMutation({
    onSuccess: (data) => {
      refetch();
      if (data.success) {
        toast.success(`AI 自動排課完成！成功排入 ${data.scheduled} 堂課`);
      } else {
        toast.warning(`部分排課完成：${data.scheduled} 堂成功，${data.unscheduled.length} 堂無法排入`);
      }
    },
    onError: (err) => toast.error(sanitizeError(err)),
  });

  const sendConfirmMutation = trpc.confirmations.send.useMutation({
    onSuccess: (data) => {
      refetch();
      setSelectedIds([]);
      if (data.emailPayloads && data.emailPayloads.length > 0) {
        toast.success(`已產生 ${data.sent} 筆確認記錄，${data.emailPayloads.length} 封確認信已準備發送`, {
          description: "請在 Gmail 確認發送",
          duration: 5000,
        });
      } else {
        toast.success(`已產生 ${data.sent} 筆確認記錄（部分教師無 Email）`);
      }
    },
    onError: (err) => toast.error(sanitizeError(err)),
  });

  const handleAutoSchedule = () => {
    if (!coursesList.length || !teachersList.length) {
      toast.error("請先新增課程與教師資料");
      return;
    }
    const requests = coursesList.slice(0, 10).map((course: any, i: number) => ({
      courseId: course.id,
      teacherId: teachersList[i % teachersList.length]?.id ?? 1,
      duration: course.duration,
      requiredCapacity: course.requiredCapacity ?? 30,
    }));
    autoScheduleMutation.mutate({ semester: activeSemester, requests });
  };

  const handleSendConfirmation = () => {
    if (selectedIds.length === 0) {
      toast.error("請先勾選要發送確認信的排課");
      return;
    }
    sendConfirmMutation.mutate({
      scheduleIds: selectedIds,
      baseUrl: window.location.origin,
    });
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const draftSchedules = useMemo(() => schedulesList.filter((s: any) => s.status === "draft"), [schedulesList]);

  const selectAllDrafts = () => {
    if (selectedIds.length === draftSchedules.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(draftSchedules.map(s => s.id));
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <h1 className="text-2xl font-bold">排課管理</h1>
            <p className="text-muted-foreground text-sm mt-1">課表編排與衝堂檢測</p>
          </motion.div>
          <div className="flex gap-2 flex-wrap">
            <Select value={semester ?? activeSemester} onValueChange={v => setSemester(v)}>
              <SelectTrigger className="w-32 bg-secondary/50"><SelectValue placeholder="選擇學期" /></SelectTrigger>
              <SelectContent>
                {(semestersData ?? []).map((s: any) => (
                  <SelectItem key={s.semester} value={s.semester}>{s.semester} ({s.count}筆)</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="secondary" className="gap-2" onClick={handleAutoSchedule} disabled={autoScheduleMutation.isPending}>
              <Wand2 className="w-4 h-4" />{autoScheduleMutation.isPending ? "排課中..." : "AI 自動排課"}
            </Button>
            {selectedIds.length > 0 && (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                <Button
                  variant="default"
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                  onClick={handleSendConfirmation}
                  disabled={sendConfirmMutation.isPending}
                >
                  <Mail className="w-4 h-4" />
                  {sendConfirmMutation.isPending ? "發送中..." : `發送確認信 (${selectedIds.length})`}
                </Button>
              </motion.div>
            )}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2"><Plus className="w-4 h-4" />手動排課</Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border">
                <DialogHeader><DialogTitle>手動排課</DialogTitle></DialogHeader>
                <div className="space-y-4 mt-4">
                  <Select onValueChange={v => setForm(p => ({ ...p, courseId: Number(v) }))}>
                    <SelectTrigger><SelectValue placeholder="選擇課程" /></SelectTrigger>
                    <SelectContent>{coursesList.map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select onValueChange={v => setForm(p => ({ ...p, teacherId: Number(v) }))}>
                    <SelectTrigger><SelectValue placeholder="選擇教師" /></SelectTrigger>
                    <SelectContent>{teachersList.map((t: any) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select onValueChange={v => setForm(p => ({ ...p, classroomId: Number(v) }))}>
                    <SelectTrigger><SelectValue placeholder="選擇教室" /></SelectTrigger>
                    <SelectContent>{(classroomsList ?? []).map(r => <SelectItem key={r.id} value={String(r.id)}>{r.name} ({r.capacity}人)</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={String(form.dayOfWeek)} onValueChange={v => setForm(p => ({ ...p, dayOfWeek: Number(v) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{[1,2,3,4,5,6].map(d => <SelectItem key={d} value={String(d)}>{DAYS[d]}</SelectItem>)}</SelectContent>
                  </Select>
                  <div className="grid grid-cols-2 gap-3">
                    <Input type="time" value={form.startTime} onChange={e => setForm(p => ({ ...p, startTime: e.target.value }))} />
                    <Input type="time" value={form.endTime} onChange={e => setForm(p => ({ ...p, endTime: e.target.value }))} />
                  </div>
                  <Button className="w-full" onClick={() => createMutation.mutate({ ...form, semester: activeSemester })} disabled={!form.courseId || createMutation.isPending}>
                    {createMutation.isPending ? "建立中..." : "確認排課"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Schedule Grid */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass rounded-xl overflow-hidden">
          {draftSchedules.length > 0 && (
            <div className="p-3 border-b border-border/50 flex items-center gap-3">
              <Checkbox
                checked={selectedIds.length === draftSchedules.length && draftSchedules.length > 0}
                onCheckedChange={selectAllDrafts}
              />
              <span className="text-xs text-muted-foreground">
                全選草稿 ({draftSchedules.length} 筆)
              </span>
              {selectedIds.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  已選 {selectedIds.length} 筆
                </Badge>
              )}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-3 w-10"></th>
                  <th className="p-3 text-left font-medium text-muted-foreground">星期</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">時段</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">課程</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">教師</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">教室</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">狀態</th>
                </tr>
              </thead>
              <tbody>
                {schedulesList.map((s: any, i: number) => (
                  <motion.tr
                    key={s.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className={`border-b border-border/50 hover:bg-secondary/30 transition-colors ${selectedIds.includes(s.id) ? "bg-primary/10" : ""}`}
                  >
                    <td className="p-3">
                      {s.status === "draft" && (
                        <Checkbox
                          checked={selectedIds.includes(s.id)}
                          onCheckedChange={() => toggleSelect(s.id)}
                        />
                      )}
                      {s.status === "confirmed" && (
                        <CheckCircle className="w-4 h-4 text-green-400" />
                      )}
                    </td>
                    <td className="p-3">{DAYS[s.dayOfWeek]}</td>
                    <td className="p-3">{s.startTime} - {s.endTime}</td>
                    <td className="p-3">{coursesList.find((c: any) => c.id === s.courseId)?.name || `#${s.courseId}`}</td>
                    <td className="p-3">{teachersList.find((t: any) => t.id === s.teacherId)?.name || `#${s.teacherId}`}</td>
                    <td className="p-3">{(classroomsList ?? []).find((r: any) => r.id === s.classroomId)?.name || `#${s.classroomId}`}</td>
                    <td className="p-3">
                      <Badge variant={s.status === "confirmed" ? "default" : s.status === "cancelled" ? "destructive" : "secondary"}>
                        {s.status === "confirmed" ? "已確認" : s.status === "cancelled" ? "已取消" : "草稿"}
                      </Badge>
                    </td>
                  </motion.tr>
                ))}
                {schedulesList.length === 0 && (
                  <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">本學期尚無排課資料</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Gmail Integration Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass rounded-xl p-4"
        >
          <div className="flex items-start gap-3">
            <Send className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <div>
              <h3 className="font-medium text-sm">Gmail 確認信流程</h3>
              <p className="text-xs text-muted-foreground mt-1">
                勾選草稿狀態的排課後，點擊「發送確認信」按鈕，系統將透過 Gmail 發送個人化確認信給每位教師。
                教師收到信件後可點擊連結確認或提出異議。確認信發送需要您的 Gmail 授權。
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}
