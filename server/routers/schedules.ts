import { z } from "zod";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { classrooms, schedules } from "../../drizzle/schema";
import { eq, and, sql, isNull } from "drizzle-orm";
import { solveSchedule } from "../scheduler-solver";
import { timeString } from "../../shared/scheduleValidation";

export const schedulesRouter = router({
    semesters: protectedProcedure.query(async () => {
      return db.listSemesters();
    }),
    list: protectedProcedure.input(z.object({
      semester: z.string().optional(),
      teacherId: z.number().optional(),
      classroomId: z.number().optional(),
    })).query(async ({ input }) => {
      let semester = input.semester;
      if (!semester) {
        const semesters = await db.listSemesters();
        semester = semesters[0]?.semester ?? '115-9';
      }
      const items = await db.listSchedules(semester, { teacherId: input.teacherId, classroomId: input.classroomId });
      return { semester, items };
    }),
    delete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.update(schedules).set({ deletedAt: new Date(), status: 'cancelled' }).where(eq(schedules.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "delete", entity: "schedule", entityId: input.id });
      return { success: true };
    }),
    update: adminProcedure.input(z.object({
      id: z.number(),
      courseId: z.number().optional(),
      teacherId: z.number().optional(),
      classroomId: z.number().optional(),
      dayOfWeek: z.number().min(1).max(7).optional(),
      startTime: timeString.optional(),
      endTime: timeString.optional(),
      semester: z.string().optional(),
      status: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      // Validate start < end if both provided
      if (data.startTime && data.endTime && data.startTime >= data.endTime) throw new Error("結束時間必須晚於開始時間");
      // If time/teacher/classroom changed, check conflicts
      if (data.teacherId || data.classroomId || data.dayOfWeek || data.startTime || data.endTime) {
        const existing = await db.listSchedules(data.semester ?? '115-9', {});
        const current = existing.find(s => s.id === id);
        if (current) {
          const conflict = await db.checkConflict(
            data.teacherId ?? current.teacherId,
            data.classroomId ?? current.classroomId,
            data.dayOfWeek ?? current.dayOfWeek,
            data.startTime ?? current.startTime,
            data.endTime ?? current.endTime,
            data.semester ?? current.semester,
            id
          );
          if (conflict.teacherConflict) throw new Error("\u6559\u5e2b\u6642\u6bb5\u885d\u7a81");
          if (conflict.classroomConflict) throw new Error("\u6559\u5ba4\u6642\u6bb5\u885d\u7a81");
        }
      }
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const updateData: Record<string, any> = {};
      if (data.courseId !== undefined) updateData.courseId = data.courseId;
      if (data.teacherId !== undefined) updateData.teacherId = data.teacherId;
      if (data.classroomId !== undefined) updateData.classroomId = data.classroomId;
      if (data.dayOfWeek !== undefined) updateData.dayOfWeek = data.dayOfWeek;
      if (data.startTime !== undefined) updateData.startTime = data.startTime;
      if (data.endTime !== undefined) updateData.endTime = data.endTime;
      if (data.semester !== undefined) updateData.semester = data.semester;
      if (data.status !== undefined) updateData.status = data.status;
      await database.update(schedules).set(updateData).where(eq(schedules.id, id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update", entity: "schedule", entityId: id, details: updateData });
      return { success: true };
    }),
    create: adminProcedure.input(z.object({
      courseId: z.number(),
      teacherId: z.number(),
      classroomId: z.number(),
      dayOfWeek: z.number().min(1).max(7),
      startTime: timeString,
      endTime: timeString,
      semester: z.string(),
    })).mutation(async ({ input, ctx }) => {
      // Validate start < end
      if (input.startTime >= input.endTime) throw new Error("結束時間必須晚於開始時間");
      // Check conflicts
      const conflict = await db.checkConflict(input.teacherId, input.classroomId, input.dayOfWeek, input.startTime, input.endTime, input.semester);
      if (conflict.teacherConflict) throw new Error("教師時段衝突：該教師在此時段已有其他課程");
      if (conflict.classroomConflict) throw new Error("教室時段衝突：該教室在此時段已被佔用");
      
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(schedules).values({ ...input, createdBy: ctx.user.id });
      await db.createAuditLog({ userId: ctx.user.id, action: "create", entity: "schedule", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    checkConflict: protectedProcedure.input(z.object({
      teacherId: z.number(),
      classroomId: z.number(),
      dayOfWeek: z.number(),
      startTime: timeString,
      endTime: timeString,
      semester: z.string(),
      excludeId: z.number().optional(),
    })).query(async ({ input }) => {
      return db.checkConflict(input.teacherId, input.classroomId, input.dayOfWeek, input.startTime, input.endTime, input.semester, input.excludeId);
    }),
    autoSchedule: adminProcedure.input(z.object({
      semester: z.string(),
      requests: z.array(z.object({
        courseId: z.number(),
        teacherId: z.number(),
        duration: z.number(),
        requiredCapacity: z.number(),
      })),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      
      // Get classrooms
      const allClassrooms = await database.select().from(classrooms).where(eq(classrooms.isActive, true));
      const classroomInfos = allClassrooms.map(c => ({ id: c.id, capacity: c.capacity, name: c.name }));
      
      // Get existing schedules for this semester (only active ones)
      const existing = await database.select().from(schedules).where(and(eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      const existingMapped = existing.map(s => ({
        teacherId: s.teacherId,
        classroomId: s.classroomId,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      }));
      
      // Run solver
      const result = solveSchedule(input.requests, classroomInfos, existingMapped);
      
      // Insert successful results
      for (const r of result.results) {
        await database.insert(schedules).values({
          courseId: r.courseId,
          teacherId: r.teacherId,
          classroomId: r.classroomId,
          dayOfWeek: r.dayOfWeek,
          startTime: r.startTime,
          endTime: r.endTime,
          semester: input.semester,
          status: "draft",
          createdBy: ctx.user.id,
        });
      }
      
      await db.createAuditLog({ userId: ctx.user.id, action: "auto_schedule", entity: "schedule", details: { semester: input.semester, scheduled: result.results.length, unscheduled: result.unscheduled.length } });
      
      return { success: result.success, scheduled: result.results.length, unscheduled: result.unscheduled };
    }),
    listCancelled: protectedProcedure.input(z.object({
      semester: z.string().optional(),
      branch: z.string().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const sem = input.semester || '115-9';
      const brFilter = input.branch ? sql`AND c.branch = ${input.branch}` : sql``;
      const [rows] = await database.execute(sql`
        SELECT s.id, s.dayOfWeek, s.startTime, s.endTime, s.semester,
          t.name as teacherName, c.name as courseName, c.branch, cr.name as classroomName
        FROM schedules s
        LEFT JOIN teachers t ON t.id = s.teacherId
        LEFT JOIN courses c ON c.id = s.courseId
        LEFT JOIN classrooms cr ON cr.id = s.classroomId
        WHERE s.status = 'cancelled' AND s.semester = ${sem} ${brFilter}
        ORDER BY s.id DESC
      `);
      return (rows as unknown as any[]).map((r: any) => ({
        id: Number(r.id),
        dayOfWeek: Number(r.dayOfWeek),
        startTime: r.startTime as string,
        endTime: r.endTime as string,
        semester: r.semester as string,
        teacherName: r.teacherName as string | null,
        courseName: r.courseName as string | null,
        classroomName: r.classroomName as string | null,
        branch: r.branch as string | null,
      }));
    }),
    restoreCancelled: adminProcedure.input(z.object({
      ids: z.array(z.number()),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      for (const id of input.ids) {
        await database.update(schedules).set({ status: 'draft', deletedAt: null }).where(eq(schedules.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "restore_cancelled", entity: "schedule", details: { ids: input.ids } });
      return { restored: input.ids.length };
    }),
});
