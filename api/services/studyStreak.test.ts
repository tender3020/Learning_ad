import { describe, expect, it } from "vitest";
import { countStreak } from "./studyStreak";

describe("countStreak", () => {
  it("今天总是算一天", () => {
    expect(countStreak([])).toBe(1);
    expect(countStreak([0])).toBe(1);
  });

  it("遇到断档即停止", () => {
    expect(countStreak([0, 1, 2, 4, 5])).toBe(3);
    expect(countStreak([2, 3])).toBe(1);
  });

  it("最多算 7 天", () => {
    expect(countStreak([0, 1, 2, 3, 4, 5, 6, 7, 8])).toBe(7);
  });
});
