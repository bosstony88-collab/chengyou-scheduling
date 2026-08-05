import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { courses } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

export const coursesRouter = router({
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
});
