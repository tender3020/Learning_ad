import type { ChapterForm, GenreDefinition } from "./genres";

/**
 * 操作逻辑型的 5 个子类。每个子类按「一门课」来规划：先定最终做出什么、分几个阶段，
 * 再排每天的任务，每天都在前一天的成果上往前走一步。
 * 没有子类时继续使用 operation_logic 的通用阶段和模板。
 */
export type Track = "language" | "project" | "data" | "software" | "command";

/** 与网络关联型的子类同一结构：固定分段、标题写法和上课方式 */
export type TrackDefinition = GenreDefinition;

/** 各类课通用的上课方式；每个子类再加两种自己的 */
const COMMON_FORMS: ChapterForm[] = [
  { name: "跟着做", how: "先说今天要做出什么，再一步步带读者做出来，每一步都能单独检查做对没有" },
  { name: "先猜再验", how: "先给一个小例子让读者预测结果，再动手验证，用预测和实际的差别引出今天的内容" },
  { name: "改错", how: "给出一段有真实错误的代码或操作，让读者先找错、说出为什么错，再改对" },
  { name: "自己做", how: "只给任务和验收标准，读者先自己做，再对照参考做法，说明差别在哪里" },
  { name: "对比两种做法", how: "同一个任务用两种方法完成，比较写法、结果和适用场合，说明什么时候选哪种" },
  { name: "拆开看", how: "把一段能运行的代码或一个做好的结果拆开，逐部分说明它在做什么、为什么这样写" },
];

export const TRACKS: Record<Track, TrackDefinition> = {
  language: {
    name: "编程语言",
    desc: "学会一门编程语言，能自己写程序",
    titleGuide: "语法点加上用它做出的东西，如「用循环算出 1 到 100 的和」「函数：把重复的代码收起来」",
    titleAvoid: "「基础语法」「进阶知识」这类笼统标题",
    phases: [
      { name: "跑起来", goal: "装好环境，写出第一个能运行的程序", weight: 10, difficulty: "basic", topicHints: ["环境与运行", "输出与变量", "第一个小程序"] },
      { name: "基本功", goal: "掌握数据、判断和循环，能写几十行的程序", weight: 30, difficulty: "basic", topicHints: ["数据类型", "条件判断", "循环"] },
      { name: "组织代码", goal: "用函数和数据结构把程序拆开、整理好", weight: 30, difficulty: "intermediate", topicHints: ["函数", "常用数据结构", "读写文件"] },
      { name: "写出像样的程序", goal: "处理错误、使用库，独立完成一个小项目", weight: 30, difficulty: "advanced", topicHints: ["错误处理", "常用库", "综合小项目"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "从报错学起", how: "从一个初学者常遇到的报错开始，读懂报错信息，找到原因，改好后再讲背后的规则" },
      { name: "小作品", how: "用今天和前面学过的内容做一个能运行的小东西，如一个小游戏或小工具，边做边补需要的知识" },
    ],
  },
  project: {
    name: "项目实战",
    desc: "用编程做出一个具体的东西",
    titleGuide: "今天给项目加上的功能或解决的问题，如「让待办事项存进文件」「接口返回第一批数据」",
    titleAvoid: "「项目介绍」「功能完善」这类看不出做了什么的标题",
    phases: [
      { name: "最小版本", goal: "搭好项目，做出第一个能运行的最小版本", weight: 20, difficulty: "basic", topicHints: ["项目结构", "核心数据", "最小可运行版本"] },
      { name: "核心功能", goal: "逐个做出项目的主要功能", weight: 40, difficulty: "intermediate", topicHints: ["主要功能", "数据保存", "用户操作"] },
      { name: "稳定与完善", goal: "处理出错情况，补齐细节，让项目可靠", weight: 20, difficulty: "intermediate", topicHints: ["错误处理", "边界情况", "测试"] },
      { name: "交付", goal: "整理、部署或打包，并留下可以继续扩展的方向", weight: 20, difficulty: "advanced", topicHints: ["整理代码", "部署或打包", "扩展方向"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "先跑通再改好", how: "先用最直接的办法让功能跑起来，再指出第一版的问题并改进，说明为什么值得改" },
      { name: "排查一次故障", how: "故意制造或还原一个真实的故障，按定位、假设、验证、修复的顺序查出来" },
    ],
  },
  data: {
    name: "数据处理",
    desc: "用 SQL、Excel、Python 等处理和分析数据",
    titleGuide: "用数据回答的问题或完成的处理，如「哪个月的销售额最高」「把日期列统一成同一种格式」",
    titleAvoid: "「函数介绍」「数据分析基础」这类只讲工具不碰数据的标题",
    phases: [
      { name: "认识数据", goal: "拿到数据，看清它的结构和问题", weight: 20, difficulty: "basic", topicHints: ["导入数据", "查看结构", "发现脏数据"] },
      { name: "整理数据", goal: "清洗、转换、合并，得到能分析的数据", weight: 30, difficulty: "intermediate", topicHints: ["清洗", "转换", "合并与分组"] },
      { name: "分析与呈现", goal: "算出结果，用表格或图表回答问题", weight: 30, difficulty: "intermediate", topicHints: ["统计计算", "图表", "回答问题"] },
      { name: "自动化与复用", goal: "把处理过程写成可以重复运行的步骤", weight: 20, difficulty: "advanced", topicHints: ["写成脚本或查询", "换一份数据再跑", "检查结果"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "从一个问题出发", how: "先提出一个要用数据回答的问题，再一步步处理数据得到答案，最后检查答案是否可信" },
      { name: "找出数据的坑", how: "从一处看起来正常、实际有问题的数据入手，说明它会怎样让结论出错，再修好" },
    ],
  },
  software: {
    name: "软件操作",
    desc: "学会使用一款软件，做出具体的成果",
    titleGuide: "用软件完成的一件事，如「用数据透视表按部门汇总」「给照片调出统一的色调」",
    titleAvoid: "「界面介绍」「功能概览」这类不产生成果的标题",
    phases: [
      { name: "上手", goal: "熟悉界面和最常用的操作，做出第一个成果", weight: 20, difficulty: "basic", topicHints: ["界面与基本操作", "第一个成果"] },
      { name: "核心功能", goal: "掌握完成主要任务所需的功能", weight: 40, difficulty: "intermediate", topicHints: ["常用功能", "效率技巧"] },
      { name: "综合任务", goal: "把多个功能组合起来，完成完整的任务", weight: 25, difficulty: "intermediate", topicHints: ["组合功能", "完整作品"] },
      { name: "规范与交付", goal: "按规范整理成果，输出或交付", weight: 15, difficulty: "advanced", topicHints: ["规范与检查", "导出与交付"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "照着成品做", how: "先展示一个做好的成品，再拆成几步带读者做出来，每步说明做到什么程度算对" },
      { name: "改一份别人的文件", how: "给一份有问题的文件或作品，让读者找出不符合要求的地方并改好" },
    ],
  },
  command: {
    name: "命令行与工具",
    desc: "命令行、Git、Docker、Linux 等开发工具",
    titleGuide: "用命令完成的一件事，如「撤销一次错误的提交」「用 ssh 登录服务器并查看日志」",
    titleAvoid: "「命令大全」「工具简介」这类罗列式标题",
    phases: [
      { name: "装好并用起来", goal: "安装配置，完成最基本的操作", weight: 20, difficulty: "basic", topicHints: ["安装与配置", "基本命令"] },
      { name: "日常用法", goal: "掌握日常工作中最常用的操作", weight: 35, difficulty: "intermediate", topicHints: ["常用操作", "查看与排查"] },
      { name: "组合与自动化", goal: "把多个命令组合起来，处理真实的工作场景", weight: 25, difficulty: "intermediate", topicHints: ["组合命令", "脚本", "真实场景"] },
      { name: "出错与恢复", goal: "看懂常见错误，能恢复和排查", weight: 20, difficulty: "advanced", topicHints: ["常见错误", "恢复", "排查思路"] },
    ],
    forms: [
      ...COMMON_FORMS,
      { name: "还原一次事故", how: "从一个常见的事故现场开始（如误删、冲突、服务起不来），一步步查清原因并恢复" },
      { name: "看懂输出", how: "运行命令后逐段读懂输出的含义，再说下一步该做什么" },
    ],
  },
};

export const TRACK_KEYS = Object.keys(TRACKS) as [Track, ...Track[]];

/** 子类只属于操作逻辑型；其他类型或无法识别的值一律返回 null */
export function resolveTrack(learningType: string | null | undefined, track: string | null | undefined): Track | null {
  if (learningType !== "operation_logic") return null;
  return TRACK_KEYS.find((key) => key === track) ?? null;
}

/** 模板和片段在 prompt 表里的 type_key，如 operation_logic:language */
export function trackTypeKey(track: Track): string {
  return `operation_logic:${track}`;
}

/** 课程规划是大纲的第一步，与大纲共用 purpose，用单独的 type_key 区分 */
export function trackPlanTypeKey(track: Track): string {
  return `${trackTypeKey(track)}:plan`;
}
