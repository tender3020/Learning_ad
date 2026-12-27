import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { learningPlans, learningOutline, learningContents, quizResults, masteryScores, qaHistory, studySessions, generationTasks, assessments, assessmentAnswers } from "@db/schema";
import { eq, and, count, desc, inArray } from "drizzle-orm";
import { LEARNING_TYPES } from "@shared/typeEngine";
import { resolveBookPlan } from "@shared/bookPlan";
import { resolveSubtype } from "@shared/subtypes";
import { GENRE_KEYS } from "@shared/genres";
import { FIELD_KEYS } from "@shared/fields";
import { TRACK_KEYS } from "@shared/tracks";
import { MAX_ACTIVE_PLANS } from "@shared/plans";
import { bookPlanSchema } from "./services/bookPlanService";
import { removePlanUploads } from "./lib/uploads";

export const learningRouter = createRouter({
  // 创建学习计划
  createPlan: authedQuery
    .input(
      z.object({
        goal: z.string().min(1, "学习目标不能为空"),
        subject: z.string().optional(),
        totalDays: z.number().int().min(1).max(365).default(30),
        learningType: z.string().optional(),
        genre: z.enum([...GENRE_KEYS, ...TRACK_KEYS, ...FIELD_KEYS]).nullish(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      const [{ active }] = await db
        .select({ active: count() })
        .from(learningPlans)
        .where(and(eq(learningPlans.userId, userId), eq(learningPlans.status, "active")));
      if (active >= MAX_ACTIVE_PLANS) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `最多同时进行 ${MAX_ACTIVE_PLANS} 个学习计划，请先完成或删除一个`,
        });
      }

      const learningType = LEARNING_TYPES.find((type) => type === input.learningType) ?? "abstract_logic";

      const result = await db.insert(learningPlans).values({
        userId,
        goal: input.goal,
        subject: input.subject || input.goal,
        totalDays: input.totalDays,
        status: "active",
        currentDay: 1,
        learningType,
        genre: resolveSubtype(learningType, input.genre),
      });

      const planId = Number(result[0].insertId);

      return {
        planId,
        message: "学习计划创建成功",
      };
    }),

  // 获取用户的所有学习计划
  getPlans: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const userId = ctx.user.id;

    const plans = await db
      .select()
      .from(learningPlans)
      .where(eq(learningPlans.userId, userId))
      .orderBy(desc(learningPlans.createdAt));

    return plans;
  }),

  // 获取单个学习计划详情
  getPlan: authedQuery
    .input(z.object({ planId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      const plans = await db
        .select()
        .from(learningPlans)
        .where(
          and(
            eq(learningPlans.id, input.planId),
            eq(learningPlans.userId, userId)
          )
        )
        .limit(1);

      if (plans.length === 0) {
        return null;
      }

      return plans[0];
    }),

  // 更新学习计划进度
  updateProgress: authedQuery
    .input(
      z.object({
        planId: z.number(),
        currentDay: z.number().int().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      const existing = await db
        .select({ currentDay: learningPlans.currentDay, totalDays: learningPlans.totalDays })
        .from(learningPlans)
        .where(
          and(
            eq(learningPlans.id, input.planId),
            eq(learningPlans.userId, userId)
          )
        )
        .limit(1);

      if (existing.length === 0) {
        return { success: false };
      }

      const [{ completed }] = await db
        .select({ completed: count() })
        .from(learningContents)
        .where(
          and(
            eq(learningContents.planId, input.planId),
            eq(learningContents.isGenerated, "completed")
          )
        );

      // 进度只前进不回退，且最多比已生成的课程数多一天：跳着看后面的课不算学到了那里
      const { currentDay, totalDays } = existing[0];
      const nextDay = Math.max(currentDay, Math.min(input.currentDay, completed + 1, totalDays));

      if (nextDay !== currentDay) {
        await db
          .update(learningPlans)
          .set({ currentDay: nextDay, updatedAt: new Date() })
          .where(eq(learningPlans.id, input.planId));
      }

      return { success: true, currentDay: nextDay };
    }),

  // 完成学习计划
  completePlan: authedQuery
    .input(z.object({ planId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      await db
        .update(learningPlans)
        .set({
          status: "completed",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(learningPlans.id, input.planId),
            eq(learningPlans.userId, userId)
          )
        );

      return { success: true };
    }),

  // 保存学习大纲
  saveOutline: authedQuery
    .input(
      z.object({
        planId: z.number(),
        outline: z.array(
          z.object({
            dayNumber: z.number(),
            title: z.string(),
            goal: z.string().optional(),
            keywords: z.string().optional(),
            estimatedMinutes: z.number().optional(),
            phaseName: z.string().optional(),
            phaseOrder: z.number().optional(),
            difficulty: z.enum(["basic", "intermediate", "advanced"]).optional(),
            prerequisites: z.string().optional(),
            learningObjective: z.string().optional(),
            anchor: z.string().max(100).optional(),
            chapterForm: z.string().max(50).optional(),
            beat: z.string().optional(),
            hook: z.string().optional(),
          })
        ),
        bookPlan: bookPlanSchema.nullish(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      // 验证计划属于当前用户
      const plans = await db
        .select()
        .from(learningPlans)
        .where(
          and(
            eq(learningPlans.id, input.planId),
            eq(learningPlans.userId, userId)
          )
        )
        .limit(1);

      if (plans.length === 0) {
        throw new Error("学习计划不存在");
      }

      const genre = resolveSubtype(plans[0].learningType, plans[0].genre);
      const bookPlan = resolveBookPlan(genre, input.bookPlan);

      await db.transaction(async (tx) => {
        await tx.delete(learningOutline).where(eq(learningOutline.planId, input.planId));
        if (genre) await tx.update(learningPlans).set({ bookPlan }).where(eq(learningPlans.id, input.planId));
        if (input.outline.length === 0) return;
        await tx.insert(learningOutline).values(
          input.outline.map((item) => ({
            planId: input.planId,
            dayNumber: item.dayNumber,
            title: item.title,
            goal: item.goal || null,
            keywords: item.keywords || null,
            estimatedMinutes: item.estimatedMinutes || 30,
            phaseName: item.phaseName || null,
            phaseOrder: item.phaseOrder ?? null,
            difficulty: item.difficulty || null,
            prerequisites: item.prerequisites || null,
            learningObjective: item.learningObjective || null,
            anchor: item.anchor || null,
            chapterForm: item.chapterForm || null,
            beat: item.beat || null,
            hook: item.hook || null,
          }))
        );
      });

      return { success: true, count: input.outline.length };
    }),

  // 获取学习大纲
  getOutline: authedQuery
    .input(z.object({ planId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      // 验证计划属于当前用户
      const plans = await db
        .select()
        .from(learningPlans)
        .where(
          and(
            eq(learningPlans.id, input.planId),
            eq(learningPlans.userId, userId)
          )
        )
        .limit(1);

      if (plans.length === 0) {
        return { outline: [] as typeof learningOutline.$inferSelect[], learningType: "", genre: null, bookPlan: null, goal: "" };
      }

      const outline = await db
        .select()
        .from(learningOutline)
        .where(eq(learningOutline.planId, input.planId))
        .orderBy(learningOutline.dayNumber);

      const genre = resolveSubtype(plans[0].learningType, plans[0].genre);
      return {
        outline,
        learningType: (plans[0].learningType || "abstract_logic") as string,
        genre,
        bookPlan: resolveBookPlan(genre, plans[0].bookPlan),
        goal: plans[0].goal,
      };
    }),

  // ---- 删除学习计划（级联删除所有关联数据） ----
  deletePlan: authedQuery
    .input(z.object({ planId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      // 验证计划属于当前用户
      const plans = await db
        .select()
        .from(learningPlans)
        .where(
          and(
            eq(learningPlans.id, input.planId),
            eq(learningPlans.userId, userId)
          )
        )
        .limit(1);

      if (plans.length === 0) {
        throw new Error("学习计划不存在或无权限删除");
      }

      const { planId } = input;
      await db.transaction(async (tx) => {
        await tx.delete(learningContents).where(eq(learningContents.planId, planId));
        await tx.delete(learningOutline).where(eq(learningOutline.planId, planId));
        await tx.delete(quizResults).where(eq(quizResults.planId, planId));
        await tx.delete(masteryScores).where(eq(masteryScores.planId, planId));
        await tx.delete(qaHistory).where(eq(qaHistory.planId, planId));
        await tx.delete(studySessions).where(eq(studySessions.planId, planId));
        await tx.delete(generationTasks).where(eq(generationTasks.planId, planId));

        const planAssessments = tx
          .select({ id: assessments.id })
          .from(assessments)
          .where(eq(assessments.planId, planId));
        await tx
          .delete(assessmentAnswers)
          .where(inArray(assessmentAnswers.assessmentId, planAssessments));
        await tx.delete(assessments).where(eq(assessments.planId, planId));

        await tx.delete(learningPlans).where(eq(learningPlans.id, planId));
      });

      await removePlanUploads(planId).catch((error) => {
        console.error(`[deletePlan] 配图清理失败 plan=${planId}:`, error);
      });

      return { success: true, deletedPlanId: input.planId };
    }),
});
