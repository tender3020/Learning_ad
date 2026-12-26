import { and, desc, eq, lt } from "drizzle-orm";
import { learningContents, learningOutline, quizResults } from "@db/schema";
import { splitMarkdownByH2 } from "@shared/markdownSections";
import type { getDb } from "../queries/connection";

type Db = ReturnType<typeof getDb>;

const MAX_LESSONS = 15;
const MAX_MISTAKES = 5;
const MAX_QUESTION_CHARS = 80;
const MAX_SUMMARY_CHARS = 600;
/** 只看最近的作答，足够找出最近的错题 */
const RECENT_ANSWERS = 100;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** 取出课程里的「今日小结」，去掉配图与隐藏注释 */
export function extractLessonSummary(markdown: string): string {
  const section = splitMarkdownByH2(markdown).find((s) => s.title?.includes("今日小结"));
  if (!section) return "";
  const text = section.body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return clip(text, MAX_SUMMARY_CHARS);
}

/** 从新到旧的作答里，挑出最近一次仍答错的题 */
export function pickOpenMistakes(
  answers: Array<{ dayNumber: number; question: string; isCorrect: "true" | "false" }>,
): Array<{ dayNumber: number; question: string }> {
  const seen = new Set<string>();
  const mistakes: Array<{ dayNumber: number; question: string }> = [];
  for (const { dayNumber, question, isCorrect } of answers) {
    const key = `${dayNumber}:${question}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (isCorrect === "false") mistakes.push({ dayNumber, question });
  }
  return mistakes.slice(0, MAX_MISTAKES);
}

export function formatLearnerContext(input: {
  lessons: Array<{ dayNumber: number; title: string }>;
  mistakes: Array<{ dayNumber: number; question: string }>;
  yesterdaySummary: string;
}): string {
  const blocks: string[] = [];
  if (input.lessons.length > 0) {
    const titles = input.lessons.map((l) => `第 ${l.dayNumber} 天 ${l.title}`).join("；");
    blocks.push(`【已学内容】${titles}`);
  }
  if (input.yesterdaySummary) {
    blocks.push(`【昨日小结】\n${input.yesterdaySummary}`);
  }
  if (input.mistakes.length > 0) {
    const questions = input.mistakes.map(
      (m) => `- 第 ${m.dayNumber} 天：${clip(m.question.replace(/\s+/g, " ").trim(), MAX_QUESTION_CHARS)}`,
    );
    blocks.push(`【最近答错的题】\n${questions.join("\n")}`);
  }
  return blocks.join("\n\n");
}

/** 已学内容、昨日小结和错题，拼到正文生成的 user prompt 末尾；没有记录时返回空串 */
export async function buildLearnerContext(
  db: Db,
  userId: number,
  planId: number,
  dayNumber: number,
): Promise<string> {
  if (dayNumber <= 1) return "";

  const [lessons, yesterday, answers] = await Promise.all([
    db
      .select({ dayNumber: learningContents.dayNumber, title: learningOutline.title })
      .from(learningContents)
      .innerJoin(
        learningOutline,
        and(
          eq(learningOutline.planId, learningContents.planId),
          eq(learningOutline.dayNumber, learningContents.dayNumber),
        ),
      )
      .where(
        and(
          eq(learningContents.planId, planId),
          eq(learningContents.isGenerated, "completed"),
          lt(learningContents.dayNumber, dayNumber),
        ),
      )
      .orderBy(desc(learningContents.dayNumber))
      .limit(MAX_LESSONS),
    db
      .select({ markdown: learningContents.markdownContent })
      .from(learningContents)
      .where(and(eq(learningContents.planId, planId), eq(learningContents.dayNumber, dayNumber - 1)))
      .limit(1),
    db
      .select({
        dayNumber: quizResults.dayNumber,
        question: quizResults.question,
        isCorrect: quizResults.isCorrect,
      })
      .from(quizResults)
      .where(
        and(
          eq(quizResults.userId, userId),
          eq(quizResults.planId, planId),
          lt(quizResults.dayNumber, dayNumber),
        ),
      )
      .orderBy(desc(quizResults.id))
      .limit(RECENT_ANSWERS),
  ]);

  return formatLearnerContext({
    lessons: lessons.reverse(),
    mistakes: pickOpenMistakes(answers),
    yesterdaySummary: extractLessonSummary(yesterday[0]?.markdown ?? ""),
  });
}
