import {
  type LearningType,
  type TypeDetection,
  parseTypeDetection,
  getOutlineTokensPerDay,
} from "@shared/typeEngine";
import { findOutOfOrderDays, formatBookSpine, getBookOrder, type BookPlan, type PlanKind } from "@shared/bookPlan";
import { dayUnit, planVoice, subtypeDefinition, subtypeTypeKey } from "@shared/subtypes";
import { allocatePhases, type AllocatedPhase } from "@shared/outlinePhases";
import { validateOutline } from "@shared/outlineValidation";
import type { OutlineItem } from "@shared/outlineTypes";
import { chatCompletion, STREAM_TIMEOUT_MS } from "../lib/deepseek";
import { splitChapters, stitchChapters, type ChapterBatch } from "./bookPlanService";
import { parseOutlineJson } from "./outlineParser";
import { assemblePrompt, logAIGeneration } from "./promptService";

export type { OutlineItem } from "@shared/outlineTypes";

export type AssessmentQuestion = {
  questionIndex: number;
  question: string;
  optionsA: string;
  optionsB: string;
  optionsC: string;
  optionsD: string;
  correctAnswer: string;
  explanation: string;
  difficulty: "basic" | "intermediate" | "advanced" | "expert";
};

const DETECT_FAILED: TypeDetection = {
  type: "abstract_logic",
  confidence: "low",
  alternative: null,
  genre: null,
  reason: "自动识别没有成功",
};

export async function detectLearningType(goal: string, userId?: number): Promise<TypeDetection> {
  const startedAt = Date.now();
  const assembled = await assemblePrompt(null, "detect", { goal });
  if (!assembled) {
    throw new Error("类型判定 Prompt 未配置：请在 prompt_templates 中配置 purpose=detect 的模板");
  }

  const log = (fields: { status: "success" | "failed"; typeKey?: string; outputRaw?: string; errorMessage?: string }) =>
    void logAIGeneration({
      userId, taskType: "detect", ...fields,
      templateId: assembled.templateId, templateVersion: assembled.version,
      inputVars: { goal }, durationMs: Date.now() - startedAt,
    });

  let content: string;
  try {
    const response = await chatCompletion(
      {
        messages: [
          { role: "system", content: assembled.system },
          { role: "user", content: assembled.user || `学习目标：${goal}\n按规定格式只输出一行。` },
        ],
        temperature: assembled.temperature,
        max_tokens: assembled.maxTokens,
      },
      { signal: abortAfter(30_000) },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    content = data.choices?.[0]?.message?.content || "";
  } catch (error) {
    log({ status: "failed", errorMessage: error instanceof Error ? error.message : "请求异常" });
    return DETECT_FAILED;
  }

  const detection = parseTypeDetection(content);
  if (!detection) {
    log({ status: "failed", outputRaw: content, errorMessage: "无法识别类型" });
    return DETECT_FAILED;
  }
  log({ status: "success", typeKey: detection.type, outputRaw: content });
  return detection;
}

/** 每个补全请求的天数，要保证输出远小于 max_tokens */
const REPAIR_BATCH_DAYS = 25;
/** 有全书结构时，章节按分部分批同时生成，每批最多这么多章 */
const CHAPTER_BATCH = 15;
/** 允许用阶段默认主题填充的比例，超过则报错，不能把模板当成功结果 */
const MAX_PLACEHOLDER_RATIO = 0.1;

function countMissingDays(outline: OutlineItem[], totalDays: number): number {
  const days = new Set(outline.map((item) => item.dayNumber));
  return Array.from({ length: totalDays }, (_, i) => i + 1).filter((day) => !days.has(day)).length;
}

export async function generateOutline(
  goal: string,
  totalDays: number,
  learningType: LearningType = "abstract_logic",
  skillLevel: string = "l1",
  userId?: number,
  planId?: number,
  genre: PlanKind | null = null,
  bookPlan: BookPlan | null = null,
): Promise<OutlineItem[]> {
  const phases = allocatePhases(learningType, totalDays, { skillLevel, goal, genre, bookPlan });
  const book: BookContext | null = genre && { genre, bookPlan };
  // 分部已经定好，各批可以同时写；接缝最后统一校对
  const batches = bookPlan ? splitChapters(phases, CHAPTER_BATCH) : [{ from: 1, to: totalDays, must: [] }];
  const generated = await Promise.all(
    batches.map((batch) =>
      generateOutlineOnce(goal, learningType, skillLevel, totalDays, phases, userId, planId, book, batch),
    ),
  );
  let outline = generated.flat();
  const seams = batches.slice(1).map((batch) => batch.from);

  // 长计划的输出会撞上 max_tokens，缺的天分批补齐；第二轮只补上一轮仍缺的
  for (let round = 0; round < 2 && countMissingDays(outline, totalDays) > 0; round++) {
    outline = await repairMissingOutlineDays(goal, learningType, skillLevel, phases, outline, totalDays, book);
  }

  const missing = countMissingDays(outline, totalDays);
  if (missing > totalDays * MAX_PLACEHOLDER_RATIO) {
    throw new Error(`大纲生成不完整（${totalDays} 天中缺 ${missing} 天），请重试`);
  }
  if (missing > 0) {
    console.warn(`[generateOutline] ${missing}/${totalDays} 天使用阶段默认主题`);
  }

  if (book?.bookPlan && getBookOrder(book.genre, book.bookPlan.order)?.timed) {
    const fixed = await fixChapterOrder(goal, learningType, skillLevel, phases, outline, totalDays, book);
    outline = fixed.outline;
    seams.push(...fixed.days.flatMap((day) => [day, day + 1]));
  }
  outline = await stitchChapters(goal, outline, seams, dayUnit(genre));

  outline = mergePhaseOutlines(phases, outline, totalDays);

  const validation = validateOutline(outline, totalDays);
  if (!validation.valid) {
    console.warn("[generateOutline] 校验告警:", validation.errors.join("; "));
  }

  return outline.slice(0, totalDays);
}

type BookContext = { genre: PlanKind; bookPlan: BookPlan | null };

/** 年份倒退的章重写一次；重写后没有更好就保留原样 */
async function fixChapterOrder(
  goal: string,
  learningType: LearningType,
  skillLevel: string,
  phases: AllocatedPhase[],
  outline: OutlineItem[],
  totalDays: number,
  book: BookContext,
): Promise<{ outline: OutlineItem[]; days: number[] }> {
  const wrong = findOutOfOrderDays(outline);
  if (wrong.length === 0) return { outline, days: [] };

  const kept = outline.filter((item) => !wrong.includes(item.dayNumber));
  const rewritten = await requestOutlineDays(goal, learningType, skillLevel, phases, kept, wrong, totalDays, book);
  const byDay = new Map([...outline, ...rewritten].map((item) => [item.dayNumber, item]));
  const candidate = [...byDay.values()].sort((a, b) => a.dayNumber - b.dayNumber);
  if (findOutOfOrderDays(candidate).length >= wrong.length) {
    console.warn(`[generateOutline] 第 ${wrong.join("、")} 章年份倒退，重写未改善`);
    return { outline, days: [] };
  }
  return { outline: candidate, days: rewritten.map((item) => item.dayNumber) };
}

async function generateOutlineOnce(
  goal: string,
  learningType: LearningType,
  skillLevel: string,
  totalDays: number,
  phases: AllocatedPhase[],
  userId: number | undefined,
  planId: number | undefined,
  book: BookContext | null,
  range: ChapterBatch,
): Promise<OutlineItem[]> {
  const startedAt = Date.now();
  const genre = book?.genre ?? null;
  const dayCount = range.to - range.from + 1;
  const typeKey = genre ? subtypeTypeKey(genre) : learningType;
  const assembled = await assemblePrompt(learningType, "outline", { goal, totalDays, skillLevel }, {
    genre,
    bookPlan: book?.bookPlan,
  });
  if (!assembled) {
    throw new Error(`大纲 Prompt 未配置：请在 prompt_templates 中配置 outline:${learningType} 模板`);
  }

  let response: Response;
  try {
    response = await chatCompletion(
      {
        messages: [
          {
            role: "system",
            content: assembled.system,
          },
          {
            role: "user",
            content:
              assembled.user ||
              (genre ? outlineRequest(goal, totalDays, range, dayCount, dayUnit(genre)) : "") ||
              `为「${goal}」生成 ${totalDays} 天紧凑大纲。

请先通读 system 中的「分阶段大纲规划」，按每个阶段综合评估并分配该阶段内每天的主题，再一次输出全部 ${totalDays} 天 JSON。
第 d 天的 title/obj 必须属于 d 所在阶段；阶段内递进、阶段间衔接。第 N 天承接第 N-1 天。`,
          },
        ],
        temperature: assembled.temperature,
        max_tokens: Math.min(assembled.maxTokens, 400 + dayCount * getOutlineTokensPerDay(learningType, genre)),
        response_format: { type: "json_object" },
      },
      { signal: abortAfter(genre ? 180_000 : 120_000) },
    );
  } catch {
    void logAIGeneration({
      userId, planId, taskType: "outline", typeKey, status: "failed",
      templateId: assembled?.templateId, templateVersion: assembled?.version,
      inputVars: { goal, totalDays, skillLevel }, errorMessage: "请求异常/超时", durationMs: Date.now() - startedAt,
    });
    return [];
  }

  if (!response.ok) {
    void logAIGeneration({
      userId, planId, taskType: "outline", typeKey, status: "failed",
      templateId: assembled?.templateId, templateVersion: assembled?.version,
      inputVars: { goal, totalDays, skillLevel }, errorMessage: `HTTP ${response.status}`, durationMs: Date.now() - startedAt,
    });
    return [];
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const rawContent = data.choices?.[0]?.message?.content || "";
  const parsed = parseOutlineJson(rawContent, dayUnit(genre));
  const result = parsed
    .filter((item) => item.dayNumber >= range.from && item.dayNumber <= range.to)
    .map((item) => {
      const phase = phases.find((p) => item.dayNumber >= p.startDay && item.dayNumber <= p.endDay);
      return phase ? normalizeOutlineItem(item, phase) : item;
    });

  void logAIGeneration({
    userId, planId, taskType: "outline", typeKey,
    status: result.length > 0 ? "success" : "failed",
    templateId: assembled?.templateId, templateVersion: assembled?.version,
    inputVars: { goal, totalDays, skillLevel },
    outputRaw: rawContent.slice(0, 8000),
    outputParsed: { days: result.length },
    parseSuccess: parsed.length > 0,
    promptTokens: data.usage?.prompt_tokens,
    completionTokens: data.usage?.completion_tokens,
    durationMs: Date.now() - startedAt,
  });

  return result;
}

/** 子类大纲的 user 消息；分批时告诉模型这一批在整体中的位置 */
function outlineRequest(goal: string, totalDays: number, range: ChapterBatch, dayCount: number, unit: "章" | "天"): string {
  const [whole, step] = unit === "天" ? ["课程", "接着前面的成果往下做"] : ["全书", "假定前面各章该讲的内容已经讲过"];
  if (dayCount === totalDays) return `为「${goal}」列出 ${totalDays} ${unit}的提纲，一次输出全部 ${totalDays} ${unit} JSON。`;
  const own = range.must.length > 0 ? `这几${unit}在它所属的部分里负责讲：${range.must.join("、")}；这一部分的其余内容由别人写。` : "";
  return `为「${goal}」列出第 ${range.from}-${range.to} ${unit}的提纲（${whole} ${totalDays} ${unit}），只输出这 ${dayCount} ${unit}的 JSON。其余由别人按同一结构同时写：不要写到这个范围之外的内容，第 ${range.from} ${unit}${step}。${own}`;
}

function abortAfter(ms: number): AbortSignal | undefined {
  try {
    return AbortSignal.timeout(ms);
  } catch {
    return undefined;
  }
}

async function repairMissingOutlineDays(
  goal: string,
  learningType: LearningType,
  skillLevel: string,
  phases: AllocatedPhase[],
  existing: OutlineItem[],
  totalDays: number,
  book: BookContext | null,
): Promise<OutlineItem[]> {
  const have = new Set(existing.map((item) => item.dayNumber));
  const missing: number[] = [];
  for (let day = 1; day <= totalDays; day++) {
    if (!have.has(day)) missing.push(day);
  }
  if (missing.length === 0) return existing;

  const batches: number[][] = [];
  for (let i = 0; i < missing.length; i += REPAIR_BATCH_DAYS) {
    batches.push(missing.slice(i, i + REPAIR_BATCH_DAYS));
  }
  // 成书体的后一批要接着前一批写，不能并行
  if (book) {
    let outline = existing;
    for (const days of batches) {
      const added = await requestOutlineDays(goal, learningType, skillLevel, phases, outline, days, totalDays, book);
      outline = [...outline, ...added];
    }
    return outline;
  }
  const results = await Promise.all(
    batches.map((days) => requestOutlineDays(goal, learningType, skillLevel, phases, existing, days, totalDays, null)),
  );
  return [...existing, ...results.flat()];
}

async function requestOutlineDays(
  goal: string,
  learningType: LearningType,
  skillLevel: string,
  phases: AllocatedPhase[],
  existing: OutlineItem[],
  missing: number[],
  totalDays: number,
  book: BookContext | null,
): Promise<OutlineItem[]> {
  const genre = book?.genre ?? null;
  const missingByPhase = missing.map((day) => {
    const phase = phases.find((p) => day >= p.startDay && day <= p.endDay);
    if (genre && phase) return `第 ${day} ${dayUnit(genre)}→「${phase.name}」（${phase.goal}；这一部分要讲到：${phase.topicHints.join("、")}）`;
    return phase ? `第${day}天→阶段「${phase.name}」（${phase.outlineTitleGuide}；禁止：${phase.outlineAvoid}）` : `第${day}天`;
  });

  const known = existing
    .slice()
    .sort((a, b) => a.dayNumber - b.dayNumber)
    .slice(genre ? 0 : -60)
    .map((item) => {
      const detail = [item.anchor, item.beat, item.hook && `悬念：${item.hook}`].filter(Boolean).join("；");
      return `D${item.dayNumber}:${item.title}${detail ? `（${detail}）` : ""}`;
    })
    .join("；");
  const unit = dayUnit(genre);
  const forms = genre ? subtypeDefinition(genre).forms.map((f) => f.name).join("、") : "";
  const shape = !genre
    ? `{"o":[{"d":1,"t":"主题","obj":"目标","k":"关键词"}]}`
    : planVoice(genre) === "theory"
      ? `{"o":[{"d":1,"t":"标题","obj":"学完能说清或推出什么","k":"关键词","a":"今天结束时能说清或推出什么","p":承接第几天,"l":"用到那一天讲过的什么","f":"讲法","b":"今天讲什么","h":"留给下一天的问题"}]}
全部计划是一门 ${totalDays} 天的课。缺的天要接在前一天之后、后一天之前：用到前一天已经定义或证明的结论，不重复前面的内容，也不抢后面的任务；最后一天完成课程目标、h 为空字符串。
${formatBookSpine(book!.genre, book!.bookPlan)}
f 从这些讲法中选，相邻两天不同：${forms}`
    : unit === "天"
      ? `{"o":[{"d":1,"t":"标题","obj":"做完能做出什么","k":"关键词","a":"今天结束时的成果","p":承接第几天,"l":"用到那一天做出的什么","f":"上课方式","b":"今天做什么、用什么材料","h":"留给下一天的问题或下一步"}]}
全部计划是一门 ${totalDays} 天的课。缺的天要接在前一天之后、后一天之前：用到前一天做出的成果，不重复前面的内容，也不抢后面的任务；最后一天完成课程目标、h 为空字符串。
${formatBookSpine(book!.genre, book!.bookPlan)}
f 从这些上课方式中选，相邻两天不同：${forms}`
      : `{"o":[{"d":1,"t":"章名","obj":"读完能说清什么","k":"关键词","a":"在主线上的位置","p":承接第几章,"l":"承接那一章的什么","f":"写法","b":"写哪一段：时间、地点、谁、什么难题","h":"留给下一章的问题"}]}
全部计划是一本 ${totalDays} 章的书。缺的章要接在前一章之后、后一章之前：从前一章的悬念写起，位置不倒退，也不抢后面章节的内容；最后一章把全书讲完、h 为空字符串。
${formatBookSpine(book!.genre, book!.bookPlan)}
f 从这些写法中选，相邻两章不同：${forms}`;

  let response: Response;
  try {
    response = await chatCompletion(
      {
        messages: [
          {
            role: "system",
            content: `为「${goal}」（${learningType}，水平 ${skillLevel}）补全缺失学习天。只返回 JSON：${shape}
必须衔接已有主题，禁止重复。缺失天须符合其所属阶段约束：
${missingByPhase.join("\n")}`,
          },
          {
            role: "user",
            content: `已有：${known || "无"}\n请只生成这些天：${missing.join(",")} `,
          },
        ],
        temperature: 0.3,
        max_tokens: Math.min(8192, 400 + missing.length * getOutlineTokensPerDay(learningType, genre) * 2),
        response_format: { type: "json_object" },
      },
      { signal: abortAfter(genre ? 120_000 : 60_000) },
    );
  } catch {
    return [];
  }

  if (!response.ok) return [];
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const wanted = new Set(missing);
  return parseOutlineJson(data.choices?.[0]?.message?.content || "", dayUnit(genre))
    .filter((item) => wanted.has(item.dayNumber))
    .map((item) => {
      const phase = phases.find((p) => item.dayNumber >= p.startDay && item.dayNumber <= p.endDay);
      return phase ? normalizeOutlineItem(item, phase) : item;
    });
}

function mergePhaseOutlines(
  phases: AllocatedPhase[],
  outline: OutlineItem[],
  totalDays: number,
): OutlineItem[] {
  const byDay = new Map(outline.map((item) => [item.dayNumber, item]));

  const merged: OutlineItem[] = [];
  for (let day = 1; day <= totalDays; day++) {
    const existing = byDay.get(day);
    const phase = phases.find((p) => day >= p.startDay && day <= p.endDay);
    if (existing) {
      merged.push({
        ...existing,
        phaseName: existing.phaseName ?? phase?.name,
        phaseOrder: existing.phaseOrder ?? phase?.order,
        difficulty: existing.difficulty ?? phase?.difficulty,
      });
    } else if (phase) {
      merged.push({
        dayNumber: day,
        title: `${phase.name}：${phase.topicHints[0]}`,
        goal: phase.goal,
        keywords: phase.topicHints.join(", "),
        estimatedMinutes: 30,
        phaseName: phase.name,
        phaseOrder: phase.order,
        difficulty: phase.difficulty,
        learningObjective: phase.goal,
      });
    }
  }
  return merged;
}

function normalizeOutlineItem(item: OutlineItem, phase: AllocatedPhase): OutlineItem {
  return {
    dayNumber: item.dayNumber,
    title: item.title || `第 ${item.dayNumber} 天`,
    goal: item.goal || phase.goal,
    keywords: item.keywords || phase.topicHints.slice(0, 3).join(", "),
    estimatedMinutes: item.estimatedMinutes || 30,
    phaseName: item.phaseName || phase.name,
    phaseOrder: item.phaseOrder ?? phase.order,
    difficulty: item.difficulty || phase.difficulty,
    prerequisites: item.prerequisites,
    learningObjective: item.learningObjective || item.goal || phase.goal,
    anchor: item.anchor,
    chapterForm: item.chapterForm,
    beat: item.beat,
    hook: item.hook,
  };
}

export async function generateAssessmentQuestions(
  goal: string,
  learningType: LearningType = "abstract_logic",
  userId?: number,
): Promise<AssessmentQuestion[]> {
  const questions = await requestAssessmentQuestions(goal, learningType, 0.2, userId);
  if (questions) return questions;

  const retry = await requestAssessmentQuestions(goal, learningType, 0.1, userId, 1);
  if (!retry) {
    throw new Error("评估题目生成失败，请重试");
  }
  return retry;
}

async function requestAssessmentQuestions(
  goal: string,
  learningType: LearningType,
  temperature: number,
  userId?: number,
  retryCount = 0,
): Promise<AssessmentQuestion[] | null> {
  const startedAt = Date.now();
  const assembled = await assemblePrompt(learningType, "assessment", { goal });
  if (!assembled) {
    throw new Error(`评估题 Prompt 未配置：请在 prompt_templates 中配置 assessment:${learningType} 模板`);
  }

  const log = (fields: { status: "success" | "failed"; parseSuccess?: boolean; outputRaw?: string; errorMessage?: string; usage?: { prompt_tokens?: number; completion_tokens?: number } }) =>
    logAIGeneration({
      userId, taskType: "assessment", typeKey: learningType,
      status: fields.status,
      templateId: assembled?.templateId, templateVersion: assembled?.version,
      inputVars: { goal }, outputRaw: fields.outputRaw?.slice(0, 8000),
      parseSuccess: fields.parseSuccess, retryCount,
      errorMessage: fields.errorMessage,
      promptTokens: fields.usage?.prompt_tokens,
      completionTokens: fields.usage?.completion_tokens,
      durationMs: Date.now() - startedAt,
    });

  let response: Response;
  try {
    response = await chatCompletion(
      {
        messages: [
          {
            role: "system",
            content: assembled.system,
          },
          {
            role: "user",
            content: assembled.user || `为「${goal}」出 5 道短选择题，只考该目标知识点。`,
          },
        ],
        temperature,
        max_tokens: assembled.maxTokens,
        response_format: { type: "json_object" },
      },
      { signal: abortAfter(90_000) },
    );
  } catch {
    void log({ status: "failed", errorMessage: "请求异常/超时" });
    return null;
  }

  if (!response.ok) {
    void log({ status: "failed", errorMessage: `HTTP ${response.status}` });
    return null;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content || "";

  try {
    const parsed = JSON.parse(content);
    const raw = Array.isArray(parsed)
      ? parsed
      : parsed.q || parsed.questions || parsed.data || [];

    if (!Array.isArray(raw) || raw.length < 5) {
      void log({ status: "failed", parseSuccess: false, outputRaw: content, errorMessage: "题目数量不足", usage: data.usage });
      return null;
    }

    const questions = raw.slice(0, 5).map((item: Record<string, unknown>, i: number) => ({
      questionIndex: Number(item.i ?? item.questionIndex ?? i + 1),
      question: String(item.q || item.question || ""),
      optionsA: String(item.a || item.optionsA || item.optionA || ""),
      optionsB: String(item.b || item.optionsB || item.optionB || ""),
      optionsC: String(item.c || item.optionsC || item.optionC || ""),
      optionsD: String((item as { d?: unknown }).d || item.optionsD || item.optionD || ""),
      correctAnswer: String(item.ans || item.correctAnswer || item.correct || "A"),
      explanation: String(item.e || item.explanation || ""),
      difficulty: String(item.lv || item.difficulty || "basic") as AssessmentQuestion["difficulty"],
    }));

    const offTopic = /如何学习|遇到困难|理论结合实践|最有效的方法|完全陌生的领域/;
    if (questions.some((q) => !q.question.trim() || offTopic.test(q.question))) {
      void log({ status: "failed", parseSuccess: true, outputRaw: content, errorMessage: "检测到偏题/空题", usage: data.usage });
      return null;
    }
    if (questions.some((q) => !q.optionsA || !q.optionsB || !q.optionsC || !q.optionsD)) {
      void log({ status: "failed", parseSuccess: true, outputRaw: content, errorMessage: "选项缺失", usage: data.usage });
      return null;
    }

    void log({ status: "success", parseSuccess: true, outputRaw: content, usage: data.usage });
    return questions;
  } catch {
    void log({ status: "failed", parseSuccess: false, outputRaw: content, errorMessage: "JSON 解析失败", usage: data.usage });
    return null;
  }
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

export interface DayQAContext {
  planGoal: string;
  dayNumber: number;
  dayTitle: string;
  dayGoal: string;
  learningType: string;
  markdownContent: string;
}

const TYPE_LABEL_MAP: Record<string, string> = {
  abstract_logic: "抽象逻辑型",
  operation_logic: "操作逻辑型",
  language: "语言学习型",
  network_assoc: "网络关联型",
  model_apply: "模型应用型",
  perception: "感知表达型",
  practical: "实践技艺型",
};

/** 从数据库组装 QA 系统 Prompt（qa:day 模板） */
export async function buildQASystemPrompt(ctx: DayQAContext): Promise<string> {
  const assembled = await assemblePrompt(null, "qa", {
    planGoal: ctx.planGoal,
    dayNumber: ctx.dayNumber,
    dayTitle: ctx.dayTitle,
    dayGoal: ctx.dayGoal || "（见下方学习材料）",
    typeLabel: TYPE_LABEL_MAP[ctx.learningType] || ctx.learningType,
    markdownContent: ctx.markdownContent,
  });
  if (!assembled) {
    throw new Error("QA Prompt 未配置：请在 prompt_templates 中配置 purpose=qa 的模板");
  }
  return assembled.system;
}

export async function askAIWithContext(
  question: string,
  dayContext: DayQAContext,
  history: ChatMessage[],
): Promise<string> {
  try {
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: await buildQASystemPrompt(dayContext) },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: question },
    ];

    const response = await chatCompletion({
      messages,
      temperature: 0.7,
      max_tokens: 4000,
    });

    if (!response.ok) {
      return "抱歉，AI服务暂时不可用，请稍后再试。";
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || "抱歉，没有获得有效回答。";
  } catch {
    return "抱歉，请求出错了，请稍后再试。";
  }
}

/** @deprecated 请使用 askAIWithContext 或 qa.askAndAnswer */
export async function askAI(question: string, context: string): Promise<string> {
  return askAIWithContext(
    question,
    {
      planGoal: "",
      dayNumber: 0,
      dayTitle: "",
      dayGoal: "",
      learningType: "abstract_logic",
      markdownContent: context,
    },
    [],
  );
}

export async function streamQAWithContext(
  question: string,
  dayContext: DayQAContext,
  history: ChatMessage[],
): Promise<Response> {
  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: await buildQASystemPrompt(dayContext) },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: question },
  ];

  return chatCompletion(
    {
      messages,
      stream: true,
      temperature: 0.7,
      max_tokens: 4000,
    },
    { signal: AbortSignal.timeout(STREAM_TIMEOUT_MS) },
  );
}

export type StreamContentMeta = {
  dayNumber?: number;
  phaseOrder?: number;
  totalDays?: number;
  phaseName?: string;
  genre?: PlanKind | null;
  bookPlan?: BookPlan | null;
  signal?: AbortSignal;
};

export async function streamContent(
  prompt: string,
  learningType: LearningType = "abstract_logic",
  skillLevel: string = "l1",
  meta: StreamContentMeta = {},
): Promise<Response> {
  const dayNumber = meta.dayNumber ?? 1;
  const assembled = await assemblePrompt(
    learningType,
    "content",
    {
      skillLevel,
      dayNumber,
      phaseOrder: meta.phaseOrder,
      totalDays: meta.totalDays,
      phaseName: meta.phaseName,
    },
    { dayNumber, phaseOrder: meta.phaseOrder, genre: meta.genre, bookPlan: meta.bookPlan },
  );
  if (!assembled) {
    throw new Error(`内容生成 Prompt 未配置：请在 prompt_templates 中配置 content:${learningType} 模板`);
  }

  return chatCompletion(
    {
      messages: [
        { role: "system", content: assembled.system },
        { role: "user", content: prompt },
      ],
      stream: true,
      temperature: assembled.temperature,
      max_tokens: assembled.maxTokens,
    },
    { signal: meta.signal ?? AbortSignal.timeout(STREAM_TIMEOUT_MS) },
  );
}

