import { z } from "zod";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { candidates, interviewScores } from "../../drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";

export const candidatesRouter = router({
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
});

export const interviewsRouter = router({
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
});
