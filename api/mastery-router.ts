import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { masteryScores, quizResults, studySessions } from "@db/schema";
import { eq, and, count, desc, sql } from "drizzle-orm";
import { applyMasteryDelta } from "./services/masteryService";

/**
 * ============================================================================
 * Mastery Score Algorithm - 掌握度分析算法
 * ============================================================================
 *
 * 掌握度是一个 0-100 的综合评分，基于四个维度的加权计算：
 *
 * MasteryScore = min(100, round(
 *   StudyTimeScore   * 0.25 +   -- 学习时长 (25%)
 *   QAScore          * 0.20 +   -- 问答互动 (20%)
 *   QuizScore        * 0.40 +   -- 练习正确率 (40%) -- 最重要
 *   FrequencyScore   * 0.15     -- 学习频率 (15%)
 * ))
 *
 * ---------------------------------------------------------------------------
 * StudyTimeScore = min(100, studyMinutes / targetMinutes * 100)
 *   - 达到预估学习时长 = 100分
 *
 * QAScore = min(100, questionsAsked * 20 + correctAnswers * 10)
 *   - 每次提问 +20分，每次正确回答额外 +10分
 *
 * QuizScore = weightedCorrectRate * 100
 *   - 按题目计次：首次答题权重 1.0，第二次 0.7，第三次 0.5，之后 0.3
 *   - 加权正确率 = Σ(correct_i * weight_i) / Σ(weight_i)
 *   - 如果没有答题记录，QuizScore = 0
 *
 * FrequencyScore = min(100, consecutiveStudyDays * 14.3)
 *   - 7天连续学习 = 100分
 *   - 按计划统计 studySessions、qaHistory、quizResults 中有记录的日期
 * ============================================================================
 */

export const masteryRouter = createRouter({
  // ---- 更新学习时长并重新计算掌握度 ----
  recordStudy: authedQuery
    .input(
      z.object({
        planId: z.number(),
        dayNumber: z.number().int().positive().optional(),
        knowledgeName: z.string(),
        minutes: z.number().int().min(1),
        targetMinutes: z.number().default(30),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      if (input.dayNumber) {
        await db.insert(studySessions).values({
          userId,
          planId: input.planId,
          dayNumber: input.dayNumber,
          durationMinutes: input.minutes,
          contentAccessed: "true",
        });
      }

      const result = await applyMasteryDelta(db, { ...input, userId }, { studyMinutes: input.minutes });
      return { success: true, ...result };
    }),

  // ---- 记录问答互动并重新计算掌握度 ----
  recordQA: authedQuery
    .input(
      z.object({
        planId: z.number(),
        knowledgeName: z.string(),
        isCorrect: z.boolean().optional(),
        targetMinutes: z.number().default(30),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { masteryScore } = await applyMasteryDelta(
        getDb(),
        { ...input, userId: ctx.user.id },
        { questionsAsked: 1, correctAnswers: input.isCorrect ? 1 : 0 },
      );
      return { success: true, masteryScore };
    }),

  // ---- 提交答题结果并重新计算掌握度 ----
  submitQuiz: authedQuery
    .input(
      z.object({
        planId: z.number(),
        dayNumber: z.number(),
        knowledgeName: z.string(),
        question: z.string(),
        userAnswer: z.string(),
        correctAnswer: z.string(),
        isCorrect: z.boolean(),
        targetMinutes: z.number().default(30),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      // 次数按题目计：同一天的第二道题也是「首次作答」
      const [{ previous }] = await db
        .select({ previous: count() })
        .from(quizResults)
        .where(
          and(
            eq(quizResults.userId, userId),
            eq(quizResults.planId, input.planId),
            eq(quizResults.knowledgeName, input.knowledgeName),
            eq(quizResults.question, input.question)
          )
        );
      const attemptNumber = previous + 1;

      await db.insert(quizResults).values({
        userId,
        planId: input.planId,
        dayNumber: input.dayNumber,
        knowledgeName: input.knowledgeName,
        question: input.question,
        userAnswer: input.userAnswer,
        correctAnswer: input.correctAnswer,
        isCorrect: input.isCorrect ? "true" : "false",
        attemptNumber,
      });

      const { masteryScore } = await applyMasteryDelta(
        db,
        { ...input, userId },
        { correctAnswers: input.isCorrect ? 1 : 0 },
      );
      return { success: true, masteryScore, isCorrect: input.isCorrect, attemptNumber };
    }),

  // ---- 获取掌握度评分列表 ----
  getScores: authedQuery
    .input(z.object({ planId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      const scores = await db
        .select()
        .from(masteryScores)
        .where(
          and(
            eq(masteryScores.userId, userId),
            eq(masteryScores.planId, input.planId)
          )
        )
        .orderBy(desc(masteryScores.masteryScore));

      return scores;
    }),

  // ---- 获取总体掌握度统计 ----
  getStats: authedQuery
    .input(z.object({ planId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      const inPlan = (table: typeof masteryScores | typeof quizResults) =>
        and(eq(table.userId, userId), eq(table.planId, input.planId));

      const [[scores], [quiz]] = await Promise.all([
        db
          .select({
            avgScore: sql<number>`COALESCE(AVG(${masteryScores.masteryScore}), 0)`.mapWith(Number),
            totalTopics: count(),
            totalQuestions: sql<number>`COALESCE(SUM(${masteryScores.questionsAsked}), 0)`.mapWith(Number),
            totalStudyMinutes: sql<number>`COALESCE(SUM(${masteryScores.studyMinutes}), 0)`.mapWith(Number),
          })
          .from(masteryScores)
          .where(inPlan(masteryScores)),
        db
          .select({
            total: count(),
            correct: sql<number>`COALESCE(SUM(${quizResults.isCorrect} = 'true'), 0)`.mapWith(Number),
          })
          .from(quizResults)
          .where(inPlan(quizResults)),
      ]);

      return {
        ...scores,
        quizCorrect: quiz.correct,
        quizAccuracy: quiz.total > 0 ? Math.round((quiz.correct / quiz.total) * 100) : 0,
      };
    }),
});
