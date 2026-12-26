import { sql } from "drizzle-orm";
import { qaHistory, quizResults, studySessions } from "@db/schema";
import type { getDb } from "../queries/connection";

type Db = ReturnType<typeof getDb>;

/** 掌握度公式中连续 7 天即满分，不需要更早的数据 */
const MAX_STREAK_DAYS = 7;

/** daysAgo：有学习记录的日期距今天数（0 = 今天）。正在发生的这次学习算今天 */
export function countStreak(daysAgo: number[]): number {
  const active = new Set(daysAgo);
  let streak = 1;
  while (streak < MAX_STREAK_DAYS && active.has(streak)) streak++;
  return streak;
}

/** 该计划截至今天的连续学习天数（1-7） */
export async function getConsecutiveStudyDays(
  db: Db,
  userId: number,
  planId: number,
): Promise<number> {
  const daysAgo = (table: typeof studySessions | typeof qaHistory | typeof quizResults) =>
    sql`SELECT DATEDIFF(CURDATE(), DATE(${table.createdAt})) AS daysAgo FROM ${table}
        WHERE ${table.userId} = ${userId} AND ${table.planId} = ${planId}
          AND ${table.createdAt} >= CURDATE() - INTERVAL ${sql.raw(String(MAX_STREAK_DAYS))} DAY`;

  const [rows] = await db.execute(
    sql`${daysAgo(studySessions)} UNION ${daysAgo(qaHistory)} UNION ${daysAgo(quizResults)}`,
  );
  return countStreak((rows as unknown as Array<{ daysAgo: number }>).map((row) => Number(row.daysAgo)));
}
