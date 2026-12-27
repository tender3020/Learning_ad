import { describe, expect, it } from "vitest";
import { buildDayContentPrompt, type DayContentPromptInput } from "./contentPrompt";

const input: DayContentPromptInput = {
  planGoal: "投资分析",
  dayNumber: 5,
  totalDays: 30,
  today: {
    title: "DCF 估值",
    goal: "能算出现值",
    keywords: "现金流, 折现率",
    phaseOrder: 3,
    phaseName: "案例拆解",
    prerequisites: "4",
    learningObjective: "能算出现值",
    estimatedMinutes: 45,
  },
  learningType: "model_apply",
  skillLevel: "l2",
};

describe("buildDayContentPrompt", () => {
  it("按大纲里保存的阶段取目标，而不是按天数推算", () => {
    expect(buildDayContentPrompt(input)).toContain("【阶段目标】深度拆解复杂现实案例");
  });

  it("写明时长，目标只出现一次，不输出纯数字的前置要求", () => {
    const prompt = buildDayContentPrompt(input);
    expect(prompt).toContain("【预计时长】45 分钟");
    expect(prompt.match(/能算出现值/g)).toHaveLength(1);
    expect(prompt).not.toContain("前置要求");
    expect(prompt).not.toContain("变体");
  });

  it("保留文字形式的前置要求", () => {
    const today = { ...input.today, prerequisites: "会算复利" };
    expect(buildDayContentPrompt({ ...input, today })).toContain("【前置要求】会算复利");
  });

  describe("带子类的计划", () => {
    const chapter: DayContentPromptInput = {
      ...input,
      planGoal: "苏轼传",
      learningType: "network_assoc",
      genre: "person",
      today: {
        ...input.today,
        phaseOrder: 2,
        phaseName: undefined,
        chapterForm: "关键抉择",
        beat: "1071 年自请离京",
        hook: "杭州能让他躲开吗",
      },
      prevDay: { title: "同年登科", goal: "", chapterForm: "场景开场", hook: "新法会找上他吗" },
      chapterTitles: ["同年登科", "西湖边的判官"],
    };

    it("给出写法、内容范围和前后悬念，阶段取子类的定义", () => {
      const prompt = buildDayContentPrompt(chapter);
      for (const line of [
        "请写第 5 章（全书共 30 章",
        "【当前阶段】成长与抉择",
        "【今天写哪一段】1071 年自请离京",
        "【今日写法】关键抉择",
        "【昨日写法】场景开场",
        "【昨日悬念】新法会找上他吗",
        "【留给明天的悬念】杭州能让他躲开吗",
        "【全书目录】1 同年登科；2 西湖边的判官",
      ]) {
        expect(prompt).toContain(line);
      }
      expect(prompt).not.toContain("【最后一章】");
    });

    it("有全书结构时给出问题、线索、位置和承接，阶段取自分部", () => {
      const prompt = buildDayContentPrompt({
        ...chapter,
        today: { ...chapter.today, anchor: "1071 年，35 岁", prerequisites: "第 4 章：反对新法" },
        bookPlan: {
          order: "life",
          question: "他为什么一再被贬",
          threads: ["与苏辙的往来", "与新党的冲突"],
          parts: [
            { name: "成名", goal: "从眉山到京城", days: 4, must: ["科举"] },
            { name: "外放", goal: "从朝廷到地方", days: 26, must: ["杭州"] },
          ],
        },
      });
      for (const line of [
        "【当前阶段】外放",
        "【承接】第 4 章：反对新法",
        "【全书要回答的问题】他为什么一再被贬",
        "【贯穿全书的线索】与苏辙的往来；与新党的冲突",
        "【推进方式】按一生推进",
        "【今天在主线上的位置】1071 年，35 岁",
      ]) {
        expect(prompt).toContain(line);
      }
      expect(prompt).not.toContain("前置要求");
    });

    it("最后一章收束全书，不留悬念", () => {
      const prompt = buildDayContentPrompt({ ...chapter, dayNumber: 30 });
      expect(prompt).toContain("【最后一章】今天要把全书讲完");
      expect(prompt).not.toContain("留给明天的悬念");
    });

    it("没有子类时不输出这些内容", () => {
      const prompt = buildDayContentPrompt({ ...chapter, genre: null });
      expect(prompt).toContain("请生成第 5 天");
      expect(prompt).not.toContain("今日写法");
      expect(prompt).not.toContain("悬念");
      expect(prompt).not.toContain("全书目录");
    });
  });
});

describe("操作逻辑型子类的计划", () => {
  it("按课程给出目标、成果、承接和上课方式", () => {
    const prompt = buildDayContentPrompt({
      planGoal: "Python 入门",
      dayNumber: 3,
      totalDays: 7,
      learningType: "operation_logic",
      genre: "language",
      skillLevel: "l1",
      today: {
        title: "用循环求和", goal: "", keywords: "", estimatedMinutes: 30, phaseOrder: 2,
        anchor: "能算出 1 到 100 的和", beat: "写一个循环累加的程序", chapterForm: "最短例子",
        hook: "怎样只加偶数", prerequisites: "第 2 天：会用 if 判断",
      },
      prevDay: { title: "判断闰年", goal: "", chapterForm: "先猜输出", hook: "判断要重复很多次怎么办" },
      bookPlan: {
        order: "basics", question: "能独立写出几十行的小程序", threads: ["一个计算器程序"],
        parts: [
          { name: "跑起来", goal: "写出第一个程序", days: 2, must: ["变量"] },
          { name: "基本功", goal: "会用循环", days: 5, must: ["循环"] },
        ],
      },
    });
    for (const line of [
      "请写第 3 天的课（共 7 天）",
      "【当前阶段】基本功",
      "【承接】第 2 天：会用 if 判断",
      "【课程目标】能独立写出几十行的小程序",
      "【推进方式】按语法的依赖推进",
      "【今天结束时的成果】能算出 1 到 100 的和",
      "【今日上课方式】最短例子",
      "【昨日留下的问题】判断要重复很多次怎么办",
    ]) {
      expect(prompt).toContain(line);
    }
    expect(prompt).not.toContain("全书");
  });
});

describe("抽象逻辑型子类的计划", () => {
  it("按推导课给出目标、结论、承接和讲法", () => {
    const prompt = buildDayContentPrompt({
      planGoal: "微积分入门",
      dayNumber: 3,
      totalDays: 7,
      learningType: "abstract_logic",
      genre: "math",
      skillLevel: "l1",
      today: {
        title: "极限的定义", goal: "", keywords: "", estimatedMinutes: 30, phaseOrder: 1,
        anchor: "能用 ε-δ 写出极限", beat: "从数列逼近走到函数极限", chapterForm: "正例和反例",
        hook: "极限存在时函数一定连续吗", prerequisites: "第 2 天：会算数列极限",
      },
      prevDay: { title: "数列的极限", goal: "", chapterForm: "先猜后证", hook: "函数的极限怎样说清楚" },
      bookPlan: {
        order: "concepts", question: "能独立写出极限和导数的定义并用于简单证明", threads: ["极限这一条主线"],
        parts: [
          { name: "极限", goal: "说清无限接近", days: 3, must: ["极限定义"] },
          { name: "导数", goal: "会用定义求导", days: 4, must: ["导数"] },
        ],
      },
    });
    for (const line of [
      "请写第 3 天的课（共 7 天）",
      "【当前阶段】极限",
      "【承接】第 2 天：会算数列极限",
      "【学完要能做什么】能独立写出极限和导数的定义并用于简单证明",
      "【推进方式】按概念的依赖推进",
      "【今天结束时能说清或推出什么】能用 ε-δ 写出极限",
      "【今日讲法】正例和反例",
      "【昨日留下的问题】函数的极限怎样说清楚",
    ]) {
      expect(prompt).toContain(line);
    }
    expect(prompt).not.toContain("全书");
    expect(prompt).not.toContain("上课方式");
  });

  it("第 1 天写明前面没有上过课，也不带入前一天", () => {
    const prompt = buildDayContentPrompt({
      planGoal: "Python 入门",
      dayNumber: 1,
      totalDays: 7,
      learningType: "operation_logic",
      genre: "language",
      skillLevel: "l1",
      today: {
        title: "用列表存成绩", goal: "", keywords: "", estimatedMinutes: 30, phaseOrder: 1,
        anchor: "能取出第一个成绩", beat: "把五个成绩存进列表", chapterForm: "最短例子",
        hook: "怎样按位置取成绩",
      },
      prevDay: { title: "用循环做事", goal: "", hook: "怎样存很多个数" },
    });
    expect(prompt).toContain("【第一天】今天是这门课的第一天，前面没有上过课");
    expect(prompt).not.toContain("昨日学习");
    expect(prompt).not.toContain("昨日留下的问题");
    expect(prompt).not.toContain("用循环做事");
  });
});
