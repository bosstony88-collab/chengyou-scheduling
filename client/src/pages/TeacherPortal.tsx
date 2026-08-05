import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FileText, BadgeCheck, Star, Loader2, PenLine, MessageSquare } from "lucide-react";
import { toast } from "sonner";

const CONTRACT_STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  draft: { label: "草稿", cls: "bg-slate-100 text-slate-600" },
  pending_signature: { label: "待簽署", cls: "bg-amber-100 text-amber-700" },
  signed: { label: "已簽署", cls: "bg-emerald-100 text-emerald-700" },
  terminated: { label: "已終止", cls: "bg-red-100 text-red-700" },
};

const CERT_EXPIRY_LABEL: Record<string, { label: string; cls: string }> = {
  no_expiry: { label: "無到期日", cls: "bg-slate-100 text-slate-600" },
  valid: { label: "有效", cls: "bg-emerald-100 text-emerald-700" },
  expiring_soon: { label: "即將到期", cls: "bg-amber-100 text-amber-700" },
  expired: { label: "已過期", cls: "bg-red-100 text-red-700" },
};

function ContractsTab() {
  const { data, isLoading, refetch } = trpc.teacherPortal.contracts.myList.useQuery();
  const [signing, setSigning] = useState<number | null>(null);
  const [name, setName] = useState("");
  const signMutation = trpc.teacherPortal.contracts.sign.useMutation({
    onSuccess: () => { toast.success("簽署完成"); setSigning(null); setName(""); refetch(); },
    onError: err => toast.error("簽署失敗：" + err.message),
  });

  if (isLoading) return <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>;
  const contracts = data ?? [];

  return (
    <div className="space-y-3">
      {contracts.length === 0 && (
        <Card className="border-dashed border-2 border-slate-200"><CardContent className="py-10 text-center text-slate-400 text-sm">目前沒有合約記錄</CardContent></Card>
      )}
      {contracts.map(c => {
        const status = CONTRACT_STATUS_LABEL[c.status] ?? CONTRACT_STATUS_LABEL.draft;
        return (
          <Card key={c.id} className="border-slate-100">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-800">{c.contractType}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {c.startDate ? new Date(c.startDate).toLocaleDateString("zh-TW") : "—"} ~ {c.endDate ? new Date(c.endDate).toLocaleDateString("zh-TW") : "—"}
                </p>
                {c.status === "signed" && c.signedAt && <p className="text-[11px] text-slate-400 mt-0.5">{c.signatureName} 已於 {new Date(c.signedAt).toLocaleString("zh-TW")} 簽署</p>}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge className={status.cls}>{status.label}</Badge>
                {c.status === "pending_signature" && (
                  <Button size="sm" className="gap-1.5" onClick={() => setSigning(c.id)}>
                    <PenLine className="w-3.5 h-3.5" />簽署
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={signing !== null} onOpenChange={open => !open && setSigning(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>簽署合約</DialogTitle></DialogHeader>
          <p className="text-sm text-slate-500">請輸入您的全名以完成電子簽署，系統會記錄簽署時間作為留存證明。</p>
          <Input placeholder="請輸入姓名" value={name} onChange={e => setName(e.target.value)} />
          <DialogFooter>
            <Button
              disabled={!name.trim() || signMutation.isPending}
              onClick={() => signing !== null && signMutation.mutate({ contractId: signing, signatureName: name.trim() })}
            >
              {signMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "本人已閱讀並同意，確認簽署"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CertificatesTab() {
  const { data, isLoading } = trpc.teacherPortal.certificates.myList.useQuery();
  if (isLoading) return <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>;
  const certs = data ?? [];
  return (
    <div className="space-y-3">
      {certs.length === 0 && (
        <Card className="border-dashed border-2 border-slate-200"><CardContent className="py-10 text-center text-slate-400 text-sm">目前沒有證照記錄</CardContent></Card>
      )}
      {certs.map(c => {
        const expiry = CERT_EXPIRY_LABEL[c.expiryState] ?? CERT_EXPIRY_LABEL.no_expiry;
        return (
          <Card key={c.id} className="border-slate-100">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-800">{c.certType}</p>
                <p className="text-xs text-slate-500 mt-0.5">{c.certNumber ?? "—"} · 到期日：{c.expiryDate ? new Date(c.expiryDate).toLocaleDateString("zh-TW") : "無"}</p>
              </div>
              <Badge className={expiry.cls}>{expiry.label}</Badge>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function EvaluationsTab() {
  const { data, isLoading, refetch } = trpc.teacherPortal.evaluations.myList.useQuery();
  const [responding, setResponding] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const respondMutation = trpc.teacherPortal.evaluations.respond.useMutation({
    onSuccess: () => { toast.success("回覆已送出"); setResponding(null); setResponse(""); refetch(); },
    onError: err => toast.error("送出失敗：" + err.message),
  });

  if (isLoading) return <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>;
  const evaluations = data ?? [];

  return (
    <div className="space-y-3">
      {evaluations.length === 0 && (
        <Card className="border-dashed border-2 border-slate-200"><CardContent className="py-10 text-center text-slate-400 text-sm">目前沒有評鑑記錄</CardContent></Card>
      )}
      {evaluations.map(e => (
        <Card key={e.id} className="border-slate-100">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-medium text-slate-800">{e.period} 教學評鑑</p>
              {e.finalScore != null && (
                <Badge className="bg-indigo-100 text-indigo-700 gap-1"><Star className="w-3 h-3" />{e.finalScore} 分</Badge>
              )}
            </div>
            {e.comments && <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2.5">{e.comments}</p>}
            {e.teacherResponse ? (
              <p className="text-xs text-slate-500 flex items-start gap-1.5"><MessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />你的回覆：{e.teacherResponse}</p>
            ) : e.status === "submitted" ? (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setResponding(e.id)}>
                <MessageSquare className="w-3.5 h-3.5" />回覆
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ))}

      <Dialog open={responding !== null} onOpenChange={open => !open && setResponding(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>回覆評鑑</DialogTitle></DialogHeader>
          <Textarea placeholder="想對這次評鑑說的話..." value={response} onChange={e => setResponse(e.target.value)} rows={4} />
          <DialogFooter>
            <Button disabled={!response.trim() || respondMutation.isPending} onClick={() => responding !== null && respondMutation.mutate({ evaluationId: responding, teacherResponse: response.trim() })}>
              送出回覆
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function TeacherPortal() {
  return (
    <div className="p-4 md:p-6 space-y-5 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <div className="p-2.5 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl shadow-lg shadow-violet-500/20">
          <FileText className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-800">老師自助門戶</h1>
          <p className="text-xs text-slate-500">合約簽署、證照管理、教學評鑑</p>
        </div>
      </motion.div>

      <Tabs defaultValue="contracts">
        <TabsList className="h-10 bg-slate-100/80 p-1">
          <TabsTrigger value="contracts" className="gap-2 px-4"><FileText className="w-3.5 h-3.5" />我的合約</TabsTrigger>
          <TabsTrigger value="certificates" className="gap-2 px-4"><BadgeCheck className="w-3.5 h-3.5" />我的證照</TabsTrigger>
          <TabsTrigger value="evaluations" className="gap-2 px-4"><Star className="w-3.5 h-3.5" />我的評鑑</TabsTrigger>
        </TabsList>
        <TabsContent value="contracts" className="mt-4"><ContractsTab /></TabsContent>
        <TabsContent value="certificates" className="mt-4"><CertificatesTab /></TabsContent>
        <TabsContent value="evaluations" className="mt-4"><EvaluationsTab /></TabsContent>
      </Tabs>
    </div>
  );
}
