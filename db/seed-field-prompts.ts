import { FIELDS, FIELD_KEYS, fieldPlanTypeKey, fieldTypeKey, type Field } from "../shared/fields";
import type { ComponentSeed, TemplateSeed } from "./seed-types";

/**
 * 抽象逻辑型 4 个子类的课程规划、大纲和正文 prompt：把整个计划当成一门推导课，每天一课。
 * 推进方式见 shared/bookPlan.ts 的 FIELD_ORDERS。运行时变量 {{bookStructure}} / {{bookCraft}}
 * 来自 book_frameworks 表，这里放的是优秀教材和公开课的编排方式。
 */

const FIELD_PROMPTS: Record<Field, { teacher: string; outline: string; teaching: string }> = {
  math: {
    teacher: "你是数学课老师，先让学生看见一个说法在哪些例子上成立、在哪个例子上失败，再给出定义和证明。",
    outline: `- 每个新定义出现的当天，就要用它判断至少一个具体对象，并给出一个反例
- 定理在证明之前，先说明它要回答什么问题，以及没有它时哪一步做不下去
- 同一个定义或定理在后面至少两天的判断或证明里再次用到
- 每隔几天安排一天综合练习，只使用已经定义或证明过的内容
- 不安排只讲数学史、只介绍符号、当天不做判断也不做证明的一天
- 重要定理至少有一次专门检查条件：拿掉一个条件后给出反例`,
    teaching: `- 先给能手算或能直接核对的正例，再给一个只差一点的反例，然后写出定义
- 定义里的每一条都对应到例子上，说明少了这一条会放进什么不该放进的对象
- 证明先写要证什么、已知什么、准备用哪条已有结论，再逐步写出，每一步注明依据
- 直觉、图像和比喻单独标明，不能代替定义或证明
- 给出一个常见的错误推导，指出它从哪一步开始没有依据
- 计算题在得出结果后，用定义或一个简单特例回头检查`,
  },
  physics: {
    teacher: "你是理论物理课老师，每个结论都要能回到一个现象、一组可测量的量和一次带单位的计算。",
    outline: `- 每个新物理量出现的当天，就要用它描述一个具体现象，并写明单位
- 定律给出的当天，就要用它推出一个关系或算出一个数
- 模型忽略了什么，当天写明；后面至少有一天把其中一个因素加回来，看结论怎样变
- 每隔几天安排一道综合问题，只使用已经建立的量和定律
- 不安排只讲物理学史、只介绍仪器、当天不建模也不计算的一天
- 数值结果要能和日常经验比较大小，明显不合经验时回头检查模型和单位`,
    teaching: `- 先描述可以想象的现象，再指出要测量的量和单位，最后写定律
- 画图或列已知量之后再列方程，方程里的每个符号都能在图或已知条件里找到
- 推导每一步写明用了哪条定律、哪个近似，或哪一步只是代数变形
- 数值例子保留单位，算完检查单位是否一致
- 分清相近的量，如路程和位移、速度和加速度、力和能量，并用一个具体情境说明差别
- 说明这个模型在什么情况下不能再用，不要把理想化结论说成任何时候都成立`,
  },
  statistics: {
    teacher: "你是概率统计课老师，先把随机性落在能列出或能手算的例子上，再讨论这个结论能推广到哪里。",
    outline: `- 每个新概念出现的当天，就要用一个能列出或手算的例子把结果算出来
- 公式给出的当天，就要写明它成立的前提，并用例子检查前提
- 估计和检验不能只停在算出一个数，后面至少有一天用来解读这个数说明什么、不说明什么
- 每隔几天安排一天识别误用，只使用已经讲过的概念
- 不安排只讲统计学历史、只演示软件点击、当天不算也不检查前提的一天
- 从样本推到总体时，必须写明样本怎样得到，以及这个结论依赖什么`,
    teaching: `- 先把小问题的可能结果列出或把小数据算完，再给出一般说法
- 分开写数据里直接看到的事实，和对这个事实的解释
- 每个方法先写前提，再计算；前提不成立时，明确说原来的结论不能用
- 数值例子必须能手算，或能用正文里列出的表格核对
- 遇到相关、显著、平均这些容易误读的词，当场说明它没有说的是什么
- 比较两种解读时，指出哪一种超出了这批数据能够支持的范围`,
  },
  logic: {
    teacher: "你是逻辑与算法课老师，先让学生判断一段推理或一次运行，再要求把规则或证明写出来。",
    outline: `- 每个新规则出现的当天，就要用它判断一段推理，或写出一小段推导
- 证明方法先用步骤短的命题练到能写完整，再用于需要分类、反证或归纳的命题
- 算法出现的当天，先用一个小输入逐步跟踪，再讨论正确性或步骤数
- 每隔几天安排一天找错，只使用已经讲过的规则
- 不安排只讲逻辑学史、只发术语表、当天不判断也不证明的一天
- 谈到算法正确时，要给出一个会让错误写法失败的具体输入`,
    teaching: `- 先给出可以判断对错的推理或论证，再写出今天的规则
- 日常句子译成命题时，写出否定，并检查否定有没有译窄或译宽
- 证明写明每一步用了哪条规则，或哪一个已经证过的结论
- 反例要具体到能逐条核对，并说明它违反了断言里的哪一条
- 跟踪算法时写出每一步之后的关键状态，不只给最终结果
- 指出常见谬误，如肯定后件、用一个特例代替证明、循环尚未结束就断言结果`,
  },
};

const formNames = (field: Field) => FIELDS[field].forms.map((f) => f.name).join("、");

const COMMON_FIELD_COMPONENTS: ComponentSeed[] = [
  {
    key: "common:outline:theory_arc",
    category: "rule",
    scope: "common",
    purpose: "outline",
    title: "推导课大纲：主线、阶段与递进",
    variables: ["goal", "totalDays", "skillLevel", "levelHint", "bookSpine", "roadmap", "bookStructure"],
    content: `把「{{goal}}」设计成一门 {{totalDays}} 天的课，学员每天上一课、推导或演算一次。学员水平：{{skillLevel}}（{{levelHint}}）。

【课程主线】所有课都沿着它往前走：
{{bookSpine}}

【课程阶段】第 d 天落在对应阶段内，每一阶段「必须讲到」的内容都要有课承担：
{{roadmap}}

【天与天的递进】
1. 每天都在前一天已经定义、证明或算出的结论上往前走一步
2. 今天用到的定义、定理和方法，前面必须已经讲过；没有讲过的，先安排一天讲
3. 每天写明今天结束时能说清、推导或算出什么，以及承接前面哪一天讲过的什么。大多承接上一天
4. 每天结尾留一个具体的问题，由下一天接着讲
5. 每一阶段的第一天接着上一阶段的结论，最后一天让理解上一个台阶

【排课】
1. 最后一天完成课程目标。天数少就只讲最核心的，天数多就多做综合练习和变式，不靠重复凑数
2. 每天的任务量能在 30 分钟左右完成，包含推导或演算
3. 相邻两天用不同的讲法；讲法跟着内容选，不按固定顺序轮换
4. 只用通行的定义、定理和公式；拿不准就不写

【同类好课怎样安排】只借鉴安排方式，不照搬目录，也不提到这些课程：
{{bookStructure}}`,
  },
  {
    key: "common:outline:theory_format",
    category: "format",
    scope: "common",
    purpose: "outline",
    title: "推导课大纲：JSON 输出格式",
    variables: ["totalDays"],
    content: `【输出格式】只返回 JSON 对象，不要输出任何其他文字：
{"o":[{"d":1,"t":"标题","obj":"学完能说清或推出什么","k":"词1, 词2","a":"今天结束时能说清或推出什么","p":0,"l":"承接的内容","f":"讲法","b":"今天讲什么","h":"留给下一天的问题"}]}

规则：
- user 消息指定了天数范围时只输出那些天，否则 o 恰好 {{totalDays}} 条；d 从 1 到 {{totalDays}}
- t：4-20 字，互不相似，写明今天讲的概念、定理或问题
- obj：不超过 20 字，写成能检查的结果；k：最多 3 个词
- a：不超过 20 字，写今天结束时能说清、推导或算出的东西
- p：承接第几天，必须小于 d；第 1 天写 0
- l：用到那一天讲过的定义、定理、方法或结论，不超过 25 字；第 1 天写空字符串
- f：从给出的讲法中选一个，只写名称
- b：不超过 45 字，写明今天讲什么、用什么例子
- h：不超过 25 字，是具体的问题；最后一天的 h 写空字符串
- 不要输出其他字段`,
  },
  {
    key: "common:theory_plan:rules",
    category: "rule",
    scope: "common",
    purpose: "outline",
    title: "推导课规划：阶段、主线与覆盖",
    variables: ["goal", "totalDays", "skillLevel", "levelHint", "orderOptions", "bookStructure"],
    content: `要开的课：「{{goal}}」，共 {{totalDays}} 天，学员每天上一课。学员水平：{{skillLevel}}（{{levelHint}}）。
现在只定课程结构，不排每天的内容。

【第一步：选推进方式】看「{{goal}}」学完要能推导和解决什么，从下面选最合适的一种，全课程只用这一种：
{{orderOptions}}

【第二步：定课程目标和主线】
1. 课程目标写成学完能独立推导、证明或解决的东西，能检查，不写「了解……」「掌握……」
2. 1-3 条贯穿课程的主线，如一个反复用到的核心概念、一类逐步变难的问题、一条定理的证明链；每条都随着课程往前推进

【第三步：分阶段】
1. 按所选主线分阶段，在需要新工具或新对象的地方切开。阶段名写具体要学会的东西，不用「基础」「进阶」「提高」「总结」
2. 分几个阶段看天数：7 天左右 2-3 个，14 天左右 3-4 个，30 天左右 4-6 个，60 天以上 6-10 个
3. 每个阶段写明：开始时学员能做什么，结束时能推导或解决什么；后一阶段接着前一阶段的结论
4. 每个阶段列出必须讲到的内容，写具体的定义、定理、方法或问题。对照所选方式「通常要讲到」的清单，主要内容不能缺；天数不够时，只留完成课程目标绕不开的
5. 各阶段的天数按分量给，不平均；必须讲到的条数不超过该阶段的天数；合计 {{totalDays}} 天
6. 范围很大就只选完成目标必需的，范围很小就多安排练习和变式，都不靠重复凑数
7. 水平高的学员，入门内容少给天数，把时间留给难点、证明和综合问题
8. 只写通行的定义、定理和公式

【同类好课怎样安排】只借鉴安排方式，不照搬目录，也不提到这些课程：
{{bookStructure}}`,
  },
  {
    key: "common:theory_plan:format",
    category: "format",
    scope: "common",
    purpose: "outline",
    title: "推导课规划：JSON 输出格式",
    variables: ["totalDays"],
    content: `【输出格式】只返回 JSON 对象，不要输出任何其他文字：
{"order":"推进方式的英文名","q":"课程目标：学完能推导或解决什么","threads":["主线"],"parts":[{"n":"阶段名","g":"从能做什么到能推导什么","days":3,"must":["必须讲到的内容"]}]}

规则：
- q 不超过 40 字；每条主线不超过 30 字
- n 不超过 20 字；g 不超过 50 字；must 每条不超过 20 字
- days 是正整数，各阶段合计 {{totalDays}}`,
  },
  {
    key: "common:content:theory_reader",
    category: "context",
    scope: "common",
    purpose: "content",
    title: "推导课正文：学员与讲法",
    content: `【你在上一门推导课】
整个计划是一门课，今天上其中一课。学员是主动来学的成年人，每天花一段时间推导或演算一次，全部学完就能做出课程目标里的事。写出来应该像一位好老师在旁边带着想，不像公式手册或知识点清单。

【怎样让人学会】
1. 开头直接说今天要弄清什么。user 消息写明第 1 天时，从今天的问题讲起，今天要用到的定义和结论直接讲清楚；之后各天再写它和【承接】里前一天结论的关系。不寒暄，不复述课程安排
2. 先给例子或问题，再给定义和定理：让学员先看见为什么需要它
3. 推导和证明写全步骤，每一步写明依据；先说思路，证完再回头看思路怎样落实
4. 讲清楚条件为什么不能少；能举反例就举反例
5. 只讲今天要用的内容；对照【课程目录】，后面会讲的不提前展开，前面讲过的不重讲，需要时用一句话提醒
6. 【贯穿课程的主线】与今天有关时，写出它今天推进到了哪里
7. 术语第一次出现时用一句话解释
8. 篇幅按【预计时长】定，30 分钟大约 2500-3500 字，含推导和练习；练习时间要算进去

【准确，不糊弄】
- 定义和定理写全条件；直觉说明和严格结论分开写
- 数值例子必须可以手算验证
- 公式用 $...$ 或 $$...$$；图要能帮助理解，不代替论证
- 拿不准的定理名称、条件和结论不写`,
  },
  {
    key: "common:content:theory_format",
    category: "format",
    scope: "common",
    purpose: "content",
    title: "推导课正文：每课结构",
    content: `【每课结构 · 必须遵守】
阅读页的目录来自 Markdown 二级标题（##）。

1. 正文写 4-7 个 ## 小节，数量和顺序由今天的内容决定，不套固定模板。标题写今天具体讲的事，不用「概述」「知识点」「总结」，不加编号
2. user 消息里有【昨日留下的问题】时，开头就接着讲它，不另写回顾。今天是第 1 天时，开头只讲今天要弄清的事
3. 正文中至少有一处让学员先自己试：猜结论、找错或独立完成一小步推导，然后再给出做法
4. 需要图才能看清关系、图像或几何时，在相应小节写出图，并在正文里说明从图上能读出什么、图在哪里会误导人
5. 正文最后一节停在【留给明天的问题】上：一个具体的问题。若今天是最后一天，就完成课程目标，并说明接下来可以怎样继续，不再留下一天
6. 正文之后依次写这些 ## 小节：
   - 「今日小结」：固定用这个标题，3-5 句，写明今天说清或推出了什么、用到哪几个关键定义或定理、最容易出错的一点，供下一课接着用
   - 「动手练习」：2 道题。一道在今天的结论上推进或换条件，一道换一个情境独立完成；每道都写明完成的标准。【最近答错的题】里有与今天相关的，就换个形式放进其中一道
   - 以「选读：」开头的一节：有值得了解但不影响今天目标的内容才写
   - 「参考答案」：给出关键步骤和依据，允许不同的正确写法
7. 不使用 # 一级标题；小节之间空一行`,
  },
  {
    key: "common:content:theory_diagram",
    category: "rule",
    scope: "common",
    purpose: "content",
    title: "推导课配图：公式、图表与示意图",
    content: `【配图怎样选】
- 函数图像、分布形状：用 mermaid 的 xychart-beta，写出坐标轴名称和若干关键点；正文里说明怎样读这张图
- 概念依赖、证明步骤、推导关系：用 flowchart TD 或 graph LR，节点用今天的术语
- 几何关系、受力、实验装置：medium 用 wanxiang；这类图可以有必要的符号、坐标轴和短标签，不要水印或 logo
- 公式本身用 $...$ 或 $$...$$ 写出，不要做成图片
- 全文 mermaid 最多 2 个，wanxiang 标记最多 1 个`,
  },
];

const FIELD_COMPONENTS: ComponentSeed[] = FIELD_KEYS.flatMap((field): ComponentSeed[] => {
  const { name, titleGuide, titleAvoid } = FIELDS[field];
  const { teacher, outline, teaching } = FIELD_PROMPTS[field];
  const typeKey = fieldTypeKey(field);
  return [
    {
      key: `field:theory_plan:${field}`,
      category: "role", scope: "type", typeKey: fieldPlanTypeKey(field), purpose: "outline",
      title: `${name}类课程规划规则`,
      content: `${teacher}现在你要为一门新课定结构。

【这类课的安排】
${outline}`,
    },
    {
      key: `field:outline:${field}`,
      category: "rule", scope: "type", typeKey, purpose: "outline",
      title: `${name}类大纲规则`,
      content: `${teacher}现在你要为一门新课排课。

【这类课的安排】
${outline}

【标题】${titleGuide}。不用${titleAvoid}

【可选的讲法】${formNames(field)}`,
    },
    {
      key: `field:content:${field}`,
      category: "rule", scope: "type", typeKey, purpose: "content",
      title: `${name}类正文讲法`,
      variables: ["skillLevel", "levelHint", "phaseName", "phaseGoal", "bookCraft"],
      content: `${teacher}

【学员水平】{{skillLevel}}（{{levelHint}}）
【课程走到这里】{{phaseName}}：{{phaseGoal}}

【这类课怎样讲】
${teaching}

【同类好课的经验】只借鉴讲法，不提到这些课程，也不照搬其中的例子：
{{bookCraft}}

【讲法说明】按 user 消息里的【今日讲法】来安排。没有给出时，选一种最适合今天内容、又和【昨日讲法】不同的：
${FIELDS[field].forms.map((f) => `- ${f.name}：${f.how}`).join("\n")}`,
    },
  ];
});

export const FIELD_PROMPT_COMPONENTS = [...COMMON_FIELD_COMPONENTS, ...FIELD_COMPONENTS];

const systemItems = (keys: string[]): TemplateSeed["items"] =>
  keys.map((componentKey, i) => ({ componentKey, slot: "system", sort: i + 1 }));

export const FIELD_TEMPLATES: TemplateSeed[] = FIELD_KEYS.flatMap((field): TemplateSeed[] => {
  const typeKey = fieldTypeKey(field);
  const name = FIELDS[field].name;
  return [
    {
      key: `outline:${typeKey}:plan`,
      typeKey: fieldPlanTypeKey(field),
      purpose: "outline",
      name: `抽象逻辑型·${name}-课程规划`,
      temperature: 0.4,
      maxTokens: 2500,
      responseFormat: "json_object",
      items: systemItems([`field:theory_plan:${field}`, "common:theory_plan:rules", "common:theory_plan:format"]),
    },
    {
      key: `outline:${typeKey}`,
      typeKey,
      purpose: "outline",
      name: `抽象逻辑型·${name}-大纲生成`,
      temperature: 0.4,
      maxTokens: 8000,
      responseFormat: "json_object",
      items: systemItems([`field:outline:${field}`, "common:outline:theory_arc", "common:outline:theory_format"]),
    },
    {
      key: `content:${typeKey}`,
      typeKey,
      purpose: "content",
      name: `抽象逻辑型·${name}-每日内容生成`,
      temperature: 0.4,
      maxTokens: 8192,
      responseFormat: "stream",
      items: systemItems([
        `field:content:${field}`,
        "common:content:theory_reader",
        "common:content:accuracy",
        "common:content:theory_format",
        "common:content:constraints",
        "common:content:mermaid",
        "common:content:theory_diagram",
        "common:content:illustration_mixed",
        "common:content:quiz_format",
      ]),
    },
  ];
});
