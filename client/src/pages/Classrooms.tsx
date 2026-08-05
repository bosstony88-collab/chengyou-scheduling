import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { DoorOpen, Pencil, Trash2, ArrowLeft, Plus, Search, Calendar, Users as UsersIcon, MapPin, Layers, CheckSquare, ArrowRightLeft } from "lucide-react";
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { BranchCardGrid } from "@/components/BranchCardGrid";
import { ScheduleTable } from "@/components/ScheduleTable";

const BRANCHES = ["建國", "福豐", "青溪", "慈文", "大有", "中路", "大成", "莊敬", "北門", "青二", "升大"];

type ViewLevel = 'branches' | 'list' | 'detail';

export default function ClassroomsPage() {
  const [level, setLevel] = useState<ViewLevel>('branches');
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [selectedClassroom, setSelectedClassroom] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [newClassroom, setNewClassroom] = useState({ name: "", capacity: 40, branch: "", floor: "" });
  const [editClassroom, setEditClassroom] = useState<any>(null);

  // Batch selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchBranchDialogOpen, setBatchBranchDialogOpen] = useState(false);
  const [batchTargetBranch, setBatchTargetBranch] = useState("");

  // Data queries
  const utils = trpc.useUtils();
  const { data: branchStats, isLoading: statsLoading } = trpc.branchStats.list.useQuery({ entity: 'classrooms' });
  const { data: rawClassrooms, refetch, isLoading: listLoading } = trpc.classrooms.list.useQuery(
    { branch: selectedBranch },
    { enabled: level !== 'branches' && !!selectedBranch }
  );
  const classroomsList: any[] = Array.isArray(rawClassrooms) ? rawClassrooms : (rawClassrooms as any)?.items ?? [];

  const { data: classroomSchedules, isLoading: schedulesLoading } = trpc.classrooms.schedules.useQuery(
    { id: selectedClassroom?.id ?? 0 },
    { enabled: level === 'detail' && !!selectedClassroom?.id }
  );

  // Mutations
  const createMutation = trpc.classrooms.create.useMutation({
    onSuccess: () => { refetch(); setDialogOpen(false); setNewClassroom({ name: "", capacity: 40, branch: "", floor: "" }); toast.success("教室新增成功"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const updateMutation = trpc.classrooms.update.useMutation({
    onSuccess: () => { refetch(); setEditDialogOpen(false); toast.success("教室資料已更新"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const deleteMutation = trpc.classrooms.delete.useMutation({
    onSuccess: () => { refetch(); setSelectedClassroom(null); setLevel('list'); toast.success("教室已移除"); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const batchDeleteMutation = trpc.classrooms.batchDelete.useMutation({
    onSuccess: (data) => { refetch(); utils.branchStats.list.invalidate(); setSelectedIds(new Set()); toast.success(`已批次移除 ${data.count} 間教室`); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });
  const batchChangeBranchMutation = trpc.classrooms.batchChangeBranch.useMutation({
    onSuccess: (data) => { refetch(); utils.branchStats.list.invalidate(); setSelectedIds(new Set()); setBatchBranchDialogOpen(false); toast.success(`已將 ${data.count} 間教室轉移至 ${batchTargetBranch}`); },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });

  // Navigation
  const goToBranch = (branch: string) => { setSelectedBranch(branch); setLevel('list'); setSearch(""); setSelectedIds(new Set()); };
  const goToDetail = (classroom: any) => { setSelectedClassroom(classroom); setLevel('detail'); };
  const goBack = () => {
    if (level === 'detail') { setLevel('list'); setSelectedClassroom(null); }
    else if (level === 'list') { setLevel('branches'); setSelectedBranch(''); setSelectedIds(new Set()); }
  };
  const openEdit = (classroom: any) => { setEditClassroom({ ...classroom }); setEditDialogOpen(true); };
  const handleUpdate = () => {
    if (!editClassroom) return;
    updateMutation.mutate({ id: editClassroom.id, name: editClassroom.name, capacity: editClassroom.capacity, branch: editClassroom.branch || undefined, floor: editClassroom.floor || undefined });
  };

  const filtered = useMemo(() => classroomsList.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase())), [classroomsList, search]);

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
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 flex items-center justify-center border border-emerald-100/60">
              <DoorOpen className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-800 tracking-tight">教室管理</h1>
                {level !== 'branches' && (
                  <Badge variant="outline" className="text-xs font-normal">
                    {selectedBranch}{level === 'detail' && selectedClassroom && ` / ${selectedClassroom.name}`}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {level === 'branches' && "選擇分校查看教室資料"}
                {level === 'list' && `${selectedBranch} 分校教室列表`}
                {level === 'detail' && "教室詳情與排課明細"}
              </p>
            </div>
          </div>
          {level === 'list' && (
            <Button onClick={() => { setNewClassroom(p => ({ ...p, branch: selectedBranch })); setDialogOpen(true); }} size="sm" className="gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-md shadow-emerald-200/40">
              <Plus className="w-4 h-4" /> 新增教室
            </Button>
          )}
        </motion.div>

        <AnimatePresence mode="wait">
          {/* L1: Branch Cards */}
          {level === 'branches' && (
            <motion.div key="branches" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <BranchCardGrid stats={branchStats ?? []} isLoading={statsLoading} entity="classrooms" onBranchClick={goToBranch} />
            </motion.div>
          )}

          {/* L2: Classroom List with Batch Operations */}
          {level === 'list' && (
            <motion.div key="list" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜尋教室名稱..." className="pl-9 bg-white/80 border-slate-200/80" />
                </div>
              </div>

              {/* Batch action bar */}
              <AnimatePresence>
                {selectedIds.size > 0 && (
                  <motion.div initial={{ opacity: 0, y: -8, height: 0 }} animate={{ opacity: 1, y: 0, height: 'auto' }} exit={{ opacity: 0, y: -8, height: 0 }} className="mb-3 overflow-hidden">
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200/60">
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-medium text-emerald-700">已選取 {selectedIds.size} 筆</span>
                      <div className="flex-1" />
                      <Button variant="outline" size="sm" className="gap-1.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-100" onClick={() => { setBatchTargetBranch(""); setBatchBranchDialogOpen(true); }}>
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
                            <AlertDialogDescription>將選取的 {selectedIds.size} 間教室標記為停用，此操作無法復原。</AlertDialogDescription>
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
                  <div className="w-8 h-8 border-2 border-emerald-200 border-t-emerald-500 rounded-full animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <DoorOpen className="w-10 h-10 text-slate-200 mb-2" />
                  <p className="text-sm text-slate-400">此分校尚無教室資料</p>
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden bg-white border border-slate-100 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/50">
                          <th className="w-10 p-4"><Checkbox checked={isAllSelected} onCheckedChange={toggleSelectAll} /></th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">教室名稱</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">容量</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">樓層</th>
                          <th className="text-left p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">狀態</th>
                          <th className="text-right p-4 font-medium text-slate-500 text-xs uppercase tracking-wider">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((classroom: any, i: number) => (
                          <motion.tr
                            key={classroom.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.02 }}
                            className={`border-b border-slate-50 hover:bg-emerald-50/30 transition-colors cursor-pointer ${selectedIds.has(classroom.id) ? 'bg-emerald-50/50' : ''}`}
                            onClick={() => goToDetail(classroom)}
                          >
                            <td className="w-10 p-4" onClick={e => e.stopPropagation()}>
                              <Checkbox checked={selectedIds.has(classroom.id)} onCheckedChange={() => toggleSelect(classroom.id)} />
                            </td>
                            <td className="p-4 font-medium text-emerald-700">{classroom.name}</td>
                            <td className="p-4 text-slate-600">{classroom.capacity} 人</td>
                            <td className="p-4 text-slate-500 text-xs">{classroom.floor || "-"}</td>
                            <td className="p-4">
                              <Badge variant={classroom.isActive ? "default" : "secondary"}>
                                {classroom.isActive ? "啟用" : "停用"}
                              </Badge>
                            </td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(classroom)}><Pencil className="w-3.5 h-3.5" /></Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>確認移除教室？</AlertDialogTitle>
                                      <AlertDialogDescription>將「{classroom.name}」標記為停用。</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => deleteMutation.mutate({ id: classroom.id })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">確認移除</AlertDialogAction>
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

          {/* L3: Classroom Detail + Schedules */}
          {level === 'detail' && selectedClassroom && (
            <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-600" />
                <div className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 flex items-center justify-center text-emerald-700 font-bold text-xl border border-emerald-200/60">
                        <DoorOpen className="w-7 h-7" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-slate-800">{selectedClassroom.name}</h2>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={selectedClassroom.isActive ? "default" : "secondary"}>
                            {selectedClassroom.isActive ? "啟用中" : "已停用"}
                          </Badge>
                          <span className="text-xs text-slate-400">· {selectedClassroom.branch || "未分配"}</span>
                        </div>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => openEdit(selectedClassroom)}><Pencil className="w-3.5 h-3.5 mr-1" /> 編輯</Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-5">
                    <InfoCell icon={<UsersIcon className="w-4 h-4 text-blue-500" />} label="容量" value={`${selectedClassroom.capacity} 人`} />
                    <InfoCell icon={<Layers className="w-4 h-4 text-amber-500" />} label="樓層" value={selectedClassroom.floor || "未設定"} />
                    <InfoCell icon={<MapPin className="w-4 h-4 text-emerald-500" />} label="分校" value={selectedClassroom.branch || "未分配"} />
                  </div>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-500" />
                    <h3 className="text-sm font-semibold text-slate-700">排課明細</h3>
                    <Badge variant="secondary" className="text-[10px]">{classroomSchedules?.length ?? 0} 堂</Badge>
                  </div>
                </div>
                <div className="p-4">
                  <ScheduleTable schedules={classroomSchedules ?? []} isLoading={schedulesLoading} context="classroom" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>新增教室</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <Input placeholder="教室名稱" value={newClassroom.name} onChange={e => setNewClassroom(p => ({ ...p, name: e.target.value }))} />
            <Input type="number" placeholder="容量" value={newClassroom.capacity} onChange={e => setNewClassroom(p => ({ ...p, capacity: Number(e.target.value) }))} />
            <Input placeholder="樓層" value={newClassroom.floor} onChange={e => setNewClassroom(p => ({ ...p, floor: e.target.value }))} />
            <Input placeholder="分校" value={newClassroom.branch} onChange={e => setNewClassroom(p => ({ ...p, branch: e.target.value }))} />
            <Button className="w-full" onClick={() => createMutation.mutate(newClassroom)} disabled={!newClassroom.name || createMutation.isPending}>
              {createMutation.isPending ? "建立中..." : "確認新增"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>編輯教室資料</DialogTitle></DialogHeader>
          {editClassroom && (
            <div className="space-y-4 mt-4">
              <Input placeholder="教室名稱" value={editClassroom.name} onChange={e => setEditClassroom((p: any) => ({ ...p, name: e.target.value }))} />
              <Input type="number" placeholder="容量" value={editClassroom.capacity} onChange={e => setEditClassroom((p: any) => ({ ...p, capacity: Number(e.target.value) }))} />
              <Input placeholder="樓層" value={editClassroom.floor || ""} onChange={e => setEditClassroom((p: any) => ({ ...p, floor: e.target.value }))} />
              <Input placeholder="分校" value={editClassroom.branch || ""} onChange={e => setEditClassroom((p: any) => ({ ...p, branch: e.target.value }))} />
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
            <p className="text-sm text-slate-600">將選取的 <span className="font-bold text-emerald-700">{selectedIds.size}</span> 間教室轉移至：</p>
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
