import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import * as db from "../db";
import {
  ClockInError,
  clockIn as doClockIn,
  clockOut as doClockOut,
  reviewClockRecord,
  listFlaggedClockRecords,
  generatePayrollRun,
  listPayrollRuns,
  getPayrollRunDetail,
  adjustPayrollLineItem,
  approvePayrollRun,
  getTodaysSchedulesForTeacher,
  startOfDay,
} from "../payroll";

async function requireTeacherForUser(userId: number) {
  const teacher = await db.getTeacherByUserId(userId);
  if (!teacher) throw new TRPCError({ code: "FORBIDDEN", message: "此帳號沒有對應的教師資料" });
  return teacher;
}

function catchClockInError<T>(promise: Promise<T>): Promise<T> {
  return promise.catch(err => {
    if (err instanceof ClockInError) throw new TRPCError({ code: "BAD_REQUEST", message: err.message });
    throw err;
  });
}

export const payrollRouter = router({
  // ─── 老師自助：今日課程 + 打卡 ────────────────────────────
  myTodaySchedule: protectedProcedure.query(async ({ ctx }) => {
    const teacher = await requireTeacherForUser(ctx.user.id);
    const now = new Date();
    const dayOfWeek = ((now.getDay() + 6) % 7) + 1; // JS: 0=Sun..6=Sat → schema: 1=Mon..7=Sun
    const semesters = await db.listSemesters();
    const semester = semesters[0]?.semester ?? "115-9";
    const classDate = startOfDay(now);
    const items = await getTodaysSchedulesForTeacher(teacher.id, dayOfWeek, semester, classDate);
    return { teacherId: teacher.id, teacherName: teacher.name, semester, classDate, items };
  }),

  clockIn: protectedProcedure
    .input(z.object({
      scheduleId: z.number(),
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
      accuracyM: z.number().nullable().optional(),
      deviceId: z.string().nullable().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const teacher = await requireTeacherForUser(ctx.user.id);
      const classDate = startOfDay(new Date());
      const result = await catchClockInError(doClockIn({
        teacherId: teacher.id,
        scheduleId: input.scheduleId,
        classDate,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        accuracyM: input.accuracyM ?? null,
        deviceId: input.deviceId ?? null,
      }));
      await db.createAuditLog({ userId: ctx.user.id, action: "clock_in", entity: "teacher_clock_record", entityId: result.id, details: { scheduleId: input.scheduleId, status: result.status, flagReason: result.flagReason } });
      return result;
    }),

  clockOut: protectedProcedure
    .input(z.object({
      clockRecordId: z.number(),
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
      deviceId: z.string().nullable().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const teacher = await requireTeacherForUser(ctx.user.id);
      const result = await catchClockInError(doClockOut({
        clockRecordId: input.clockRecordId,
        teacherId: teacher.id,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        deviceId: input.deviceId ?? null,
      }));
      await db.createAuditLog({ userId: ctx.user.id, action: "clock_out", entity: "teacher_clock_record", entityId: input.clockRecordId });
      return result;
    }),

  // ─── 主任：異常打卡覆核 ───────────────────────────────────
  listFlagged: adminProcedure.input(z.object({ branch: z.string().optional() }).optional()).query(async ({ input }) => {
    return listFlaggedClockRecords(input?.branch);
  }),

  reviewClockRecord: adminProcedure
    .input(z.object({ clockRecordId: z.number(), decision: z.enum(["verified", "rejected"]) }))
    .mutation(async ({ input, ctx }) => {
      const result = await catchClockInError(reviewClockRecord({ clockRecordId: input.clockRecordId, decision: input.decision, reviewerId: ctx.user.id }));
      await db.createAuditLog({ userId: ctx.user.id, action: "review_clock_record", entity: "teacher_clock_record", entityId: input.clockRecordId, details: { decision: input.decision } });
      return result;
    }),

  // ─── 費率管理 ─────────────────────────────────────────────
  rates: router({
    list: protectedProcedure.input(z.object({ teacherId: z.number() })).query(async ({ input }) => {
      return db.listTeacherRates(input.teacherId);
    }),
    upsert: adminProcedure
      .input(z.object({
        teacherId: z.number(),
        courseId: z.number().nullable().optional(),
        ratePerSession: z.number().positive(),
        effectiveFrom: z.coerce.date(),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.createTeacherRate({ ...input, courseId: input.courseId ?? null, createdBy: ctx.user.id });
        await db.createAuditLog({ userId: ctx.user.id, action: "set_teacher_rate", entity: "teacher_rate", entityId: result.id, details: input });
        return result;
      }),
  }),

  // ─── 月結批次 ─────────────────────────────────────────────
  generateRun: adminProcedure
    .input(z.object({ branch: z.string().optional(), periodYear: z.number(), periodMonth: z.number().min(1).max(12) }))
    .mutation(async ({ input, ctx }) => {
      const result = await catchClockInError(generatePayrollRun(input));
      await db.createAuditLog({ userId: ctx.user.id, action: "generate_payroll_run", entity: "payroll_run", entityId: result.payrollRunId, details: input });
      return result;
    }),

  listRuns: adminProcedure.input(z.object({ branch: z.string().optional() }).optional()).query(async ({ input }) => {
    return listPayrollRuns(input?.branch);
  }),

  getRunDetail: adminProcedure.input(z.object({ payrollRunId: z.number() })).query(async ({ input }) => {
    return getPayrollRunDetail(input.payrollRunId);
  }),

  adjustLineItem: adminProcedure
    .input(z.object({ lineItemId: z.number(), adjustment: z.number(), adjustmentReason: z.string().min(1, "調整金額必須附理由") }))
    .mutation(async ({ input, ctx }) => {
      const result = await catchClockInError(adjustPayrollLineItem(input));
      await db.createAuditLog({ userId: ctx.user.id, action: "adjust_payroll_line_item", entity: "payroll_line_item", entityId: input.lineItemId, details: input });
      return result;
    }),

  approveRun: adminProcedure.input(z.object({ payrollRunId: z.number() })).mutation(async ({ input, ctx }) => {
    const result = await catchClockInError(approvePayrollRun({ payrollRunId: input.payrollRunId, approvedBy: ctx.user.id }));
    await db.createAuditLog({ userId: ctx.user.id, action: "approve_payroll_run", entity: "payroll_run", entityId: input.payrollRunId });
    return result;
  }),
});
