import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { learningContents } from "@db/schema";
import { eq, and } from "drizzle-orm";
import { isLessonGenerating, saveLesson } from "./services/contentService";

export const contentRouter = createRouter({
  // 获取某天的学习内容
  getContent: authedQuery
    .input(
      z.object({
        planId: z.number(),
        dayNumber: z.number(),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();

      const contents = await db
        .select()
        .from(learningContents)
        .where(
          and(
            eq(learningContents.planId, input.planId),
            eq(learningContents.dayNumber, input.dayNumber)
          )
        )
        .limit(1);

      if (contents.length === 0) {
        return null;
      }

      return contents[0];
    }),

  // 保存学习内容
  saveContent: authedQuery
    .input(
      z.object({
        planId: z.number(),
        outlineId: z.number(),
        dayNumber: z.number(),
        markdownContent: z.string(),
      })
    )
    .mutation(({ ctx, input }) => saveLesson(getDb(), { userId: ctx.user.id, ...input })),

  // 该课是否正在服务端生成（刷新页面后用来恢复等待状态）
  isGenerating: authedQuery
    .input(z.object({ planId: z.number(), dayNumber: z.number() }))
    .query(({ ctx, input }) => isLessonGenerating(ctx.user.id, input.planId, input.dayNumber)),

  // 更新内容生成状态
  updateStatus: authedQuery
    .input(
      z.object({
        planId: z.number(),
        dayNumber: z.number(),
        status: z.enum(["pending", "generating", "completed", "failed"]),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      await db
        .update(learningContents)
        .set({
          isGenerated: input.status,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(learningContents.planId, input.planId),
            eq(learningContents.dayNumber, input.dayNumber)
          )
        );

      return { success: true };
    }),

  // 获取计划的所有内容生成状态
  getContentStatuses: authedQuery
    .input(z.object({ planId: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();

      const contents = await db
        .select({
          dayNumber: learningContents.dayNumber,
          isGenerated: learningContents.isGenerated,
          generatedAt: learningContents.generatedAt,
        })
        .from(learningContents)
        .where(eq(learningContents.planId, input.planId));

      return contents;
    }),
});
