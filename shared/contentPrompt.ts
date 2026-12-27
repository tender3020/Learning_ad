import { getBookOrder, type BookPlan } from "./bookPlan";
import type { PlanKind } from "./bookPlan";
import { planVoice } from "./subtypes";
import type { LearningType } from "./typeEngine";
import type { OutlineItem } from "./outlineTypes";
import { getPhaseForDay, allocatePhases } from "./outlinePhases";

export interface DayContentPromptInput {
  planGoal: string;
  dayNumber: number;
  totalDays: number;
  today: Pick<
    OutlineItem,
    | "title"
    | "goal"
    | "keywords"
    | "phaseName"
    | "phaseOrder"
    | "difficulty"
    | "prerequisites"
    | "learningObjective"
    | "estimatedMinutes"
    | "anchor"
    | "chapterForm"
    | "beat"
    | "hook"
  >;
  prevDay?: Pick<OutlineItem, "title" | "goal" | "learningObjective" | "chapterForm" | "hook">;
  /** 全书各章标题，按天排列；让模型知道哪些事留给别的章节 */
  chapterTitles?: string[];
  learningType: LearningType;
  /** 网络关联型的子类；有值时按「书的一章」来写 */
  genre?: PlanKind | null;
  /** 全书结构；没有时按子类的固定分段 */
  bookPlan?: BookPlan | null;
  skillLevel: string;
}

/** 构建每日学习内容 user prompt：只给今天的事实，结构与写法由 system prompt 规定 */
export function buildDayContentPrompt(input: DayContentPromptInput): string {
  const { planGoal, dayNumber, totalDays, today, chapterTitles, learningType, genre, bookPlan, skillLevel } = input;
  // 第 1 天没有上一课。调用方若仍传入前一天，也不写进 prompt，避免正文回顾并不存在的「昨天」。
  const prevDay = dayNumber <= 1 ? undefined : input.prevDay;

  const phases = allocatePhases(learningType, totalDays, { genre, bookPlan });
  const phase =
    phases.find((p) => p.order === today.phaseOrder) ?? getPhaseForDay(phases, dayNumber);
  const phaseName = today.phaseName || phase?.name;
  const objective = today.learningObjective || today.goal;
  // 旧大纲把前一天的序号写进了 prerequisites，对模型没有意义
  const prerequisites = /^\d+$/.test(today.prerequisites?.trim() ?? "") ? "" : today.prerequisites;

  const facts: Array<[label: string, value: string | undefined]> = [
    ["整体目标", planGoal],
    ["当前阶段", phaseName],
    ["阶段目标", phase?.goal],
    ["学习者水平", skillLevel],
    ["今日主题", today.title],
    ["今日目标", objective],
    ["关键词", today.keywords],
    [genre ? "承接" : "前置要求", prerequisites],
    ["难度级别", today.difficulty],
    ["预计时长", `${today.estimatedMinutes || 30} 分钟（含练习）`],
    [
      "第一天",
      dayNumber <= 1
        ? "今天是这门课的第一天，前面没有上过课。开头直接讲今天的内容，今天要用到的知识直接讲清楚。"
        : undefined,
    ],
    [
      "昨日学习",
      prevDay &&
        `${prevDay.title}。目标：${prevDay.learningObjective || prevDay.goal}。今天在此基础上推进，不重讲。`,
    ],
  ];
  const voice = planVoice(genre);
  if (genre) {
    const isLast = dayNumber >= totalDays;
    const titles = chapterTitles?.map((title, i) => `${i + 1} ${title}`).join("；");
    facts.push(
      ...(voice === "theory"
        ? ([
            ["学完要能做什么", bookPlan?.question],
            ["贯穿课程的主线", bookPlan?.threads.join("；")],
            ["推进方式", bookPlan ? getBookOrder(genre, bookPlan.order)?.name : undefined],
            ["今天结束时能说清或推出什么", today.anchor],
            ["今天讲什么", today.beat],
            ["今日讲法", today.chapterForm],
            ["昨日讲法", prevDay?.chapterForm],
            ["昨日留下的问题", prevDay?.hook],
            ["留给明天的问题", isLast ? undefined : today.hook],
            ["课程目录", titles],
            ["最后一天", isLast ? "今天要完成课程目标，把该证的结论证完，不再留下一天。" : undefined],
          ] as Array<[string, string | undefined]>)
        : voice === "course"
          ? ([
              ["课程目标", bookPlan?.question],
              ["贯穿课程的主线", bookPlan?.threads.join("；")],
              ["推进方式", bookPlan ? getBookOrder(genre, bookPlan.order)?.name : undefined],
              ["今天结束时的成果", today.anchor],
              ["今天做什么", today.beat],
              ["今日上课方式", today.chapterForm],
              ["昨日上课方式", prevDay?.chapterForm],
              ["昨日留下的问题", prevDay?.hook],
              ["留给明天的问题", isLast ? undefined : today.hook],
              ["课程目录", titles],
              ["最后一天", isLast ? "今天要完成课程目标，做出最终成果，不再留下一天。" : undefined],
            ] as Array<[string, string | undefined]>)
          : ([
              ["全书要回答的问题", bookPlan?.question],
              ["贯穿全书的线索", bookPlan?.threads.join("；")],
              ["推进方式", bookPlan ? getBookOrder(genre, bookPlan.order)?.name : undefined],
              ["今天在主线上的位置", today.anchor],
              ["今天写哪一段", today.beat],
              ["今日写法", today.chapterForm],
              ["昨日写法", prevDay?.chapterForm],
              ["昨日悬念", prevDay?.hook],
              ["留给明天的悬念", isLast ? undefined : today.hook],
              ["全书目录", titles],
              ["最后一章", isLast ? "今天要把全书讲完，不再留悬念。" : undefined],
            ] as Array<[string, string | undefined]>)),
    );
  }

  return `${
    voice === "theory" || voice === "course"
      ? `请写第 ${dayNumber} 天的课（共 ${totalDays} 天）。`
      : genre
        ? `请写第 ${dayNumber} 章（全书共 ${totalDays} 章，每天一章）。`
      : `请生成第 ${dayNumber} 天（共 ${totalDays} 天）的学习内容。`
  }

${facts
  .filter(([, value]) => value)
  .map(([label, value]) => `【${label}】${value}`)
  .join("\n")}

请用中文输出 Markdown，按 system prompt 规定的${voice === "theory" ? "讲法" : voice === "course" ? "上课方式" : genre ? "写法" : "本阶段内容结构"}、章节格式和准确性要求来写。`;
}

export type { OutlineItem };
