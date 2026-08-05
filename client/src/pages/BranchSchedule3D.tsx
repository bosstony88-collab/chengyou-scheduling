import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel, SelectSeparator } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandSeparator } from "@/components/ui/command";
import {
  Calendar, Users, Building2, AlertTriangle, Plus, Trash2,
  Pencil, FileDown, Printer, ChevronLeft, ChevronRight, Image,
  Eye, GripVertical, Check, Search, MapPin, Copy,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useIsMobile } from "@/hooks/useMobile";
import { IntegrityPanel } from "@/components/IntegrityPanel";

// ─── Constants ──────────────────────────────────────────────
const DAYS = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];

// Light pastel color palette for subjects
const SUBJECT_COLORS: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  "數學": { bg: "bg-blue-50", border: "border-blue-200", text: "text-blue-700", dot: "bg-blue-400" },
  "英文": { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", dot: "bg-emerald-400" },
  "國文": { bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-700", dot: "bg-amber-400" },
  "理化": { bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-700", dot: "bg-violet-400" },
  "自然": { bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-700", dot: "bg-violet-400" },
  "社會": { bg: "bg-rose-50", border: "border-rose-200", text: "text-rose-700", dot: "bg-rose-400" },
  "物理": { bg: "bg-indigo-50", border: "border-indigo-200", text: "text-indigo-700", dot: "bg-indigo-400" },
  "化學": { bg: "bg-teal-50", border: "border-teal-200", text: "text-teal-700", dot: "bg-teal-400" },
  "美語": { bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700", dot: "bg-orange-400" },
};

function getSubjectStyle(subject: string) {
  for (const [key, val] of Object.entries(SUBJECT_COLORS)) {
    if (subject.includes(key)) return val;
  }
  return { bg: "bg-slate-50", border: "border-slate-200", text: "text-slate-700", dot: "bg-slate-400" };
}

function getTimePosition(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h - 9) * 60 + m;
}

type ConflictInfo = { type: string; hard: boolean; message: string };
type TimetableItem = {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  status: string;
  courseId: number;
  teacherId: number;
  classroomId: number;
  courseName: string;
  courseSubject: string;
  courseGrade: string | null;
  courseDepartment: string | null;
  courseBranch: string | null;
  teacherName: string;
  classroomName: string;
  classroomBranch: string | null;
  classroomCapacity: number | null;
  enrolledCount: number | null;
  conflicts: ConflictInfo[];
};

// ─── Searchable Combobox Component ─────────────────────────
function SearchableSelect({
  value,
  onValueChange,
  placeholder,
  branchItems,
  otherItems,
  branchLabel,
  showAll,
  onShowAll,
  renderCrossBranchBadge,
}: {
  value: string;
  onValueChange: (v: string) => void;
  placeholder: string;
  branchItems: { id: number; name: string; branch?: string }[];
  otherItems: { id: number; name: string; branch?: string }[];
  branchLabel: string;
  showAll: boolean;
  onShowAll: () => void;
  renderCrossBranchBadge?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selectedItem = [...branchItems, ...otherItems].find(i => i.id.toString() === value);
  const isCrossBranch = selectedItem && otherItems.some(o => o.id === selectedItem.id);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" aria-expanded={open}
          className="w-full justify-between h-8 text-xs font-normal">
          <span className="truncate flex items-center gap-1">
            {selectedItem ? (
              <>
                {selectedItem.name}
                {isCrossBranch && renderCrossBranchBadge && (
                  <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 border-amber-300 text-amber-600 bg-amber-50">
                    <MapPin className="w-2.5 h-2.5 mr-0.5" />{selectedItem.branch}
                  </Badge>
                )}
              </>
            ) : placeholder}
          </span>
          <Search className="ml-1 h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-0" align="start">
        <Command>
          <CommandInput placeholder={`搜尋${placeholder}...`} className="h-8 text-xs" />
          <CommandList className="max-h-[200px]">
            <CommandEmpty className="text-xs py-3 text-center text-muted-foreground">找不到結果</CommandEmpty>
            <CommandGroup heading={`${branchLabel}分校`}>
              {branchItems.map(item => (
                <CommandItem key={item.id} value={item.name}
                  onSelect={() => { onValueChange(item.id.toString()); setOpen(false); }}
                  className="text-xs">
                  <Check className={`mr-1.5 h-3 w-3 ${value === item.id.toString() ? "opacity-100" : "opacity-0"}`} />
                  {item.name}
                </CommandItem>
              ))}
            </CommandGroup>
            {showAll ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="其他分校">
                  {otherItems.map(item => (
                    <CommandItem key={item.id} value={`${item.name} ${item.branch}`}
                      onSelect={() => { onValueChange(item.id.toString()); setOpen(false); }}
                      className="text-xs">
                      <Check className={`mr-1.5 h-3 w-3 ${value === item.id.toString() ? "opacity-100" : "opacity-0"}`} />
                      {item.name}
                      <Badge variant="outline" className="ml-auto text-[9px] px-1 py-0 h-4 border-slate-300">{item.branch}</Badge>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : otherItems.length > 0 ? (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={() => { onShowAll(); }} className="text-xs text-blue-600 font-medium">
                    <Plus className="mr-1.5 h-3 w-3" /> 顯示其它分校...
                  </CommandItem>
                </CommandGroup>
              </>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ─── Main Component ─────────────────────────────────────────
export default function BranchSchedule3D() {
  const isMobile = useIsMobile();
  const [semester, setSemester] = useState<string | undefined>(undefined);
  const [branch, setBranch] = useState<string>("");
  const [mobileDay, setMobileDay] = useState(new Date().getDay() || 1);
  const [imgLoading, setImgLoading] = useState(false);
  const [focusTeacher, setFocusTeacher] = useState<number | null>(null);
  const [selectedItem, setSelectedItem] = useState<TimetableItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{ day: number; slot: string } | null>(null);
  const [conflictPreview, setConflictPreview] = useState<ConflictInfo[]>([]);
  const [createConflicts, setCreateConflicts] = useState<ConflictInfo[]>([]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);

  // Edit form state
  const [editForm, setEditForm] = useState({ teacherId: 0, classroomId: 0, dayOfWeek: 1, startTime: "18:00", endTime: "20:00" });
  const [editConflicts, setEditConflicts] = useState<ConflictInfo[]>([]);

  // Drag precheck state
  const [dragPrecheck, setDragPrecheck] = useState<{ day: number; slot: string; endTime: string } | null>(null);

  // Create form state
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [createForm, setCreateForm] = useState({
    courseId: 0, teacherId: 0, classroomId: 0,
    dayOfWeek: 1, startTime: "18:00", endTime: "20:00",
  });

  // Data queries
  const { data: semestersData } = trpc.schedules.semesters.useQuery();
  const activeSemester = semester ?? semestersData?.[0]?.semester ?? "115-9";
  const { data: branchList } = trpc.timetable.branches.useQuery({ semester: activeSemester });

  const activeBranch = branch || (branchList as string[] | undefined)?.[0] || "";
  const { data: timetableData, refetch } = trpc.timetable.branchTimetable.useQuery(
    { semester: activeSemester, branch: activeBranch },
    { enabled: !!activeBranch }
  );

  // For create/edit dialog: fetch all teachers, courses, classrooms
  const { data: allTeachers } = trpc.teachers.list.useQuery({});
  const { data: allCourses } = trpc.courses.list.useQuery({});
  const { data: allClassrooms } = trpc.classrooms.list.useQuery({});

  // Branch-scoped dropdown state
  const [showAllTeachers, setShowAllTeachers] = useState(false);
  const [showAllClassrooms, setShowAllClassrooms] = useState(false);
  const [showAllTeachersCreate, setShowAllTeachersCreate] = useState(false);
  const [showAllClassroomsCreate, setShowAllClassroomsCreate] = useState(false);
  const [showAllCoursesCreate, setShowAllCoursesCreate] = useState(false);

  // Derive branch-scoped lists
  const teacherList = useMemo(() => {
    const all = Array.isArray(allTeachers) ? allTeachers : (allTeachers as any)?.items ?? [];
    return all;
  }, [allTeachers]);
  const classroomList = useMemo(() => {
    const all = Array.isArray(allClassrooms) ? allClassrooms : (allClassrooms as any)?.items ?? [];
    return all;
  }, [allClassrooms]);
  const courseList = useMemo(() => {
    const all = Array.isArray(allCourses) ? allCourses : (allCourses as any)?.items ?? [];
    return all;
  }, [allCourses]);

  const branchTeachers = useMemo(() => teacherList.filter((t: any) => t.branch === activeBranch), [teacherList, activeBranch]);
  const otherTeachers = useMemo(() => teacherList.filter((t: any) => t.branch !== activeBranch), [teacherList, activeBranch]);
  const branchClassrooms = useMemo(() => classroomList.filter((r: any) => r.branch === activeBranch), [classroomList, activeBranch]);
  const otherClassrooms = useMemo(() => classroomList.filter((r: any) => r.branch !== activeBranch), [classroomList, activeBranch]);
  const branchCourses = useMemo(() => courseList.filter((c: any) => c.branch === activeBranch), [courseList, activeBranch]);
  const otherCourses = useMemo(() => courseList.filter((c: any) => c.branch !== activeBranch), [courseList, activeBranch]);

  // Auto-expand if current selection is from another branch
  useEffect(() => {
    if (editForm.teacherId && branchTeachers.length > 0 && !branchTeachers.some((t: any) => t.id === editForm.teacherId)) {
      setShowAllTeachers(true);
    }
  }, [editForm.teacherId, branchTeachers]);
  useEffect(() => {
    if (editForm.classroomId && branchClassrooms.length > 0 && !branchClassrooms.some((r: any) => r.id === editForm.classroomId)) {
      setShowAllClassrooms(true);
    }
  }, [editForm.classroomId, branchClassrooms]);

  // ─── Conflict precheck query (for create) ───
  const createCheckEnabled = createOpen && createForm.teacherId > 0 && createForm.classroomId > 0 && createForm.startTime && createForm.endTime;
  const { data: createConflictData } = trpc.timetable.checkConflictDetailed.useQuery(
    { semester: activeSemester, teacherId: createForm.teacherId, classroomId: createForm.classroomId, dayOfWeek: createForm.dayOfWeek, startTime: createForm.startTime, endTime: createForm.endTime },
    { enabled: !!createCheckEnabled }
  );
  useEffect(() => { setCreateConflicts(createConflictData ?? []); }, [createConflictData]);

  // ─── Conflict precheck query (for edit) ───
  const editCheckEnabled = editMode && selectedItem && (editForm.teacherId > 0 || editForm.classroomId > 0);
  const { data: editConflictData } = trpc.timetable.checkConflictDetailed.useQuery(
    { semester: activeSemester, teacherId: editForm.teacherId || selectedItem?.teacherId || 0, classroomId: editForm.classroomId || selectedItem?.classroomId || 0, dayOfWeek: editForm.dayOfWeek || selectedItem?.dayOfWeek || 1, startTime: editForm.startTime || selectedItem?.startTime || "18:00", endTime: editForm.endTime || selectedItem?.endTime || "20:00", excludeId: selectedItem?.id },
    { enabled: !!editCheckEnabled }
  );
  useEffect(() => { setEditConflicts(editConflictData ?? []); }, [editConflictData]);

  // Mutations
  const moveMutation = trpc.timetable.move.useMutation({
    onSuccess: () => { refetch(); toast.success("調課成功！"); setConflictPreview([]); },
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const createMutation = trpc.timetable.createEntry.useMutation({
    onSuccess: () => { refetch(); setCreateOpen(false); setCreateConflicts([]); toast.success("新增排課成功！"); },
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const deleteMutation = trpc.timetable.deleteEntry.useMutation({
    onSuccess: () => { refetch(); setDetailOpen(false); setSelectedItem(null); toast.success("已刪除排課"); },
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const updateMutation = trpc.timetable.updateEntry.useMutation({
    onSuccess: () => { refetch(); setEditMode(false); setDetailOpen(false); setSelectedItem(null); toast.success("排課已更新！"); },
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const copyMutation = trpc.timetable.copyToMonths.useMutation({
    onSuccess: (data) => {
      setCopyOpen(false);
      setSelectedMonths([]);
      const skipped = data.results.filter(r => r.count === 0).map(r => r.month);
      if (skipped.length > 0) {
        toast.success(`複製完成！共 ${data.totalCopied} 筆。${skipped.join(", ")} 已有資料已跳過`);
      } else {
        toast.success(`課表已成功複製到 ${data.results.length} 個月份（共 ${data.totalCopied} 筆）`);
      }
    },
    onError: (err) => toast.error(sanitizeError(err)),
  });

  // Generate month options (6 months before and after current month)
  const monthOptions = useMemo(() => {
    const now = new Date();
    const months: { value: string; label: string }[] = [];
    for (let i = -6; i <= 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
      months.push({ value, label });
    }
    return months;
  }, []);

  // Derived data
  const items = useMemo(() => {
    if (!timetableData?.items) return [];
    let filtered = timetableData.items;
    if (deptFilter === "english") filtered = filtered.filter(i => (i as any).courseDepartment === "english" || (i as any).courseSubject === "美語");
    else if (deptFilter === "academic") filtered = filtered.filter(i => (i as any).courseDepartment !== "english" && (i as any).courseSubject !== "美語");
    if (focusTeacher) filtered = filtered.filter(i => i.teacherId === focusTeacher);
    return filtered;
  }, [timetableData, focusTeacher, deptFilter]);

  const schedulesByDay = useMemo(() => {
    const map = new Map<number, TimetableItem[]>();
    for (let d = 1; d <= 7; d++) map.set(d, []);
    items.forEach(item => {
      const list = map.get(item.dayOfWeek) ?? [];
      list.push(item as TimetableItem);
      map.set(item.dayOfWeek, list);
    });
    return map;
  }, [items]);

  // ─── Conflict precheck query (for drag) ───
  const dragItem = draggedId ? items.find(i => i.id === draggedId) : null;
  const dragCheckEnabled = !!dragPrecheck && !!dragItem;
  const { data: dragConflictData } = trpc.timetable.checkConflictDetailed.useQuery(
    { semester: activeSemester, teacherId: dragItem?.teacherId || 0, classroomId: dragItem?.classroomId || 0, dayOfWeek: dragPrecheck?.day || 1, startTime: dragPrecheck?.slot || "18:00", endTime: dragPrecheck?.endTime || "20:00", excludeId: draggedId || undefined },
    { enabled: !!dragCheckEnabled }
  );
  useEffect(() => { setConflictPreview(dragConflictData ?? []); }, [dragConflictData]);

  // ─── Drag handlers ───
  const handleDragStart = useCallback((id: number) => setDraggedId(id), []);
  const handleDragOver = useCallback((e: React.DragEvent, day: number, slot: string) => {
    e.preventDefault();
    setDropTarget({ day, slot });
    if (draggedId) {
      const item = items.find(i => i.id === draggedId);
      if (item) {
        const duration = getTimePosition(item.endTime) - getTimePosition(item.startTime);
        const [h, m] = slot.split(":").map(Number);
        const endMinutes = h * 60 + m + duration;
        const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
        setDragPrecheck({ day, slot, endTime });
      }
    }
  }, [draggedId, items]);
  const handleDrop = useCallback((day: number, slot: string) => {
    if (!draggedId) return;
    if (conflictPreview.some(c => c.hard)) {
      toast.error("目標時段有衝突，無法移動！");
      setDraggedId(null); setDropTarget(null); setDragPrecheck(null); setConflictPreview([]);
      return;
    }
    const item = items.find(i => i.id === draggedId);
    if (!item) return;
    const duration = getTimePosition(item.endTime) - getTimePosition(item.startTime);
    const [h, m] = slot.split(":").map(Number);
    const endMinutes = h * 60 + m + duration;
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    moveMutation.mutate({ scheduleId: draggedId, dayOfWeek: day, startTime: slot, endTime });
    setDraggedId(null); setDropTarget(null); setDragPrecheck(null); setConflictPreview([]);
  }, [draggedId, items, moveMutation, conflictPreview]);

  // Detail click
  const handleItemClick = useCallback((item: TimetableItem) => {
    setSelectedItem(item);
    setEditMode(false);
    setEditForm({ teacherId: item.teacherId, classroomId: item.classroomId, dayOfWeek: item.dayOfWeek, startTime: item.startTime, endTime: item.endTime });
    setEditConflicts([]);
    setDetailOpen(true);
  }, []);

  // Create handler
  const handleCreate = () => {
    if (!createForm.courseId || !createForm.teacherId || !createForm.classroomId) {
      toast.error("請選擇課程、教師和教室"); return;
    }
    if (createConflicts.some(c => c.hard)) {
      toast.error("存在衝突，請先解決衝突再新增"); return;
    }
    createMutation.mutate({ ...createForm, semester: activeSemester });
  };

  // Edit handler
  const handleUpdate = () => {
    if (!selectedItem) return;
    if (editConflicts.some(c => c.hard)) {
      toast.error("存在衝突，請先解決衝突再儲存"); return;
    }
    const changes: { id: number; teacherId?: number; classroomId?: number; dayOfWeek?: number; startTime?: string; endTime?: string } = { id: selectedItem.id };
    if (editForm.teacherId !== selectedItem.teacherId) changes.teacherId = editForm.teacherId;
    if (editForm.classroomId !== selectedItem.classroomId) changes.classroomId = editForm.classroomId;
    if (editForm.dayOfWeek !== selectedItem.dayOfWeek) changes.dayOfWeek = editForm.dayOfWeek;
    if (editForm.startTime !== selectedItem.startTime) changes.startTime = editForm.startTime;
    if (editForm.endTime !== selectedItem.endTime) changes.endTime = editForm.endTime;
    if (!changes.teacherId && !changes.classroomId && !changes.dayOfWeek && !changes.startTime && !changes.endTime) {
      toast.info("未修改任何欄位"); return;
    }
    updateMutation.mutate(changes);
  };

  // PDF export
  const handlePdfExport = async () => {
    setPdfLoading(true);
    try {
      const res = await fetch(`/api/timetable/pdf?semester=${encodeURIComponent(activeSemester)}&branch=${encodeURIComponent(activeBranch)}`);
      if (!res.ok) throw new Error("PDF 生成失敗");
      const contentType = res.headers.get("Content-Type") || "";
      const blob = await res.blob();
      const isPdf = contentType.includes("application/pdf");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `課表_${activeBranch}_${activeSemester}.${isPdf ? "pdf" : "html"}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isPdf ? "PDF 已下載！" : "HTML 課表已下載");
    } catch (err: any) {
      toast.error(sanitizeError(err, "PDF 匯出失敗"));
    } finally { setPdfLoading(false); }
  };

  const handlePrint = () => { window.print(); };

  const handleImageExport = async () => {
    setImgLoading(true);
    try {
      const res = await fetch(`/api/timetable/pdf?semester=${encodeURIComponent(activeSemester)}&branch=${encodeURIComponent(activeBranch)}&format=html`);
      if (!res.ok) throw new Error("匯出失敗");
      const html = await res.text();
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `課表_${activeBranch}_${activeSemester}.html`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("課表圖檔已下載");
    } catch (err: any) {
      toast.error(sanitizeError(err, "圖片匯出失敗"));
    } finally { setImgLoading(false); }
  };

  // Mobile swipe
  const handleMobilePrev = () => setMobileDay(d => d <= 1 ? 7 : d - 1);
  const handleMobileNext = () => setMobileDay(d => d >= 7 ? 1 : d + 1);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);
  const handleTouchStart = useCallback((e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; }, []);
  const handleTouchMove = useCallback((e: React.TouchEvent) => { touchEndX.current = e.touches[0].clientX; }, []);
  const handleTouchEnd = useCallback(() => {
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) { if (diff > 0) handleMobileNext(); else handleMobilePrev(); }
  }, []);

  const visibleDays = isMobile ? [mobileDay] : [1, 2, 3, 4, 5, 6, 7];

  return (
    <>
      <div className="space-y-4">
        {/* ─── Header ─── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-200/50">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 bg-clip-text text-transparent">分校課表</h1>
              <p className="text-xs text-slate-500">互動式排課管理 · 拖曳調課 · 即時衝突偵測</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Semester */}
            <Select value={activeSemester} onValueChange={setSemester}>
              <SelectTrigger className="w-28 h-8 text-xs bg-white border-slate-200 rounded-lg shadow-sm hover:border-indigo-200 transition-colors"><SelectValue /></SelectTrigger>
              <SelectContent>
                {semestersData?.map(s => (
                  <SelectItem key={s.semester} value={s.semester}>{s.semester}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Branch */}
            <Select value={activeBranch} onValueChange={setBranch}>
              <SelectTrigger className="w-24 h-8 text-xs bg-white border-slate-200 rounded-lg shadow-sm hover:border-indigo-200 transition-colors"><SelectValue placeholder="分校" /></SelectTrigger>
              <SelectContent>
                {(branchList as string[] | undefined)?.map(b => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Department filter */}
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="w-24 h-8 text-xs bg-white border-slate-200 rounded-lg shadow-sm hover:border-indigo-200 transition-colors"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部課程</SelectItem>
                <SelectItem value="academic">文理</SelectItem>
                <SelectItem value="english">美語</SelectItem>
              </SelectContent>
            </Select>
            {/* Teacher focus */}
            <Select value={focusTeacher?.toString() ?? "all"} onValueChange={v => setFocusTeacher(v === "all" ? null : Number(v))}>
              <SelectTrigger className="w-28 h-8 text-xs bg-white border-slate-200 rounded-lg shadow-sm hover:border-indigo-200 transition-colors"><SelectValue placeholder="教師聚焦" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部教師</SelectItem>
                {timetableData?.teachers.map(t => (
                  <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Add */}
            <Button size="sm" className="h-8 gap-1.5 bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white shadow-md shadow-indigo-200/40 btn-press" onClick={() => { setCreateOpen(true); setCreateConflicts([]); setShowAllTeachersCreate(false); setShowAllClassroomsCreate(false); setShowAllCoursesCreate(false); }}>
              <Plus className="w-3.5 h-3.5" /><span className="text-xs font-medium">新增</span>
            </Button>
            {/* PDF */}
            <Button variant="outline" size="sm" className="h-8 gap-1 border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 btn-press" onClick={handlePdfExport} disabled={pdfLoading}>
              <FileDown className="w-3.5 h-3.5" /><span className="text-xs">{pdfLoading ? "生成中..." : "PDF"}</span>
            </Button>
            {/* Print */}
            <Button variant="outline" size="sm" className="h-8 gap-1 border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 btn-press print:hidden" onClick={handlePrint}>
              <Printer className="w-3.5 h-3.5" /><span className="text-xs">列印</span>
            </Button>
            {/* Image export */}
            <Button variant="outline" size="sm" className="h-8 gap-1 border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 btn-press" onClick={handleImageExport} disabled={imgLoading}>
              <Image className="w-3.5 h-3.5" /><span className="text-xs">{imgLoading ? "轉換中..." : "圖片"}</span>
            </Button>
            {/* Copy to months */}
            <Button variant="outline" size="sm" className="h-8 gap-1 border-purple-200 text-purple-600 hover:bg-purple-50 hover:border-purple-300 btn-press" onClick={() => { setCopyOpen(true); setSelectedMonths([]); }}>
              <Copy className="w-3.5 h-3.5" /><span className="text-xs">複製課表</span>
            </Button>
          </div>
        </div>

        {/* ─── Stats Bar ─── */}
        {timetableData?.stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
            {[
              { label: "排課數", value: timetableData.stats.entries, icon: Calendar, gradient: "from-indigo-50 to-blue-50", iconBg: "bg-indigo-100", iconColor: "text-indigo-600", valueColor: "text-indigo-700", borderColor: "border-indigo-100/80" },
              { label: "教師數", value: timetableData.stats.teachers, icon: Users, gradient: "from-emerald-50 to-teal-50", iconBg: "bg-emerald-100", iconColor: "text-emerald-600", valueColor: "text-emerald-700", borderColor: "border-emerald-100/80" },
              { label: "教室數", value: timetableData.stats.classrooms, icon: Building2, gradient: "from-violet-50 to-purple-50", iconBg: "bg-violet-100", iconColor: "text-violet-600", valueColor: "text-violet-700", borderColor: "border-violet-100/80" },
              { label: "衝突數", value: timetableData.stats.conflicts, icon: AlertTriangle, gradient: "from-rose-50 to-orange-50", iconBg: "bg-rose-100", iconColor: "text-rose-600", valueColor: "text-rose-700", borderColor: "border-rose-100/80" },
            ].map((s, idx) => (
              <motion.div key={s.label}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 24, delay: idx * 0.08 }}
                whileHover={{ y: -3, scale: 1.02 }}
                className={`stat-card bg-gradient-to-br ${s.gradient} ${s.borderColor}`}>
                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 mb-0.5 tracking-wide uppercase">{s.label}</p>
                    <p className={`text-2xl font-bold ${s.valueColor} tracking-tight`}>{s.value}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl ${s.iconBg} flex items-center justify-center shadow-sm`}>
                    <s.icon className={`w-5 h-5 ${s.iconColor}`} />
                  </div>
                </div>
                {/* Decorative circle */}
                <div className="absolute -bottom-6 -right-6 w-24 h-24 rounded-full bg-white/30 blur-sm pointer-events-none" />
              </motion.div>
            ))}
          </div>
        )}

        {/* ─── Integrity Panel ─── */}
        {activeBranch && <IntegrityPanel semester={activeSemester} branch={activeBranch} />}

        {/* ─── Timetable Grid ─── */}
        <div className="timetable-grid relative overflow-x-auto p-4"
          onTouchStart={isMobile ? handleTouchStart : undefined}
          onTouchMove={isMobile ? handleTouchMove : undefined}
          onTouchEnd={isMobile ? handleTouchEnd : undefined}>
          {/* Day headers */}
          {isMobile ? (
            <div className="flex items-center justify-between mb-2 px-2">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-600" onClick={handleMobilePrev}>
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <span className="text-sm font-bold text-slate-800">{DAYS[mobileDay]}</span>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-600" onClick={handleMobileNext}>
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-[60px_repeat(7,1fr)] gap-1 mb-2">
              <div className="text-xs text-slate-400 text-center">時段</div>
              {DAYS.slice(1).map((d, i) => (
                <div key={i} className="timetable-day-header">
                  {d}
                </div>
              ))}
            </div>
          )}
          {/* Time rows */}
          <div className={`grid ${isMobile ? "grid-cols-[50px_1fr]" : "grid-cols-[60px_repeat(7,1fr)]"} gap-1`} style={{ minHeight: "600px" }}>
            {/* Time labels */}
            <div className="relative border-r border-slate-100">
              {Array.from({ length: 25 }, (_, i) => {
                const h = Math.floor(i / 2) + 9;
                const m = (i % 2) * 30;
                const time = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
                const isHour = m === 0;
                return (
                  <div key={time} className="absolute right-0 left-0 flex items-center" style={{ top: `${(((h - 9) * 60 + m) / 720) * 100}%` }}>
                    <span className={`text-right pr-1.5 w-full ${isHour ? "text-[11px] font-semibold text-slate-500" : "text-[9px] text-slate-300"}`}>
                      {time}
                    </span>
                  </div>
                );
              })}
            </div>
            {/* Day columns */}
            {visibleDays.map(day => (
              <div key={day} className="relative border border-slate-100 rounded-lg bg-slate-50/30 min-h-[600px]"
                onDragOver={(e) => {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const y = e.clientY - rect.top;
                  const pct = y / rect.height;
                  const minutes = Math.round(pct * 720 / 30) * 30;
                  const h = Math.floor(minutes / 60) + 9;
                  const m = minutes % 60;
                  const slot = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
                  handleDragOver(e, day, slot);
                }}
                onDrop={() => dropTarget && handleDrop(day, dropTarget.slot)}
                onDragLeave={() => setDropTarget(null)}>
                {/* Hour grid lines */}
                {Array.from({ length: 13 }, (_, i) => (
                  <div key={`grid-${i}`} className="absolute left-0 right-0 border-t border-dashed border-slate-100 pointer-events-none" style={{ top: `${(i * 60 / 720) * 100}%` }} />
                ))}
                {/* Drop indicator */}
                {dropTarget?.day === day && (
                  <div className={`absolute left-0 right-0 h-0.5 z-20 pointer-events-none ${conflictPreview.some(c => c.hard) ? "bg-red-400 shadow-[0_0_8px_rgba(239,68,68,0.4)]" : "bg-blue-400 shadow-[0_0_6px_rgba(59,130,246,0.4)]"}`}
                    style={{ top: `${(getTimePosition(dropTarget.slot) / 720) * 100}%` }} />
                )}
                {/* Schedule items */}
                {(schedulesByDay.get(day) ?? []).map(item => {
                  const top = (getTimePosition(item.startTime) / 720) * 100;
                  const height = ((getTimePosition(item.endTime) - getTimePosition(item.startTime)) / 720) * 100;
                  const style = getSubjectStyle(item.courseSubject);
                  const hasConflict = item.conflicts.some(c => c.hard);
                  const isDragging = draggedId === item.id;
                  return (
                    <motion.div
                      key={item.id}
                      draggable
                      onDragStart={() => handleDragStart(item.id)}
                      onDragEnd={() => { setDraggedId(null); setDropTarget(null); setConflictPreview([]); }}
                      onClick={() => handleItemClick(item)}
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: isDragging ? 0.5 : 1, y: 0, scale: 1 }}
                      whileHover={{ scale: 1.03, boxShadow: "0 6px 20px rgba(0,0,0,0.1)" }}
                      transition={{ type: "spring", stiffness: 400, damping: 28 }}
                      className={`schedule-card absolute left-1 right-1 cursor-grab active:cursor-grabbing
                        ${style.bg} ${style.border} ${style.text}
                        ${hasConflict ? "ring-2 ring-red-300 border-red-300" : ""}
                        ${focusTeacher && item.teacherId !== focusTeacher ? "opacity-20" : ""}`}
                      style={{
                        top: `${top}%`,
                        height: `${Math.max(height, 3)}%`,
                        zIndex: hasConflict ? 10 : 5,
                        color: style.dot.replace('bg-', '').includes('blue') ? '#3b82f6' : style.dot.replace('bg-', '').includes('emerald') ? '#10b981' : style.dot.replace('bg-', '').includes('amber') ? '#f59e0b' : style.dot.replace('bg-', '').includes('violet') ? '#8b5cf6' : style.dot.replace('bg-', '').includes('rose') ? '#f43f5e' : style.dot.replace('bg-', '').includes('indigo') ? '#6366f1' : style.dot.replace('bg-', '').includes('teal') ? '#14b8a6' : style.dot.replace('bg-', '').includes('orange') ? '#f97316' : '#64748b',
                      }}>
                      <div className="p-1.5 h-full flex flex-col justify-between relative">
                        <GripVertical className="absolute top-0.5 right-0.5 w-3 h-3 opacity-15 text-slate-400" />
                        <div className="flex-1 min-h-0">
                          <div className="flex items-center gap-1">
                            <div className={`w-2 h-2 rounded-full ${style.dot} flex-shrink-0 shadow-sm`} />
                            <p className="text-[10px] font-bold truncate leading-tight">{item.courseName}</p>
                          </div>
                          <p className="text-[9px] opacity-75 truncate pl-3 mt-0.5">
                            <span className="inline-flex items-center gap-0.5">
                              <Users className="w-2.5 h-2.5 inline" />
                              {item.teacherName}
                            </span>
                          </p>
                          <p className="text-[8px] opacity-50 truncate pl-3">{item.startTime}-{item.endTime}</p>
                        </div>
                        {/* Conflict indicator */}
                        {hasConflict && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-red-100 border border-red-200 flex items-center justify-center">
                                <AlertTriangle className="w-2.5 h-2.5 text-red-500" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs">
                              {item.conflicts.filter(c => c.hard).map((c, i) => (
                                <p key={i} className="text-xs">{c.message}</p>
                              ))}
                            </TooltipContent>
                          </Tooltip>
                        )}
                        {/* Soft warning */}
                        {item.conflicts.some(c => !c.hard) && !hasConflict && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center">
                                <AlertTriangle className="w-2.5 h-2.5 text-amber-500" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs">
                              {item.conflicts.filter(c => !c.hard).map((c, i) => (
                                <p key={i} className="text-xs">{c.message}</p>
                              ))}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* ─── Detail / Edit Dialog ─── */}
        <Dialog open={detailOpen} onOpenChange={(open) => { setDetailOpen(open); if (!open) setEditMode(false); }}>
          <DialogContent className="max-w-md bg-white">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-800">
                {editMode ? <><Pencil className="w-4 h-4 text-blue-500" /> 編輯排課</> : <><Eye className="w-4 h-4 text-blue-500" /> 課程詳情</>}
              </DialogTitle>
            </DialogHeader>
            {selectedItem && !editMode && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm text-slate-700">
                  <div><span className="text-slate-400">課程：</span>{selectedItem.courseName}</div>
                  <div><span className="text-slate-400">科目：</span>{selectedItem.courseSubject}</div>
                  <div><span className="text-slate-400">教師：</span>{selectedItem.teacherName}</div>
                  <div><span className="text-slate-400">教室：</span>{selectedItem.classroomName}</div>
                  <div><span className="text-slate-400">時段：</span>{DAYS[selectedItem.dayOfWeek]} {selectedItem.startTime}-{selectedItem.endTime}</div>
                  <div><span className="text-slate-400">年級：</span>{selectedItem.courseGrade || "未設定"}</div>
                  <div><span className="text-slate-400">容量：</span>{selectedItem.classroomCapacity ?? "-"}</div>
                  <div><span className="text-slate-400">報名：</span>{selectedItem.enrolledCount ?? "-"}</div>
                  <div><span className="text-slate-400">狀態：</span>
                    <Badge variant={selectedItem.status === "confirmed" ? "default" : "secondary"} className="text-xs">
                      {selectedItem.status === "confirmed" ? "已確認" : selectedItem.status === "draft" ? "草稿" : selectedItem.status}
                    </Badge>
                  </div>
                </div>
                {selectedItem.conflicts.length > 0 && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-2 space-y-1">
                    <p className="text-xs font-bold text-red-600 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> 衝突警告
                    </p>
                    {selectedItem.conflicts.map((c, i) => (
                      <p key={i} className="text-xs text-red-500">{c.message}</p>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 pt-2">
                  <Button size="sm" className="gap-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={() => { setEditMode(true); setShowAllTeachers(false); setShowAllClassrooms(false); }}>
                    <Pencil className="w-3.5 h-3.5" /> 編輯
                  </Button>
                  <Button variant="destructive" size="sm" className="gap-1"
                    onClick={() => deleteMutation.mutate({ id: selectedItem.id })}>
                    <Trash2 className="w-3.5 h-3.5" /> 刪除
                  </Button>
                  <Button variant="outline" size="sm" className="border-slate-200" onClick={() => setDetailOpen(false)}>關閉</Button>
                </div>
              </div>
            )}
            {selectedItem && editMode && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">修改教師、教室或時段</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">教師</label>
                    <SearchableSelect
                      value={editForm.teacherId.toString()}
                      onValueChange={v => setEditForm(f => ({ ...f, teacherId: Number(v) }))}
                      placeholder="選擇教師"
                      branchItems={branchTeachers}
                      otherItems={otherTeachers}
                      branchLabel={activeBranch}
                      showAll={showAllTeachers}
                      onShowAll={() => setShowAllTeachers(true)}
                      renderCrossBranchBadge
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">教室</label>
                    <SearchableSelect
                      value={editForm.classroomId.toString()}
                      onValueChange={v => setEditForm(f => ({ ...f, classroomId: Number(v) }))}
                      placeholder="選擇教室"
                      branchItems={branchClassrooms}
                      otherItems={otherClassrooms}
                      branchLabel={activeBranch}
                      showAll={showAllClassrooms}
                      onShowAll={() => setShowAllClassrooms(true)}
                      renderCrossBranchBadge
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">星期</label>
                    <Select value={editForm.dayOfWeek.toString()} onValueChange={v => setEditForm(f => ({ ...f, dayOfWeek: Number(v) }))}>
                      <SelectTrigger className="h-8 text-xs bg-white border-slate-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {DAYS.slice(1).map((d, i) => (
                          <SelectItem key={i+1} value={(i+1).toString()}>{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">開始</label>
                    <input type="time" className="h-8 text-xs w-full rounded-md border border-slate-200 bg-white px-2 text-slate-700" value={editForm.startTime} onChange={e => setEditForm(f => ({ ...f, startTime: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">結束</label>
                    <input type="time" className="h-8 text-xs w-full rounded-md border border-slate-200 bg-white px-2 text-slate-700" value={editForm.endTime} onChange={e => setEditForm(f => ({ ...f, endTime: e.target.value }))} />
                  </div>
                </div>
                {/* Real-time conflict warning */}
                {editConflicts.length > 0 && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-2 space-y-1">
                    <p className="text-xs font-bold text-red-600 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> 即時衝突預警
                    </p>
                    {editConflicts.map((c, i) => (
                      <p key={i} className="text-xs text-red-500">{c.message}</p>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 pt-2">
                  <Button size="sm" className="gap-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={handleUpdate}
                    disabled={updateMutation.isPending || editConflicts.some(c => c.hard)}>
                    {updateMutation.isPending ? "儲存中..." : "確認儲存"}
                  </Button>
                  <Button variant="outline" size="sm" className="border-slate-200" onClick={() => setEditMode(false)}>取消</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ─── Create Dialog ─── */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-md bg-white">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-800">
                <Plus className="w-4 h-4 text-blue-500" /> 新增排課
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">課程</label>
                  <SearchableSelect
                    value={createForm.courseId ? createForm.courseId.toString() : ""}
                    onValueChange={v => setCreateForm(f => ({ ...f, courseId: Number(v) }))}
                    placeholder="選擇課程"
                    branchItems={branchCourses}
                    otherItems={otherCourses}
                    branchLabel={activeBranch}
                    showAll={showAllCoursesCreate}
                    onShowAll={() => setShowAllCoursesCreate(true)}
                    renderCrossBranchBadge
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">教師</label>
                  <SearchableSelect
                    value={createForm.teacherId ? createForm.teacherId.toString() : ""}
                    onValueChange={v => setCreateForm(f => ({ ...f, teacherId: Number(v) }))}
                    placeholder="選擇教師"
                    branchItems={branchTeachers}
                    otherItems={otherTeachers}
                    branchLabel={activeBranch}
                    showAll={showAllTeachersCreate}
                    onShowAll={() => setShowAllTeachersCreate(true)}
                    renderCrossBranchBadge
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">教室</label>
                  <SearchableSelect
                    value={createForm.classroomId ? createForm.classroomId.toString() : ""}
                    onValueChange={v => setCreateForm(f => ({ ...f, classroomId: Number(v) }))}
                    placeholder="選擇教室"
                    branchItems={branchClassrooms}
                    otherItems={otherClassrooms}
                    branchLabel={activeBranch}
                    showAll={showAllClassroomsCreate}
                    onShowAll={() => setShowAllClassroomsCreate(true)}
                    renderCrossBranchBadge
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">星期</label>
                  <Select value={createForm.dayOfWeek.toString()} onValueChange={v => setCreateForm(f => ({ ...f, dayOfWeek: Number(v) }))}>
                    <SelectTrigger className="h-8 text-xs bg-white border-slate-200"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1,2,3,4,5,6,7].map(d => (
                        <SelectItem key={d} value={d.toString()}>{DAYS[d]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">開始時間</label>
                  <Input type="time" className="h-8 text-xs bg-white border-slate-200" value={createForm.startTime}
                    onChange={e => setCreateForm(f => ({ ...f, startTime: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">結束時間</label>
                  <Input type="time" className="h-8 text-xs bg-white border-slate-200" value={createForm.endTime}
                    onChange={e => setCreateForm(f => ({ ...f, endTime: e.target.value }))} />
                </div>
              </div>
              {/* Real-time conflict warning for create */}
              {createConflicts.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2 space-y-1">
                  <p className="text-xs font-bold text-red-600 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> 即時衝突預警 — 請先解決衝突
                  </p>
                  {createConflicts.map((c, i) => (
                    <p key={i} className="text-xs text-red-500">{c.message}</p>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <Button size="sm" className="gap-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={handleCreate}
                  disabled={createMutation.isPending || createConflicts.some(c => c.hard)}>
                  <Plus className="w-3.5 h-3.5" /> {createMutation.isPending ? "建立中..." : "確認新增"}
                </Button>
                <Button variant="outline" size="sm" className="border-slate-200" onClick={() => setCreateOpen(false)}>取消</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* ─── Copy to Months Dialog ─── */}
        <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <Copy className="w-5 h-5 text-purple-500" />
                複製課表到其他月份
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-purple-50/50 border border-purple-100 rounded-lg p-3">
                <p className="text-sm text-purple-700">
                  將 <span className="font-semibold">{activeBranch}</span> 分校
                  <span className="font-semibold">（{activeSemester}）</span> 的課表複製到選定月份
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700">選擇目標月份（可多選）：</p>
                <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {monthOptions.map(m => {
                    const isSelected = selectedMonths.includes(m.value);
                    const isCurrent = m.value === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
                    return (
                      <label
                        key={m.value}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border cursor-pointer transition-all duration-150 ${
                          isSelected
                            ? "border-purple-300 bg-purple-50 shadow-sm"
                            : "border-slate-200 hover:border-purple-200 hover:bg-slate-50"
                        }`}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) => {
                            setSelectedMonths(prev =>
                              checked
                                ? [...prev, m.value]
                                : prev.filter(v => v !== m.value)
                            );
                          }}
                          className="data-[state=checked]:bg-purple-500 data-[state=checked]:border-purple-500"
                        />
                        <span className={`text-sm ${isSelected ? "text-purple-700 font-medium" : "text-slate-600"}`}>
                          {m.label}
                        </span>
                        {isCurrent && (
                          <Badge variant="outline" className="ml-auto text-[10px] border-blue-200 text-blue-500 px-1.5 py-0">本月</Badge>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
              {selectedMonths.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <p className="text-xs text-slate-500">已選擇 <span className="font-semibold text-purple-600">{selectedMonths.length}</span> 個月份</p>
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  className="gap-1.5 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white shadow-md shadow-purple-200/40 btn-press"
                  onClick={() => {
                    if (selectedMonths.length === 0) { toast.error("請至少選擇一個月份"); return; }
                    copyMutation.mutate({ sourceSemester: activeSemester, branch: activeBranch, targetMonths: selectedMonths });
                  }}
                  disabled={copyMutation.isPending || selectedMonths.length === 0}
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copyMutation.isPending ? "複製中..." : `確認複製 (${selectedMonths.length} 個月)`}
                </Button>
                <Button variant="outline" size="sm" className="border-slate-200" onClick={() => setCopyOpen(false)}>取消</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
