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
});
