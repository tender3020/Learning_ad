import { masteryScores, quizResults } from "@db/schema";
import { eq, and, sql } from "drizzle-orm";
import type { getDb } from "../queries/connection";
import { getConsecutiveStudyDays } from "./studyStreak";

type Db = ReturnType<typeof getDb>;

/** 计算 Quiz 加权分数 (0-100) */
export async function computeQuizScore(
  db: Db,
  userId: number,
  planId: number,
  knowledgeName: string,
): Promise<number> {
  const results = await db
    .select()
    .from(quizResults)
    .where(
      and(
        eq(quizResults.userId, userId),
        eq(quizResults.planId, planId),
        eq(quizResults.knowledgeName, knowledgeName),
      ),
    )
    .orderBy(quizResults.createdAt);

  if (results.length === 0) return 0;

  const getWeight = (attempt: number): number => {
    if (attempt === 1) return 1.0;
    if (attempt === 2) return 0.7;
    if (attempt === 3) return 0.5;
    return 0.3;
  };

  let weightedCorrectSum = 0;
  let weightedTotalSum = 0;

  results.forEach((r) => {
    const weight = getWeight(r.attemptNumber);
    weightedTotalSum += weight;
    if (r.isCorrect === "true") {
      weightedCorrectSum += weight;
    }
  });

  if (weightedTotalSum === 0) return 0;
  return Math.round((weightedCorrectSum / weightedTotalSum) * 100);
}

/** 计算完整的掌握度分数 */
export function computeMasteryScore(params: {
  studyMinutes: number;
  targetMinutes: number;
  questionsAsked: number;
  correctAnswers: number;
  quizScore: number;
  consecutiveDays: number;
}): number {
  const {
    studyMinutes,
    targetMinutes,
    questionsAsked,
    correctAnswers,
    quizScore,
    consecutiveDays,
  } = params;

  const studyTimeScore = Math.min(
    100,
    Math.round((studyMinutes / Math.max(targetMinutes, 1)) * 100),
  );
  const qaScore = Math.min(100, questionsAsked * 20 + correctAnswers * 10);
  const frequencyScore = Math.min(100, Math.round(consecutiveDays * 14.3));

  const rawScore =
    studyTimeScore * 0.25 +
    qaScore * 0.2 +
    quizScore * 0.4 +
    frequencyScore * 0.15;

  return Math.min(100, Math.round(rawScore));
}

type MasteryTarget = {
  userId: number;
  planId: number;
  knowledgeName: string;
  targetMinutes?: number;
};

type MasteryDelta = {
  studyMinutes?: number;
  questionsAsked?: number;
  correctAnswers?: number;
};

/** 累加学习数据并重新计算掌握度，记录不存在时自动创建 */
export async function applyMasteryDelta(db: Db, target: MasteryTarget, delta: MasteryDelta) {
  const { userId, planId, knowledgeName, targetMinutes = 30 } = target;
  const { studyMinutes = 0, questionsAsked = 0, correctAnswers = 0 } = delta;

  const increments = {
    studyMinutes: sql`${masteryScores.studyMinutes} + ${studyMinutes}`,
    questionsAsked: sql`${masteryScores.questionsAsked} + ${questionsAsked}`,
    correctAnswers: sql`${masteryScores.correctAnswers} + ${correctAnswers}`,
  };
  const existing = await db
    .select({ id: masteryScores.id })
    .from(masteryScores)
    .where(
      and(
        eq(masteryScores.userId, userId),
        eq(masteryScores.planId, planId),
        eq(masteryScores.knowledgeName, knowledgeName),
      ),
    )
    .limit(1);

  let id = existing[0]?.id;
  if (id) {
    await db.update(masteryScores).set(increments).where(eq(masteryScores.id, id));
  } else {
    // 并发请求可能抢先插入；LAST_INSERT_ID(id) 让 insertId 返回已有行
    const [result] = await db
      .insert(masteryScores)
      .values({ userId, planId, knowledgeName, studyMinutes, questionsAsked, correctAnswers })
      .onDuplicateKeyUpdate({ set: { id: sql`LAST_INSERT_ID(${masteryScores.id})`, ...increments } });
    id = result.insertId;
  }

  const [[record], quizScore, consecutiveDays] = await Promise.all([
    db.select().from(masteryScores).where(eq(masteryScores.id, id)).limit(1),
    computeQuizScore(db, userId, planId, knowledgeName),
    getConsecutiveStudyDays(db, userId, planId),
  ]);

  const masteryScore = computeMasteryScore({
    studyMinutes: record.studyMinutes,
    targetMinutes,
    questionsAsked: record.questionsAsked,
    correctAnswers: record.correctAnswers,
    quizScore,
    consecutiveDays,
  });
  await db.update(masteryScores).set({ masteryScore }).where(eq(masteryScores.id, id));

  return { masteryScore, studyMinutes: record.studyMinutes };
}
