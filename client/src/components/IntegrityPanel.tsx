/**
 * 主任「完備性體檢」面板
 * 顯示整學期/分校排課的：三要素缺漏、時間格式錯誤、教師衝突、教室衝突、容量提醒。
 */
import { trpc } from "@/lib/trpc";
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw } from "lucide-react";

const KIND_LABEL: Record<string, string> = {
  missing: "三要素缺漏",
  time: "時間格式/起訖",
  teacher_conflict: "教師衝突",
  classroom_conflict: "教室衝突",
  capacity: "容量提醒",
};

interface IntegrityIssue {
  id: number;
  label: string;
  kind: string;
  hard: boolean;
  message: string;
}

export function IntegrityPanel({ semester, branch }: { semester: string; branch?: string }) {
  const q = trpc.timetable.integrityCheck.useQuery({ semester, branch });
  const r = q.data;

  return (
    <div className="rounded-xl border border-border/60 bg-card/70 backdrop-blur p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {r?.clean ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-500" />
          )}
          <h3 className="font-bold text-base">完備性體檢</h3>
          <span className="text-xs text-muted-foreground">
            {semester}{branch ? ` · ${branch}` : " · 全分校"}
          </span>
        </div>
        <button
          onClick={() => q.refetch()}
          className="text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
        >
          <RefreshCw className={"h-3.5 w-3.5 " + (q.isFetching ? "animate-spin" : "")} />
          重新體檢
        </button>
      </div>

      {q.isLoading && <div className="text-sm text-muted-foreground py-4 text-center">體檢中…</div>}

      {r && (
        <>
          {/* 統計列 */}
          <div className="grid grid-cols-5 gap-2 mb-3">
            {([
              ["總筆數", r.total, "text-foreground"],
              ["三要素缺漏", r.summary.missing, r.summary.missing ? "text-rose-500" : "text-muted-foreground"],
              ["時間錯誤", r.summary.invalidTime, r.summary.invalidTime ? "text-rose-500" : "text-muted-foreground"],
              ["教師衝突", r.summary.teacherConflicts, r.summary.teacherConflicts ? "text-rose-500" : "text-muted-foreground"],
              ["教室衝突", r.summary.classroomConflicts, r.summary.classroomConflicts ? "text-rose-500" : "text-muted-foreground"],
            ] as [string, number, string][]).map(([label, n, cls]) => (
              <div key={label} className="rounded-lg bg-muted/40 border border-border/40 px-3 py-2 text-center">
                <div className={"text-xl font-extrabold " + cls}>{n}</div>
                <div className="text-[11px] text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>

          {/* 結論 */}
          {r.clean ? (
            <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <CheckCircle2 className="h-4 w-4" />
              三要素完備、零衝突，可安心發送確認信 / 發布。
            </div>
          ) : (
            <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
              尚有 <b>{r.summary.hardTotal}</b> 項待修正，修正後才建議發送。
            </div>
          )}

          {/* 問題清單 */}
          {r.issues.length > 0 && (
            <div className="mt-2 max-h-72 overflow-y-auto divide-y divide-border/40">
              {r.issues.map((it: IntegrityIssue, i: number) => (
                <div key={i} className="py-2 flex items-start gap-2 text-sm">
                  {it.hard ? (
                    <XCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground mr-2">
                      {KIND_LABEL[it.kind] ?? it.kind}
                    </span>
                    <span className="text-foreground">{it.message}</span>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{it.label}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
