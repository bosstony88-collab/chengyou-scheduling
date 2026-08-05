import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { warroomRouter } from "./routers/warroom";
import { teachersRouter } from "./routers/teachers";
import { coursesRouter } from "./routers/courses";
import { classroomsRouter } from "./routers/classrooms";
import { schedulesRouter } from "./routers/schedules";
import { confirmationsRouter } from "./routers/confirmations";
import { candidatesRouter, interviewsRouter } from "./routers/recruitment";
import { parentRouter } from "./routers/parent";
import { timetableRouter } from "./routers/timetable";
import { studentsRouter } from "./routers/students";
import { schedulePreCheckRouter } from "./routers/schedulePreCheck";
import { exportRouter, alertsRouter, auditRouter } from "./routers/admin-tools";
import { payrollRouter } from "./routers/payroll";
import { teacherPortalRouter } from "./routers/teacherPortal";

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

  teachers: teachersRouter,
  courses: coursesRouter,
  classrooms: classroomsRouter,
  schedules: schedulesRouter,
  confirmations: confirmationsRouter,
  candidates: candidatesRouter,
  interviews: interviewsRouter,
  parent: parentRouter,
  timetable: timetableRouter,
  students: studentsRouter,
  schedulePreCheck: schedulePreCheckRouter,
  export: exportRouter,
  warroom: warroomRouter,
  alerts: alertsRouter,
  audit: auditRouter,
  payroll: payrollRouter,
  teacherPortal: teacherPortalRouter,
});

export type AppRouter = typeof appRouter;
