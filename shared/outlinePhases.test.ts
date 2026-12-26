import { describe, expect, it } from "vitest";
import { allocatePhases } from "./outlinePhases";
import { LEARNING_TYPES } from "./typeEngine";

const days = (...args: Parameters<typeof allocatePhases>) =>
  allocatePhases(...args).map((p) => p.dayCount);

describe("allocatePhases", () => {
  it.each(LEARNING_TYPES)("%s 在各水平和周期下天数总和不变，每阶段至少 1 天", (type) => {
    for (const skillLevel of ["l1", "l3", "l4", "l5"]) {
      for (const total of [7, 14, 30, 90]) {
        const counts = days(type, total, { skillLevel, goal: "英语口语" });
        expect(counts.reduce((a, b) => a + b, 0)).toBe(total);
        expect(Math.min(...counts)).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("水平越高，入门阶段越短", () => {
    const [beginner] = days("operation_logic", 90, { skillLevel: "l1" });
    const [advanced] = days("operation_logic", 90, { skillLevel: "l5" });
    expect(advanced).toBeLessThan(beginner);
  });

  it("实践类的安全阶段不随水平缩短", () => {
    expect(days("practical", 30, { skillLevel: "l5" })).toEqual(days("practical", 30));
  });

  it("语言目标指向词汇时，词汇阶段天数最多", () => {
    const counts = days("language", 30, { goal: "托福词汇突破" });
    expect(counts[1]).toBe(Math.max(...counts));
    expect(days("network_assoc", 30, { goal: "词汇" })).toEqual(days("network_assoc", 30));
  });
});
