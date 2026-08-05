import { sanitizeError } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Clock, GripVertical, Brain, CheckCircle, BarChart3, Users2, Shield } from "lucide-react";
import { useState, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend, Tooltip } from "recharts";

// ===== Candidates Kanban =====
const STAGES = [
  { value: "applied", label: "已投遞", color: "border-blue-500/50", headerColor: "text-blue-600", bg: "bg-blue-50/50" },
  { value: "screening", label: "篩選中", color: "border-yellow-500/50", headerColor: "text-yellow-600", bg: "bg-yellow-50/50" },
  { value: "interview", label: "面試中", color: "border-purple-500/50", headerColor: "text-purple-600", bg: "bg-purple-50/50" },
  { value: "offer", label: "已發 Offer", color: "border-green-500/50", headerColor: "text-green-600", bg: "bg-green-50/50" },
  { value: "hired", label: "已錄用", color: "border-emerald-500/50", headerColor: "text-emerald-600", bg: "bg-emerald-50/50" },
  { value: "rejected", label: "未錄取", color: "border-red-500/50", headerColor: "text-red-600", bg: "bg-red-50/50" },
];

function getDaysSinceUpdate(updatedAt: string | number | Date) {
  const now = Date.now();
  const updated = new Date(updatedAt).getTime();
  return Math.floor((now - updated) / (1000 * 60 * 60 * 24));
}

// ===== Interviews =====
const DIMENSION_LABELS: Record<string, string> = {
  teaching_ability: "教學能力",
  communication: "溝通技巧",
  classroom_management: "班級管理",
  domain_knowledge: "專業知識",
  teamwork: "團隊合作",
  adaptability: "應變能力",
};

const RADAR_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

function CandidatesTab() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", position: "", referredBy: "", branch: "" });
  const [draggedId, setDraggedId] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const { data: list } = trpc.candidates.list.useQuery();
  const createMutation = trpc.candidates.create.useMutation({
    onSuccess: () => {
      utils.candidates.list.invalidate();
      setDialogOpen(false);
      setForm({ name: "", email: "", phone: "", position: "", referredBy: "", branch: "" });
      toast.success("候選人新增成功");
    },
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const updateStageMutation = trpc.candidates.updateStage.useMutation({
    onMutate: async ({ id, stage }) => {
      await utils.candidates.list.cancel();
      const prev = utils.candidates.list.getData();
      utils.candidates.list.setData(undefined, (old) =>
        old?.map(c => c.id === id ? { ...c, stage } : c)
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) utils.candidates.list.setData(undefined, ctx.prev);
      toast.error("狀態更新失敗");
    },
    onSettled: () => utils.candidates.list.invalidate(),
    onSuccess: () => toast.success("階段已更新"),
  });

  const handleDragStart = useCallback((e: React.DragEvent, id: number) => {
    setDraggedId(id);
    e.dataTransfer.setData("candidateId", String(id));
    e.dataTransfer.effectAllowed = "move";
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetStage: string) => {
    e.preventDefault();
    const id = Number(e.dataTransfer.getData("candidateId"));
    if (id && targetStage) {
      const candidate = list?.find(c => c.id === id);
      if (candidate && candidate.stage !== targetStage) {
        updateStageMutation.mutate({ id, stage: targetStage as any });
      }
    }
    setDraggedId(null);
  }, [list, updateStageMutation]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-muted-foreground text-sm">拖拉卡片即可更新候選人階段</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white shadow-md shadow-pink-200/40"><Plus className="w-4 h-4" />新增候選人</Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>新增候選人</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-4">
              <Input placeholder="姓名 *" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
              <Input placeholder="Email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              <Input placeholder="電話" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
              <Input placeholder="應徵職位" value={form.position} onChange={e => setForm(p => ({ ...p, position: e.target.value }))} />
              <Input placeholder="推薦人" value={form.referredBy} onChange={e => setForm(p => ({ ...p, referredBy: e.target.value }))} />
              <Input placeholder="分校" value={form.branch} onChange={e => setForm(p => ({ ...p, branch: e.target.value }))} />
              <Button className="w-full" onClick={() => createMutation.mutate(form)} disabled={!form.name || createMutation.isPending}>
                {createMutation.isPending ? "建立中..." : "確認新增"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Kanban Board */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="overflow-x-auto pb-4">
        <div className="flex gap-3 min-w-[1100px]">
          {STAGES.map((stage, si) => {
            const stageItems = (list ?? []).filter(c => c.stage === stage.value);
            return (
              <motion.div
                key={stage.value}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: si * 0.05, type: "spring", stiffness: 300, damping: 30 }}
                className={`flex-1 min-w-[180px] rounded-xl border ${stage.color} ${stage.bg} p-3`}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, stage.value)}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className={`text-sm font-semibold ${stage.headerColor}`}>{stage.label}</h3>
                  <span className="text-xs text-muted-foreground bg-white/80 px-2 py-0.5 rounded-full shadow-sm">
                    {stageItems.length}
                  </span>
                </div>
                <div className="space-y-2 min-h-[200px]">
                  {stageItems.map((candidate) => {
                    const daysSince = getDaysSinceUpdate(candidate.updatedAt ?? candidate.createdAt);
                    const isStale = daysSince > 14;
                    const isDragging = draggedId === candidate.id;
                    return (
                      <motion.div
                        key={candidate.id}
                        layout
                        draggable
                        onDragStart={(e: any) => handleDragStart(e, candidate.id)}
                        className={[
                          "rounded-lg border p-3 cursor-grab active:cursor-grabbing transition-all",
                          isStale ? "border-amber-400/60 bg-amber-50/80" : "border-slate-200/80 bg-white/90",
                          isDragging ? "opacity-50 scale-95" : "hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-100/30",
                        ].join(" ")}
                      >
                        <div className="flex items-start gap-2">
                          <GripVertical className="w-3.5 h-3.5 text-slate-300 mt-0.5 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm text-slate-800 truncate">{candidate.name}</div>
                            {candidate.position && <div className="text-xs text-slate-500 truncate">{candidate.position}</div>}
                            {candidate.branch && <div className="text-xs text-slate-400">{candidate.branch}</div>}
                            {isStale && (
                              <div className="flex items-center gap-1 mt-1.5 text-xs text-amber-600">
                                <Clock className="w-3 h-3" /> 停留 {daysSince} 天
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      <div className="flex gap-6 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-amber-400/60 bg-amber-50" />
          停留 &gt;14 天標黃
        </span>
        <span>卡片可拖拉至不同欄位更新階段</span>
      </div>
    </div>
  );
}

function InterviewsTab() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [candidateId, setCandidateId] = useState<number>(0);
  const [transcript, setTranscript] = useState("");
  const [evaluation, setEvaluation] = useState<any>(null);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const { data: interviews, refetch } = trpc.interviews.list.useQuery();
  const { data: candidatesList } = trpc.candidates.list.useQuery();
  const generateMutation = trpc.interviews.generateScore.useMutation({
    onSuccess: (data) => {
      setEvaluation(data.evaluation);
      refetch();
      toast.success("LLM 評分草稿已生成，請人工覆核");
    },
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const submitMutation = trpc.interviews.submit.useMutation({
    onSuccess: () => { refetch(); toast.success("評分已提交"); setDialogOpen(false); setEvaluation(null); },
  });

  const radarData = useMemo(() => {
    if (!evaluation?.scores) return [];
    return Object.entries(evaluation.scores).map(([key, val]) => ({
      dimension: DIMENSION_LABELS[key] || key,
      score: val as number,
      fullMark: 10,
    }));
  }, [evaluation]);

  const compareRadarData = useMemo(() => {
    if (!interviews || compareIds.length === 0) return [];
    const selected = interviews.filter(i => compareIds.includes(i.id));
    const dimensions = Object.keys(DIMENSION_LABELS);
    return dimensions.map(dim => {
      const row: Record<string, any> = { dimension: DIMENSION_LABELS[dim] };
      selected.forEach((interview, idx) => {
        const scores = interview.rubricScores as Record<string, number> | null;
        row[`candidate_${idx}`] = scores?.[dim] ?? 0;
      });
      return row;
    });
  }, [interviews, compareIds]);

  const toggleCompare = (id: number) => {
    setCompareIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 5 ? [...prev, id] : prev);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-muted-foreground text-sm">LLM-as-a-Judge 智慧評分系統 · AI Act 稽核合規</p>
        <div className="flex gap-2">
          {compareIds.length >= 2 && (
            <Button variant="outline" className="gap-2" onClick={() => setShowCompare(true)}>
              <Users2 className="w-4 h-4" />並排比較 ({compareIds.length})
            </Button>
          )}
          <Dialog open={dialogOpen} onOpenChange={v => { setDialogOpen(v); if (!v) setEvaluation(null); }}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white shadow-md shadow-indigo-200/40"><Brain className="w-4 h-4" />AI 評分</Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>LLM 面試評分</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-4">
                <Select onValueChange={v => setCandidateId(Number(v))}>
                  <SelectTrigger><SelectValue placeholder="選擇候選人" /></SelectTrigger>
                  <SelectContent>{(candidatesList ?? []).map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name} - {c.position}</SelectItem>)}</SelectContent>
                </Select>
                <Textarea
                  placeholder="貼上面試逐字稿..."
                  className="min-h-[200px] bg-secondary/50"
                  value={transcript}
                  onChange={e => setTranscript(e.target.value)}
                />
                {!evaluation && (
                  <Button className="w-full gap-2" onClick={() => generateMutation.mutate({ candidateId, transcript })} disabled={!candidateId || !transcript || generateMutation.isPending}>
                    <Brain className="w-4 h-4" />{generateMutation.isPending ? "AI 分析中..." : "生成 AI 評分草稿"}
                  </Button>
                )}
                {evaluation && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 p-4 rounded-lg bg-indigo-50/50 border border-indigo-100">
                    <h3 className="font-semibold text-indigo-700 flex items-center gap-2"><Brain className="w-4 h-4" />AI 評分結果 (需人工覆核)</h3>
                    
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={radarData}>
                          <PolarGrid stroke="rgba(99,102,241,0.15)" />
                          <PolarAngleAxis dataKey="dimension" tick={{ fill: "#475569", fontSize: 11 }} />
                          <PolarRadiusAxis angle={30} domain={[0, 10]} tick={{ fill: "#64748b", fontSize: 10 }} />
                          <Radar name="評分" dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }} />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {Object.entries(evaluation.scores || {}).map(([key, val]) => (
                        <div key={key} className="flex justify-between items-center p-2 rounded-lg bg-white border border-slate-100 shadow-sm">
                          <span className="text-xs text-slate-500">{DIMENSION_LABELS[key] || key}</span>
                          <span className="font-bold text-indigo-600">{val as number}/10</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-sm text-slate-700"><strong>總結：</strong>{evaluation.summary}</div>
                    <div className="text-sm text-slate-700"><strong>優勢：</strong>{(evaluation.strengths || []).join("、")}</div>
                    <div className="text-sm text-slate-700"><strong>待改善：</strong>{(evaluation.improvements || []).join("、")}</div>
                    <div className="text-lg font-bold text-center text-indigo-700">綜合分數：{evaluation.overall_score}/100</div>
                    
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <Shield className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                      <div className="text-xs text-amber-700">
                        <strong>AI Act 合規聲明：</strong>本評分由 LLM 生成草稿，最終決策由人工覆核確認。所有 AI 評分記錄均留存稽核日誌，確保可追溯性與透明度。
                      </div>
                    </div>

                    <Button className="w-full gap-2" onClick={() => {
                      const lastInterview = (interviews ?? [])[0];
                      if (lastInterview) submitMutation.mutate({ id: lastInterview.id, finalScore: evaluation.overall_score, comments: evaluation.summary });
                    }}>
                      <CheckCircle className="w-4 h-4" />確認提交（Human-in-the-Loop）
                    </Button>
                  </motion.div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Compare Dialog */}
      <Dialog open={showCompare} onOpenChange={setShowCompare}>
        <DialogContent className="bg-card border-border max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><BarChart3 className="w-5 h-5 text-indigo-600" />候選人並排比較</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={compareRadarData}>
                  <PolarGrid stroke="rgba(99,102,241,0.12)" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fill: "#475569", fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 10]} tick={{ fill: "#64748b", fontSize: 10 }} />
                  {compareIds.map((id, idx) => {
                    const interview = interviews?.find(i => i.id === id);
                    const candidate = candidatesList?.find(c => c.id === interview?.candidateId);
                    return (
                      <Radar
                        key={id}
                        name={candidate?.name ?? `#${interview?.candidateId}`}
                        dataKey={`candidate_${idx}`}
                        stroke={RADAR_COLORS[idx % RADAR_COLORS.length]}
                        fill={RADAR_COLORS[idx % RADAR_COLORS.length]}
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                    );
                  })}
                  <Legend wrapperStyle={{ color: "#475569" }} />
                  <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left p-2 text-slate-500">維度</th>
                    {compareIds.map((id, idx) => {
                      const interview = interviews?.find(i => i.id === id);
                      const candidate = candidatesList?.find(c => c.id === interview?.candidateId);
                      return <th key={id} className="text-center p-2" style={{ color: RADAR_COLORS[idx % RADAR_COLORS.length] }}>{candidate?.name ?? `#${interview?.candidateId}`}</th>;
                    })}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(DIMENSION_LABELS).map(([key, label]) => (
                    <tr key={key} className="border-b border-slate-100">
                      <td className="p-2 text-slate-500">{label}</td>
                      {compareIds.map(id => {
                        const interview = interviews?.find(i => i.id === id);
                        const scores = interview?.rubricScores as Record<string, number> | null;
                        return <td key={id} className="text-center p-2 font-medium">{scores?.[key] ?? "-"}</td>;
                      })}
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className="p-2">綜合分數</td>
                    {compareIds.map(id => {
                      const interview = interviews?.find(i => i.id === id);
                      return <td key={id} className="text-center p-2 text-indigo-600">{interview?.finalScore ?? "-"}/100</td>;
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Interview History */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
          <Users2 className="w-3 h-3" /> 勾選 2-5 位候選人可進行並排比較
        </div>
        {(interviews ?? []).map((interview, i) => {
          const candidate = candidatesList?.find(c => c.id === interview.candidateId);
          const isSelected = compareIds.includes(interview.id);
          return (
            <motion.div
              key={interview.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              className={`rounded-xl p-5 flex items-center gap-4 cursor-pointer transition-all border bg-white/80 hover:shadow-md ${isSelected ? "ring-2 ring-indigo-400/60 border-indigo-200" : "border-slate-200/80 hover:border-indigo-200"}`}
              onClick={() => toggleCompare(interview.id)}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleCompare(interview.id)}
                className="w-4 h-4 rounded border-slate-300 accent-indigo-500"
                onClick={e => e.stopPropagation()}
              />
              <div className="flex-1">
                <p className="font-medium text-slate-800">{candidate?.name ?? `候選人 #${interview.candidateId}`}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {new Date(interview.createdAt).toLocaleDateString("zh-TW")} · {candidate?.position ?? ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {interview.finalScore && (
                  <span className="text-lg font-bold text-indigo-600">{interview.finalScore}/100</span>
                )}
                <Badge variant={interview.status === "submitted" ? "default" : "secondary"}>
                  {interview.status === "submitted" ? "已提交" : interview.status === "llm_generated" ? "待覆核" : "草稿"}
                </Badge>
              </div>
            </motion.div>
          );
        })}
        {(interviews ?? []).length === 0 && (
          <div className="text-center py-12 text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">尚無面試評分記錄</div>
        )}
      </motion.div>
    </div>
  );
}

// ===== Main Recruitment Page =====
export default function RecruitmentPage() {
  return (
    <>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
          <h1 className="text-2xl font-bold text-slate-800">招聘管理</h1>
          <p className="text-muted-foreground text-sm mt-1">整合招募看板與面試評核的一站式管理</p>
        </motion.div>

        <Tabs defaultValue="candidates" className="w-full">
          <TabsList className="h-10 bg-slate-100/80 p-1">
            <TabsTrigger value="candidates" className="gap-2 px-4">
              <Users2 className="w-4 h-4" />
              招募看板
            </TabsTrigger>
            <TabsTrigger value="interviews" className="gap-2 px-4">
              <Brain className="w-4 h-4" />
              面試評核
            </TabsTrigger>
          </TabsList>
          <TabsContent value="candidates" className="mt-4">
            <CandidatesTab />
          </TabsContent>
          <TabsContent value="interviews" className="mt-4">
            <InterviewsTab />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
