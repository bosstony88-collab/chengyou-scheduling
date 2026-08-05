import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { BookOpen, Pencil, Trash2, ArrowLeft, Plus, Search, Calendar, Clock, Users as UsersIcon, GraduationCap, CheckSquare, ArrowRightLeft } from "lucide-react";
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { BranchCardGrid } from "@/components/BranchCardGrid";
import { ScheduleTable } from "@/components/ScheduleTable";

const DEPARTMENTS = [
  { value: "junior_high", label: "國中部" },
  { value: "senior_high", label: "高中部" },
  { value: "english", label: "美語部" },
  { value: "elementary", label: "國小部" },
  { value: "other", label: "其他" },
];

const BRANCHES = ["建國", "福豐", "青溪", "慈文", "大有", "中路", "大成", "莊敬", "北門", "青二", "升大"];

type ViewLevel = 'branches' | 'list' | 'detail';

export default function CoursesPage() {
  const [level, setLevel] = useState<ViewLevel>('branches');
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [newCourse, setNewCourse] = useState({ name: "", subject: "", grade: "", department: "junior_high" as const, duration: 90, requiredCapacity: 40, branch: "" });
  const [editCourse, setEditCourse] = useState<any>(null);

  // Batch selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchBranchDialogOpen, setBatchBranchDialogOpen] = useState(false);
  const [batchTargetBranch, setBatchTargetBranch] = useState("");

  // Data queries
  const utils = trpc.useUtils();
  const { data: branchStats, isLoading: statsLoading } = trpc.branchStats.list.useQuery({ entity: 'courses' });
  const { data: rawCourses, refetch, isLoading: listLoading } = trpc.courses.list.useQuery(
    { branch: selectedBranch },
    { enabled: level !== 'branches' && !!selectedBranch }
  );
  const coursesList: any[] = Array.isArray(rawCourses) ? rawCourses : (rawCourses as any)?.items ?? [];

  const { data: courseSchedules, isLoading: schedulesLoading } = trpc.courses.schedules.useQuery(
    { id: selectedCourse?.id ?? 0 },
    { enabled: level === 'detail' && !!selectedCourse?.id }
  );

  // Mutations
  const createMutation = trpc.courses.create.useMutation({
    onSuccess: () => { refetch(); setDialogOpen(false); setNewCourse({ name: "", subject: "", grade: "", department: "junior_high", duration: 90, requiredCapacity: 40, branch: "" }); toast.success("課程新增成功"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const updateMutation = trpc.courses.update.useMutation({
    onSuccess: () => { refetch(); setEditDialogOpen(false); toast.success("課程資料已更新"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const deleteMutation = trpc.courses.delete.useMutation({
    onSuccess: () => { refetch(); setSelectedCourse(null); setLevel('list'); toast.success("課程已移除"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const batchDeleteMutation = trpc.courses.batchDelete.useMutation({
    onSuccess: (data) => { refetch(); utils.branchStats.list.invalidate(); setSelectedIds(new Set()); toast.success(`已批次移除 ${data.count} 門課程`); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const batchChangeBranchMutation = trpc.courses.batchChangeBranch.useMutation({
    onSuccess: (data) => { refetch(); utils.branchStats.list.invalidate(); setSelectedIds(new Set()); setBatchBranchDialogOpen(false); toast.success(`已將 ${data.count} 門課程轉移至 ${batchTargetBranch}`); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });

  // Navigation
  const goToBranch = (branch: string) => { setSelectedBranch(branch); setLevel('list'); setSearch(""); setSelectedIds(new Set()); };
  const goToDetail = (course: any) => { setSelectedCourse(course); setLevel('detail'); };
  const goBack = () => {
    if (level === 'detail') { setLevel('list'); setSelectedCourse(null); }
    else if (level === 'list') { setLevel('branches'); setSelectedBranch(''); setSelectedIds(new Set()); }
  };
  const openEdit = (course: any) => { setEditCourse({ ...course }); setEditDialogOpen(true); };
  const handleUpdate = () => {
    if (!editCourse) return;
    updateMutation.mutate({ id: editCourse.id, name: editCourse.name, subject: editCourse.subject, grade: editCourse.grade || undefined, department: editCourse.department, duration: editCourse.duration, requiredCapacity: editCourse.requiredCapacity, branch: editCourse.branch || undefined });
  };

  const filtered = useMemo(() => coursesList.filter((c: any) =>
    c.name.toLowerCase().includes(search.toLowerCase()) || c.subject?.toLowerCase().includes(search.toLowerCase())
  ), [coursesList, search]);

  // Batch selection helpers
  const toggleSelect = (id: number) => {
    setSelectedIds(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };
  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((c: any) => c.id)));
  };
  const isAllSelected = filtered.length > 0 && selectedIds.size === filtered.length;

  return (
    <>
      <div className="space-y-5">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {level !== 'branches' && (
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={goBack}><ArrowLeft className="w-4 h-4" /></Button>
            )}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center border border-blue-100/60">
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-800 tracking-tight">課程管理</h1>
                {level !== 'branches' && (
                  <Badge variant="outline" className="text-xs font-normal">
                    {selectedBranch}{level === 'detail' && selectedCourse && ` / ${selectedCourse.name}`}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {level === 'branches' && "選擇分校查看課程資料"}
                {level === 'list' && `${selectedBranch} 分校課程列表`}
                {level === 'detail' && "課程詳情與排課明細"}
              </p>
            </div>
          </div>
          {level === 'list' && (
            <Button onClick={() => { setNewCourse(p => ({ ...p, branch: selectedBranch })); setDialogOpen(true); }} size="sm" className="gap-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 shadow-md shadow-blue-200/40">
              <Plus className="w-4 h-4" /> 新增課程
            </Button>
          )}
        </motion.div>

        <AnimatePresence mode="wait">
          {/* L1: Branch Cards */}
          {level === 'branches' && (
            <motion.div key="branches" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <BranchCardGrid stats={branchStats ?? []} isLoading={statsLoading} entity="courses" onBranchClick={goToBranch} />
            </motion.div>
          )}

          {/* L2: Course List with Batch Operations */}
          {level === 'list' && (
            <motion.div key="list" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜尋課程名稱或科目..." className="pl-9 bg-white/80 border-slate-200/80" />
                </div>
              </div>

              {/* Batch action bar */}
              <AnimatePresence>
                {selectedIds.size > 0 && (
                  <motion.div initial={{ opacity: 0, y: -8, height: 0 }} animate={{ opacity: 1, y: 0, height: 'auto' }} exit={{ opacity: 0, y: -8, height: 0 }} className="mb-3 overflow-hidden">
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 border border-blue-200/60">
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-700">已選取 {selectedIds.size} 筆</span>
                      <div className="flex-1" />
                      <Button variant="outline" size="sm" className="gap-1.5 text-xs border-blue-200 text-blue-700 hover:bg-blue-100" onClick={() => { setBatchTargetBranch(""); setBatchBranchDialogOpen(true); }}>
                        <ArrowRightLeft className="w-3.5 h-3.5" /> 批次轉校
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-1.5 text-xs border-red-200 text-red-600 hover:bg-red-50">
                            <Trash2 className="w-3.5 h-3.5" /> 批次移除
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>確認批次移除？</AlertDialogTitle>
                            <AlertDialogDescription>將選取的 {selectedIds.size} 門課程標記為停用，此操作無法復原。</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>取消</AlertDialogCancel>
                            <AlertDialogAction onClick={() => batchDeleteMutation.mutate({ ids: Array.from(selectedIds) })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">確認移除</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      <Button variant="ghost" size="sm" className="text-xs text-slate-500" onClick={() => setSelectedIds(new Set())}>取消選取</Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {listLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="w-8 h-8 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <BookOpen className="w-10 h-10 text-slate-200 mb-2" />
                  <p className="text-sm text-slate-400">此分校尚無課程資料</p>
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden bg-white border border-slate-100 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/50">
                          <th className="w-10 p-4"><Checkbox checked={isAllSelected} onCheckedChange={toggleSelectAll} /></th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">課程名稱</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">科目</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">科別</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">年級</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">時長</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">容量</th>
                          <th className="text-right p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((course: any, i: number) => (
                          <motion.tr
                            key={course.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.02 }}
                            className={`border-b border-slate-50 hover:bg-blue-50/30 transition-colors cursor-pointer ${selectedIds.has(course.id) ? 'bg-blue-50/50' : ''}`}
                            onClick={() => goToDetail(course)}
                          >
                            <td className="w-10 p-4" onClick={e => e.stopPropagation()}>
                              <Checkbox checked={selectedIds.has(course.id)} onCheckedChange={() => toggleSelect(course.id)} />
                            </td>
                            <td className="p-4 font-medium text-blue-700">{course.name}</td>
                            <td className="p-4 text-slate-600">{course.subject}</td>
                            <td className="p-4 text-slate-500 text-xs">{DEPARTMENTS.find(d => d.value === course.department)?.label}</td>
                            <td className="p-4 text-slate-500 text-xs">{course.grade || "-"}</td>
                            <td className="p-4 text-slate-500 text-xs">{course.duration}分</td>
                            <td className="p-4 text-slate-500 text-xs">{course.requiredCapacity || "-"}</td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(course)}><Pencil className="w-3.5 h-3.5" /></Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>確認移除課程？</AlertDialogTitle>
                                      <AlertDialogDescription>將「{course.name}」標記為停用。</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => deleteMutation.mutate({ id: course.id })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">確認移除</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* L3: Course Detail + Schedules */}
          {level === 'detail' && selectedCourse && (
            <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-blue-500 to-indigo-600" />
                <div className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-blue-700 font-bold text-xl border border-blue-200/60">
                        <BookOpen className="w-7 h-7" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-slate-800">{selectedCourse.name}</h2>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">{selectedCourse.subject}</Badge>
                          <span className="text-xs text-slate-500">{DEPARTMENTS.find(d => d.value === selectedCourse.department)?.label}</span>
                          <span className="text-xs text-slate-400">· {selectedCourse.branch || "未分配"}</span>
                        </div>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => openEdit(selectedCourse)}><Pencil className="w-3.5 h-3.5 mr-1" /> 編輯</Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
                    <InfoCell icon={<GraduationCap className="w-4 h-4 text-purple-500" />} label="年級" value={selectedCourse.grade || "未設定"} />
                    <InfoCell icon={<Clock className="w-4 h-4 text-amber-500" />} label="時長" value={`${selectedCourse.duration} 分鐘`} />
                    <InfoCell icon={<UsersIcon className="w-4 h-4 text-emerald-500" />} label="容量" value={`${selectedCourse.requiredCapacity || 0} 人`} />
                    <InfoCell icon={<UsersIcon className="w-4 h-4 text-blue-500" />} label="已報名" value={`${selectedCourse.enrolledCount || 0} 人`} />
                  </div>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-500" />
                    <h3 className="text-sm font-semibold text-slate-700">排課明細</h3>
                    <Badge variant="secondary" className="text-[10px]">{courseSchedules?.length ?? 0} 堂</Badge>
                  </div>
                </div>
                <div className="p-4">
                  <ScheduleTable schedules={courseSchedules ?? []} isLoading={schedulesLoading} context="course" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>新增課程</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <Input placeholder="課程名稱" value={newCourse.name} onChange={e => setNewCourse(p => ({ ...p, name: e.target.value }))} />
            <Input placeholder="科目" value={newCourse.subject} onChange={e => setNewCourse(p => ({ ...p, subject: e.target.value }))} />
            <Input placeholder="年級" value={newCourse.grade} onChange={e => setNewCourse(p => ({ ...p, grade: e.target.value }))} />
            <Select value={newCourse.department} onValueChange={v => setNewCourse(p => ({ ...p, department: v as any }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DEPARTMENTS.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
            </Select>
            <Input type="number" placeholder="時長(分鐘)" value={newCourse.duration} onChange={e => setNewCourse(p => ({ ...p, duration: Number(e.target.value) }))} />
            <Input type="number" placeholder="容量" value={newCourse.requiredCapacity} onChange={e => setNewCourse(p => ({ ...p, requiredCapacity: Number(e.target.value) }))} />
            <Input placeholder="分校" value={newCourse.branch} onChange={e => setNewCourse(p => ({ ...p, branch: e.target.value }))} />
            <Button className="w-full" onClick={() => createMutation.mutate(newCourse)} disabled={!newCourse.name || !newCourse.subject || createMutation.isPending}>
              {createMutation.isPending ? "建立中..." : "確認新增"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>編輯課程資料</DialogTitle></DialogHeader>
          {editCourse && (
            <div className="space-y-4 mt-4">
              <Input placeholder="課程名稱" value={editCourse.name} onChange={e => setEditCourse((p: any) => ({ ...p, name: e.target.value }))} />
              <Input placeholder="科目" value={editCourse.subject || ""} onChange={e => setEditCourse((p: any) => ({ ...p, subject: e.target.value }))} />
              <Input placeholder="年級" value={editCourse.grade || ""} onChange={e => setEditCourse((p: any) => ({ ...p, grade: e.target.value }))} />
              <Select value={editCourse.department} onValueChange={v => setEditCourse((p: any) => ({ ...p, department: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DEPARTMENTS.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="number" placeholder="時長(分鐘)" value={editCourse.duration} onChange={e => setEditCourse((p: any) => ({ ...p, duration: Number(e.target.value) }))} />
              <Input type="number" placeholder="容量" value={editCourse.requiredCapacity || ""} onChange={e => setEditCourse((p: any) => ({ ...p, requiredCapacity: Number(e.target.value) }))} />
              <Input placeholder="分校" value={editCourse.branch || ""} onChange={e => setEditCourse((p: any) => ({ ...p, branch: e.target.value }))} />
              <Button className="w-full" onClick={handleUpdate} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "更新中..." : "儲存變更"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Batch Change Branch Dialog */}
      <Dialog open={batchBranchDialogOpen} onOpenChange={setBatchBranchDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>批次轉移分校</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <p className="text-sm text-slate-600">將選取的 <span className="font-bold text-blue-700">{selectedIds.size}</span> 門課程轉移至：</p>
            <Select value={batchTargetBranch} onValueChange={setBatchTargetBranch}>
              <SelectTrigger><SelectValue placeholder="選擇目標分校" /></SelectTrigger>
              <SelectContent>
                {BRANCHES.filter(b => b !== selectedBranch).map(b => (<SelectItem key={b} value={b}>{b}</SelectItem>))}
              </SelectContent>
            </Select>
            <Button className="w-full" disabled={!batchTargetBranch || batchChangeBranchMutation.isPending} onClick={() => batchChangeBranchMutation.mutate({ ids: Array.from(selectedIds), branch: batchTargetBranch })}>
              {batchChangeBranchMutation.isPending ? "轉移中..." : "確認轉移"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function InfoCell({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50/80 border border-slate-100">
      {icon}
      <div>
        <p className="text-[10px] text-slate-400">{label}</p>
        <p className="text-xs font-medium text-slate-700 truncate">{value}</p>
      </div>
    </div>
  );
}
