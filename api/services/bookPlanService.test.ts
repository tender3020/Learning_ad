import { describe, expect, it } from "vitest";
import { allocatePhases } from "@shared/outlinePhases";
import { bookPlanSchema, parseBookPlan, splitChapters } from "./bookPlanService";

const raw = (parts: unknown, order = "life") => JSON.stringify({ order, q: "为什么", threads: ["线索"], parts });
const part = (n: string, days: unknown, must: unknown = [`${n}的事`]) => ({ n, g: `${n}的变化`, days, must });

describe("parseBookPlan", () => {
  it("各部天数按比例调整到合计总天数，每部至少一天", () => {
    const plan = parseBookPlan(raw([part("甲", 1), part("乙", 40), part("丙", "9")]), "person", 7)!;
    expect(plan.parts.map((p) => p.days).reduce((a, b) => a + b)).toBe(7);
    expect(Math.min(...plan.parts.map((p) => p.days))).toBe(1);
    expect(bookPlanSchema.safeParse(plan).success).toBe(true);
  });

  it("没有列出必须讲到的内容时用部的目标代替", () => {
    const plan = parseBookPlan("```json\n" + raw([part("甲", 3, null)]) + "\n```", "person", 3)!;
    expect(plan.parts[0].must).toEqual(["甲的变化"]);
  });

  it.each([
    ["不是 JSON", "全书规划"],
    ["没有分部", raw([])],
    ["分部比章数多", raw([part("甲", 1), part("乙", 1), part("丙", 1), part("丁", 1)])],
    ["推进方式属于别的子类", raw([part("甲", 3)], "matter")],
  ])("%s 时返回 null", (_name, content) => {
    expect(parseBookPlan(content, "person", 3)).toBeNull();
  });
});

describe("splitChapters", () => {
  const split = (totalDays: number, parts: Array<{ days: number; must: string[] }>) =>
    splitChapters(
      allocatePhases("network_assoc", totalDays, {
        genre: "person",
        bookPlan: {
          order: "life",
          question: "",
          threads: [],
          parts: parts.map((p, i) => ({ ...p, name: `部${i}`, goal: "" })),
        },
      }),
      15,
    );

  it("短的分部合成一批，不在分部中间切开", () => {
    const batches = split(30, [6, 7, 8, 9].map((days) => ({ days, must: ["x"] })));
    expect(batches.map((b) => [b.from, b.to])).toEqual([
      [1, 13],
      [14, 21],
      [22, 30],
    ]);
  });

  it("长的分部拆开，必须讲到的内容各批不重复也不遗漏", () => {
    const must = ["a", "b", "c", "d", "e"];
    const batches = split(45, [
      { days: 40, must },
      { days: 5, must: ["z"] },
    ]);
    expect(batches.map((b) => [b.from, b.to])).toEqual([
      [1, 14],
      [15, 27],
      [28, 40],
      [41, 45],
    ]);
    expect(batches.slice(0, 3).flatMap((b) => b.must)).toEqual(must);
    expect(batches[3].must).toEqual([]);
  });
});
