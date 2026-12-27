import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { resolveSubtype } from "@shared/subtypes";
import { GENRE_KEYS } from "@shared/genres";
import { FIELD_KEYS } from "@shared/fields";
import { TRACK_KEYS } from "@shared/tracks";
import { resolveBookPlan } from "@shared/bookPlan";
import * as ai from "./services/aiService";
import { bookPlanSchema, planBook } from "./services/bookPlanService";

const learningTypeSchema = z.enum([
  "abstract_logic",
  "operation_logic",
  "language",
  "network_assoc",
  "model_apply",
  "perception",
  "practical",
]);

export const aiRouter = createRouter({
  detectLearningType: authedQuery
    .input(z.object({ goal: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => ai.detectLearningType(input.goal, ctx.user.id)),

  /** 子类计划在列大纲之前先定全书或课程结构；定不出来时返回 null，大纲改用固定分段 */
  planBook: authedQuery
    .input(
      z.object({
        goal: z.string().min(1),
        totalDays: z.number().int().min(1).max(365),
        genre: z.enum([...GENRE_KEYS, ...TRACK_KEYS, ...FIELD_KEYS]),
        skillLevel: z.string().default("l1"),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      planBook(input.goal, input.totalDays, input.genre, input.skillLevel, ctx.user.id),
    ),

  generateOutline: authedQuery
    .input(
      z.object({
        goal: z.string().min(1),
        totalDays: z.number().int().min(1).max(365),
        learningType: learningTypeSchema.default("abstract_logic"),
        genre: z.enum([...GENRE_KEYS, ...TRACK_KEYS, ...FIELD_KEYS]).nullish(),
        bookPlan: bookPlanSchema.nullish(),
        skillLevel: z.string().default("l1"),
        planId: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const genre = resolveSubtype(input.learningType, input.genre);
      return ai.generateOutline(
        input.goal,
        input.totalDays,
        input.learningType,
        input.skillLevel,
        ctx.user.id,
        input.planId,
        genre,
        resolveBookPlan(genre, input.bookPlan),
      );
    }),

  generateAssessmentQuestions: authedQuery
    .input(
      z.object({
        goal: z.string().min(1),
        learningType: learningTypeSchema.default("abstract_logic"),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      ai.generateAssessmentQuestions(input.goal, input.learningType, ctx.user.id),
    ),

  ask: authedQuery
    .input(
      z.object({
        question: z.string().min(1),
        context: z.string().default(""),
      }),
    )
    .mutation(async ({ input }) => ai.askAI(input.question, input.context)),
});
