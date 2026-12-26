import { describe, expect, it } from "vitest";
import { extractLessonSummary, formatLearnerContext, pickOpenMistakes } from "./learnerContext";

describe("学习者上下文", () => {
  it("只取今日小结，去掉配图和隐藏注释", () => {
    const markdown = `## 折现为什么成立\n正文\n\n## 今日小结\nr 是折现率。\n\n![图](/uploads/a.png)\n<!-- illustration: {} -->\n\n## 参考答案\n答案`;
    expect(extractLessonSummary(markdown)).toBe("r 是折现率。");
    expect(extractLessonSummary("## 甲\n1\n\n## 乙\n2")).toBe("");
  });

  it("后来答对的题不再算错题", () => {
    const answers = [
      { dayNumber: 2, question: "甲", isCorrect: "true" as const },
      { dayNumber: 2, question: "乙", isCorrect: "false" as const },
      { dayNumber: 2, question: "甲", isCorrect: "false" as const },
    ];
    expect(pickOpenMistakes(answers)).toEqual([{ dayNumber: 2, question: "乙" }]);
  });

  it("没有记录时返回空串，过长的题干截断", () => {
    expect(formatLearnerContext({ lessons: [], mistakes: [], yesterdaySummary: "" })).toBe("");
    const text = formatLearnerContext({
      lessons: [{ dayNumber: 1, title: "复利" }],
      mistakes: [{ dayNumber: 1, question: "题".repeat(200) }],
      yesterdaySummary: "",
    });
    expect(text).toContain("【已学内容】第 1 天 复利");
    expect(text).toContain(`${"题".repeat(80)}…`);
    expect(text).not.toContain("昨日小结");
  });
});
