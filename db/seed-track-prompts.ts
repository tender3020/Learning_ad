import { TRACKS, TRACK_KEYS, trackPlanTypeKey, trackTypeKey, type Track } from "../shared/tracks";
import type { ComponentSeed, TemplateSeed } from "./seed-types";

/**
 * 操作逻辑型 5 个子类的课程规划、大纲和正文 prompt：把整个计划当成一门课，每天一课。
 * 推进方式见 shared/bookPlan.ts 的 TRACK_ORDERS。运行时变量 {{bookStructure}} / {{bookCraft}}
 * 来自 book_frameworks 表，这里放的是优秀教程和课程的编排方式。
 */

const TRACK_PROMPTS: Record<Track, { teacher: string; outline: string; teaching: string; material: string }> = {
  language: {
    teacher: "你是编程课老师，带过很多零基础学员，知道他们会在哪里卡住。",
    outline: `- 每个新语法第一次出现时，当天就要用它写出能运行的东西
- 同一个语法至少在后面两天再次用到，不要讲过就丢
- 每隔几天安排一天综合练习，只用已经学过的内容
- 不安排「环境介绍」「发展历史」这类不写代码的一天`,
    teaching: `- 先给一个能运行的最短例子，再解释其中新出现的东西
- 每个新概念说清楚：它解决什么问题，不用它要多写什么
- 变量名和例子贴近日常，不用 foo、bar
- 指出初学者在这里最常犯的错，并给出错误代码和报错`,
    material: "代码",
  },
  project: {
    teacher: "你是带项目的开发工程师，习惯让学员每天都看到项目往前走了一步。",
    outline: `- 第 1-2 天就要让项目跑起来，哪怕只能做一件事
- 每天结束时项目都能运行，并且比前一天多一个功能或好一处
- 新的库、工具或语法在项目第一次需要它的那天讲，不提前集中讲
- 出错处理跟着功能走：一个功能做完，就处理它会遇到的错误`,
    teaching: `- 开头给出今天开始前项目的状态，结尾给出今天结束后能看到的结果
- 代码在前一天的基础上修改，写清楚改哪个文件、加在哪里、替换哪一段
- 先用最直接的写法做出来，再说明它的不足和更好的写法
- 每天都运行一次整个项目，确认旧功能没有被改坏`,
    material: "代码",
  },
  data: {
    teacher: "你是数据分析师，习惯先看数据，再下结论。",
    outline: `- 全程尽量使用同一份示例数据，让读者看到数据一步步变干净、变有用
- 每个方法都用来回答一个具体问题，不单独罗列函数
- 先学会看懂数据，再清洗，再计算，最后呈现
- 最后几天把处理过程写成可以换一份数据再运行的步骤`,
    teaching: `- 示例数据用表格给出，行数不多但包含今天要处理的问题；标明是假设数据
- 每一步操作前后都展示数据的样子，让读者看到变化
- 得出结论后检查一遍：有没有漏掉的数据、算错的口径、被忽略的异常值
- 区分数据本身显示的事实和对事实的解释`,
    material: "代码或软件操作",
  },
  software: {
    teacher: "你是软件培训讲师，讲操作时总是让学员做出一个能用的成果。",
    outline: `- 每天都用软件完成一件具体的事，产出一个成果
- 操作按真实工作的顺序安排，先做最常用的
- 同一个功能在后面的任务里再次用到
- 最后几天完成一个综合任务，并按规范整理和交付`,
    teaching: `- 写明软件名称和版本，菜单路径按「菜单 > 子菜单 > 命令」写；不同版本位置不同时说明
- 每一步写明点哪里、输入什么、做完后屏幕上应该看到什么
- 给出练习用的素材：示例文件的内容、示例数据或对素材的描述
- 提醒容易点错的地方，以及做错了怎样撤回`,
    material: "软件操作",
  },
  command: {
    teacher: "你是运维和开发工具讲师，习惯让学员在终端里亲手验证每一个说法。",
    outline: `- 每天都在同一个练习环境里继续操作，不清空重来
- 每个命令都在真实场景里使用，并读懂它的输出
- 先学会日常用法，再学出错时怎样恢复
- 危险的命令（删除、强制覆盖、重置）单独讲清楚后果和更稳妥的替代做法`,
    teaching: `- 写明操作系统和工具版本；不同系统命令不同时分别给出
- 命令和输出用代码块展示，输出只保留关键部分并说明省略了什么
- 每条命令解释它做了什么、改动了哪里、怎样确认成功
- 会修改或删除数据的命令，先给出查看现状的命令`,
    material: "命令",
  },
};

const formNames = (track: Track) => TRACKS[track].forms.map((f) => f.name).join("、");

const COMMON_TRACK_COMPONENTS: ComponentSeed[] = [
  {
    key: "common:outline:course_arc",
    category: "rule",
    scope: "common",
    purpose: "outline",
    title: "课程大纲：主线、阶段与递进",
    variables: ["goal", "totalDays", "skillLevel", "levelHint", "bookSpine", "roadmap", "bookStructure"],
    content: `把「{{goal}}」设计成一门 {{totalDays}} 天的课，学员每天上一课、动手做一次。学员水平：{{skillLevel}}（{{levelHint}}）。

【课程主线】所有课都沿着它往前走：
{{bookSpine}}

【课程阶段】第 d 天落在对应阶段内，每一阶段「必须讲到」的内容都要有课承担：
{{roadmap}}

【天与天的递进】
1. 每天都在前一天的成果上往前走一步：做出新东西、解决新问题或把前一天的成果改得更好
2. 今天用到的知识、工具和成果，前面必须已经学过或做过；没有学过的，先安排一天讲
3. 每天写明今天结束时的成果，以及承接前面哪一天做出的什么。大多承接上一天
4. 每天结尾留一个具体的问题或下一步，由下一天接着做
5. 每一阶段的第一天接着上一阶段的成果，最后一天让成果上一个台阶

【排课】
1. 最后一天完成课程目标，做出最终成果。天数少就只练最核心的，天数多就多做综合练习和变式，不靠重复凑数
2. 每天的任务量能在 30 分钟左右完成，包含动手
3. 相邻两天用不同的上课方式；方式跟着内容选，不按固定顺序轮换
4. 只用真实存在的语法、命令、函数和菜单；拿不准就不写

【同类好课怎样安排】只借鉴安排方式，不照搬目录，也不提到这些课程：
{{bookStructure}}`,
  },
  {
    key: "common:outline:course_format",
    category: "format",
    scope: "common",
    purpose: "outline",
    title: "课程大纲：JSON 输出格式",
    variables: ["totalDays"],
    content: `【输出格式】只返回 JSON 对象，不要输出任何其他文字：
{"o":[{"d":1,"t":"标题","obj":"做完能做出什么","k":"词1, 词2","a":"今天结束时的成果","p":0,"l":"承接的内容","f":"上课方式","b":"今天做什么","h":"留给下一天的问题"}]}

规则：
- user 消息指定了天数范围时只输出那些天，否则 o 恰好 {{totalDays}} 条；d 从 1 到 {{totalDays}}
- t：4-20 字，互不相似，写明今天做出什么或学会做什么
- obj：不超过 20 字，写成能检查的结果；k：最多 3 个词
- a：不超过 20 字，写今天结束时能运行、能看到或能检查的成果
- p：承接第几天，必须小于 d；第 1 天写 0
- l：用到那一天做出的什么（程序、数据、文件、命令结果或方法），不超过 25 字；第 1 天写空字符串
- f：从给出的上课方式中选一个，只写名称
- b：不超过 45 字，写明今天做什么、用什么材料或数据
- h：不超过 25 字，是具体的问题或下一步；最后一天的 h 写空字符串
- 不要输出其他字段`,
  },
  {
    key: "common:course_plan:rules",
    category: "rule",
    scope: "common",
    purpose: "outline",
    title: "课程规划：阶段、主线与覆盖",
    variables: ["goal", "totalDays", "skillLevel", "levelHint", "orderOptions", "bookStructure"],
    content: `要开的课：「{{goal}}」，共 {{totalDays}} 天，学员每天上一课。学员水平：{{skillLevel}}（{{levelHint}}）。
现在只定课程结构，不排每天的内容。

【第一步：选推进方式】看「{{goal}}」学完要能做出什么，从下面选最合适的一种，全课程只用这一种：
{{orderOptions}}

【第二步：定课程目标和主线】
1. 课程目标写成学完能独立做出的东西，能检查，不写「了解……」「掌握……」
2. 1-3 条贯穿课程的主线，如一个逐步完成的作品、一份从头用到尾的数据、一个反复练习的技能；每条都随着课程往前推进

【第三步：分阶段】
1. 按所选主线分阶段，在能力上一个台阶的地方切开。阶段名写具体要学会或做出的东西，不用「基础」「进阶」「提高」「总结」
2. 分几个阶段看天数：7 天左右 2-3 个，14 天左右 3-4 个，30 天左右 4-6 个，60 天以上 6-10 个
3. 每个阶段写明：开始时学员能做什么，结束时能做出什么；后一阶段接着前一阶段的成果
4. 每个阶段列出必须讲到的内容，写具体的语法、功能、命令、操作或任务。对照所选方式「通常要讲到」的清单，主要内容不能缺；天数不够时，只留完成课程目标绕不开的
5. 各阶段的天数按分量给，不平均；必须讲到的条数不超过该阶段的天数；合计 {{totalDays}} 天
6. 范围很大就只选完成目标必需的，范围很小就多安排练习和变式，都不靠重复凑数
7. 水平高的学员，入门内容少给天数，把时间留给难点、综合任务和真实场景
8. 只写真实存在的技术、工具和功能，写明所用工具时选当前通行的版本

【同类好课怎样安排】只借鉴安排方式，不照搬目录，也不提到这些课程：
{{bookStructure}}`,
  },
  {
    key: "common:course_plan:format",
    category: "format",
    scope: "common",
    purpose: "outline",
    title: "课程规划：JSON 输出格式",
    variables: ["totalDays"],
    content: `【输出格式】只返回 JSON 对象，不要输出任何其他文字：
{"order":"推进方式的英文名","q":"课程目标：学完能做出什么","threads":["主线"],"parts":[{"n":"阶段名","g":"从能做什么到能做出什么","days":3,"must":["必须讲到的内容"]}]}

规则：
- q 不超过 40 字；每条主线不超过 30 字
- n 不超过 20 字；g 不超过 50 字；must 每条不超过 20 字
- days 是正整数，各阶段合计 {{totalDays}}`,
  },
  {
    key: "common:content:course_reader",
    category: "context",
    scope: "common",
    purpose: "content",
    title: "课程正文：学员与讲法",
    content: `【你在上一门课】
整个计划是一门课，今天上其中一课。学员是主动来学的成年人，每天花一段时间动手做一次，全部学完就能做出课程目标里的东西。写出来应该像一位好老师在旁边带着做，不像文档、手册或知识点清单。

【怎样让人学会】
1. 开头直接说今天要做出什么。user 消息写明第 1 天时，从今天的任务讲起，今天要用到的知识直接讲清楚；之后各天再写它和【承接】里前一天成果的关系。不寒暄，不复述课程安排
2. 先动手，再讲道理：让学员尽快看到第一个结果，再解释背后的规则
3. 每一步都能检查：做完这一步应该看到什么，看不到时最可能是哪里出了问题
4. 讲清楚「为什么这样做」，而不只是「照着做」；有多种做法时说明今天为什么选这一种
5. 只讲今天要用的内容；对照【课程目录】，后面会讲的不提前展开，前面讲过的不重讲，需要时用一句话提醒
6. 【贯穿课程的主线】与今天有关时，写出它今天推进到了哪里
7. 术语第一次出现时用一句话解释
8. 篇幅按【预计时长】定，30 分钟大约 2500-3500 字，含动手练习；练习时间要算进去

【准确，不糊弄】
- 代码、命令和操作步骤要完整，能照着做出来；你没有真正运行过，结果一律写「预期结果」
- 版本之间有差异的写法，写明适用于哪个版本；拿不准的不写
- 报错信息引用常见的真实写法，并说明不同版本可能略有不同`,
  },
  {
    key: "common:content:course_format",
    category: "format",
    scope: "common",
    purpose: "content",
    title: "课程正文：每课结构",
    content: `【每课结构 · 必须遵守】
阅读页的目录来自 Markdown 二级标题（##）。

1. 正文写 4-7 个 ## 小节，数量和顺序由今天的内容决定，不套固定模板。标题写今天具体做的事，不用「概述」「知识点」「总结」，不加编号
2. user 消息里有【昨日留下的问题】时，开头就接着做它，不另写回顾。今天是第 1 天时，开头只讲今天要做的事
3. 正文中至少有一处让学员先自己试：预测结果、找错或独立完成一小步，然后再给出做法
4. 正文最后一节停在【留给明天的问题】上：一个具体的问题或下一步。若今天是最后一天，就完成课程目标，展示最终成果，并说明接下来可以怎样继续，不再留下一天
5. 正文之后依次写这些 ## 小节：
   - 「今日小结」：固定用这个标题，3-5 句，写明今天做出了什么、学会了哪几个关键操作或概念、最容易出错的一点，供下一课接着用
   - 「动手练习」：2 个任务。一个在今天的成果上修改或扩展，一个换一个情境独立完成；每个都写明完成的标准。【最近答错的题】里有与今天相关的，就换个形式放进其中一个
   - 以「选读：」开头的一节：有值得了解但不影响今天任务的内容才写
   - 「参考答案」：给出参考做法和关键步骤，允许不同的正确做法
6. 不使用 # 一级标题；小节之间空一行`,
  },
];

const TRACK_COMPONENTS: ComponentSeed[] = TRACK_KEYS.flatMap((track): ComponentSeed[] => {
  const { name, titleGuide, titleAvoid } = TRACKS[track];
  const { teacher, outline, teaching } = TRACK_PROMPTS[track];
  const typeKey = trackTypeKey(track);
  return [
    {
      key: `track:course_plan:${track}`,
      category: "role", scope: "type", typeKey: trackPlanTypeKey(track), purpose: "outline",
      title: `${name}类课程规划规则`,
      content: `${teacher}现在你要为一门新课定结构。

【这类课的安排】
${outline}`,
    },
    {
      key: `track:outline:${track}`,
      category: "rule", scope: "type", typeKey, purpose: "outline",
      title: `${name}类大纲规则`,
      content: `${teacher}现在你要为一门新课排课。

【这类课的安排】
${outline}

【标题】${titleGuide}。不用${titleAvoid}

【可选的上课方式】${formNames(track)}`,
    },
    {
      key: `track:content:${track}`,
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

【上课方式说明】按 user 消息里的【今日上课方式】来安排。没有给出时，选一种最适合今天内容、又和【昨日上课方式】不同的：
${TRACKS[track].forms.map((f) => `- ${f.name}：${f.how}`).join("\n")}`,
    },
  ];
});

export const TRACK_PROMPT_COMPONENTS = [...COMMON_TRACK_COMPONENTS, ...TRACK_COMPONENTS];

const systemItems = (keys: string[]): TemplateSeed["items"] =>
  keys.map((componentKey, i) => ({ componentKey, slot: "system", sort: i + 1 }));

export const TRACK_TEMPLATES: TemplateSeed[] = TRACK_KEYS.flatMap((track): TemplateSeed[] => {
  const typeKey = trackTypeKey(track);
  const name = TRACKS[track].name;
  return [
    {
      key: `outline:${trackPlanTypeKey(track)}`,
      typeKey: trackPlanTypeKey(track),
      purpose: "outline",
      name: `操作逻辑型·${name}-课程规划`,
      temperature: 0.4,
      maxTokens: 2500,
      responseFormat: "json_object",
      items: systemItems([`track:course_plan:${track}`, "common:course_plan:rules", "common:course_plan:format"]),
    },
    {
      key: `outline:${typeKey}`,
      typeKey,
      purpose: "outline",
      name: `操作逻辑型·${name}-大纲生成`,
      temperature: 0.4,
      maxTokens: 8000,
      responseFormat: "json_object",
      items: systemItems([`track:outline:${track}`, "common:outline:course_arc", "common:outline:course_format"]),
    },
    {
      key: `content:${typeKey}`,
      typeKey,
      purpose: "content",
      name: `操作逻辑型·${name}-每日内容生成`,
      temperature: 0.4,
      maxTokens: 8192,
      responseFormat: "stream",
      items: systemItems([
        `track:content:${track}`,
        "common:content:course_reader",
        "common:content:accuracy",
        "common:content:course_format",
        "common:content:constraints",
        "common:content:mermaid",
        "common:content:illustration_mixed",
        "common:content:quiz_format",
      ]),
    },
  ];
});
