import { createHash } from "crypto";
import { and, eq, sql } from "drizzle-orm";
import { learningContents, learningOutline, learningPlans } from "@db/schema";
import { resolveBookPlan, type BookPlan } from "@shared/bookPlan";
import { resolveSubtype } from "@shared/subtypes";
import type { PlanKind } from "@shared/bookPlan";
import type { LearningType } from "@shared/typeEngine";
import { stripIllustrationMarkers, hasIllustrationMarkers } from "@shared/illustrationMarkers";
import type { getDb } from "../queries/connection";
import { isWanxiangConfigured } from "../lib/wanxiang-image";
import {
  deleteIllustrationFiles,
  generateContentIllustrations,
  listIllustrationFiles,
  shouldSkipIllustrationGeneration,
} from "./contentImageService";

type Db = ReturnType<typeof getDb>;

const generating = new Set<string>();
const lessonKey = (userId: number, planId: number, dayNumber: number) =>
  `${userId}:${planId}:${dayNumber}`;

/** 占用「正在生成」标记；同一课已在生成时返回 null，否则返回释放函数 */
export function claimLessonGeneration(userId: number, planId: number, dayNumber: number) {
  const key = lessonKey(userId, planId, dayNumber);
  if (generating.has(key)) return null;
  generating.add(key);
  return () => generating.delete(key);
}

export function isLessonGenerating(userId: number, planId: number, dayNumber: number) {
  return generating.has(lessonKey(userId, planId, dayNumber));
}

export async function ownsPlan(db: Db, userId: number, planId: number): Promise<boolean> {
  const rows = await db
    .select({ id: learningPlans.id })
    .from(learningPlans)
    .where(and(eq(learningPlans.id, planId), eq(learningPlans.userId, userId)))
    .limit(1);
  return rows.length > 0;
}

/** 子类和全书结构；没有子类的计划两者都是 null */
export async function getPlanBook(
  db: Db,
  planId: number,
): Promise<{ genre: PlanKind | null; bookPlan: BookPlan | null }> {
  const [plan] = await db
    .select({ learningType: learningPlans.learningType, genre: learningPlans.genre, bookPlan: learningPlans.bookPlan })
    .from(learningPlans)
    .where(eq(learningPlans.id, planId))
    .limit(1);
  const genre = resolveSubtype(plan?.learningType, plan?.genre);
  return { genre, bookPlan: resolveBookPlan(genre, plan?.bookPlan) };
}

export async function getOutlineId(db: Db, planId: number, dayNumber: number): Promise<number | null> {
  const rows = await db
    .select({ id: learningOutline.id })
    .from(learningOutline)
    .where(and(eq(learningOutline.planId, planId), eq(learningOutline.dayNumber, dayNumber)))
    .limit(1);
  return rows[0]?.id ?? null;
}

/** 写入某天的课程，并在后台开始配图 */
export async function saveLesson(
  db: Db,
  lesson: {
    userId: number;
    planId: number;
    outlineId: number;
    dayNumber: number;
    markdownContent: string;
  },
): Promise<{ id: number; updated: boolean }> {
  const { userId, planId, outlineId, dayNumber, markdownContent } = lesson;
  const existing = await db
    .select({ id: learningContents.id })
    .from(learningContents)
    .where(and(eq(learningContents.planId, planId), eq(learningContents.dayNumber, dayNumber)))
    .limit(1);

  const values = {
    markdownContent,
    isGenerated: "completed" as const,
    generatedAt: new Date(),
    updatedAt: new Date(),
  };

  let id = existing[0]?.id;
  if (id) {
    await db.update(learningContents).set(values).where(eq(learningContents.id, id));
  } else {
    const result = await db
      .insert(learningContents)
      .values({ planId, outlineId, dayNumber, ...values });
    id = Number(result[0].insertId);
  }

  void runIllustrationJob(db, userId, planId, dayNumber).catch((err) => {
    console.error(
      `[content-image] 后台任务失败 plan=${planId} day=${dayNumber}:`,
      err instanceof Error ? err.message : err,
    );
  });

  return { id, updated: existing.length > 0 };
}

/** 仅当正文仍是 expected 时才替换。配图要跑几分钟，期间用户可能已经重新生成 */
export async function replaceMarkdownIfUnchanged(
  db: Db,
  contentId: number,
  expected: string,
  next: string,
): Promise<boolean> {
  const hash = createHash("sha256").update(expected).digest("hex");
  const [result] = await db
    .update(learningContents)
    .set({ markdownContent: next, updatedAt: new Date() })
    .where(
      and(
        eq(learningContents.id, contentId),
        sql`SHA2(${learningContents.markdownContent}, 256) = ${hash}`,
      ),
    );
  return result.affectedRows > 0;
}

async function runIllustrationJob(
  db: Db,
  userId: number,
  planId: number,
  dayNumber: number,
): Promise<void> {
  const label = `plan=${planId} day=${dayNumber}`;
  if (!isWanxiangConfigured()) {
    console.warn(
      "[content-image] DASHSCOPE_API_KEY 未配置，万相插画将跳过（Mermaid 图表仍可生成）",
    );
  }

  const [contentRows, planRows, outlineRows] = await Promise.all([
    db
      .select()
      .from(learningContents)
      .where(and(eq(learningContents.planId, planId), eq(learningContents.dayNumber, dayNumber)))
      .limit(1),
    db
      .select({ learningType: learningPlans.learningType })
      .from(learningPlans)
      .where(and(eq(learningPlans.id, planId), eq(learningPlans.userId, userId)))
      .limit(1),
    db
      .select({ title: learningOutline.title })
      .from(learningOutline)
      .where(and(eq(learningOutline.planId, planId), eq(learningOutline.dayNumber, dayNumber)))
      .limit(1),
  ]);

  const content = contentRows[0];
  const plan = planRows[0];
  const original = content?.markdownContent;
  if (!original?.trim() || !plan) return;

  if (await shouldSkipIllustrationGeneration(original, planId, dayNumber)) {
    if (hasIllustrationMarkers(original)) {
      await replaceMarkdownIfUnchanged(db, content.id, original, stripIllustrationMarkers(original));
    }
    console.info(`[content-image] 跳过配图：${label}（已有 3:2 配图）`);
    return;
  }

  const previousFiles = await listIllustrationFiles(planId, dayNumber);
  const learningType = (plan.learningType as LearningType) || "abstract_logic";
  console.info(`[content-image] 开始生成配图 ${label} type=${learningType}`);

  const { imageCount, markdownContent, files } = await generateContentIllustrations({
    planId,
    dayNumber,
    dayTitle: outlineRows[0]?.title || `第 ${dayNumber} 天`,
    learningType,
    markdownContent: original,
  });

  const saved = await replaceMarkdownIfUnchanged(db, content.id, original, markdownContent);
  if (!saved) {
    await deleteIllustrationFiles(files);
    console.info(`[content-image] 丢弃配图：${label} 的正文在配图期间已更新`);
    return;
  }

  await deleteIllustrationFiles(previousFiles);
  console.info(`[content-image] 配图完成 ${label} images=${imageCount}`);
}
