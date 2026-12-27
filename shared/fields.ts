import type { GenreDefinition } from "./genres";

/**
 * 抽象逻辑型的 4 个子类。每个子类按「一门课」来规划：先定学完能推导和解决什么、分几个阶段，
 * 再排每天的内容，每天都建立在前几天已经定义、证明过的结论上。
 * 没有子类时继续使用 abstract_logic 的通用阶段和模板。
 * 讲法按学科分开写：数学靠定义和证明，物理靠模型和可核对的量，统计靠前提和数据，逻辑靠规则和反例。
 */
export type Field = "math" | "physics" | "statistics" | "logic";

export type FieldDefinition = GenreDefinition;

export const FIELDS: Record<Field, FieldDefinition> = {
  math: {
    name: "数学",
    desc: "数学概念、定理和证明",
    titleGuide: "今天要弄清的对象，或要证明的命题，如「极限：怎样说清楚无限接近」「连续为什么还不够推出可导」",
    titleAvoid: "「基础知识」「定理汇总」「第一章」这类看不出今天在处理哪个对象的标题",
    phases: [
      { name: "从问题里引出对象", goal: "看见为什么需要这个概念，并能用例子判断一个对象属不属于它", weight: 20, difficulty: "basic", topicHints: ["引出概念的问题", "正例和反例", "定义里每一条的意思"] },
      { name: "把定义用到判断和计算", goal: "用定义直接判断、计算，并指出定义被用错的地方", weight: 25, difficulty: "basic", topicHints: ["按定义判断", "简单计算", "常见误用"] },
      { name: "写出证明并检查条件", goal: "跟上核心定理的证明，说清每个条件拿掉后会怎样", weight: 30, difficulty: "intermediate", topicHints: ["证明思路", "逐步证明", "条件的作用"] },
      { name: "用前面的结论处理新问题", goal: "综合已经证明的结论，处理一道需要选择方法的问题", weight: 25, difficulty: "advanced", topicHints: ["选择用哪条结论", "综合问题", "结论的适用范围"] },
    ],
    forms: [
      { name: "正例和反例", how: "先给几个属于这个概念的例子和一个只差一点的反例，让读者说出差别，再写出定义并逐条对应回去" },
      { name: "按定义核对", how: "给出一个具体对象，严格按定义的每一条检查它是否满足，不满足时指出卡在哪一条" },
      { name: "先写思路再证明", how: "先用几句话说要证什么、已知什么、准备走哪条路，再逐步写出证明，每一步注明依据" },
      { name: "拿掉一个条件", how: "把定理的一个条件去掉或减弱，找出反例，说明这个条件为什么不能少" },
      { name: "同一命题两种证法", how: "同一个命题用两种方法证明，比较各自用到哪些已有结论、哪一种更容易检查" },
      { name: "先猜后证", how: "先根据几个特例猜出结论，再证明它，或者找出一个特例说明这个猜想不成立" },
      { name: "图和式子对照", how: "先画出图像或示意图，从图上读出一个判断，再用定义或式子把同一件事写严格，并指出图在哪里会看错" },
      { name: "旧工具不够用", how: "从一个已有定义或定理处理不了的问题开始，看新概念怎样补上这个缺口，再用它做一道判断" },
    ],
  },
  physics: {
    name: "理论物理",
    desc: "物理定律、模型和推导",
    titleGuide: "今天要解释的现象，或由定律算出的量，如「斜面上的物体为什么会下滑」「忽略空气阻力后落地时间怎样算」",
    titleAvoid: "「力学概述」「物理常识」「公式大全」这类没有具体现象或计算的标题",
    phases: [
      { name: "把现象说成可测量的量", goal: "从具体现象出发，分清要测量什么、单位是什么、哪些因素先忽略", weight: 20, difficulty: "basic", topicHints: ["现象里能测的量", "单位", "先忽略什么"] },
      { name: "用定律描述这个情境", goal: "写出适用的定律和条件，说明这个情境为什么能用它", weight: 30, difficulty: "intermediate", topicHints: ["定律的含义", "适用条件", "典型情境"] },
      { name: "从定律算出可核对的结果", goal: "由定律推出关系或数值，结果带单位，并能和经验对照", weight: 30, difficulty: "intermediate", topicHints: ["逐步推导", "数值和单位", "和经验对照"] },
      { name: "看模型在哪里失效", goal: "把先前忽略的因素加回来，说明结论怎样改变，以及什么时候必须换模型", weight: 20, difficulty: "advanced", topicHints: ["加回一个因素", "结论怎样变", "模型的界限"] },
    ],
    forms: [
      { name: "从现象到量", how: "先描述一个可以想象的现象，再指出要测量哪些量、用什么单位，最后才引入描述它的关系" },
      { name: "先画受力或过程", how: "先画出这个情境的示意图，标出已知量和要求的量，再按图写出方程" },
      { name: "逐步推导", how: "从已经给出的定律出发，每一步写明用了哪条定律或哪个近似，最后得到可核对的关系" },
      { name: "估算数量级", how: "用数量级估算一个真实问题，写明忽略了哪些因素、为什么忽略后仍能判断大小" },
      { name: "同一情境两种模型", how: "同一个现象先用简单模型算，再加入一个被忽略的因素重算，比较两个结果差在哪里" },
      { name: "检查单位和极限", how: "算出结果后检查单位是否一致，再看某个量变得很大或很小时，结果是否回到已知的简单情形" },
      { name: "先猜再算", how: "先让读者根据经验猜结果的方向或大小，再计算，用猜错的地方引出今天的定律" },
      { name: "模型失效的情形", how: "给出一个简单模型算得通的例子，再给一个条件变了的例子，说明原模型为什么不再适用" },
    ],
  },
  statistics: {
    name: "概率统计",
    desc: "概率、统计推断和它们的理论依据",
    titleGuide: "今天要算清的随机问题，或要检查的统计说法，如「知道一件事后，另一件事的概率怎样变」「样本变大时均值为什么更稳」",
    titleAvoid: "「统计学简介」「公式汇总」「软件操作」这类不讲依据、也不计算的标题",
    phases: [
      { name: "把随机现象写成可计算的问题", goal: "说清样本空间和事件，能用基本规则算出一个小问题的概率", weight: 25, difficulty: "basic", topicHints: ["样本空间", "事件", "概率规则"] },
      { name: "用分布描述随机的量", goal: "用随机变量、期望和常见分布描述一类随机结果，并能手算", weight: 30, difficulty: "intermediate", topicHints: ["随机变量", "期望与方差", "一个常见分布"] },
      { name: "从样本说到总体", goal: "说明抽样、估计和检验各自回答什么问题，以及结论依赖哪些前提", weight: 30, difficulty: "intermediate", topicHints: ["抽样", "估计", "检验的前提"] },
      { name: "检查结论站不站得住", goal: "识别常见误用，说明前提不成立时原来的结论为什么不能再用", weight: 15, difficulty: "advanced", topicHints: ["常见误用", "前提检查", "结论的限度"] },
    ],
    forms: [
      { name: "列出所有可能", how: "先把一个小问题的所有可能结果列出来，再数出关心的那些，最后才写成概率" },
      { name: "手算一个小例子", how: "用可以手算或列表的数据把今天的概念算完，每一步写出用到的规则，结果能回头核对" },
      { name: "条件变了概率怎样变", how: "先算一个无条件的概率，再加入一条已知信息重算，说明概率为什么变了或没变" },
      { name: "模拟和理论对照", how: "用一组列出的重复试验结果对照理论值，看两者接近还是分开，并说明这次模拟能说明什么" },
      { name: "先说前提再计算", how: "计算之前先写出方法成立的前提，算完再检查这批数据是否满足，不满足就停在检查上" },
      { name: "拆穿一个误用", how: "给出一个常见统计说法，找出它把相关当成因果、或把不显著当成没有差异的地方，再给出更稳妥的说法" },
      { name: "同一数据两种解读", how: "同一组数据给出两种解读，比较各自用了什么前提、哪一种超出了数据能支持的范围" },
      { name: "从问题选方法", how: "先写清要回答的问题，再选择估计或检验的方法，最后说明这个结果不能回答什么" },
    ],
  },
  logic: {
    name: "逻辑与算法理论",
    desc: "逻辑推理、离散结构和算法的正确性",
    titleGuide: "今天要判断的推理，或要证明的算法性质，如「这句话的否定应该怎样写」「二分查找为什么不会漏掉答案」",
    titleAvoid: "「逻辑学导论」「算法概述」「术语表」这类不判断、不证明的标题",
    phases: [
      { name: "把话说成能判断真假的命题", goal: "分清命题、联结词和否定，能判断一段简单推理是否成立", weight: 25, difficulty: "basic", topicHints: ["命题", "联结词", "否定"] },
      { name: "按规则写出证明", goal: "用直接证明、反证或归纳，把一个命题的证明写完整", weight: 30, difficulty: "intermediate", topicHints: ["直接证明", "反证", "归纳"] },
      { name: "用结构描述问题并跟踪算法", goal: "用集合、关系或图描述问题，并用小输入跟踪算法的每一步", weight: 30, difficulty: "intermediate", topicHints: ["描述问题的结构", "跟踪执行", "正确性"] },
      { name: "说明算法为什么对、要多久", goal: "给出正确性理由和复杂度，并指出一个会让算法出错的输入", weight: 15, difficulty: "advanced", topicHints: ["正确性", "复杂度", "会出错的输入"] },
    ],
    forms: [
      { name: "先判断再写规则", how: "先给出一段可以判断对错的推理，让读者指出问题，再写出今天要用的规则" },
      { name: "翻译成命题", how: "把一句日常说法写成命题和联结词，再写出它的否定，对照原句检查有没有译错" },
      { name: "找出谬误", how: "给出一段看似严密的推理，逐步标出哪一步没有依据，再写出改正后的推理" },
      { name: "按方法写证明", how: "先选定证明方法并说明为什么选它，再按这个方法的步骤写完，最后检查有没有漏掉的情况" },
      { name: "小输入逐步跟踪", how: "选一个小输入，写出算法每一步之后的状态，再从这些状态看出它为什么得到正确结果" },
      { name: "构造反例", how: "对一个过强的断言构造具体反例，说明反例违反了哪一条，以及断言要怎样改才站得住" },
      { name: "比较两个算法", how: "同一个问题用两个算法处理同一个小输入，比较步骤、结果和最坏情况下要做多少事" },
      { name: "从不变量看正确性", how: "找出循环或递归过程中始终保持的性质，用它说明算法结束时为什么得到所求的结果" },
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
