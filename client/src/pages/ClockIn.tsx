import { trpc } from "@/lib/trpc";
import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock, MapPin, LogIn, LogOut, CheckCircle2, AlertTriangle, Loader2, CalendarDays } from "lucide-react";
import { toast } from "sonner";

const DAYS = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];

/** 裝置指紋：不是硬體 ID，只是一個存在這支瀏覽器 localStorage 的固定值，
 * 用來偵測「這支老師帳號突然換了一支從沒看過的裝置打卡」。 */
function getDeviceId(): string {
  const KEY = "orion-hr-device-id";
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

function getGeolocation(): Promise<{ lat: number | null; lng: number | null; accuracyM: number | null }> {
  return new Promise(resolve => {
    if (!navigator.geolocation) {
      resolve({ lat: null, lng: null, accuracyM: null });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: Math.round(pos.coords.accuracy) }),
      () => resolve({ lat: null, lng: null, accuracyM: null }),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  });
}

const FLAG_LABELS: Record<string, string> = {
  geofence_fail: "打卡地點離教室太遠",
  new_device: "偵測到新裝置",
  out_of_window: "打卡時間超出課程時段範圍",
};

export default function ClockIn() {
  const [pendingScheduleId, setPendingScheduleId] = useState<number | null>(null);
  const [pendingClockRecordId, setPendingClockRecordId] = useState<number | null>(null);

  const { data, isLoading, refetch } = trpc.payroll.myTodaySchedule.useQuery(undefined, {
    refetchInterval: 60_000,
  });

  const clockInMutation = trpc.payroll.clockIn.useMutation({
    onSuccess: result => {
      if (result.status === "flagged") {
        toast.warning(`已打卡，但${FLAG_LABELS[result.flagReason ?? ""] ?? "有異常"}，需等分校主任覆核才會計入結算`);
      } else {
        toast.success("打卡成功，已自動計入本月結算");
      }
      refetch();
    },
    onError: err => toast.error("打卡失敗：" + err.message),
    onSettled: () => setPendingScheduleId(null),
  });

  const clockOutMutation = trpc.payroll.clockOut.useMutation({
    onSuccess: () => { toast.success("簽退成功"); refetch(); },
    onError: err => toast.error("簽退失敗：" + err.message),
    onSettled: () => setPendingClockRecordId(null),
  });

  const handleClockIn = useCallback(async (scheduleId: number) => {
    setPendingScheduleId(scheduleId);
    const [{ lat, lng, accuracyM }, deviceId] = [await getGeolocation(), getDeviceId()];
    clockInMutation.mutate({ scheduleId, lat, lng, accuracyM, deviceId });
  }, [clockInMutation]);

  const handleClockOut = useCallback(async (clockRecordId: number) => {
    setPendingClockRecordId(clockRecordId);
    const [{ lat, lng }, deviceId] = [await getGeolocation(), getDeviceId()];
    clockOutMutation.mutate({ clockRecordId, lat, lng, deviceId });
  }, [clockOutMutation]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  const items = data?.items ?? [];

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-2xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/20">
          <Clock className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-800">我的打卡</h1>
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <CalendarDays className="w-3 h-3" />
            {data?.classDate ? new Date(data.classDate).toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "long" }) : ""}
            {data?.teacherName ? ` · ${data.teacherName}` : ""}
          </p>
        </div>
      </motion.div>

      {items.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Clock className="w-12 h-12 text-slate-300 mb-3" />
            <p className="text-slate-500 font-medium">今天沒有排定的課程</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item, i) => {
            const hasClockIn = !!item.clockInAt;
            const hasClockOut = !!item.clockOutAt;
            const isFlagged = item.clockStatus === "flagged";
            const isRejected = item.clockStatus === "rejected";
            return (
              <motion.div key={item.scheduleId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card className={`border ${hasClockIn ? (isFlagged ? "border-amber-200 bg-amber-50/40" : isRejected ? "border-red-200 bg-red-50/40" : "border-emerald-200 bg-emerald-50/40") : "border-slate-100"}`}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-800">{item.courseName}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{item.startTime}-{item.endTime}</span>
                          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{item.classroomName}</span>
                        </div>
                      </div>
                      {hasClockIn && (
                        <Badge className={isFlagged ? "bg-amber-100 text-amber-700" : isRejected ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}>
                          {isFlagged ? "待覆核" : isRejected ? "不計入" : "已計入結算"}
                        </Badge>
                      )}
                    </div>

                    {isFlagged && item.flagReason && (
                      <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-100/60 rounded-lg px-2.5 py-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                        {FLAG_LABELS[item.flagReason] ?? item.flagReason}，已通知分校主任覆核
                      </div>
                    )}

                    <div className="flex gap-2">
                      {!hasClockIn ? (
                        <Button
                          className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700"
                          disabled={pendingScheduleId === item.scheduleId}
                          onClick={() => handleClockIn(item.scheduleId)}
                        >
                          {pendingScheduleId === item.scheduleId ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                          簽到
                        </Button>
                      ) : !hasClockOut ? (
                        <Button
                          variant="outline"
                          className="flex-1 gap-2"
                          disabled={!item.clockRecordId || pendingClockRecordId === item.clockRecordId}
                          onClick={() => item.clockRecordId && handleClockOut(item.clockRecordId)}
                        >
                          {pendingClockRecordId === item.clockRecordId ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                          簽退
                        </Button>
                      ) : (
                        <div className="flex-1 flex items-center justify-center gap-1.5 text-sm text-emerald-600 py-2">
                          <CheckCircle2 className="w-4 h-4" />
                          今日已完成簽到簽退
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-slate-400 text-center pt-2">
        打卡會記錄大致地點供稽核使用，僅用於確認出勤，不會用於其他目的追蹤。
      </p>
    </div>
  );
}
