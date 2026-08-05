import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { eq, and, sql, gte, lte } from "drizzle-orm";
import { getDb } from "../db";
import { teacherContracts, teacherCertificates, teacherEvaluations, teachers } from "../../drizzle/schema";

async function requireTeacherForUser(userId: number) {
  const teacher = await db.getTeacherByUserId(userId);
  if (!teacher) throw new TRPCError({ code: "FORBIDDEN", message: "此帳號沒有對應的教師資料" });
  return teacher;
}

/**
 * 證照是否到期／即將到期一律從 expiryDate 現算，不信任任何存在資料庫裡的快取
 * 狀態欄位——這個系統其他模組（Dashboard/DataQuality）已經因為存快取狀態、
 * 資料過期沒更新而出過「假0值/誤導性數字」的問題，這裡不重蹈覆轍。
 */
function computeCertExpiryState(expiryDate: Date | null, now: Date, warnDays = 30): "no_expiry" | "valid" | "expiring_soon" | "expired" {
  if (!expiryDate) return "no_expiry";
  const daysLeft = (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (daysLeft < 0) return "expired";
  if (daysLeft <= warnDays) return "expiring_soon";
  return "valid";
}

export const teacherPortalRouter = router({
  contracts: router({
    myList: protectedProcedure.query(async ({ ctx }) => {
      const teacher = await requireTeacherForUser(ctx.user.id);
      const database = await getDb();
      if (!database) return [];
      return database.select().from(teacherContracts).where(eq(teacherContracts.teacherId, teacher.id));
    }),
    sign: protectedProcedure
      .input(z.object({ contractId: z.number(), signatureName: z.string().min(1, "請輸入姓名完成簽署") }))
      .mutation(async ({ input, ctx }) => {
        const teacher = await requireTeacherForUser(ctx.user.id);
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const [contract] = await database.select().from(teacherContracts).where(eq(teacherContracts.id, input.contractId));
        if (!contract) throw new TRPCError({ code: "NOT_FOUND", message: "合約不存在" });
        if (contract.teacherId !== teacher.id) throw new TRPCError({ code: "FORBIDDEN", message: "這不是你的合約" });
        if (contract.status !== "pending_signature") throw new TRPCError({ code: "BAD_REQUEST", message: "此合約目前不是待簽署狀態" });
        await database.update(teacherContracts).set({
          status: "signed",
          signedAt: new Date(),
          signatureName: input.signatureName,
          signatureIp: ctx.req.ip ?? null,
          signatureUserAgent: (ctx.req.headers["user-agent"] as string) ?? null,
        }).where(eq(teacherContracts.id, input.contractId));
        await db.createAuditLog({ userId: ctx.user.id, action: "sign_contract", entity: "teacher_contract", entityId: input.contractId, details: { signatureName: input.signatureName } });
        return { success: true };
      }),
    adminList: adminProcedure.input(z.object({ teacherId: z.number() })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      return database.select().from(teacherContracts).where(eq(teacherContracts.teacherId, input.teacherId));
    }),
    create: adminProcedure
      .input(z.object({
        teacherId: z.number(),
        contractType: z.string(),
        fileUrl: z.string().optional(),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional(),
        requireSignature: z.boolean().default(true),
      }))
      .mutation(async ({ input, ctx }) => {
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const result = await database.insert(teacherContracts).values({
          teacherId: input.teacherId,
          contractType: input.contractType,
          fileUrl: input.fileUrl,
          startDate: input.startDate,
          endDate: input.endDate,
          status: input.requireSignature ? "pending_signature" : "signed",
          createdBy: ctx.user.id,
        });
        await db.createAuditLog({ userId: ctx.user.id, action: "create_contract", entity: "teacher_contract", entityId: Number(result[0].insertId), details: input });
        return { id: Number(result[0].insertId) };
      }),
  }),

  certificates: router({
    myList: protectedProcedure.query(async ({ ctx }) => {
      const teacher = await requireTeacherForUser(ctx.user.id);
      const database = await getDb();
      if (!database) return [];
      const rows = await database.select().from(teacherCertificates).where(eq(teacherCertificates.teacherId, teacher.id));
      const now = new Date();
      return rows.map(r => ({ ...r, expiryState: computeCertExpiryState(r.expiryDate, now) }));
    }),
    adminList: adminProcedure.input(z.object({ teacherId: z.number() })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const rows = await database.select().from(teacherCertificates).where(eq(teacherCertificates.teacherId, input.teacherId));
      const now = new Date();
      return rows.map(r => ({ ...r, expiryState: computeCertExpiryState(r.expiryDate, now) }));
    }),
    create: adminProcedure
      .input(z.object({
        teacherId: z.number(),
        certType: z.string(),
        certNumber: z.string().optional(),
        issuedDate: z.coerce.date().optional(),
        expiryDate: z.coerce.date().optional(),
        fileUrl: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const result = await database.insert(teacherCertificates).values(input);
        await db.createAuditLog({ userId: ctx.user.id, action: "create_certificate", entity: "teacher_certificate", entityId: Number(result[0].insertId), details: input });
        return { id: Number(result[0].insertId) };
      }),
    verify: adminProcedure
      .input(z.object({ certificateId: z.number(), decision: z.enum(["verified", "rejected"]) }))
      .mutation(async ({ input, ctx }) => {
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        await database.update(teacherCertificates).set({
          verificationStatus: input.decision,
          verifiedBy: ctx.user.id,
          verifiedAt: new Date(),
        }).where(eq(teacherCertificates.id, input.certificateId));
        await db.createAuditLog({ userId: ctx.user.id, action: "verify_certificate", entity: "teacher_certificate", entityId: input.certificateId, details: { decision: input.decision } });
        return { success: true };
      }),
    /** 到期預警：分校主任/人資用，withinDays 內到期或已過期的證照，跨所有老師 */
    expiringSoon: adminProcedure.input(z.object({ withinDays: z.number().default(30) }).optional()).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const now = new Date();
      const horizon = new Date(now.getTime() + (input?.withinDays ?? 30) * 24 * 60 * 60 * 1000);
      const rows = await database
        .select({
          id: teacherCertificates.id,
          teacherId: teacherCertificates.teacherId,
          teacherName: teachers.name,
          certType: teacherCertificates.certType,
          expiryDate: teacherCertificates.expiryDate,
        })
        .from(teacherCertificates)
        .innerJoin(teachers, eq(teacherCertificates.teacherId, teachers.id))
        .where(and(sql`${teacherCertificates.expiryDate} IS NOT NULL`, lte(teacherCertificates.expiryDate, horizon)));
      return rows.map(r => ({ ...r, expiryState: computeCertExpiryState(r.expiryDate, now, input?.withinDays ?? 30) }));
    }),
  }),

  evaluations: router({
    myList: protectedProcedure.query(async ({ ctx }) => {
      const teacher = await requireTeacherForUser(ctx.user.id);
      const database = await getDb();
      if (!database) return [];
      return database.select().from(teacherEvaluations).where(eq(teacherEvaluations.teacherId, teacher.id));
    }),
    adminList: adminProcedure.input(z.object({ teacherId: z.number() })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      return database.select().from(teacherEvaluations).where(eq(teacherEvaluations.teacherId, input.teacherId));
    }),
    create: adminProcedure
      .input(z.object({
        teacherId: z.number(),
        period: z.string(),
        rubricScores: z.record(z.string(), z.number()),
        finalScore: z.number().optional(),
        comments: z.string().optional(),
        submit: z.boolean().default(false),
      }))
      .mutation(async ({ input, ctx }) => {
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const result = await database.insert(teacherEvaluations).values({
          teacherId: input.teacherId,
          evaluatorId: ctx.user.id,
          period: input.period,
          rubricScores: input.rubricScores,
          finalScore: input.finalScore,
          comments: input.comments,
          status: input.submit ? "submitted" : "draft",
        });
        await db.createAuditLog({ userId: ctx.user.id, action: "create_evaluation", entity: "teacher_evaluation", entityId: Number(result[0].insertId), details: { teacherId: input.teacherId, period: input.period } });
        return { id: Number(result[0].insertId) };
      }),
    respond: protectedProcedure
      .input(z.object({ evaluationId: z.number(), teacherResponse: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        const teacher = await requireTeacherForUser(ctx.user.id);
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const [evaluation] = await database.select().from(teacherEvaluations).where(eq(teacherEvaluations.id, input.evaluationId));
        if (!evaluation) throw new TRPCError({ code: "NOT_FOUND", message: "評鑑不存在" });
        if (evaluation.teacherId !== teacher.id) throw new TRPCError({ code: "FORBIDDEN", message: "這不是你的評鑑" });
        await database.update(teacherEvaluations).set({ teacherResponse: input.teacherResponse, status: "acknowledged" }).where(eq(teacherEvaluations.id, input.evaluationId));
        await db.createAuditLog({ userId: ctx.user.id, action: "respond_evaluation", entity: "teacher_evaluation", entityId: input.evaluationId });
        return { success: true };
      }),
  }),
});
