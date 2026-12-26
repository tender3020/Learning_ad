import { eq, and, desc } from "drizzle-orm";
import {
  qaHistory,
  learningPlans,
  learningOutline,
  learningContents,
} from "@db/schema";
import { getDb } from "../queries/connection";
import type { ChatMessage, DayQAContext } from "./aiService";

export const MAX_QA_HISTORY_TURNS = 20;

export class QAContextError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface PreparedQARequest {
  dayContext: DayQAContext;
  history: ChatMessage[];
  contextSnapshot: string;
  targetMinutes: number;
}

type Db = ReturnType<typeof getDb>;

export async function prepareQARequest(
  db: Db,
  userId: number,
  planId: number,
  dayNumber: number,
): Promise<PreparedQARequest> {
  const [planRows, outlineRows, contentRows, priorRows] = await Promise.all([
    db
      .select({
        goal: learningPlans.goal,
        learningType: learningPlans.learningType,
      })
      .from(learningPlans)
      .where(
        and(
          eq(learningPlans.id, planId),
          eq(learningPlans.userId, userId),
        ),
      )
      .limit(1),
    db
      .select({
        title: learningOutline.title,
        goal: learningOutline.goal,
        estimatedMinutes: learningOutline.estimatedMinutes,
      })
      .from(learningOutline)
      .where(
        and(
          eq(learningOutline.planId, planId),
          eq(learningOutline.dayNumber, dayNumber),
        ),
      )
      .limit(1),
    db
      .select({ markdownContent: learningContents.markdownContent })
      .from(learningContents)
      .where(
        and(
          eq(learningContents.planId, planId),
          eq(learningContents.dayNumber, dayNumber),
        ),
      )
      .limit(1),
    db
      .select({
        question: qaHistory.question,
        answer: qaHistory.answer,
      })
      .from(qaHistory)
      .where(
        and(
          eq(qaHistory.planId, planId),
          eq(qaHistory.userId, userId),
          eq(qaHistory.dayNumber, dayNumber),
        ),
      )
      .orderBy(desc(qaHistory.createdAt), desc(qaHistory.id))
      .limit(MAX_QA_HISTORY_TURNS),
  ]);

  const plan = planRows[0];
  if (!plan) {
    throw new QAContextError(404, "学习计划不存在");
  }

  const outline = outlineRows[0];
  const markdownContent = contentRows[0]?.markdownContent?.trim();
  if (!markdownContent) {
    throw new QAContextError(412, "请先生成今日学习内容后再提问");
  }

  const history: ChatMessage[] = [];
  for (const row of priorRows.reverse()) {
    if (row.answer) {
      history.push({ role: "user", content: row.question });
      history.push({ role: "assistant", content: row.answer });
    }
  }

  const dayTitle = outline?.title || `第 ${dayNumber} 天`;

  return {
    dayContext: {
      planGoal: plan.goal,
      dayNumber,
      dayTitle,
      dayGoal: outline?.goal || "",
      learningType: plan.learningType,
      markdownContent,
    },
    history,
    contextSnapshot: `第${dayNumber}天 · ${dayTitle} | ${plan.goal}`,
    targetMinutes: outline?.estimatedMinutes ?? 30,
  };
}

export async function saveQARecord(
  db: Db,
  userId: number,
  planId: number,
  dayNumber: number,
  question: string,
  answer: string,
  contextSnapshot: string,
): Promise<number> {
  const result = await db.insert(qaHistory).values({
    userId,
    planId,
    dayNumber,
    question,
    answer,
    context: contextSnapshot,
    isAiGenerated: "true",
  });

  return Number(result[0].insertId);
}
