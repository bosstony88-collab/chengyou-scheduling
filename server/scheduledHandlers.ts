import { Request, Response } from "express";
import { sdk } from "./_core/sdk";
import { notifyOwner } from "./_core/notification";
import { getDb } from "./db";
import { schedules, teachers, candidates, students, scheduleConfirmations } from "../drizzle/schema";
import { eq, sql, and, gte, isNull } from "drizzle-orm";

/**
 * Daily Digest Handler — /api/scheduled/dailyDigest
 * Triggered daily at 08:00 UTC+8 (00:00 UTC) by Heartbeat cron.
 * Generates a summary of key metrics and pending items, then notifies the owner.
 */
export async function dailyDigestHandler(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) {
      return res.status(403).json({ error: "cron-only" });
    }

    const database = await getDb();
    if (!database) {
      return res.status(500).json({ error: "Database not available" });
    }

    // Gather daily metrics
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTs = today.getTime();

    // Total teachers
    const teacherCount = await database.select({ count: sql<number>`count(*)` }).from(teachers).where(isNull(teachers.deletedAt));
    
    // Active schedules count
    const scheduleCount = await database.select({ count: sql<number>`count(*)` }).from(schedules).where(isNull(schedules.deletedAt));
    
    // Pending confirmations (not yet confirmed)
    const pendingConfirmations = await database.select({ count: sql<number>`count(*)` }).from(scheduleConfirmations).where(eq(scheduleConfirmations.status, "pending"));
    
    // Active candidates in pipeline
    const activeCandidates = await database.select({ count: sql<number>`count(*)` }).from(candidates).where(
      sql`${candidates.stage} NOT IN ('hired', 'rejected')`
    );
    
    // Students count
    const studentCount = await database.select({ count: sql<number>`count(*)` }).from(students);

    // Teachers missing email
    const missingEmail = await database.select({ count: sql<number>`count(*)` }).from(teachers).where(
      and(isNull(teachers.deletedAt), isNull(teachers.email))
    );

    const totalTeachers = Number(teacherCount[0]?.count ?? 0);
    const totalSchedules = Number(scheduleCount[0]?.count ?? 0);
    const totalPending = Number(pendingConfirmations[0]?.count ?? 0);
    const totalActiveCandidates = Number(activeCandidates[0]?.count ?? 0);
    const totalStudents = Number(studentCount[0]?.count ?? 0);
    const totalMissingEmail = Number(missingEmail[0]?.count ?? 0);

    const dateStr = new Date().toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric", weekday: "long" });

    const digestContent = `
📊 Orion-HR 每日營運摘要
━━━━━━━━━━━━━━━━━━━━
📅 ${dateStr}

🏫 師資概況
• 在職教師：${totalTeachers} 位
• 缺少 Email：${totalMissingEmail} 位${totalMissingEmail > 0 ? " ⚠️" : ""}

📋 排課狀態
• 有效排課：${totalSchedules} 堂
• 待確認：${totalPending} 筆${totalPending > 0 ? " 🔔" : ""}

👥 招募進度
• 進行中候選人：${totalActiveCandidates} 位

🎓 學生
• 在籍學生：${totalStudents} 位

${totalPending > 0 ? "\n⚡ 待辦提醒：有 " + totalPending + " 筆排課確認待教師回覆" : ""}
${totalMissingEmail > 0 ? "⚡ 資料健康：" + totalMissingEmail + " 位教師缺少 Email，影響確認信發送" : ""}
━━━━━━━━━━━━━━━━━━━━
🤖 由 Orion-HR 自動生成
`.trim();

    // Send notification to owner
    await notifyOwner({
      title: `📊 Orion-HR 每日摘要 — ${new Date().toLocaleDateString("zh-TW")}`,
      content: digestContent,
    });

    return res.json({
      ok: true,
      digest: {
        date: dateStr,
        teachers: totalTeachers,
        schedules: totalSchedules,
        pendingConfirmations: totalPending,
        activeCandidates: totalActiveCandidates,
        students: totalStudents,
        missingEmails: totalMissingEmail,
      },
    });
  } catch (error: any) {
    console.error("[DailyDigest] Error:", error);
    return res.status(500).json({
      error: error.message || "Unknown error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
      context: { url: req.url, taskUid: (req as any).user?.taskUid },
      timestamp: new Date().toISOString(),
    });
  }
}
