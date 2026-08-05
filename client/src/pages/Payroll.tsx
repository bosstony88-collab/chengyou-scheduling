import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Wallet, AlertTriangle, PlayCircle, CheckCircle2, Loader2, ShieldCheck, ShieldX, ChevronRight } from "lucide-react";
import { toast } from "sonner";

const RUN_STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  draft: { label: "草稿", cls: "bg-slate-100 text-slate-600" },
  reviewing: { label: "審核中", cls: "bg-amber-100 text-amber-700" },
  approved: { label: "已核准", cls: "bg-emerald-100 text-emerald-700" },
  paid: { label: "已發放", cls: "bg-indigo-100 text-indigo-700" },
};

function FlaggedReviewTab() {
  const { data, isLoading, refetch } = trpc.payroll.listFlagged.useQuery({});
  const reviewMutation = trpc.payroll.reviewClockRecord.useMutation({
    onSuccess: () => { toast.success("已完成覆核"); refetch(); },
    onError: err => toast.error("覆核失敗：" + err.message),
  });

  if (isLoading) return <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>;
  const records = data ?? [];

  return (
    <div className="space-y-3">
      {records.length === 0 && (
        <Card className="border-dashed border-2 border-slate-200">
          <CardContent className="py-10 text-center text-slate-400 text-sm flex flex-col items-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-300" />
            目前沒有待覆核的異常打卡
          </CardContent>
        </Card>
      )}
      {records.map((r: any) => (
        <Card key={r.id} className="border-amber-100 bg-amber-50/30">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-slate-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />{r.teacherName} · {r.courseName}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {new Date(r.classDate).toLocaleDateString("zh-TW")} · {r.branch} · 異常原因：{r.flagReason}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button size="sm" variant="outline" className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50" onClick={() => reviewMutation.mutate({ clockRecordId: r.id, decision: "rejected" })}>
                <ShieldX className="w-3.5 h-3.5" />不計入
              </Button>
              <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={() => reviewMutation.mutate({ clockRecordId: r.id, decision: "verified" })}>
                <ShieldCheck className="w-3.5 h-3.5" />核准計入
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function RunsTab() {
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [adjusting, setAdjusting] = useState<number | null>(null);
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");

  const { data: runs, isLoading, refetch: refetchRuns } = trpc.payroll.listRuns.useQuery({});
  const { data: detail, refetch: refetchDetail } = trpc.payroll.getRunDetail.useQuery(
    { payrollRunId: selectedRunId! },
    { enabled: selectedRunId !== null }
  );

  const generateMutation = trpc.payroll.generateRun.useMutation({
    onSuccess: r => { toast.success(`已產生結算批次，共 ${r.teacherCount} 位老師，合計 $${r.totalAmount.toLocaleString()}`); setGenOpen(false); refetchRuns(); },
    onError: err => toast.error("產生失敗：" + err.message),
  });
  const adjustMutation = trpc.payroll.adjustLineItem.useMutation({
    onSuccess: () => { toast.success("已更新調整金額"); setAdjusting(null); setAdjAmount(""); setAdjReason(""); refetchDetail(); },
    onError: err => toast.error("更新失敗：" + err.message),
  });
  const approveMutation = trpc.payroll.approveRun.useMutation({
    onSuccess: () => { toast.success("已核准並鎖定此批次"); refetchRuns(); refetchDetail(); },
    onError: err => toast.error("核准失敗：" + err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="gap-1.5" onClick={() => setGenOpen(true)}>
          <PlayCircle className="w-3.5 h-3.5" />產生新結算批次
        </Button>
      </div>

      {isLoading ? (
        <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            {(runs ?? []).length === 0 && (
              <Card className="border-dashed border-2 border-slate-200"><CardContent className="py-10 text-center text-slate-400 text-sm">尚未產生任何結算批次</CardContent></Card>
            )}
            {(runs ?? []).map((run: any) => {
              const status = RUN_STATUS_LABEL[run.status] ?? RUN_STATUS_LABEL.draft;
              return (
                <Card key={run.id} className={`border cursor-pointer transition-all hover:shadow-md ${selectedRunId === run.id ? "border-indigo-300 bg-indigo-50/40" : "border-slate-100"}`} onClick={() => setSelectedRunId(run.id)}>
                  <CardContent className="p-3.5 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-800 text-sm">{run.periodYear} 年 {run.periodMonth} 月{run.branch ? ` · ${run.branch}` : "（全部分校）"}</p>
                      <p className="text-xs text-slate-500 mt-0.5">合計 ${Number(run.totalAmount).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={status.cls}>{status.label}</Badge>
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div>
            {selectedRunId === null ? (
              <Card className="border-dashed border-2 border-slate-200 h-full"><CardContent className="py-16 text-center text-slate-400 text-sm">選一個批次查看明細</CardContent></Card>
            ) : (
              <Card className="border-slate-100">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-800">結算明細</p>
                    {detail?.run && detail.run.status === "draft" && (
                      <Button size="sm" variant="outline" className="gap-1.5" onClick={() => approveMutation.mutate({ payrollRunId: selectedRunId })}>
                        <CheckCircle2 className="w-3.5 h-3.5" />核准並鎖定
                      </Button>
                    )}
                  </div>
                  {(detail?.lineItems ?? []).length === 0 ? (
                    <p className="text-sm text-slate-400 py-6 text-center">這個批次沒有明細（該月沒有已核准的打卡記錄）</p>
                  ) : (
                    <div className="space-y-2">
                      {(detail?.lineItems ?? []).map((li: any) => (
                        <div key={li.id} className="flex items-center justify-between text-sm border-b border-slate-100 pb-2">
                          <div>
                            <p className="font-medium text-slate-700">{li.teacherName}</p>
                            <p className="text-xs text-slate-400">{li.sessionCount} 堂 × ${li.ratePerSession} = ${li.subtotal.toLocaleString()}</p>
                            {li.adjustment !== 0 && <p className="text-xs text-amber-600">調整：{li.adjustment > 0 ? "+" : ""}{li.adjustment}（{li.adjustmentReason}）</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">${li.finalAmount.toLocaleString()}</span>
                            {detail?.run?.status === "draft" && (
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setAdjusting(li.id)}>調整</Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>產生結算批次</DialogTitle></DialogHeader>
          <div className="flex gap-3">
            <Input type="number" value={year} onChange={e => setYear(Number(e.target.value))} placeholder="年" />
            <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <SelectItem key={m} value={String(m)}>{m} 月</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-slate-500">會彙整該月所有分校「已核可」的打卡記錄自動算出金額，可事後個別調整。</p>
          <DialogFooter>
            <Button disabled={generateMutation.isPending} onClick={() => generateMutation.mutate({ periodYear: year, periodMonth: month })}>
              {generateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "產生"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={adjusting !== null} onOpenChange={open => !open && setAdjusting(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>調整金額</DialogTitle></DialogHeader>
          <Input type="number" placeholder="調整金額（可正可負）" value={adjAmount} onChange={e => setAdjAmount(e.target.value)} />
          <Textarea placeholder="調整理由（必填，會留存稽核記錄）" value={adjReason} onChange={e => setAdjReason(e.target.value)} rows={3} />
          <DialogFooter>
            <Button
              disabled={!adjAmount || !adjReason.trim() || adjustMutation.isPending}
              onClick={() => adjusting !== null && adjustMutation.mutate({ lineItemId: adjusting, adjustment: Number(adjAmount), adjustmentReason: adjReason.trim() })}
            >
              確認調整
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function Payroll() {
  return (
    <div className="p-4 md:p-6 space-y-5 max-w-5xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-lg shadow-amber-500/20">
          <Wallet className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-800">鐘點費結算</h1>
          <p className="text-xs text-slate-500">打卡異常覆核、月結批次管理</p>
        </div>
      </motion.div>

      <Tabs defaultValue="flagged">
        <TabsList className="h-10 bg-slate-100/80 p-1">
          <TabsTrigger value="flagged" className="gap-2 px-4"><AlertTriangle className="w-3.5 h-3.5" />異常覆核</TabsTrigger>
          <TabsTrigger value="runs" className="gap-2 px-4"><Wallet className="w-3.5 h-3.5" />結算批次</TabsTrigger>
        </TabsList>
        <TabsContent value="flagged" className="mt-4"><FlaggedReviewTab /></TabsContent>
        <TabsContent value="runs" className="mt-4"><RunsTab /></TabsContent>
      </Tabs>
    </div>
  );
}
