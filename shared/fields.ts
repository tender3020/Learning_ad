import type { GenreDefinition } from "./genres";

/**
 * 抽象逻辑型的 4 个子类。每个子类按「一门课」来规划：先定学完能推导和解决什么、分几个阶段，
 * 再排每天的内容，每天都建立在前几天已经定义、证明过的结论上。
 * 没有子类时继续使用 abstract_logic 的通用阶段和模板。
 */
export type Field = "math" | "physics" | "statistics" | "logic";

export type FieldDefinition = GenreDefinition;

/** 各类课通用的讲法；每个子类再加两种自己的 */
const COMMON_FORMS = [
  { name: "从例子到定义", how: "先给几个具体例子和一个不符合的例子，让读者自己看出共同点，再给出严格定义并逐条解释" },
  { name: "分步推导", how: "写出完整的推导或证明，每一步写明依据；先说证明的思路，证完再回头看思路是怎样实现的" },
  { name: "反例辨析", how: "给出一个看似成立的说法，让读者判断，再用反例说明它错在哪里、条件该怎样改" },
  { name: "一题多解", how: "同一道题用两种方法解，比较两种方法各自用到什么、哪种更适合什么情况" },
  { name: "先猜后证", how: "先让读者根据特例猜出结论，再证明或推翻这个猜想" },
  { name: "画图理解", how: "以一张图为中心：先画出来，再从图上读出结论，最后说明图在哪里会误导人" },
];

export const FIELDS: Record<Field, FieldDefinition> = {
  math: {
    name: "数学",
    desc: "数学概念、定理和证明",
    titleGuide: "概念或定理加上它要回答的问题，如「极限：怎样说清楚无限接近」「拉格朗日中值定理的证明」",
    titleAvoid: "「第一章」「基础知识」这类看不出内容的标题",
    phases: [
      { name: "概念与直觉", goal: "建立核心概念，知道它们从什么问题里来", weight: 20, difficulty: "basic", topicHints: ["基本定义", "直观理解", "简单例子"] },
      { name: "性质与联系", goal: "掌握概念的性质，看清概念之间的关系", weight: 25, difficulty: "basic", topicHints: ["基本性质", "概念之间的关系", "常见误区"] },
      { name: "定理与证明", goal: "理解核心定理，能跟上并写出证明", weight: 30, difficulty: "intermediate", topicHints: ["核心定理", "证明方法", "条件的作用"] },
      { name: "综合与拓展", goal: "综合运用，接触更进一步的内容", weight: 25, difficulty: "advanced", topicHints: ["综合问题", "思想方法", "拓展内容"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "从问题出发", how: "从一个已有工具解决不了的问题开始，看新概念或新定理怎样解决它" },
      { name: "条件的作用", how: "逐个去掉或减弱定理的条件，找出反例，看清每个条件为什么不能少" },
    ],
  },
  physics: {
    name: "理论物理",
    desc: "物理定律、模型和推导",
    titleGuide: "现象或定律加上它的核心关系，如「自由落体：为什么轻重物体同时落地」「从牛顿定律推出动量守恒」",
    titleAvoid: "「力学概述」「物理常识」这类笼统标题",
    phases: [
      { name: "现象与物理量", goal: "从现象出发，建立描述它的物理量", weight: 20, difficulty: "basic", topicHints: ["典型现象", "物理量与单位", "理想化模型"] },
      { name: "基本定律", goal: "理解基本定律的含义和适用条件", weight: 30, difficulty: "intermediate", topicHints: ["基本定律", "适用条件", "典型情境"] },
      { name: "推导与应用", goal: "从基本定律推出结论，用来分析具体问题", weight: 30, difficulty: "intermediate", topicHints: ["推导", "典型问题", "近似与估算"] },
      { name: "综合与深入", goal: "综合多个定律，接触更深入的理论", weight: 20, difficulty: "advanced", topicHints: ["综合问题", "模型的局限", "深入理论"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "从现象到定律", how: "从一个具体现象或实验事实开始，找出其中的规律，再写成定律并说明适用条件" },
      { name: "估算与量级", how: "用数量级估算一个真实问题，说明哪些因素可以忽略、为什么" },
    ],
  },
  statistics: {
    name: "概率统计",
    desc: "概率、统计推断和它们的理论依据",
    titleGuide: "概念或方法加上它回答的问题，如「条件概率：知道了一件事，另一件事的可能性怎样变」「为什么样本均值会接近总体均值」",
    titleAvoid: "「统计学简介」「公式汇总」这类标题",
    phases: [
      { name: "概率基础", goal: "理解随机事件和概率的基本规则", weight: 25, difficulty: "basic", topicHints: ["样本空间", "概率规则", "条件概率"] },
      { name: "随机变量", goal: "用随机变量和分布描述随机现象", weight: 30, difficulty: "intermediate", topicHints: ["分布", "期望与方差", "常见分布"] },
      { name: "统计推断", goal: "从样本推断总体，理解推断的依据", weight: 30, difficulty: "intermediate", topicHints: ["抽样", "估计", "假设检验"] },
      { name: "综合与辨析", goal: "综合运用，识别常见的统计误用", weight: 15, difficulty: "advanced", topicHints: ["综合问题", "常见误用", "方法的前提"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "模拟验证", how: "用一组可以手算或列出的模拟结果验证一个结论，看理论预测和模拟结果是否一致" },
      { name: "识别误用", how: "给出一个常见的统计说法或分析，找出它违反了哪个前提，结论为什么不可靠" },
    ],
  },
  logic: {
    name: "逻辑与算法理论",
    desc: "逻辑推理、离散结构和算法的正确性",
    titleGuide: "概念或方法加上它要解决的问题，如「数学归纳法：怎样一次证明无穷多个命题」「二分查找为什么不会漏掉答案」",
    titleAvoid: "「逻辑学导论」「算法概述」这类标题",
    phases: [
      { name: "命题与推理", goal: "掌握命题、联结词和基本推理规则", weight: 25, difficulty: "basic", topicHints: ["命题与联结词", "推理规则", "常见谬误"] },
      { name: "证明方法", goal: "掌握常用的证明方法", weight: 30, difficulty: "intermediate", topicHints: ["直接证明", "反证法", "归纳法"] },
      { name: "结构与算法", goal: "用离散结构描述问题，分析算法", weight: 30, difficulty: "intermediate", topicHints: ["集合与关系", "算法正确性", "复杂度"] },
      { name: "综合与深入", goal: "综合运用，接触更深入的理论", weight: 15, difficulty: "advanced", topicHints: ["综合问题", "可计算性", "深入理论"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "找出谬误", how: "给出一段看似严密的推理，让读者找出其中的谬误，再写出正确的推理" },
      { name: "跟踪算法", how: "用一个小输入一步步跟踪算法的执行，再从中看出它为什么正确、要运行多久" },
    ],
  },
};

export const FIELD_KEYS = Object.keys(FIELDS) as [Field, ...Field[]];

/** 子类只属于抽象逻辑型；其他类型或无法识别的值一律返回 null */
export function resolveField(learningType: string | null | undefined, field: string | null | undefined): Field | null {
  if (learningType !== "abstract_logic") return null;
  return FIELD_KEYS.find((key) => key === field) ?? null;
}

/** 模板和片段在 prompt 表里的 type_key，如 abstract_logic:math */
export function fieldTypeKey(field: Field): string {
  return `abstract_logic:${field}`;
}

/** 课程规划是大纲的第一步，与大纲共用 purpose，用单独的 type_key 区分 */
export function fieldPlanTypeKey(field: Field): string {
  return `${fieldTypeKey(field)}:plan`;
}
