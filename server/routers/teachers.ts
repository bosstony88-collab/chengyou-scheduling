import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { teachers } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

export const teachersRouter = router({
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
});
