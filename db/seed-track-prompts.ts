import { TRACKS, TRACK_KEYS, trackPlanTypeKey, trackTypeKey, type Track } from "../shared/tracks";
import type { ComponentSeed, TemplateSeed } from "./seed-types";

/**
 * 操作逻辑型 5 个子类的课程规划、大纲和正文 prompt：把整个计划当成一门课，每天一课。
 * 推进方式见 shared/bookPlan.ts 的 TRACK_ORDERS。运行时变量 {{bookStructure}} / {{bookCraft}}
 * 来自 book_frameworks 表，这里放的是优秀教程和课程的编排方式。
 */

const TRACK_PROMPTS: Record<Track, { teacher: string; outline: string; teaching: string }> = {
  language: {
    teacher: "你是编程课老师，习惯让学员先看到程序跑出结果，再讲这个写法为什么这样写。",
    outline: `- 每个新写法第一次出现的那天，就要用它写出能运行的程序，并给出运行结果
- 同一个写法在后面至少两天的程序里再次出现，不要讲过就不再用
- 每隔几天安排一天只使用已经学过的写法，把它们合进一个小程序
- 不安排只介绍历史、只列语法表、当天写不出程序的一天
- 报错是课程内容：至少安排几次从真实报错读到改好`,
    teaching: `- 先给能运行的最短程序和输出，再指出今天新出现的那一处
- 每个新写法都说明：不用它时原来要怎样写，用了它之后少了什么麻烦
- 例子用日常的数据和名字，不用 foo、bar，也不用和今天无关的长代码
- 给出一段初学者会写错的代码和对应报错，说明报错里哪一句指向原因
- 当天结束时让读者改一处输入或条件，确认程序的输出跟着变`,
  },
  project: {
    teacher: "你是带项目的开发者，每天结束时都要让学员看到项目比开始时多做成了一件事。",
    outline: `- 前两天之内项目必须能启动，并且至少完成一件核心的事
- 每天结束时项目仍能运行，并且比前一天多一个功能，或修好一处会影响使用的问题
- 新的库、语法或工具只在项目第一次需要它的那天讲
- 一个功能做完的当天或第二天，就处理它会遇到的空数据和错误操作
- 每隔几天安排一次从启动到当前功能的完整重跑，确认旧功能还在`,
    teaching: `- 开头写明今天开始前项目能做什么，结尾写明今天结束后能看到的结果
- 代码写明放在哪个文件、加在哪里、替换哪一段；不要只贴最终文件却不说改动
- 先用最直接的办法做出功能，再指出这样写在什么情况下会出问题
- 每天至少完整运行一次项目，旧功能的结果也要看到
- 失败时写明先看哪里：报错、日志，还是某一步的输出`,
  },
  data: {
    teacher: "你是做数据分析的人，任何结论都要能回到表里的具体行列。",
    outline: `- 尽量从头到尾使用同一份示例数据，让读者看见它怎样一步步变得能回答问题
- 每个方法都用来回答一个具体问题，不单独开一天罗列函数或菜单
- 顺序是先看懂原表，再清洗和整理，再计算，最后才呈现和解释
- 每个阶段结束时都留下一张可以交给下一步使用的表
- 最后几天把步骤写成换一份同类数据仍能再跑的查询或脚本`,
    teaching: `- 示例数据用表格给出，行数不多，但要包含今天要处理的问题；标明是假设数据
- 每一步都展示处理前和处理后的表，标出改动的行列
- 结论后面写清口径：统计的是哪些行、哪个时间、哪个单位
- 算出结果后检查漏行、重复、异常值和单位，检查结果也写出来
- 分开写「表里看到的事实」和「你对这个事实的解释」`,
  },
  software: {
    teacher: "你是软件操作讲师，一堂课结束时学员手里要有一份能打开的成果。",
    outline: `- 每天都用这款软件完成一件具体的事，并留下能保存、能再次打开的成果
- 操作按真实工作的顺序安排，先做完成任务必需的，不按菜单逐项参观
- 同一个操作在后面的任务里再次用到，并提高一点要求
- 至少安排一次故意做错再撤回，让学员知道怎样回到正确状态
- 最后几天完成一个综合任务，按交付要求检查并导出`,
    teaching: `- 写明软件名称和版本；菜单路径按「菜单 > 子菜单 > 命令」写，版本不同时说明
- 每一步只做一个动作，写明点哪里、输入什么、做完后屏幕上应看到什么
- 给出练习素材：示例文件的内容、示例数据，或对素材的具体描述
- 指出最容易点错的位置，以及点错后怎样撤回
- 结束前按今天的完成标准检查成果，不合格的地方当场改`,
  },
  command: {
    teacher: "你是带人使用命令行和开发工具的讲师，每个说法都要能在终端里当场验证。",
    outline: `- 整门课使用同一个练习环境，每天接着前一天留下的目录、仓库或服务继续
- 每个命令都放进一件要完成的事里，并读懂它的输出，不按字母表罗列命令
- 先学会查看现状和日常操作，再学出错后怎样恢复
- 删除、强制覆盖、重置这类命令单独讲清后果，并给出更稳妥的做法
- 最后几天安排一次从故障现象恢复到可用状态的完整过程`,
    teaching: `- 写明操作系统和工具版本；不同系统命令不同时分别给出
- 命令和输出放在代码块里；输出只留关键部分，并说明省略了什么
- 每条会改动状态的命令之前，先给出查看现状的命令
- 每条命令之后说明：它改了什么，用哪条命令确认已经成功
- 失败时先读输出，再决定下一步，不靠反复重试碰运气`,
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
