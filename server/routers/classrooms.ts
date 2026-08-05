import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { classrooms } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

export const classroomsRouter = router({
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
});
