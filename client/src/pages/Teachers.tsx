import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Users, Pencil, Trash2, Mail, Phone, Building, Clock, ArrowLeft, Plus, Search, Calendar, CheckSquare, ArrowRightLeft } from "lucide-react";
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

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
  active: { label: "在職", variant: "default" },
  inactive: { label: "離職", variant: "destructive" },
  on_leave: { label: "請假", variant: "secondary" },
};

const BRANCHES = ["建國", "福豐", "青溪", "慈文", "大有", "中路", "大成", "莊敬", "北門", "青二", "升大"];

type ViewLevel = 'branches' | 'list' | 'detail';

export default function TeachersPage() {
  const [level, setLevel] = useState<ViewLevel>('branches');
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [newTeacher, setNewTeacher] = useState({ name: "", email: "", phone: "", department: "junior_high" as const, branch: "" });
  const [editTeacher, setEditTeacher] = useState<any>(null);

  // Batch selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchBranchDialogOpen, setBatchBranchDialogOpen] = useState(false);
  const [batchTargetBranch, setBatchTargetBranch] = useState("");

  // Data queries
  const utils = trpc.useUtils();
  const { data: branchStats, isLoading: statsLoading } = trpc.branchStats.list.useQuery({ entity: 'teachers' });
  const { data: rawTeachers, refetch, isLoading: listLoading } = trpc.teachers.list.useQuery(
    { branch: selectedBranch },
    { enabled: level !== 'branches' && !!selectedBranch }
  );
  const teachersList: any[] = Array.isArray(rawTeachers) ? rawTeachers : (rawTeachers as any)?.items ?? [];

  const { data: teacherSchedules, isLoading: schedulesLoading } = trpc.teachers.schedules.useQuery(
    { id: selectedTeacher?.id ?? 0 },
    { enabled: level === 'detail' && !!selectedTeacher?.id }
  );

  // Mutations
  const createMutation = trpc.teachers.create.useMutation({
    onSuccess: () => { refetch(); setDialogOpen(false); setNewTeacher({ name: "", email: "", phone: "", department: "junior_high", branch: "" }); toast.success("教師新增成功"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const updateMutation = trpc.teachers.update.useMutation({
    onSuccess: () => { refetch(); setEditDialogOpen(false); toast.success("教師資料已更新"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const deleteMutation = trpc.teachers.delete.useMutation({
    onSuccess: () => { refetch(); setSelectedTeacher(null); setLevel('list'); toast.success("教師已移除"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const batchDeleteMutation = trpc.teachers.batchDelete.useMutation({
    onSuccess: (data) => { refetch(); utils.branchStats.list.invalidate(); setSelectedIds(new Set()); toast.success(`已批次移除 ${data.count} 位教師`); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const batchChangeBranchMutation = trpc.teachers.batchChangeBranch.useMutation({
    onSuccess: (data) => { refetch(); utils.branchStats.list.invalidate(); setSelectedIds(new Set()); setBatchBranchDialogOpen(false); toast.success(`已將 ${data.count} 位教師轉移至 ${batchTargetBranch}`); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });

  // Navigation handlers
  const goToBranch = (branch: string) => { setSelectedBranch(branch); setLevel('list'); setSearch(""); setSelectedIds(new Set()); };
  const goToDetail = (teacher: any) => { setSelectedTeacher(teacher); setLevel('detail'); };
  const goBack = () => {
    if (level === 'detail') { setLevel('list'); setSelectedTeacher(null); }
    else if (level === 'list') { setLevel('branches'); setSelectedBranch(''); setSelectedIds(new Set()); }
  };
  const openEdit = (teacher: any) => { setEditTeacher({ ...teacher }); setEditDialogOpen(true); };
  const handleUpdate = () => {
    if (!editTeacher) return;
    updateMutation.mutate({ id: editTeacher.id, name: editTeacher.name, email: editTeacher.email || undefined, phone: editTeacher.phone || undefined, department: editTeacher.department, branch: editTeacher.branch || undefined, status: editTeacher.status });
  };

  const filtered = useMemo(() => teachersList.filter((t: any) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    (t.email?.toLowerCase().includes(search.toLowerCase()))
  ), [teachersList, search]);

  // Batch selection helpers
  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((t: any) => t.id)));
  };
  const isAllSelected = filtered.length > 0 && selectedIds.size === filtered.length;

  return (
    <>
      <div className="space-y-5">
        {/* Page Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {level !== 'branches' && (
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={goBack}>
                <ArrowLeft className="w-4 h-4" />
              </Button>
            )}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-50 to-purple-50 flex items-center justify-center border border-violet-100/60">
              <Users className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-800 tracking-tight">師資管理</h1>
                {level !== 'branches' && (
                  <Badge variant="outline" className="text-xs font-normal">
                    {selectedBranch}{level === 'detail' && selectedTeacher && ` / ${selectedTeacher.name}`}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {level === 'branches' && "選擇分校查看教師資料"}
                {level === 'list' && `${selectedBranch} 分校教師列表`}
                {level === 'detail' && "教師詳情與排課明細"}
              </p>
            </div>
          </div>
          {level === 'list' && (
            <Button onClick={() => { setNewTeacher(p => ({ ...p, branch: selectedBranch })); setDialogOpen(true); }} size="sm" className="gap-1.5 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 shadow-md shadow-violet-200/40">
              <Plus className="w-4 h-4" /> 新增教師
            </Button>
          )}
        </motion.div>

        {/* ═══ L1: Branch Cards ═══ */}
        <AnimatePresence mode="wait">
          {level === 'branches' && (
            <motion.div key="branches" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <BranchCardGrid stats={branchStats ?? []} isLoading={statsLoading} entity="teachers" onBranchClick={goToBranch} />
            </motion.div>
          )}

          {/* ═══ L2: Teacher List with Batch Operations ═══ */}
          {level === 'list' && (
            <motion.div key="list" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              {/* Search + Batch toolbar */}
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜尋教師姓名或 Email..." className="pl-9 bg-white/80 border-slate-200/80" />
                </div>
              </div>

              {/* Batch action bar */}
              <AnimatePresence>
                {selectedIds.size > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -8, height: 0 }}
                    className="mb-3 overflow-hidden"
                  >
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-violet-50 border border-violet-200/60">
                      <CheckSquare className="w-4 h-4 text-violet-600" />
                      <span className="text-sm font-medium text-violet-700">已選取 {selectedIds.size} 筆</span>
                      <div className="flex-1" />
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-xs border-violet-200 text-violet-700 hover:bg-violet-100"
                        onClick={() => { setBatchTargetBranch(""); setBatchBranchDialogOpen(true); }}
                      >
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
                            <AlertDialogDescription>將選取的 {selectedIds.size} 位教師標記為離職狀態，此操作無法復原。</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>取消</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => batchDeleteMutation.mutate({ ids: Array.from(selectedIds) })}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >確認移除</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      <Button variant="ghost" size="sm" className="text-xs text-slate-500" onClick={() => setSelectedIds(new Set())}>
                        取消選取
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {listLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="w-8 h-8 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Users className="w-10 h-10 text-slate-200 mb-2" />
                  <p className="text-sm text-slate-400">此分校尚無教師資料</p>
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden bg-white border border-slate-100 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/50">
                          <th className="w-10 p-4">
                            <Checkbox checked={isAllSelected} onCheckedChange={toggleSelectAll} />
                          </th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">姓名</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">科別</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">狀態</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">Email</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">時薪</th>
                          <th className="text-right p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((teacher: any, i: number) => (
                          <motion.tr
                            key={teacher.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.02 }}
                            className={`border-b border-slate-50 hover:bg-violet-50/30 transition-colors cursor-pointer ${selectedIds.has(teacher.id) ? 'bg-violet-50/50' : ''}`}
                            onClick={() => goToDetail(teacher)}
                          >
                            <td className="w-10 p-4" onClick={e => e.stopPropagation()}>
                              <Checkbox checked={selectedIds.has(teacher.id)} onCheckedChange={() => toggleSelect(teacher.id)} />
                            </td>
                            <td className="p-4 font-medium text-violet-700">{teacher.name}</td>
                            <td className="p-4 text-slate-600">{DEPARTMENTS.find(d => d.value === teacher.department)?.label}</td>
                            <td className="p-4">
                              <Badge variant={STATUS_MAP[teacher.status]?.variant || "default"}>
                                {STATUS_MAP[teacher.status]?.label || teacher.status}
                              </Badge>
                            </td>
                            <td className="p-4 text-slate-400 text-xs">{teacher.email || "-"}</td>
                            <td className="p-4 text-slate-600 text-xs">{teacher.hourlyRate ? `$${teacher.hourlyRate}` : "-"}</td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(teacher)}>
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>確認移除教師？</AlertDialogTitle>
                                      <AlertDialogDescription>將「{teacher.name}」標記為離職狀態。</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => deleteMutation.mutate({ id: teacher.id })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">確認移除</AlertDialogAction>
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

          {/* ═══ L3: Teacher Detail + Schedules ═══ */}
          {level === 'detail' && selectedTeacher && (
            <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-violet-500 to-purple-600" />
                <div className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-purple-100 flex items-center justify-center text-violet-700 font-bold text-2xl border border-violet-200/60">
                        {selectedTeacher.name?.charAt(0)}
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-slate-800">{selectedTeacher.name}</h2>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={STATUS_MAP[selectedTeacher.status]?.variant || "default"}>
                            {STATUS_MAP[selectedTeacher.status]?.label || selectedTeacher.status}
                          </Badge>
                          <span className="text-xs text-slate-500">{DEPARTMENTS.find(d => d.value === selectedTeacher.department)?.label}</span>
                          <span className="text-xs text-slate-400">· {selectedTeacher.branch || "未分配"}</span>
                        </div>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => openEdit(selectedTeacher)}>
                      <Pencil className="w-3.5 h-3.5 mr-1" /> 編輯
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
                    <InfoCell icon={<Mail className="w-4 h-4 text-blue-500" />} label="Email" value={selectedTeacher.email || "未填寫"} />
                    <InfoCell icon={<Phone className="w-4 h-4 text-emerald-500" />} label="電話" value={selectedTeacher.phone || "未填寫"} />
                    <InfoCell icon={<Building className="w-4 h-4 text-amber-500" />} label="分校" value={selectedTeacher.branch || "未分配"} />
                    <InfoCell icon={<Clock className="w-4 h-4 text-orange-500" />} label="時薪" value={selectedTeacher.hourlyRate ? `$${selectedTeacher.hourlyRate}/hr` : "未設定"} />
                  </div>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-500" />
                    <h3 className="text-sm font-semibold text-slate-700">排課明細</h3>
                    <Badge variant="secondary" className="text-[10px]">{teacherSchedules?.length ?? 0} 堂</Badge>
                  </div>
                </div>
                <div className="p-4">
                  <ScheduleTable schedules={teacherSchedules ?? []} isLoading={schedulesLoading} context="teacher" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>新增教師</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <Input placeholder="姓名" value={newTeacher.name} onChange={e => setNewTeacher(p => ({ ...p, name: e.target.value }))} />
            <Input placeholder="Email" value={newTeacher.email} onChange={e => setNewTeacher(p => ({ ...p, email: e.target.value }))} />
            <Input placeholder="電話" value={newTeacher.phone} onChange={e => setNewTeacher(p => ({ ...p, phone: e.target.value }))} />
            <Select value={newTeacher.department} onValueChange={v => setNewTeacher(p => ({ ...p, department: v as any }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="分校" value={newTeacher.branch} onChange={e => setNewTeacher(p => ({ ...p, branch: e.target.value }))} />
            <Button className="w-full" onClick={() => createMutation.mutate(newTeacher)} disabled={!newTeacher.name || createMutation.isPending}>
              {createMutation.isPending ? "建立中..." : "確認新增"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>編輯教師資料</DialogTitle></DialogHeader>
          {editTeacher && (
            <div className="space-y-4 mt-4">
              <Input placeholder="姓名" value={editTeacher.name} onChange={e => setEditTeacher((p: any) => ({ ...p, name: e.target.value }))} />
              <Input placeholder="Email" value={editTeacher.email || ""} onChange={e => setEditTeacher((p: any) => ({ ...p, email: e.target.value }))} />
              <Input placeholder="電話" value={editTeacher.phone || ""} onChange={e => setEditTeacher((p: any) => ({ ...p, phone: e.target.value }))} />
              <Select value={editTeacher.department} onValueChange={v => setEditTeacher((p: any) => ({ ...p, department: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DEPARTMENTS.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={editTeacher.status} onValueChange={v => setEditTeacher((p: any) => ({ ...p, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">在職</SelectItem>
                  <SelectItem value="inactive">離職</SelectItem>
                  <SelectItem value="on_leave">請假</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="分校" value={editTeacher.branch || ""} onChange={e => setEditTeacher((p: any) => ({ ...p, branch: e.target.value }))} />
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
            <p className="text-sm text-slate-600">將選取的 <span className="font-bold text-violet-700">{selectedIds.size}</span> 位教師轉移至：</p>
            <Select value={batchTargetBranch} onValueChange={setBatchTargetBranch}>
              <SelectTrigger><SelectValue placeholder="選擇目標分校" /></SelectTrigger>
              <SelectContent>
                {BRANCHES.filter(b => b !== selectedBranch).map(b => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              className="w-full"
              disabled={!batchTargetBranch || batchChangeBranchMutation.isPending}
              onClick={() => batchChangeBranchMutation.mutate({ ids: Array.from(selectedIds), branch: batchTargetBranch })}
            >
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
