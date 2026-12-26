import {
  type LearningType,
  type TypeDetection,
  parseTypeDetection,
  getOutlineTokensPerDay,
} from "@shared/typeEngine";
import { GENRES, genreTypeKey, type Genre } from "@shared/genres";
import { allocatePhases, type AllocatedPhase } from "@shared/outlinePhases";
import { validateOutline } from "@shared/outlineValidation";
import type { OutlineItem } from "@shared/outlineTypes";
import { chatCompletion, STREAM_TIMEOUT_MS } from "../lib/deepseek";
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
  genre: Genre | null = null,
): Promise<OutlineItem[]> {
  const phases = allocatePhases(learningType, totalDays, { skillLevel, goal, genre });
  let outline = await generateFullOutlineOnce(goal, learningType, skillLevel, totalDays, phases, userId, planId, genre);

  // 长计划的输出会撞上 max_tokens，缺的天分批补齐；第二轮只补上一轮仍缺的
  for (let round = 0; round < 2 && countMissingDays(outline, totalDays) > 0; round++) {
    outline = await repairMissingOutlineDays(goal, learningType, skillLevel, phases, outline, totalDays, genre);
  }

  const missing = countMissingDays(outline, totalDays);
  if (missing > totalDays * MAX_PLACEHOLDER_RATIO) {
    throw new Error(`大纲生成不完整（${totalDays} 天中缺 ${missing} 天），请重试`);
  }
  if (missing > 0) {
    console.warn(`[generateOutline] ${missing}/${totalDays} 天使用阶段默认主题`);
  }

  outline = mergePhaseOutlines(phases, outline, totalDays);

  const validation = validateOutline(outline, totalDays);
  if (!validation.valid) {
    console.warn("[generateOutline] 校验告警:", validation.errors.join("; "));
  }

  return outline.slice(0, totalDays);
}

async function generateFullOutlineOnce(
  goal: string,
  learningType: LearningType,
  skillLevel: string,
  totalDays: number,
  phases: AllocatedPhase[],
  userId?: number,
  planId?: number,
  genre: Genre | null = null,
): Promise<OutlineItem[]> {
  const startedAt = Date.now();
  const typeKey = genre ? genreTypeKey(genre) : learningType;
  const assembled = await assemblePrompt(learningType, "outline", { goal, totalDays, skillLevel }, { genre });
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
              (genre
                ? `为「${goal}」列出 ${totalDays} 章的提纲。先定好全书从哪里写起、在哪里结束，再一次输出全部 ${totalDays} 章 JSON。`
                : "") ||
              `为「${goal}」生成 ${totalDays} 天紧凑大纲。

请先通读 system 中的「分阶段大纲规划」，按每个阶段综合评估并分配该阶段内每天的主题，再一次输出全部 ${totalDays} 天 JSON。
第 d 天的 title/obj 必须属于 d 所在阶段；阶段内递进、阶段间衔接。第 N 天承接第 N-1 天。`,
          },
        ],
        temperature: assembled.temperature,
        max_tokens: Math.min(assembled.maxTokens, 400 + totalDays * getOutlineTokensPerDay(learningType, genre)),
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
  const parsed = parseOutlineJson(rawContent);
  const result = parsed
    .filter((item) => item.dayNumber >= 1 && item.dayNumber <= totalDays)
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
  genre: Genre | null,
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
  if (genre) {
    let outline = existing;
    for (const days of batches) {
      const added = await requestOutlineDays(goal, learningType, skillLevel, phases, outline, days, totalDays, genre);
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
  genre: Genre | null,
): Promise<OutlineItem[]> {
  const missingByPhase = missing.map((day) => {
    const phase = phases.find((p) => day >= p.startDay && day <= p.endDay);
    return phase ? `第${day}天→阶段「${phase.name}」（${phase.outlineTitleGuide}；禁止：${phase.outlineAvoid}）` : `第${day}天`;
  });

  const known = existing
    .slice()
    .sort((a, b) => a.dayNumber - b.dayNumber)
    .slice(-60)
    .map((item) => `D${item.dayNumber}:${item.title}${item.beat ? `（${item.beat}）` : ""}`)
    .join("；");
  const shape = genre
    ? `{"o":[{"d":1,"t":"章名","obj":"读完能说清什么","k":"关键词","f":"写法","b":"写哪一段：时间、地点、谁、什么难题","h":"留给下一章的问题"}]}
全部计划是一本 ${totalDays} 章的书，缺的章节要接着已有章节往下写，最后一章把全书讲完、h 为空字符串。f 从这些写法中选，相邻两章不同：${GENRES[genre].forms.map((f) => f.name).join("、")}`
    : `{"o":[{"d":1,"t":"主题","obj":"目标","k":"关键词"}]}`;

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
  return parseOutlineJson(data.choices?.[0]?.message?.content || "")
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
  genre?: Genre | null;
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
    { dayNumber, phaseOrder: meta.phaseOrder, genre: meta.genre },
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

