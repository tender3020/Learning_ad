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
