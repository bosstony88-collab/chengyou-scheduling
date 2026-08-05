import { z } from "zod";
import { adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { sql } from "drizzle-orm";
import { notifyOwner } from "../_core/notification";

export const exportRouter = router({
    schedulesCsv: adminProcedure.input(z.object({ semester: z.string() })).query(async ({ input }) => {
      const rows = await db.getSchedulesForExport(input.semester);
      const DAYS = ['', '週一', '週二', '週三', '週四', '週五', '週六', '週日'];
      const header = '編號,星期,開始時間,結束時間,學期,狀態,課程名稱,科目,年級,分校,教師,教室';
      const csvRows = rows.map(r => `${r.id},${DAYS[r.dayOfWeek]},${r.startTime},${r.endTime},${r.semester},${r.status},${r.courseName},${r.courseSubject},${r.courseGrade ?? ''},${r.courseBranch ?? ''},${r.teacherName},${r.classroomName}`);
      return { csv: [header, ...csvRows].join('\n'), filename: `schedules_${input.semester}.csv` };
    }),
});

export const alertsRouter = router({
    checkAndNotify: adminProcedure.input(z.object({
      semester: z.string().default('115-9'),
      thresholds: z.object({
        conflictMax: z.number().default(0),
        lowEnrollMax: z.number().default(3),
        fillRateMin: z.number().default(50),
        teacherLoadMax: z.number().default(25),
        roomUtilMin: z.number().default(40),
      }).optional(),
    })).mutation(async ({ input }) => {
      const database = await getDb();
      if (!database) return { sent: false, alerts: [] as string[] };
      const t = input.thresholds || { conflictMax: 0, lowEnrollMax: 3, fillRateMin: 50, teacherLoadMax: 25, roomUtilMin: 40 };
      const alerts: string[] = [];
      // Check conflicts — shared with warroom.board's KPI7 and warroom.dataQuality.
      // See db.countConflictPairs for why this must not be reimplemented per call site.
      // No branch filter here, matching this endpoint's original (global) scope.
      const conflicts = await db.countConflictPairs(input.semester);
      if (conflicts > t.conflictMax) alerts.push(`\u26a0\ufe0f 衝堂數 ${conflicts} 組（閾值 ${t.conflictMax}）`);
      // Check low enrollment
      const [lowRows] = await database.execute(sql`
        SELECT COUNT(*) as cnt FROM courses WHERE deletedAt IS NULL AND isActive = 1
        AND enrolledCount < minEnrollment
      `);
      const lowEnroll = Number((lowRows as any)[0]?.cnt) || 0;
      if (lowEnroll > t.lowEnrollMax) alerts.push(`\u26a0\ufe0f 低招生課程 ${lowEnroll} 門（閾值 ${t.lowEnrollMax}）`);
      // Send notification if any alerts
      if (alerts.length > 0) {
        await notifyOwner({
          title: '\ud83d\udea8 Orion-HR 排課告警',
          content: alerts.join('\n'),
        });
        return { sent: true, alerts };
      }
      return { sent: false, alerts: [] as string[] };
    }),
});

export const auditRouter = router({
    list: adminProcedure.input(z.object({ limit: z.number().default(100), offset: z.number().default(0) }).optional()).query(async ({ input }) => {
      return db.listAuditLogs(input?.limit ?? 100, input?.offset ?? 0);
    }),
});
