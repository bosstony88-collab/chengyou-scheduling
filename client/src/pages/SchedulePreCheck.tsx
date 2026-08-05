import { useState } from "react";
import { sanitizeError } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Brain, AlertTriangle, AlertCircle, Info, CheckCircle2, Zap, Download, Upload, FileSpreadsheet } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

function BatchImportPreCheck() {
  const [semester, setSemester] = useState("");
  const [csvInput, setCsvInput] = useState("");
  const [previewResult, setPreviewResult] = useState<{valid: number; conflicts: string[]; errors: string[]} | null>(null);
  const [checking, setChecking] = useState(false);
  const { data: semesters } = trpc.semesters.list.useQuery();

  const handlePreCheck = async () => {
    if (!semester) { toast.error("請先選擇學期"); return; }
    if (!csvInput.trim()) { toast.error("請貼上排課資料"); return; }
    setChecking(true);
    try {
      // Parse CSV lines: teacherName, courseName, classroomName, dayOfWeek, startTime, endTime
      const lines = csvInput.trim().split('\n').filter(l => l.trim());
      const errors: string[] = [];
      const conflicts: string[] = [];
      let valid = 0;
      for (let i = 0; i < lines.length; i++) {
        const parts = lines[i].split(',').map(s => s.trim());
        if (parts.length < 6) {
          errors.push(`第 ${i+1} 行：欄位不足（需要 6 欄）`);
          continue;
        }
        const [, , , dayStr, start, end] = parts;
        const day = parseInt(dayStr);
        if (isNaN(day) || day < 1 || day > 7) {
          errors.push(`第 ${i+1} 行：星期格式錯誤（應為 1-7）`);
          continue;
        }
        if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
          errors.push(`第 ${i+1} 行：時間格式錯誤（應為 HH:mm）`);
          continue;
        }
        if (start >= end) {
          errors.push(`第 ${i+1} 行：結束時間必須晚於開始時間`);
          continue;
        }
        // Check internal conflicts within batch
        for (let j = 0; j < i; j++) {
          const prev = lines[j].split(',').map(s => s.trim());
          if (prev.length < 6) continue;
          const [pTeacher, , pRoom, pDay, pStart, pEnd] = prev;
          if (parseInt(pDay) === day && pStart < end && pEnd > start) {
            if (pTeacher === parts[0]) conflicts.push(`第 ${j+1} 行 vs 第 ${i+1} 行：教師「${parts[0]}」時段衝突`);
            if (prev[2] === parts[2]) conflicts.push(`第 ${j+1} 行 vs 第 ${i+1} 行：教室「${parts[2]}」時段衝突`);
          }
        }
        valid++;
      }
      setPreviewResult({ valid, conflicts, errors });
    } catch (e: any) {
      toast.error("預檢失敗：" + (e?.message || "未知錯誤"));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="glass-card">
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-4">
            <Select value={semester || "none"} onValueChange={v => setSemester(v === "none" ? "" : v)}>
              <SelectTrigger className="w-[200px]"><SelectValue placeholder="選擇學期" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">請選擇學期</SelectItem>
                {semesters?.map(s => <SelectItem key={s.semester} value={s.semester}>{s.semester} ({s.count} 筆)</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              onClick={handlePreCheck}
              disabled={checking}
              className="gap-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700"
            >
              <Upload className="h-4 w-4" />
              {checking ? "檢測中..." : "執行匯入預檢"}
            </Button>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-2">
              貼上 CSV 格式資料（每行：教師名, 課程名, 教室名, 星期(1-7), 開始時間, 結束時間）
            </p>
            <Textarea
              value={csvInput}
              onChange={e => setCsvInput(e.target.value)}
              placeholder="王老師, 國文A班, 101教室, 1, 08:00, 09:30\n李老師, 英文B班, 102教室, 1, 09:00, 10:30"
              rows={6}
              className="font-mono text-xs"
            />
          </div>
        </CardContent>
      </Card>

      <AnimatePresence>
        {previewResult && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="glass-card border-green-500/20">
                <CardContent className="p-4 text-center">
                  <p className="text-3xl font-bold text-green-400">{previewResult.valid}</p>
                  <p className="text-xs text-muted-foreground">有效筆數</p>
                </CardContent>
              </Card>
              <Card className={`glass-card ${previewResult.conflicts.length > 0 ? "border-amber-500/30" : "border-green-500/20"}`}>
                <CardContent className="p-4 text-center">
                  <p className={`text-3xl font-bold ${previewResult.conflicts.length > 0 ? "text-amber-400" : "text-green-400"}`}>{previewResult.conflicts.length}</p>
                  <p className="text-xs text-muted-foreground">潛在衝突</p>
                </CardContent>
              </Card>
              <Card className={`glass-card ${previewResult.errors.length > 0 ? "border-red-500/30" : "border-green-500/20"}`}>
                <CardContent className="p-4 text-center">
                  <p className={`text-3xl font-bold ${previewResult.errors.length > 0 ? "text-red-400" : "text-green-400"}`}>{previewResult.errors.length}</p>
                  <p className="text-xs text-muted-foreground">格式錯誤</p>
                </CardContent>
              </Card>
            </div>
            {(previewResult.conflicts.length > 0 || previewResult.errors.length > 0) && (
              <Card className="glass-card">
                <CardHeader><CardTitle className="text-lg">問題清單</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {previewResult.errors.map((e, i) => (
                    <div key={`e-${i}`} className="flex items-start gap-2 p-2 rounded bg-red-500/10 border border-red-500/20">
                      <AlertCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                      <span className="text-sm">{e}</span>
                    </div>
                  ))}
                  {previewResult.conflicts.map((c, i) => (
                    <div key={`c-${i}`} className="flex items-start gap-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                      <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                      <span className="text-sm">{c}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
            {previewResult.conflicts.length === 0 && previewResult.errors.length === 0 && (
              <Card className="glass-card border-green-500/20">
                <CardContent className="p-8 text-center">
                  <CheckCircle2 className="h-12 w-12 text-green-400 mx-auto mb-3" />
                  <p className="text-lg font-medium text-green-400">預檢通過！無衝突無錯誤</p>
                  <p className="text-sm text-muted-foreground mt-1">可安全執行批次匯入</p>
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function SchedulePreCheck() {
  const [semester, setSemester] = useState("");
  const { data: semesters } = trpc.semesters.list.useQuery();
  const preCheckMut = trpc.schedulePreCheck.run.useMutation({
    onSuccess: () => toast.success("預檢完成"),
    onError: (err) => toast.error(sanitizeError(err)),
  });
  const { data: csvData } = trpc.export.schedulesCsv.useQuery({ semester }, { enabled: !!semester });

  const report = preCheckMut.data;

  const handleExportCsv = () => {
    if (!csvData) return;
    const blob = new Blob(["\uFEFF" + csvData.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvData.filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV 匯出成功");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent flex items-center gap-2">
            <Brain className="h-7 w-7 text-purple-400" /> AI 排課預檢
          </h1>
          <p className="text-sm text-muted-foreground mt-1">智能分析排課衝突、教師超載、教室容量問題</p>
        </div>
        <div className="flex gap-2">
          {semester && csvData && (
            <Button variant="outline" onClick={handleExportCsv} className="gap-2">
              <Download className="h-4 w-4" /> 匯出 CSV
            </Button>
          )}
        </div>
      </div>

      {/* Tabs: 現有排課預檢 + 批次匯入預檢 */}
      <Tabs defaultValue="existing" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="existing" className="gap-2"><Zap className="h-4 w-4" /> 現有排課預檢</TabsTrigger>
          <TabsTrigger value="import" className="gap-2"><FileSpreadsheet className="h-4 w-4" /> 批次匯入預檢</TabsTrigger>
        </TabsList>
        <TabsContent value="import" className="mt-4">
          <BatchImportPreCheck />
        </TabsContent>
        <TabsContent value="existing" className="mt-4">

      {/* Controls */}
      <Card className="glass-card">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <Select value={semester || "none"} onValueChange={v => setSemester(v === "none" ? "" : v)}>
              <SelectTrigger className="w-[200px]"><SelectValue placeholder="選擇學期" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">請選擇學期</SelectItem>
                {semesters?.map(s => <SelectItem key={s.semester} value={s.semester}>{s.semester} ({s.count} 筆)</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              onClick={() => { if (semester) preCheckMut.mutate({ semester }); else toast.error("請先選擇學期"); }}
              disabled={!semester || preCheckMut.isPending}
              className="gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
            >
              <Zap className="h-4 w-4" />
              {preCheckMut.isPending ? "分析中..." : "執行預檢"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Report */}
      <AnimatePresence>
        {report && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            {/* Summary */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="glass-card border-blue-500/20">
                <CardContent className="p-4 text-center">
                  <p className="text-3xl font-bold text-blue-400">{report.totalSchedules}</p>
                  <p className="text-xs text-muted-foreground">排課數</p>
                </CardContent>
              </Card>
              <Card className={`glass-card ${report.summary.errors > 0 ? "border-red-500/40" : "border-green-500/20"}`}>
                <CardContent className="p-4 text-center">
                  <p className={`text-3xl font-bold ${report.summary.errors > 0 ? "text-red-400" : "text-green-400"}`}>{report.summary.errors}</p>
                  <p className="text-xs text-muted-foreground">嚴重問題</p>
                </CardContent>
              </Card>
              <Card className={`glass-card ${report.summary.warnings > 0 ? "border-amber-500/30" : "border-green-500/20"}`}>
                <CardContent className="p-4 text-center">
                  <p className={`text-3xl font-bold ${report.summary.warnings > 0 ? "text-amber-400" : "text-green-400"}`}>{report.summary.warnings}</p>
                  <p className="text-xs text-muted-foreground">警告</p>
                </CardContent>
              </Card>
              <Card className="glass-card border-cyan-500/20">
                <CardContent className="p-4 text-center">
                  <p className="text-3xl font-bold text-cyan-400">{report.summary.info}</p>
                  <p className="text-xs text-muted-foreground">資訊提示</p>
                </CardContent>
              </Card>
            </div>

            {/* Health Score */}
            <Card className="glass-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  {report.summary.errors === 0 && report.summary.warnings === 0 ? (
                    <><CheckCircle2 className="h-5 w-5 text-green-400" /> 排課健康度：優秀</>
                  ) : report.summary.errors === 0 ? (
                    <><AlertTriangle className="h-5 w-5 text-amber-400" /> 排課健康度：尚可</>
                  ) : (
                    <><AlertCircle className="h-5 w-5 text-red-400" /> 排課健康度：需修正</>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(100 - report.summary.errors * 20 - report.summary.warnings * 5, 10)}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className={`h-full rounded-full ${report.summary.errors > 0 ? "bg-gradient-to-r from-red-500 to-red-400" : report.summary.warnings > 0 ? "bg-gradient-to-r from-amber-500 to-amber-400" : "bg-gradient-to-r from-green-500 to-emerald-400"}`}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Issues List */}
            {report.issues.length > 0 ? (
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="text-lg">問題清單</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {report.issues.map((issue, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className={`flex items-start gap-3 p-3 rounded-lg ${
                        issue.severity === "error" ? "bg-red-500/10 border border-red-500/20" :
                        issue.severity === "warning" ? "bg-amber-500/10 border border-amber-500/20" :
                        "bg-blue-500/10 border border-blue-500/20"
                      }`}
                    >
                      {issue.severity === "error" && <AlertCircle className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />}
                      {issue.severity === "warning" && <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5 shrink-0" />}
                      {issue.severity === "info" && <Info className="h-5 w-5 text-blue-400 mt-0.5 shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{issue.message}</p>
                        {issue.details && <p className="text-xs text-muted-foreground mt-1">{issue.details}</p>}
                      </div>
                      <Badge variant="outline" className={
                        issue.severity === "error" ? "text-red-400 border-red-400/30" :
                        issue.severity === "warning" ? "text-amber-400 border-amber-400/30" :
                        "text-blue-400 border-blue-400/30"
                      }>
                        {issue.type === "conflict" ? "衝堂" : issue.type === "overload" ? "超載" : issue.type === "capacity" ? "容量" : "閒置"}
                      </Badge>
                    </motion.div>
                  ))}
                </CardContent>
              </Card>
            ) : (
              <Card className="glass-card border-green-500/20">
                <CardContent className="p-8 text-center">
                  <CheckCircle2 className="h-12 w-12 text-green-400 mx-auto mb-3" />
                  <p className="text-lg font-medium text-green-400">恭喜！排課無任何問題</p>
                  <p className="text-sm text-muted-foreground mt-1">所有排課均通過衝堂、超載、容量檢測</p>
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty State */}
      {!report && !preCheckMut.isPending && (
        <Card className="glass-card">
          <CardContent className="p-12 text-center">
            <Brain className="h-16 w-16 text-purple-400/50 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">AI 排課預檢系統</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              選擇學期後點擊「執行預檢」，系統將自動分析教師衝堂、教室衝堂、教師超載、教室容量不足、閒置教師等問題，並生成完整報告。
            </p>
          </CardContent>
        </Card>
      )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
