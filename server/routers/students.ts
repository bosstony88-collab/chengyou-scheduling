import { z } from "zod";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import * as db from "../db";

export const studentsRouter = router({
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
});
