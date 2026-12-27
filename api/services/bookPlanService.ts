import { z } from "zod";
import { resolveBookPlan, type BookPlan, type PlanKind } from "@shared/bookPlan";
import { subtypeOrders } from "@shared/subtypes";
import { subtypePlanTypeKey } from "@shared/subtypes";
import { dayUnit, subtypeLearningType } from "@shared/subtypes";
import type { OutlineItem } from "@shared/outlineTypes";
import { distributeDays, type AllocatedPhase } from "@shared/outlinePhases";
import { chatCompletion } from "../lib/deepseek";
import { assemblePrompt, logAIGeneration } from "./promptService";

const MAX_PARTS = 15;

export const bookPlanSchema = z.object({
  order: z.string().max(30),
  question: z.string().max(300),
  threads: z.array(z.string().max(300)).max(5),
  parts: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        goal: z.string().max(500),
        days: z.number().int().min(1).max(365),
        must: z.array(z.string().max(200)).max(60),
      }),
    )
    .min(1)
    .max(MAX_PARTS),
});

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const texts = (value: unknown, max: number, count: number) =>
  (Array.isArray(value) ? value : []).map((v) => text(v, max)).filter(Boolean).slice(0, count);

/** 解析全书规划，并把各部天数调整到合计 totalDays；结构不可用时返回 null */
export function parseBookPlan(content: string, genre: PlanKind, totalDays: number): BookPlan | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(content.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, ""));
  } catch {
    return null;
  }
  const parts = (Array.isArray(raw?.parts) ? (raw.parts as Array<Record<string, unknown> | null>) : [])
    .map((part) => {
      const name = text(part?.n, 100);
      const goal = text(part?.g, 500);
      const must = texts(part?.must, 200, 60);
      return {
        name,
        goal,
        days: Math.max(1, Math.round(Number(part?.days)) || 1),
        must: must.length > 0 ? must : [goal || name],
      };
    })
    .filter((part) => part.name);
  if (parts.length === 0 || parts.length > Math.min(MAX_PARTS, totalDays)) return null;

  const days = distributeDays(totalDays, parts.map((part) => part.days));
  return resolveBookPlan(genre, {
    order: text(raw.order, 30),
    question: text(raw.q, 300),
    threads: texts(raw.threads, 300, 3),
    parts: parts.map((part, i) => ({ ...part, days: days[i] })),
  });
}

export interface ChapterBatch {
  from: number;
  to: number;
  /** 分部被拆到几批时，这一批要讲到的内容，避免两批写重 */
  must: string[];
}

/** 按分部切成若干批，短的分部并在一起，长的分部拆开并分摊「必须讲到」的内容 */
export function splitChapters(phases: AllocatedPhase[], size: number): ChapterBatch[] {
  const batches: ChapterBatch[] = [];
  for (const { dayCount, startDay, endDay, topicHints } of phases) {
    if (dayCount <= 0) continue;
    const last = batches.at(-1);
    if (last && last.must.length === 0 && endDay - last.from < size) {
      last.to = endDay;
      continue;
    }
    const pieces = Math.ceil(dayCount / size);
    let from = startDay;
    distributeDays(dayCount, Array<number>(pieces).fill(1)).forEach((days, i) => {
      const must =
        pieces > 1 ? topicHints.filter((_, k) => Math.floor((k * pieces) / topicHints.length) === i) : [];
      batches.push({ from, to: from + days - 1, must });
      from += days;
    });
  }
  return batches;
}

/** 列章节之前先定全书结构；失败时返回 null，大纲改用子类的固定分段 */
export async function planBook(
  goal: string,
  totalDays: number,
  genre: PlanKind,
  skillLevel: string,
  userId?: number,
): Promise<BookPlan | null> {
  const vars = { goal, totalDays, skillLevel };
  const course = dayUnit(genre) === "天";
  const assembled = await assemblePrompt(subtypeLearningType(genre), "outline", vars, {
    genre,
    planningBook: true,
  });
  if (!assembled) return null;

  for (let retryCount = 0; retryCount < 2; retryCount++) {
    const startedAt = Date.now();
    let content = "";
    let errorMessage = "";
    try {
      const response = await chatCompletion(
        {
          messages: [
            { role: "system", content: assembled.system },
            { role: "user", content: course
              ? `为「${goal}」定一门 ${totalDays} 天的课的结构，只返回 JSON。`
              : `为「${goal}」定一本 ${totalDays} 章的书的结构，只返回 JSON。`, },
          ],
          temperature: assembled.temperature,
          max_tokens: assembled.maxTokens,
          response_format: { type: "json_object" },
        },
        { signal: AbortSignal.timeout(90_000) },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      content = data.choices?.[0]?.message?.content ?? "";
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : "请求异常";
    }

    const plan = content ? parseBookPlan(content, genre, totalDays) : null;
    void logAIGeneration({
      userId, taskType: "outline", typeKey: subtypePlanTypeKey(genre),
      status: plan ? "success" : "failed",
      templateId: assembled.templateId, templateVersion: assembled.version,
      inputVars: vars, outputRaw: content.slice(0, 8000), parseSuccess: !!plan, retryCount,
      errorMessage: plan ? undefined : errorMessage || `结构无效（可选推进方式：${subtypeOrders(genre).map((o) => o.key).join("/")}）`,
      durationMs: Date.now() - startedAt,
    });
    if (plan) return plan;
  }
  return null;
}

/**
 * 分批生成的章节在接缝处互相看不到，这里重写接缝：前一章的悬念，以及后一章承接了什么。
 * days 是接缝后一侧的章号。失败时保留原样。
 */
export async function stitchChapters(
  goal: string,
  outline: OutlineItem[],
  days: number[],
  unit: "章" | "天" = "章",
): Promise<OutlineItem[]> {
  const byDay = new Map(outline.map((item) => [item.dayNumber, item]));
  const pairs = [...new Set(days)]
    .sort((a, b) => a - b)
    .flatMap((day) => {
      const [prev, next] = [byDay.get(day - 1), byDay.get(day)];
      return prev && next ? [{ day, prev, next }] : [];
    });
  if (pairs.length === 0) return outline;

  const describe = (item: OutlineItem, unit: string) =>
    `第 ${item.dayNumber} ${unit}「${item.title}」：${item.beat || item.goal}`;
  try {
    const response = await chatCompletion(
      {
        messages: [
          {
            role: "system",
            content:
              unit === "天"
                ? `你在校对「${goal}」这门课的大纲。下面每一对是前后相连的两天，请让它们接得上。只返回 JSON：
{"o":[{"d":后一天的序号,"h":"前一天结尾留下的具体问题或下一步，由后一天接着做，不超过 25 字","l":"后一天用到前一天做出的什么，不超过 25 字"}]}
只根据给出的内容写，不添加新的功能或知识点。`
                : `你在校对「${goal}」这本书的提纲。下面每一对是前后相连的两章，请让它们接得上。只返回 JSON：
{"o":[{"d":后一章的章号,"h":"前一章结尾留下的具体疑问，由后一章接着写，不超过 25 字","l":"后一章承接前一章的什么，不超过 25 字"}]}
只根据给出的内容写，不添加新的史实。`,
          },
          {
            role: "user",
            content: pairs
              .map((p) => `${describe(p.prev, unit)}\n${describe(p.next, unit)}`)
              .join("\n\n"),
          },
        ],
        temperature: 0.3,
        max_tokens: 200 + pairs.length * 150,
        response_format: { type: "json_object" },
      },
      { signal: AbortSignal.timeout(60_000) },
    );
    if (!response.ok) return outline;
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const { o } = JSON.parse(data.choices?.[0]?.message?.content ?? "") as { o?: unknown };
    const fixes = new Map(
      (Array.isArray(o) ? o : []).map((fix: Record<string, unknown>) => [Number(fix?.d), fix]),
    );
    for (const { day } of pairs) {
      const hook = text(fixes.get(day)?.h, 200);
      const link = text(fixes.get(day)?.l, 200);
      if (hook) byDay.set(day - 1, { ...byDay.get(day - 1)!, hook });
      if (link) byDay.set(day, { ...byDay.get(day)!, prerequisites: `第 ${day - 1} ${unit}：${link}` });
    }
    return outline.map((item) => byDay.get(item.dayNumber) ?? item);
  } catch {
    return outline;
  }
}
