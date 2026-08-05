import { trpc } from "@/lib/trpc";
import { sanitizeError } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Star, Loader2 } from "lucide-react";
import { useState } from "react";
import { useParams } from "wouter";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function ConfirmSchedule() {
  const params = useParams<{ token: string }>();
  const token = params.token || "";
  const [status, setStatus] = useState<"pending" | "confirmed" | "disputed">("pending");

  const [lastAction, setLastAction] = useState<"confirm" | "dispute">("confirm");
  const respondMutation = trpc.confirmations.respond.useMutation({
    onSuccess: () => {
      if (lastAction === "confirm") { setStatus("confirmed"); toast.success("課表已確認！"); }
      else { setStatus("disputed"); toast.success("已提出異議，管理員將收到通知"); }
    },
    onError: (err: any) => toast.error(sanitizeError(err)),
  });

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Starfield background */}
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 30 }, (_, i) => (
          <div key={i} className="star" style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, animationDelay: `${Math.random() * 5}s` }} />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass rounded-2xl p-8 max-w-md w-full text-center space-y-6 relative z-10"
      >
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
          <Star className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-xl font-bold">排課系統 排課確認</h1>

        {status === "pending" && (
          <>
            <p className="text-muted-foreground text-sm">請確認您的排課安排是否正確</p>
            <div className="flex gap-3 justify-center">
              <Button
                className="gap-2"
                onClick={() => { setLastAction("confirm"); respondMutation.mutate({ token, action: "confirm" }); }}
                disabled={respondMutation.isPending}
              >
                {respondMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                確認排課
              </Button>
              <Button
                variant="destructive"
                className="gap-2"
                onClick={() => { setLastAction("dispute"); respondMutation.mutate({ token, action: "dispute", reason: "教師提出異議" }); }}
                disabled={respondMutation.isPending}
              >
                {respondMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                提出異議
              </Button>
            </div>
          </>
        )}

        {status === "confirmed" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
            <CheckCircle className="w-16 h-16 text-green-400 mx-auto" />
            <p className="text-green-400 font-semibold">排課已確認！</p>
            <p className="text-sm text-muted-foreground">感謝您的確認，系統已更新排課狀態。</p>
          </motion.div>
        )}

        {status === "disputed" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
            <XCircle className="w-16 h-16 text-yellow-400 mx-auto" />
            <p className="text-yellow-400 font-semibold">已提出異議</p>
            <p className="text-sm text-muted-foreground">管理員已收到通知，將盡快與您聯繫。</p>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
