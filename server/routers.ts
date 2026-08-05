import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, adminProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getDb } from "./db";
import * as db from "./db";
import { teachers, courses, classrooms, schedules, candidates, interviewScores, students, attendance, teacherComments, auditLogs, scheduleConfirmations } from "../drizzle/schema";
import { eq, desc, and, sql, isNull } from "drizzle-orm";
import { solveSchedule } from "./scheduler-solver";
import { warroomRouter } from "./routers/warroom";
import { invokeLLM } from "./_core/llm";
import { nanoid } from "nanoid";
import { timeString, dayOfWeek as dayOfWeekSchema } from "../shared/scheduleValidation";
import { computeIntegrity, type IntegrityRow } from "./integrityCheck";
import { notifyOwner } from "./_core/notification";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Dashboard ────────────────────────────────────────────
  dashboard: router({
    stats: protectedProcedure.query(async () => {
      return db.getDashboardStats();
    }),
    monthlyTrend: protectedProcedure.query(async () => {
      return db.getDashboardMonthlyTrend();
    }),
    branchComparison: protectedProcedure.query(async () => {
      return db.getDashboardBranchComparison();
    }),
    recruitmentFunnel: protectedProcedure.query(async () => {
      return db.getRecruitmentFunnel();
    }),
  }),

  // ─── Semesters ────────────────────────────────────────────
  semesters: router({
    list: protectedProcedure.query(async () => {
      return db.listSemesters();
    }),
  }),

  // ─── Branch Stats (shared) ─────────────────────────────────
  branchStats: router({
    list: protectedProcedure.input(z.object({ entity: z.enum(['teachers', 'courses', 'classrooms']) }).optional()).query(async ({ input }) => {
      return db.getBranchStats(input?.entity ?? 'teachers');
    }),
  }),

  // ─── Teachers ─────────────────────────────────────────────
  teachers: router({
    list: protectedProcedure.input(z.object({ branch: z.string().optional(), status: z.string().optional(), department: z.string().optional(), search: z.string().optional(), page: z.number().optional(), pageSize: z.number().optional(), all: z.boolean().optional() }).optional()).query(async ({ input }) => {
      const result = await db.listTeachers(input ?? undefined);
      // Backward compatible: if no paging params, return plain array
      if (!input?.page && !input?.search && input?.all !== false) return result.items;
      return result;
    }),
    dataHealth: protectedProcedure.query(async () => {
      return db.getTeacherDataHealth();
    }),
    getById: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
      return db.getTeacherById(input.id);
    }),
    create: adminProcedure.input(z.object({
      name: z.string(),
      email: z.string().optional(),
      phone: z.string().optional(),
      department: z.enum(["junior_high", "senior_high", "english", "elementary", "other"]),
      subjects: z.array(z.string()).optional(),
      hourlyRate: z.number().optional(),
      branch: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(teachers).values(input);
      await db.createAuditLog({ userId: ctx.user.id, action: "create", entity: "teacher", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    update: adminProcedure.input(z.object({
      id: z.number(),
      name: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      department: z.enum(["junior_high", "senior_high", "english", "elementary", "other"]).optional(),
      subjects: z.array(z.string()).optional(),
      hourlyRate: z.number().optional(),
      status: z.enum(["active", "inactive", "on_leave"]).optional(),
      branch: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const { id, ...data } = input;
      await database.update(teachers).set(data).where(eq(teachers.id, id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update", entity: "teacher", entityId: id, details: data });
      return { success: true };
    }),
    delete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.update(teachers).set({ deletedAt: new Date(), status: 'inactive' }).where(eq(teachers.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "delete", entity: "teacher", entityId: input.id });
      return { success: true };
    }),
    bulkImport: adminProcedure.input(z.object({
      records: z.array(z.object({
        name: z.string(),
        email: z.string().optional(),
        phone: z.string().optional(),
        department: z.enum(["junior_high", "senior_high", "english", "elementary", "other"]).optional(),
        branch: z.string().optional(),
        hourlyRate: z.number().optional(),
      })),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      let created = 0, updated = 0;
      for (const rec of input.records) {
        const existing = await database.select().from(teachers).where(eq(teachers.name, rec.name)).limit(1);
        if (existing.length > 0) {
          await database.update(teachers).set({ ...rec, deletedAt: null }).where(eq(teachers.id, existing[0].id));
          updated++;
        } else {
          await database.insert(teachers).values({ ...rec, department: rec.department ?? 'junior_high' });
          created++;
        }
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "bulk_import", entity: "teacher", details: { created, updated } });
      return { created, updated, total: input.records.length };
    }),
        schedules: protectedProcedure.input(z.object({ id: z.number(), semester: z.string().optional() })).query(async ({ input }) => {
      return db.getTeacherSchedules(input.id, input.semester);
    }),
    batchDelete: adminProcedure.input(z.object({ ids: z.array(z.number()) })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      for (const id of input.ids) {
        await database.update(teachers).set({ deletedAt: new Date(), status: 'inactive' }).where(eq(teachers.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "batch_delete", entity: "teacher", details: { count: input.ids.length } });
      return { success: true, count: input.ids.length };
    }),
    batchChangeBranch: adminProcedure.input(z.object({ ids: z.array(z.number()), branch: z.string() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      for (const id of input.ids) {
        await database.update(teachers).set({ branch: input.branch }).where(eq(teachers.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "batch_change_branch", entity: "teacher", details: { count: input.ids.length, branch: input.branch } });
      return { success: true, count: input.ids.length };
    }),
  }),
  // ─── Courses ──────────────────────────────────────────────
  courses: router({
    list: protectedProcedure.input(z.object({ branch: z.string().optional(), department: z.string().optional(), search: z.string().optional(), page: z.number().optional(), pageSize: z.number().optional() }).optional()).query(async ({ input }) => {
      const result = await db.listCourses(input ?? undefined);
      if (!input?.page && !input?.search) return result.items;
      return result;
    }),
    create: adminProcedure.input(z.object({
      name: z.string(),
      subject: z.string(),
      grade: z.string().optional(),
      department: z.enum(["junior_high", "senior_high", "english", "elementary", "other"]),
      duration: z.number().default(90),
      requiredCapacity: z.number().optional(),
      branch: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(courses).values(input);
      await db.createAuditLog({ userId: ctx.user.id, action: "create", entity: "course", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    update: adminProcedure.input(z.object({
      id: z.number(),
      name: z.string().optional(),
      subject: z.string().optional(),
      grade: z.string().optional(),
      department: z.enum(["junior_high", "senior_high", "english", "elementary", "other"]).optional(),
      duration: z.number().optional(),
      requiredCapacity: z.number().optional(),
      branch: z.string().optional(),
      enrolledCount: z.number().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const { id, ...data } = input;
      await database.update(courses).set(data).where(eq(courses.id, id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update", entity: "course", entityId: id, details: data });
      return { success: true };
    }),
    delete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.update(courses).set({ deletedAt: new Date(), isActive: false }).where(eq(courses.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "delete", entity: "course", entityId: input.id });
      return { success: true };
    }),
        schedules: protectedProcedure.input(z.object({ id: z.number(), semester: z.string().optional() })).query(async ({ input }) => {
      return db.getCourseSchedules(input.id, input.semester);
    }),
    batchDelete: adminProcedure.input(z.object({ ids: z.array(z.number()) })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      for (const id of input.ids) {
        await database.update(courses).set({ deletedAt: new Date(), isActive: false }).where(eq(courses.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "batch_delete", entity: "course", details: { count: input.ids.length } });
      return { success: true, count: input.ids.length };
    }),
    batchChangeBranch: adminProcedure.input(z.object({ ids: z.array(z.number()), branch: z.string() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      for (const id of input.ids) {
        await database.update(courses).set({ branch: input.branch }).where(eq(courses.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "batch_change_branch", entity: "course", details: { count: input.ids.length, branch: input.branch } });
      return { success: true, count: input.ids.length };
    }),
  }),
  // ─── Classrooms ───────────────────────────────────────────
  classrooms: router({
    list: protectedProcedure.input(z.object({ branch: z.string().optional() }).optional()).query(async ({ input }) => {
      return db.listClassrooms(input?.branch);
    }),
    create: adminProcedure.input(z.object({
      name: z.string(),
      capacity: z.number().default(40),
      branch: z.string().optional(),
      floor: z.string().optional(),
      equipment: z.array(z.string()).optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(classrooms).values(input);
      await db.createAuditLog({ userId: ctx.user.id, action: "create", entity: "classroom", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    update: adminProcedure.input(z.object({
      id: z.number(),
      name: z.string().optional(),
      capacity: z.number().optional(),
      branch: z.string().optional(),
      floor: z.string().optional(),
      equipment: z.array(z.string()).optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const { id, ...data } = input;
      await database.update(classrooms).set(data).where(eq(classrooms.id, id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update", entity: "classroom", entityId: id, details: data });
      return { success: true };
    }),
    delete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.update(classrooms).set({ deletedAt: new Date(), isActive: false }).where(eq(classrooms.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "delete", entity: "classroom", entityId: input.id });
      return { success: true };
    }),
        schedules: protectedProcedure.input(z.object({ id: z.number(), semester: z.string().optional() })).query(async ({ input }) => {
      return db.getClassroomSchedules(input.id, input.semester);
    }),
    batchDelete: adminProcedure.input(z.object({ ids: z.array(z.number()) })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      for (const id of input.ids) {
        await database.update(classrooms).set({ deletedAt: new Date(), isActive: false }).where(eq(classrooms.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "batch_delete", entity: "classroom", details: { count: input.ids.length } });
      return { success: true, count: input.ids.length };
    }),
    batchChangeBranch: adminProcedure.input(z.object({ ids: z.array(z.number()), branch: z.string() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      for (const id of input.ids) {
        await database.update(classrooms).set({ branch: input.branch }).where(eq(classrooms.id, id));
      }
      await db.createAuditLog({ userId: ctx.user.id, action: "batch_change_branch", entity: "classroom", details: { count: input.ids.length, branch: input.branch } });
      return { success: true, count: input.ids.length };
    }),
  }),
  // ─── Schedules ────────────────────────────────────────────
  schedules: router({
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
  }),

  // ─── Schedule Confirmations (Gmail flow) ──────────────────
  confirmations: router({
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
  }),

  // ─── Candidates ───────────────────────────────────────────
  candidates: router({
    list: protectedProcedure.input(z.object({ stage: z.string().optional() }).optional()).query(async ({ input }) => {
      return db.listCandidates(input?.stage);
    }),
    create: adminProcedure.input(z.object({
      name: z.string(),
      email: z.string().optional(),
      phone: z.string().optional(),
      position: z.string().optional(),
      referredBy: z.string().optional(),
      branch: z.string().optional(),
      notes: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(candidates).values(input);
      await db.createAuditLog({ userId: ctx.user.id, action: "create", entity: "candidate", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    updateStage: adminProcedure.input(z.object({
      id: z.number(),
      stage: z.enum(["applied", "screening", "interview", "offer", "hired", "rejected"]),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.update(candidates).set({ stage: input.stage }).where(eq(candidates.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update_stage", entity: "candidate", entityId: input.id, details: { stage: input.stage } });
      return { success: true };
    }),
  }),

  // ─── Interview Scores (LLM-as-a-Judge) ────────────────────
  interviews: router({
    list: protectedProcedure.input(z.object({ candidateId: z.number().optional() }).optional()).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      if (input?.candidateId) {
        return database.select().from(interviewScores).where(eq(interviewScores.candidateId, input.candidateId)).orderBy(desc(interviewScores.createdAt));
      }
      return database.select().from(interviewScores).orderBy(desc(interviewScores.createdAt));
    }),
    generateScore: adminProcedure.input(z.object({
      candidateId: z.number(),
      transcript: z.string(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      
      // LLM-as-a-Judge: Generate structured interview score
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `你是一位專業的面試評分官。請根據面試逐字稿，依照以下評分項目進行結構化評分（每項1-10分）：
1. 教學能力 (teaching_ability)
2. 溝通技巧 (communication)
3. 班級管理 (classroom_management)
4. 專業知識 (domain_knowledge)
5. 團隊合作 (teamwork)
6. 應變能力 (adaptability)

請以JSON格式回覆，包含：
- scores: 各項分數
- summary: 總結評語（200字以內）
- strengths: 優勢（列出2-3點）
- improvements: 待改善（列出1-2點）
- overall_score: 綜合分數（1-100）`
          },
          { role: "user", content: `面試逐字稿：\n${input.transcript}` }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "interview_evaluation",
            strict: true,
            schema: {
              type: "object",
              properties: {
                scores: {
                  type: "object",
                  properties: {
                    teaching_ability: { type: "number" },
                    communication: { type: "number" },
                    classroom_management: { type: "number" },
                    domain_knowledge: { type: "number" },
                    teamwork: { type: "number" },
                    adaptability: { type: "number" },
                  },
                  required: ["teaching_ability", "communication", "classroom_management", "domain_knowledge", "teamwork", "adaptability"],
                  additionalProperties: false,
                },
                summary: { type: "string" },
                strengths: { type: "array", items: { type: "string" } },
                improvements: { type: "array", items: { type: "string" } },
                overall_score: { type: "number" },
              },
              required: ["scores", "summary", "strengths", "improvements", "overall_score"],
              additionalProperties: false,
            },
          },
        },
      });
      
      const content = response.choices[0].message.content;
      const llmResult = JSON.parse(typeof content === 'string' ? content : '{}');
      
      const result = await database.insert(interviewScores).values({
        candidateId: input.candidateId,
        interviewerId: ctx.user.id,
        transcript: input.transcript,
        rubricScores: llmResult.scores,
        llmDraft: JSON.stringify(llmResult),
        finalScore: llmResult.overall_score,
        status: "llm_generated",
      });
      
      await db.createAuditLog({ userId: ctx.user.id, action: "llm_score_generated", entity: "interview_score", entityId: Number(result[0].insertId), details: { candidateId: input.candidateId } });
      
      return { id: Number(result[0].insertId), evaluation: llmResult };
    }),
    submit: adminProcedure.input(z.object({
      id: z.number(),
      finalScore: z.number(),
      comments: z.string().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.update(interviewScores).set({
        finalScore: input.finalScore,
        comments: input.comments,
        status: "submitted",
      }).where(eq(interviewScores.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "submit_score", entity: "interview_score", entityId: input.id });
      return { success: true };
    }),
  }),

  // ─── Parent Portal ────────────────────────────────────────
  parent: router({
    myChildren: protectedProcedure.query(async ({ ctx }) => {
      return db.getStudentsByParent(ctx.user.id);
    }),
    childAttendance: protectedProcedure.input(z.object({ studentId: z.number() })).query(async ({ input, ctx }) => {
      // Row-level security: verify parent owns this student
      const children = await db.getStudentsByParent(ctx.user.id);
      if (!children.find(c => c.id === input.studentId)) {
        throw new Error("無權限查看此學生資料");
      }
      return db.getAttendanceByStudent(input.studentId);
    }),
    childComments: protectedProcedure.input(z.object({ studentId: z.number() })).query(async ({ input, ctx }) => {
      const children = await db.getStudentsByParent(ctx.user.id);
      if (!children.find(c => c.id === input.studentId)) {
        throw new Error("無權限查看此學生資料");
      }
      return db.getCommentsByStudent(input.studentId);
    }),
  }),

  // ─── Timetable (課表管理模組) ─────────────────────────────
  timetable: router({
    // 取得完整課表（含教師、課程、教室名稱）
    full: protectedProcedure.input(z.object({
      semester: z.string(),
      branch: z.string().optional(),
      department: z.string().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const conditions: any[] = [eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`];
      const rows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        status: schedules.status,
        semester: schedules.semester,
        courseId: schedules.courseId,
        teacherId: schedules.teacherId,
        classroomId: schedules.classroomId,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        courseBranch: courses.branch,
        courseDepartment: courses.department,
        teacherName: teachers.name,
        teacherDepartment: teachers.department,
        teacherBranch: teachers.branch,
        classroomName: classrooms.name,
        classroomBranch: classrooms.branch,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(...conditions));
      // Apply branch/department filter in memory for flexibility
      let filtered = rows;
      if (input.branch) filtered = filtered.filter(r => r.courseBranch === input.branch || r.classroomBranch === input.branch);
      if (input.department) filtered = filtered.filter(r => r.courseDepartment === input.department);
      return filtered;
    }),
    // 取得所有可用的分校列表
    branches: protectedProcedure.input(z.object({ semester: z.string() })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const rows = await database.select({ branch: courses.branch }).from(courses)
        .innerJoin(schedules, eq(schedules.courseId, courses.id))
        .where(eq(schedules.semester, input.semester))
        .groupBy(courses.branch);
      return rows.map(r => r.branch).filter(Boolean) as string[];
    }),
    // 師資配置分析
    teacherStats: protectedProcedure.input(z.object({
      semester: z.string(),
      branch: z.string().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const rows = await database.select({
        teacherId: schedules.teacherId,
        teacherName: teachers.name,
        teacherBranch: teachers.branch,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseBranch: courses.branch,
      }).from(schedules)
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .where(and(eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      // Group by teacher
      const teacherMap = new Map<number, { name: string; branch: string | null; totalHours: number; sessionCount: number; branches: Set<string>; sessions: { day: number; start: string; end: string; course: string; branch: string | null }[] }>();
      for (const row of rows) {
        if (input.branch && row.courseBranch !== input.branch) continue;
        if (!teacherMap.has(row.teacherId)) {
          teacherMap.set(row.teacherId, { name: row.teacherName, branch: row.teacherBranch, totalHours: 0, sessionCount: 0, branches: new Set(), sessions: [] });
        }
        const t = teacherMap.get(row.teacherId)!;
        const [sh, sm] = row.startTime.split(':').map(Number);
        const [eh, em] = row.endTime.split(':').map(Number);
        const hours = (eh * 60 + em - sh * 60 - sm) / 60;
        t.totalHours += hours;
        t.sessionCount++;
        if (row.courseBranch) t.branches.add(row.courseBranch);
        t.sessions.push({ day: row.dayOfWeek, start: row.startTime, end: row.endTime, course: row.courseName, branch: row.courseBranch });
      }
      return Array.from(teacherMap.entries()).map(([id, t]) => ({
        teacherId: id,
        name: t.name,
        branch: t.branch,
        totalHours: Math.round(t.totalHours * 10) / 10,
        sessionCount: t.sessionCount,
        crossBranch: t.branches.size > 1,
        branchList: Array.from(t.branches),
        sessions: t.sessions,
      })).sort((a, b) => b.totalHours - a.totalHours);
    }),
    // 調課（移動排課到新時段）
    move: adminProcedure.input(z.object({
      scheduleId: z.number(),
      dayOfWeek: z.number().min(1).max(7),
      startTime: timeString,
      endTime: timeString,
      classroomId: z.number().optional(),
      teacherId: z.number().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const [existing] = await database.select().from(schedules).where(eq(schedules.id, input.scheduleId));
      if (!existing) throw new Error("排課不存在");
      const newTeacherId = input.teacherId ?? existing.teacherId;
      const newClassroomId = input.classroomId ?? existing.classroomId;
      // Check conflicts
      const conflict = await db.checkConflict(newTeacherId, newClassroomId, input.dayOfWeek, input.startTime, input.endTime, existing.semester, input.scheduleId);
      if (conflict.teacherConflict) throw new Error("教師時段衝突");
      if (conflict.classroomConflict) throw new Error("教室時段衝突");
      await database.update(schedules).set({
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        classroomId: newClassroomId,
        teacherId: newTeacherId,
      }).where(eq(schedules.id, input.scheduleId));
      await db.createAuditLog({ userId: ctx.user.id, action: "move_schedule", entity: "schedule", entityId: input.scheduleId, details: input });
      return { success: true };
    }),
    // ─── 分校 3D 互動課表 ─────────────────────────────────────
    branchTimetable: protectedProcedure.input(z.object({
      semester: z.string(),
      branch: z.string(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return { items: [], teachers: [], classrooms: [], stats: { entries: 0, teachers: 0, classrooms: 0, conflicts: 0 } };
      // Fetch all schedules for this semester
      const allRows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        status: schedules.status,
        courseId: schedules.courseId,
        teacherId: schedules.teacherId,
        classroomId: schedules.classroomId,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        courseDepartment: courses.department,
        courseBranch: courses.branch,
        teacherName: teachers.name,
        teacherBranch: teachers.branch,
        classroomName: classrooms.name,
        classroomBranch: classrooms.branch,
        classroomCapacity: classrooms.capacity,
        enrolledCount: courses.enrolledCount,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      // Filter items for this branch (by course or classroom branch)
      const branchItems = allRows.filter(r => r.courseBranch === input.branch || r.classroomBranch === input.branch);
      // Detect conflicts for each item (teacher = cross-branch global, classroom = within branch)
      const items = branchItems.map(item => {
        const conflicts: { type: string; hard: boolean; message: string }[] = [];
        // Teacher conflict: same teacher, same day, overlapping time, different schedule
        const teacherOverlaps = allRows.filter(r => r.id !== item.id && r.teacherId === item.teacherId && r.dayOfWeek === item.dayOfWeek && r.startTime < item.endTime && r.endTime > item.startTime);
        for (const ov of teacherOverlaps) {
          conflicts.push({ type: 'teacher', hard: true, message: `教師 ${item.teacherName} 此時段已排有「${ov.courseName}」（${ov.classroomBranch || ov.courseBranch || ''}）` });
        }
        // Classroom conflict: same classroom, same day, overlapping time (within branch)
        const roomOverlaps = allRows.filter(r => r.id !== item.id && r.classroomId === item.classroomId && r.dayOfWeek === item.dayOfWeek && r.startTime < item.endTime && r.endTime > item.startTime);
        for (const ov of roomOverlaps) {
          conflicts.push({ type: 'classroom', hard: true, message: `教室 ${item.classroomName} 此時段已排有「${ov.courseName}」` });
        }
        // Capacity soft warning
        if (item.enrolledCount && item.classroomCapacity && item.enrolledCount > item.classroomCapacity) {
          conflicts.push({ type: 'capacity', hard: false, message: `預期 ${item.enrolledCount} 人 > 教室容量 ${item.classroomCapacity}` });
        }
        return { ...item, conflicts };
      });
      // Unique teachers and classrooms for this branch
      const teacherSet = new Map<number, string>();
      const classroomSet = new Map<number, { name: string; capacity: number | null }>();
      for (const it of branchItems) {
        if (!teacherSet.has(it.teacherId)) teacherSet.set(it.teacherId, it.teacherName);
        if (!classroomSet.has(it.classroomId)) classroomSet.set(it.classroomId, { name: it.classroomName, capacity: it.classroomCapacity });
      }
      const conflictCount = items.filter(it => it.conflicts.some(c => c.hard)).length;
      return {
        items,
        teachers: Array.from(teacherSet.entries()).map(([id, name]) => ({ id, name })),
        classrooms: Array.from(classroomSet.entries()).map(([id, v]) => ({ id, name: v.name, capacity: v.capacity })),
        stats: { entries: items.length, teachers: teacherSet.size, classrooms: classroomSet.size, conflicts: conflictCount },
      };
    }),
    // 新增排課
    createEntry: adminProcedure.input(z.object({
      semester: z.string(),
      courseId: z.number(),
      teacherId: z.number(),
      classroomId: z.number(),
      dayOfWeek: z.number().min(1).max(7),
      startTime: timeString,
      endTime: timeString,
    })).mutation(async ({ input, ctx }) => {
      if (input.startTime >= input.endTime) throw new Error("結束時間必須晚於開始時間");
      const conflict = await db.checkConflict(input.teacherId, input.classroomId, input.dayOfWeek, input.startTime, input.endTime, input.semester);
      if (conflict.teacherConflict) throw new Error("教師時段衝突：該教師在此時段已有其他課程");
      if (conflict.classroomConflict) throw new Error("教室時段衝突：該教室在此時段已被佔用");
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(schedules).values({ ...input, status: 'draft', createdBy: ctx.user.id });
      await db.createAuditLog({ userId: ctx.user.id, action: "create_entry", entity: "schedule", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    // 刪除排課
    deleteEntry: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.delete(schedules).where(eq(schedules.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "delete_entry", entity: "schedule", entityId: input.id, details: {} });
      return { success: true };
    }),
    // 更新排課（教師/教室）
    updateEntry: adminProcedure.input(z.object({
      id: z.number(),
      teacherId: z.number().optional(),
      classroomId: z.number().optional(),
      dayOfWeek: z.number().min(1).max(7).optional(),
      startTime: timeString.optional(),
      endTime: timeString.optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const [existing] = await database.select().from(schedules).where(eq(schedules.id, input.id));
      if (!existing) throw new Error("排課不存在");
      const newTeacherId = input.teacherId ?? existing.teacherId;
      const newClassroomId = input.classroomId ?? existing.classroomId;
      const newDayOfWeek = input.dayOfWeek ?? existing.dayOfWeek;
      const newStartTime = input.startTime ?? existing.startTime;
      const newEndTime = input.endTime ?? existing.endTime;
      const conflict = await db.checkConflict(newTeacherId, newClassroomId, newDayOfWeek, newStartTime, newEndTime, existing.semester, input.id);
      if (conflict.teacherConflict) throw new Error("教師時段衝突");
      if (conflict.classroomConflict) throw new Error("教室時段衝突");
      const updateData: Record<string, any> = {};
      if (input.teacherId !== undefined) updateData.teacherId = input.teacherId;
      if (input.classroomId !== undefined) updateData.classroomId = input.classroomId;
      if (input.dayOfWeek !== undefined) updateData.dayOfWeek = input.dayOfWeek;
      if (input.startTime !== undefined) updateData.startTime = input.startTime;
      if (input.endTime !== undefined) updateData.endTime = input.endTime;
      await database.update(schedules).set(updateData).where(eq(schedules.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update_entry", entity: "schedule", entityId: input.id, details: updateData });
      return { success: true };
    }),
    // 即時衝突檢測（含原因字串）
    checkConflictDetailed: protectedProcedure.input(z.object({
      semester: z.string(),
      teacherId: z.number(),
      classroomId: z.number(),
      dayOfWeek: z.number(),
      startTime: timeString,
      endTime: timeString,
      excludeId: z.number().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const conflicts: { type: string; hard: boolean; message: string }[] = [];
      // Only check active (non-cancelled, non-deleted) schedules
      const activeFilter = and(
        sql`${schedules.deletedAt} IS NULL`,
        sql`${schedules.status} != 'cancelled'`
      );
      // Teacher conflicts
      const teacherRows = await database.select({ id: schedules.id, courseName: courses.name, classroomBranch: classrooms.branch })
        .from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(
          eq(schedules.teacherId, input.teacherId),
          eq(schedules.dayOfWeek, input.dayOfWeek),
          eq(schedules.semester, input.semester),
          sql`${schedules.startTime} < ${input.endTime}`,
          sql`${schedules.endTime} > ${input.startTime}`,
          activeFilter,
          input.excludeId ? sql`${schedules.id} != ${input.excludeId}` : sql`1=1`
        ));
      for (const r of teacherRows) {
        conflicts.push({ type: 'teacher', hard: true, message: `教師此時段已排有「${r.courseName}」（${r.classroomBranch || ''}）` });
      }
      // Classroom conflicts
      const roomRows = await database.select({ id: schedules.id, courseName: courses.name })
        .from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .where(and(
          eq(schedules.classroomId, input.classroomId),
          eq(schedules.dayOfWeek, input.dayOfWeek),
          eq(schedules.semester, input.semester),
          sql`${schedules.startTime} < ${input.endTime}`,
          sql`${schedules.endTime} > ${input.startTime}`,
          activeFilter,
          input.excludeId ? sql`${schedules.id} != ${input.excludeId}` : sql`1=1`
        ));
      for (const r of roomRows) {
        conflicts.push({ type: 'classroom', hard: true, message: `教室此時段已排有「${r.courseName}」` });
      }
      return conflicts;
    }),
    // 複製課表到指定月份（以新學期標籤儲存）
    copyToMonths: adminProcedure.input(z.object({
      sourceSemester: z.string(),
      branch: z.string(),
      targetMonths: z.array(z.string().regex(/^\d{4}-\d{2}$/, "月份格式無效，應為 YYYY-MM")).min(1, "請至少選擇一個月份").max(12, "最多選擇 12 個月份"),
    })).mutation(async ({ input, ctx }) => {
      // Validate month range: only allow ±6 months from current date
      const now = new Date();
      const minMonth = new Date(now.getFullYear(), now.getMonth() - 6, 1);
      const maxMonth = new Date(now.getFullYear(), now.getMonth() + 6, 1);
      for (const m of input.targetMonths) {
        const [y, mo] = m.split("-").map(Number);
        const target = new Date(y, mo - 1, 1);
        if (target < minMonth || target > maxMonth) {
          throw new Error(`月份 ${m} 超出允許範圍（前後 6 個月）`);
        }
      }
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      // Fetch all schedules for the source semester + branch
      const sourceRows = await database.select({
        courseId: schedules.courseId,
        teacherId: schedules.teacherId,
        classroomId: schedules.classroomId,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        status: schedules.status,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .where(and(
          eq(schedules.semester, input.sourceSemester),
          eq(courses.branch, input.branch),
          isNull(schedules.deletedAt),
          sql`${schedules.status} != 'cancelled'`
        ));
      if (sourceRows.length === 0) throw new Error("來源課表無資料可複製");
      let totalCopied = 0;
      const results: { month: string; count: number }[] = [];
      for (const month of input.targetMonths) {
        // Use month as the new semester label (e.g. "2025-07")
        const targetSemester = month;
        // Check if target semester already has data for this branch
        const existing = await database.select({ count: sql<number>`count(*)` })
          .from(schedules)
          .innerJoin(courses, eq(schedules.courseId, courses.id))
          .where(and(
            eq(schedules.semester, targetSemester),
            eq(courses.branch, input.branch),
            isNull(schedules.deletedAt)
          ));
        if (existing[0]?.count > 0) {
          // Skip if already has data - don't overwrite
          results.push({ month, count: 0 });
          continue;
        }
        // Bulk insert
        const insertValues = sourceRows.map(row => ({
          courseId: row.courseId,
          teacherId: row.teacherId,
          classroomId: row.classroomId,
          dayOfWeek: row.dayOfWeek,
          startTime: row.startTime,
          endTime: row.endTime,
          semester: targetSemester,
          status: 'draft' as const,
          createdBy: ctx.user.id,
        }));
        await database.insert(schedules).values(insertValues);
        totalCopied += insertValues.length;
        results.push({ month, count: insertValues.length });
      }
      await db.createAuditLog({
        userId: ctx.user.id,
        action: "copy_schedule_to_months",
        entity: "schedule",
        details: { sourceSemester: input.sourceSemester, branch: input.branch, targetMonths: input.targetMonths, totalCopied },
      });
      return { success: true, totalCopied, results };
    }),
    // ─── 完備性體檢（主任一鍵檢核）─────────────────────
    integrityCheck: protectedProcedure
      .input(z.object({ semester: z.string(), branch: z.string().optional() }))
      .query(async ({ input }) => {
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const allRows = await database.select({
          id: schedules.id, courseId: schedules.courseId, teacherId: schedules.teacherId,
          classroomId: schedules.classroomId, dayOfWeek: schedules.dayOfWeek,
          startTime: schedules.startTime, endTime: schedules.endTime,
          courseName: courses.name, teacherName: teachers.name, classroomName: classrooms.name,
          courseBranch: courses.branch, classroomBranch: classrooms.branch,
          enrolledCount: courses.enrolledCount, classroomCapacity: classrooms.capacity,
        }).from(schedules)
          .innerJoin(courses, eq(schedules.courseId, courses.id))
          .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
          .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
          .where(and(
            eq(schedules.semester, input.semester),
            isNull(schedules.deletedAt),
            sql`${schedules.status} != 'cancelled'`
          ));
        const rows = input.branch
          ? allRows.filter(r => r.courseBranch === input.branch || r.classroomBranch === input.branch)
          : allRows;
        return computeIntegrity(rows as IntegrityRow[], allRows as IntegrityRow[]);
      }),
    // ─── 快速查詢：按教師 ─────────────────────────────────
    queryByTeacher: protectedProcedure.input(z.object({
      semester: z.string(),
      teacherId: z.number(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return { teacher: null, entries: [] };
      const [teacher] = await database.select().from(teachers).where(eq(teachers.id, input.teacherId));
      if (!teacher) return { teacher: null, entries: [] };
      const rows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        courseBranch: courses.branch,
        classroomName: classrooms.name,
        classroomBranch: classrooms.branch,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(eq(schedules.semester, input.semester), eq(schedules.teacherId, input.teacherId), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      return { teacher: { id: teacher.id, name: teacher.name, branch: teacher.branch, subjects: teacher.subjects }, entries: rows };
    }),
    // ─── 快速查詢：按教室（班級） ─────────────────────────────────
    queryByClassroom: protectedProcedure.input(z.object({
      semester: z.string(),
      classroomId: z.number(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return { classroom: null, entries: [] };
      const [classroom] = await database.select().from(classrooms).where(eq(classrooms.id, input.classroomId));
      if (!classroom) return { classroom: null, entries: [] };
      const rows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        teacherName: teachers.name,
        teacherBranch: teachers.branch,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .where(and(eq(schedules.semester, input.semester), eq(schedules.classroomId, input.classroomId), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      return { classroom: { id: classroom.id, name: classroom.name, branch: classroom.branch, capacity: classroom.capacity }, entries: rows };
    }),
  }),
  // ─── Students ─────────────────────────────────────────────
  students: router({
    // admin-tier only: this returns/mutates the full student roster with no
    // per-parent ownership filter — parents must go through parent.* instead.
    list: adminProcedure.input(z.object({ branch: z.string().optional(), grade: z.string().optional(), search: z.string().optional(), page: z.number().optional(), pageSize: z.number().optional() }).optional()).query(async ({ input }) => {
      return db.listStudents(input);
    }),
    create: adminProcedure.input(z.object({ name: z.string(), grade: z.string().optional(), branch: z.string().optional(), enrolledCourses: z.array(z.number()).optional() })).mutation(async ({ input, ctx }) => {
      const result = await db.createStudent(input);
      await db.createAuditLog({ userId: ctx.user.id, action: "create_student", entity: "student", details: input });
      return result;
    }),
    update: adminProcedure.input(z.object({ id: z.number(), name: z.string().optional(), grade: z.string().optional(), branch: z.string().optional(), isActive: z.boolean().optional(), enrolledCourses: z.array(z.number()).optional() })).mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      await db.updateStudent(id, data);
      await db.createAuditLog({ userId: ctx.user.id, action: "update_student", entity: "student", entityId: id, details: data });
      return { success: true };
    }),
    delete: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      await db.deleteStudent(input.id);
      await db.createAuditLog({ userId: ctx.user.id, action: "delete_student", entity: "student", entityId: input.id });
      return { success: true };
    }),
    ratio: protectedProcedure.input(z.object({ branch: z.string().optional() }).optional()).query(async ({ input }) => {
      return db.getTeacherStudentRatio(input?.branch);
    }),
  }),

  // ─── AI Schedule Pre-check ─────────────────────────────────
  schedulePreCheck: router({
    run: protectedProcedure.input(z.object({ semester: z.string() })).mutation(async ({ input }) => {
      const data = await db.getSchedulePreCheckData(input.semester);
      // Analyze conflicts, overloads, capacity issues
      const issues: { type: string; severity: 'error' | 'warning' | 'info'; message: string; details?: string }[] = [];
      
      // 1. Teacher time conflicts
      const teacherSlots = new Map<number, { day: number; start: string; end: string; course: string }[]>();
      for (const s of data.schedules) {
        const slots = teacherSlots.get(s.teacherId) ?? [];
        slots.push({ day: s.dayOfWeek, start: s.startTime, end: s.endTime, course: s.courseName });
        teacherSlots.set(s.teacherId, slots);
      }
      Array.from(teacherSlots.entries()).forEach(([tid, slots]) => {
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            if (slots[i].day === slots[j].day && slots[i].start < slots[j].end && slots[i].end > slots[j].start) {
              const teacher = data.teachers.find(t => t.id === tid);
              issues.push({ type: 'conflict', severity: 'error', message: `教師衝堂：${teacher?.name}`, details: `${slots[i].course} vs ${slots[j].course} (週${slots[i].day} ${slots[i].start}-${slots[i].end})` });
            }
          }
        }
      });
      
      // 2. Classroom conflicts
      const roomSlots = new Map<number, { day: number; start: string; end: string; course: string }[]>();
      for (const s of data.schedules) {
        const slots = roomSlots.get(s.classroomId) ?? [];
        slots.push({ day: s.dayOfWeek, start: s.startTime, end: s.endTime, course: s.courseName });
        roomSlots.set(s.classroomId, slots);
      }
      Array.from(roomSlots.entries()).forEach(([rid, slots]) => {
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            if (slots[i].day === slots[j].day && slots[i].start < slots[j].end && slots[i].end > slots[j].start) {
              const room = data.classrooms.find(c => c.id === rid);
              issues.push({ type: 'conflict', severity: 'error', message: `教室衝堂：${room?.name}`, details: `${slots[i].course} vs ${slots[j].course}` });
            }
          }
        }
      });
      
      // 3. Teacher overload (>20 hours/week)
      Array.from(teacherSlots.entries()).forEach(([tid, slots]) => {
        let totalMinutes = 0;
        for (const s of slots) {
          const [sh, sm] = s.start.split(':').map(Number);
          const [eh, em] = s.end.split(':').map(Number);
          totalMinutes += (eh * 60 + em) - (sh * 60 + sm);
        }
        if (totalMinutes > 1200) { // 20 hours
          const teacher = data.teachers.find(t => t.id === tid);
          issues.push({ type: 'overload', severity: 'warning', message: `教師超載：${teacher?.name}`, details: `週授課 ${(totalMinutes / 60).toFixed(1)} 小時（超過 20h 上限）` });
        }
      });
      
      // 4. Capacity issues
      for (const s of data.schedules) {
        if (s.courseEnrolled && s.classroomCapacity && s.courseEnrolled > s.classroomCapacity) {
          issues.push({ type: 'capacity', severity: 'warning', message: `容量不足：${s.courseName}`, details: `已註冊 ${s.courseEnrolled} 人，教室容量 ${s.classroomCapacity} 人` });
        }
      }
      
      // 5. Unassigned teachers (active but no schedule)
      const scheduledTeacherIds = new Set(data.schedules.map(s => s.teacherId));
      const unassigned = data.teachers.filter(t => !scheduledTeacherIds.has(t.id));
      if (unassigned.length > 0) {
        issues.push({ type: 'idle', severity: 'info', message: `${unassigned.length} 位教師未排課`, details: unassigned.map(t => t.name).join(', ') });
      }
      
      return {
        semester: input.semester,
        totalSchedules: data.schedules.length,
        totalTeachers: data.teachers.length,
        totalClassrooms: data.classrooms.length,
        issues,
        summary: { errors: issues.filter(i => i.severity === 'error').length, warnings: issues.filter(i => i.severity === 'warning').length, info: issues.filter(i => i.severity === 'info').length },
      };
    }),
  }),

  // ─── CSV Export ───────────────────────────────────────────
  export: router({
    schedulesCsv: adminProcedure.input(z.object({ semester: z.string() })).query(async ({ input }) => {
      const rows = await db.getSchedulesForExport(input.semester);
      const DAYS = ['', '週一', '週二', '週三', '週四', '週五', '週六', '週日'];
      const header = '編號,星期,開始時間,結束時間,學期,狀態,課程名稱,科目,年級,分校,教師,教室';
      const csvRows = rows.map(r => `${r.id},${DAYS[r.dayOfWeek]},${r.startTime},${r.endTime},${r.semester},${r.status},${r.courseName},${r.courseSubject},${r.courseGrade ?? ''},${r.courseBranch ?? ''},${r.teacherName},${r.classroomName}`);
      return { csv: [header, ...csvRows].join('\n'), filename: `schedules_${input.semester}.csv` };
    }),
  }),

  // ─── War Room ─────────────────────────────────────────────
  warroom: warroomRouter,

  // ─── Alert Push Notification ─────────────────────────────
  alerts: router({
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
      // Check conflicts
      const [conflictRows] = await database.execute(sql`
        SELECT COUNT(*) as cnt FROM (
          SELECT DISTINCT s1.id FROM schedules s1
          INNER JOIN schedules s2 ON s1.id != s2.id
            AND s1.dayOfWeek = s2.dayOfWeek AND s1.semester = s2.semester
            AND s1.deletedAt IS NULL AND s2.deletedAt IS NULL
            AND s1.status != 'cancelled' AND s2.status != 'cancelled'
            AND s1.startTime < s2.endTime AND s1.endTime > s2.startTime
            AND (s1.teacherId = s2.teacherId OR s1.classroomId = s2.classroomId)
          WHERE s1.semester = ${input.semester}
        ) conflicts
      `);
      const conflicts = Number((conflictRows as any)[0]?.cnt) || 0;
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
  }),

  // ─── Audit Logs ───────────────────────────────────────────
  audit: router({
    list: adminProcedure.input(z.object({ limit: z.number().default(100), offset: z.number().default(0) }).optional()).query(async ({ input }) => {
      return db.listAuditLogs(input?.limit ?? 100, input?.offset ?? 0);
    }),
  }),
});

export type AppRouter = typeof appRouter;
