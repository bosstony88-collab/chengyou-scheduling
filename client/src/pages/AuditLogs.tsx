import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Shield, Clock } from "lucide-react";
import { motion } from "framer-motion";

export default function AuditLogsPage() {
  const { data: logs } = trpc.audit.list.useQuery({ limit: 100 });

  return (
    <>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />稽核日誌
          </h1>
          <p className="text-muted-foreground text-sm mt-1">所有敏感操作記錄（對齊 EU AI Act 與個資法）</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-3 text-left font-medium text-muted-foreground">時間</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">操作者</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">動作</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">目標</th>
                  <th className="p-3 text-left font-medium text-muted-foreground">詳情</th>
                </tr>
              </thead>
              <tbody>
                {(logs ?? []).map((log, i) => (
                  <motion.tr
                    key={log.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className="border-b border-border/50 hover:bg-secondary/30 transition-colors"
                  >
                    <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                      <Clock className="w-3 h-3 inline mr-1" />
                      {new Date(log.createdAt).toLocaleString("zh-TW")}
                    </td>
                    <td className="p-3">User #{log.userId}</td>
                    <td className="p-3">
                      <Badge variant={log.action.includes("delete") ? "destructive" : "secondary"} className="text-xs">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="p-3 text-xs">{log.entity} #{log.entityId}</td>
                    <td className="p-3 text-xs text-muted-foreground max-w-[200px] truncate">{log.details ? JSON.stringify(log.details) : "-"}</td>
                  </motion.tr>
                ))}
                {(logs ?? []).length === 0 && (
                  <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">尚無稽核記錄</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    </>
  );
}
