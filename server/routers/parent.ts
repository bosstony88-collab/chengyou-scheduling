import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";

export const parentRouter = router({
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
});
