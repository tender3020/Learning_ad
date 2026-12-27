import { and, asc, eq } from "drizzle-orm";
import {
  promptTemplates,
  promptTemplateItems,
  promptComponents,
  promptVersions,
  aiGenerationLogs,
  bookFrameworks,
  type PromptTemplate,
} from "@db/schema";
import { allocatePhases, formatBookParts, formatPhaseRoadmap, formatPhaseOutlineGuide, getPhaseForDay } from "@shared/outlinePhases";
import { formatBookSpine, formatOrderOptions, type BookPlan, type PlanKind } from "@shared/bookPlan";
import { dayUnit, subtypePlanTypeKey, subtypeTypeKey } from "@shared/subtypes";
import type { LearningType } from "@shared/typeEngine";
import { getDb } from "../queries/connection";

export type PromptPurpose = "detect" | "assessment" | "outline" | "content" | "qa";

export interface AssembleContext {
  dayNumber?: number;
  phaseOrder?: number;
  /** 网络关联型或操作逻辑型的子类；对应模板不存在时回退到该类型的通用模板 */
  genre?: PlanKind | null;
  /** 已确定的全书结构；大纲和正文按它分部 */
  bookPlan?: BookPlan | null;
  /** 取全书规划模板；不存在时返回 null，不回退到大纲模板 */
  planningBook?: boolean;
}

export interface AssembledPrompt {
  templateId: number;
  version: number;
  system: string;
  user: string;
  temperature: number;
  maxTokens: number;
  responseFormat: "json_object" | "text" | "stream";
}

export type PromptVars = Record<string, string | number | undefined>;

const LEVEL_HINTS: Record<string, string> = {
  l1: "零基础：每个新术语先解释再使用，例子从日常经验出发，步骤不跳",
  l2: "入门：只用一两句话带过最基础的内容，重点放在核心知识和常见错误",
  l3: "中级：不重复入门定义，重点讲条件、比较和不标准的情况",
  l4: "进阶：直接讨论难点、取舍和边界情况，用较复杂的例子",
  l5: "高级：默认熟悉通行做法，重点讲深层原理、争议和例外，练习有开放性",
};

type ComponentPart = {
  sortOrder: number;
  slot: "system" | "user";
  content: string;
  componentKey: string;
};

/** {{var}} 变量替换；未提供的变量保留原样，便于排查 */
function substitute(text: string, vars: PromptVars): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    const value = vars[key];
    return value === undefined ? match : String(value);
  });
}

function resolvePhaseContext(
  typeKey: string | undefined,
  vars: PromptVars,
  ctx: AssembleContext,
): { phaseOrder: number; phaseName: string; phaseGoal: string; phaseHints: string } {
  const dayNumber = ctx.dayNumber ?? Number(vars.dayNumber ?? 1);
  const totalDays = Number(vars.totalDays ?? 0);
  const phaseOrder = ctx.phaseOrder ?? Number(vars.phaseOrder ?? 0);

  if (typeKey && totalDays > 0) {
    const phases = allocatePhases(typeKey as LearningType, totalDays, {
      genre: ctx.genre,
      bookPlan: ctx.bookPlan,
    });
    const phase =
      phaseOrder > 0
        ? phases.find((p) => p.order === phaseOrder)
        : getPhaseForDay(phases, dayNumber);
    if (phase) {
      return {
        phaseOrder: phase.order,
        phaseName: String(vars.phaseName ?? phase.name),
        phaseGoal: phase.goal,
        phaseHints: phase.topicHints.join("、"),
      };
    }
  }

  return {
    phaseOrder: phaseOrder > 0 ? phaseOrder : 1,
    phaseName: String(vars.phaseName ?? "当前阶段"),
    phaseGoal: "围绕今日主题打牢理解",
    phaseHints: "",
  };
}

/** 运行时派生变量：levelHint / roadmap / phase 等由代码计算，不存数据库 */
function deriveVars(
  purpose: PromptPurpose,
  typeKey: string | undefined,
  vars: PromptVars,
  ctx: AssembleContext,
): PromptVars {
  const derived: PromptVars = { ...vars };
  const skillLevel = String(vars.skillLevel ?? "l1");
  derived.levelHint = LEVEL_HINTS[skillLevel] ?? LEVEL_HINTS.l3;

  if (purpose === "outline" && typeKey && vars.totalDays !== undefined) {
    const phases = allocatePhases(typeKey as LearningType, Number(vars.totalDays), {
      skillLevel,
      goal: String(vars.goal ?? ""),
      genre: ctx.genre,
      bookPlan: ctx.bookPlan,
    });
    derived.roadmap = ctx.genre ? formatBookParts(phases, dayUnit(ctx.genre)) : formatPhaseRoadmap(phases);
    if (ctx.genre) {
      derived.bookSpine = formatBookSpine(ctx.genre, ctx.bookPlan ?? null);
      derived.orderOptions = formatOrderOptions(ctx.genre);
    }
    derived.phaseOutlineGuide = formatPhaseOutlineGuide(phases);
  }

  if (purpose === "content") {
    const phase = resolvePhaseContext(typeKey, vars, ctx);
    derived.phaseOrder = phase.phaseOrder;
    derived.phaseName = phase.phaseName;
    derived.phaseGoal = phase.phaseGoal;
    derived.phaseHints = phase.phaseHints;
  }

  return derived;
}

/** 从 component_key 解析阶段序号，如 phase:content:model_apply:3 → 3 */
function parsePhaseFromKey(componentKey: string): number | null {
  const match = componentKey.match(/^phase:content:[^:]+:(\d+)$/);
  return match ? Number(match[1]) : null;
}

/** phase:content:* 片段仅在对应阶段生效；其余片段始终保留 */
function filterByPhase(parts: ComponentPart[], phaseOrder: number): ComponentPart[] {
  return parts.filter((part) => {
    const keyPhase = parsePhaseFromKey(part.componentKey);
    return keyPhase === null || keyPhase === phaseOrder;
  });
}

type RawBundle = {
  template: PromptTemplate;
  rows: Array<{
    sortOrder: number;
    slot: "system" | "user";
    overrideContent: string | null;
    content: string;
    componentKey: string;
  }>;
};

const CACHE_TTL_MS = 60_000;
const rawBundleCache = new Map<string, { bundle: RawBundle; expires: number }>();

/** 片段/模板改动后调用，清空缓存 */
export function invalidatePromptCache(typeKey?: string, purpose?: PromptPurpose): void {
  if (!typeKey && !purpose) {
    rawBundleCache.clear();
    return;
  }
  for (const key of rawBundleCache.keys()) {
    const [kType, kPurpose] = key.split("|");
    if (typeKey && kType !== typeKey) continue;
    if (purpose && kPurpose !== purpose) continue;
    rawBundleCache.delete(key);
  }
}

/** 每类最多带这么多本，避免 prompt 过长 */
const MAX_BOOKS_IN_PROMPT = 6;
const bookVarsCache = new Map<PlanKind, { vars: PromptVars; expires: number }>();

/** 该子类启用中的书籍框架：structure 给大纲用，craft 给正文用；不带书名，避免模型照搬 */
async function loadBookVars(genre: PlanKind): Promise<PromptVars> {
  const cached = bookVarsCache.get(genre);
  if (cached && cached.expires > Date.now()) return cached.vars;

  const books = await getDb()
    .select({ structure: bookFrameworks.structure, craft: bookFrameworks.craft })
    .from(bookFrameworks)
    .where(and(eq(bookFrameworks.genre, genre), eq(bookFrameworks.isActive, "true")))
    .orderBy(asc(bookFrameworks.sortOrder), asc(bookFrameworks.id))
    .limit(MAX_BOOKS_IN_PROMPT);
  const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n") || "（暂无）";
  const vars = {
    bookStructure: list(books.map((b) => b.structure)),
    bookCraft: list(books.map((b) => b.craft)),
  };
  bookVarsCache.set(genre, { vars, expires: Date.now() + CACHE_TTL_MS });
  return vars;
}

async function getRawBundle(typeKey: string | null, purpose: PromptPurpose): Promise<RawBundle | null> {
  const cacheKey = `${typeKey ?? "_"}|${purpose}`;
  const cached = rawBundleCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.bundle;

  const bundle = await loadRawBundle(typeKey, purpose);
  if (bundle) rawBundleCache.set(cacheKey, { bundle, expires: Date.now() + CACHE_TTL_MS });
  return bundle;
}

async function loadRawBundle(typeKey: string | null, purpose: PromptPurpose): Promise<RawBundle | null> {
  const db = getDb();

  const conditions = [eq(promptTemplates.purpose, purpose), eq(promptTemplates.isActive, "true")];
  if (typeKey) {
    conditions.push(eq(promptTemplates.typeKey, typeKey));
  }
  const templates = await db
    .select()
    .from(promptTemplates)
    .where(and(...conditions))
    .limit(1);
  const template = templates[0];
  if (!template) return null;

  const rows = await db
    .select({
      sortOrder: promptTemplateItems.sortOrder,
      slot: promptTemplateItems.slot,
      overrideContent: promptTemplateItems.overrideContent,
      content: promptComponents.content,
      componentKey: promptComponents.componentKey,
    })
    .from(promptTemplateItems)
    .innerJoin(promptComponents, eq(promptTemplateItems.componentId, promptComponents.id))
    .where(
      and(
        eq(promptTemplateItems.templateId, template.id),
        eq(promptTemplateItems.isActive, "true"),
        eq(promptComponents.isActive, "true"),
      ),
    )
    .orderBy(promptTemplateItems.slot, promptTemplateItems.sortOrder);

  return { template, rows };
}

function assemblePartsFromRows(
  rows: Array<{
    sortOrder: number;
    slot: "system" | "user";
    overrideContent: string | null;
    content: string;
    componentKey: string;
  }>,
  purpose: PromptPurpose,
  typeKey: string | undefined,
  vars: PromptVars,
  ctx: AssembleContext,
): { systemParts: string[]; userParts: string[] } {
  let parts: ComponentPart[] = rows.map((r) => ({
    sortOrder: r.sortOrder,
    slot: r.slot,
    content: r.overrideContent ?? r.content,
    componentKey: r.componentKey,
  }));

  if (purpose === "content") {
    const { phaseOrder } = resolvePhaseContext(typeKey, vars, ctx);
    parts = filterByPhase(parts, phaseOrder);
  }

  parts.sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    systemParts: parts.filter((r) => r.slot === "system").map((r) => r.content),
    userParts: parts.filter((r) => r.slot === "user").map((r) => r.content),
  };
}

/**
 * 组装完整 Prompt：按 type + purpose 查模板，拼接片段并替换变量。
 * 带 60s 内存缓存；返回 null 表示未配置，调用方应回退到代码内置 Prompt。
 */
export async function assemblePrompt(
  typeKey: string | null,
  purpose: PromptPurpose,
  vars: PromptVars = {},
  ctx: AssembleContext = {},
): Promise<AssembledPrompt | null> {
  const genreKey = ctx.genre && (ctx.planningBook ? subtypePlanTypeKey(ctx.genre) : subtypeTypeKey(ctx.genre));
  const genreBundle = genreKey ? await getRawBundle(genreKey, purpose) : null;
  const rawBundle = genreBundle ?? (ctx.planningBook ? null : await getRawBundle(typeKey, purpose));
  if (!rawBundle) return null;
  const bookVars = ctx.genre && genreBundle ? await loadBookVars(ctx.genre) : {};

  const { systemParts, userParts } = assemblePartsFromRows(
    rawBundle.rows,
    purpose,
    typeKey ?? undefined,
    vars,
    ctx,
  );
  const fullVars = { ...deriveVars(purpose, typeKey ?? undefined, vars, ctx), ...bookVars };

  return {
    templateId: rawBundle.template.id,
    version: rawBundle.template.currentVersion,
    system: systemParts.map((p) => substitute(p, fullVars)).join("\n\n"),
    user: userParts.map((p) => substitute(p, fullVars)).join("\n\n"),
    temperature: rawBundle.template.temperature,
    maxTokens: rawBundle.template.maxTokens,
    responseFormat: rawBundle.template.responseFormat,
  };
}

/** 发布新版本：把当前组装结果快照存入 prompt_versions */
export async function publishPromptVersion(
  templateId: number,
  changeNote: string,
  createdBy?: number,
): Promise<number> {
  const db = getDb();
  const templates = await db
    .select()
    .from(promptTemplates)
    .where(eq(promptTemplates.id, templateId))
    .limit(1);
  const template = templates[0];
  if (!template) throw new Error(`模板不存在: ${templateId}`);

  const bundle = await loadRawBundle(template.typeKey, template.purpose);
  if (!bundle) throw new Error(`模板组装失败: ${templateId}`);

  const { systemParts, userParts } = assemblePartsFromRows(
    bundle.rows,
    template.purpose,
    template.typeKey ?? undefined,
    {},
    {},
  );

  const nextVersion = template.currentVersion + 1;
  await db.insert(promptVersions).values({
    templateId,
    version: nextVersion,
    assembledSystem: systemParts.join("\n\n"),
    assembledUser: userParts.join("\n\n"),
    temperature: template.temperature,
    maxTokens: template.maxTokens,
    changeNote,
    createdBy,
  });
  await db
    .update(promptTemplates)
    .set({ currentVersion: nextVersion })
    .where(eq(promptTemplates.id, templateId));

  invalidatePromptCache(template.typeKey ?? undefined, template.purpose);
  return nextVersion;
}

export interface GenerationLogEntry {
  userId?: number;
  planId?: number;
  taskType: PromptPurpose;
  typeKey?: string;
  templateId?: number;
  templateVersion?: number;
  inputVars?: PromptVars;
  outputRaw?: string;
  outputParsed?: unknown;
  parseSuccess?: boolean;
  retryCount?: number;
  status: "success" | "failed";
  errorMessage?: string;
  promptTokens?: number;
  completionTokens?: number;
  durationMs?: number;
}

/** 写 AI 调用日志；日志失败不影响主流程 */
export async function logAIGeneration(entry: GenerationLogEntry): Promise<void> {
  try {
    const db = getDb();
    await db.insert(aiGenerationLogs).values({
      userId: entry.userId,
      planId: entry.planId,
      taskType: entry.taskType,
      typeKey: entry.typeKey,
      templateId: entry.templateId,
      templateVersion: entry.templateVersion,
      inputVars: entry.inputVars as Record<string, unknown>,
      outputRaw: entry.outputRaw,
      outputParsed: entry.outputParsed as Record<string, unknown>,
      parseSuccess: entry.parseSuccess === undefined ? undefined : entry.parseSuccess ? "true" : "false",
      retryCount: entry.retryCount ?? 0,
      status: entry.status,
      errorMessage: entry.errorMessage,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      durationMs: entry.durationMs,
    });
  } catch (error) {
    console.warn("[logAIGeneration] 日志写入失败（已忽略）:", error);
  }
}
