import { z } from "zod";
import { publicProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { teachers, courses, classrooms, schedules, scheduleConfirmations } from "../../drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { nanoid } from "nanoid";

export const confirmationsRouter = router({
    send: adminProcedure.input(z.object({
      scheduleIds: z.array(z.number()),
      baseUrl: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      
      const results = [];
      const emailPayloads: Array<{ teacherName: string; teacherEmail: string; courseName: string; dayOfWeek: number; startTime: string; endTime: string; classroomName: string; token: string }> = [];
      
      const DAYS = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];
      
      for (const scheduleId of input.scheduleIds) {
        const [schedule] = await database.select().from(schedules).where(eq(schedules.id, scheduleId));
        if (!schedule) continue;
        
        const token = nanoid(32);
        await database.insert(scheduleConfirmations).values({
          scheduleId,
          teacherId: schedule.teacherId,
          token,
          status: "pending",
          emailSentAt: new Date(),
        });
        results.push({ scheduleId, token });
        
        // Gather info for email
        const [teacher] = await database.select().from(teachers).where(eq(teachers.id, schedule.teacherId));
        const [course] = await database.select().from(courses).where(eq(courses.id, schedule.courseId));
        const [classroom] = await database.select().from(classrooms).where(eq(classrooms.id, schedule.classroomId));
        
        if (teacher?.email) {
          emailPayloads.push({
            teacherName: teacher.name,
            teacherEmail: teacher.email,
            courseName: course?.name || `課程#${schedule.courseId}`,
            dayOfWeek: schedule.dayOfWeek,
            startTime: schedule.startTime,
            endTime: schedule.endTime,
            classroomName: classroom?.name || `教室#${schedule.classroomId}`,
            token,
          });
        }
      }
      
      await db.createAuditLog({ userId: ctx.user.id, action: "send_confirmation", entity: "schedule_confirmation", details: { scheduleIds: input.scheduleIds, emailCount: emailPayloads.length } });
      return { sent: results.length, tokens: results, emailPayloads };
    }),
    respond: publicProcedure.input(z.object({
      token: z.string(),
      action: z.enum(["confirm", "dispute"]),
      reason: z.string().optional(),
    })).mutation(async ({ input }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      
      const [confirmation] = await database.select().from(scheduleConfirmations).where(eq(scheduleConfirmations.token, input.token));
      if (!confirmation) throw new Error("無效的確認連結");
      if (confirmation.status !== "pending") throw new Error("此排課已經回覆過了");
      
      await database.update(scheduleConfirmations).set({
        status: input.action === "confirm" ? "confirmed" : "disputed",
        disputeReason: input.reason,
        respondedAt: new Date(),
      }).where(eq(scheduleConfirmations.token, input.token));
      
      if (input.action === "confirm") {
        await database.update(schedules).set({ status: "confirmed" }).where(eq(schedules.id, confirmation.scheduleId));
      }
      
      return { success: true };
    }),
    list: adminProcedure.input(z.object({ status: z.enum(["pending", "confirmed", "disputed"]).optional() }).optional()).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      if (input?.status) {
        return database.select().from(scheduleConfirmations).where(eq(scheduleConfirmations.status, input.status)).orderBy(desc(scheduleConfirmations.createdAt));
      }
      return database.select().from(scheduleConfirmations).orderBy(desc(scheduleConfirmations.createdAt));
    }),
});
