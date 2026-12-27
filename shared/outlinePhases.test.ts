import { describe, expect, it } from "vitest";
import { GENRE_KEYS, GENRES, resolveGenre } from "./genres";
import { TRACKS, TRACK_KEYS, resolveTrack } from "./tracks";
import { FIELDS, FIELD_KEYS, resolveField } from "./fields";
import { allocatePhases, formatPhaseRoadmap } from "./outlinePhases";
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

describe("网络关联型子类", () => {
  it.each(GENRE_KEYS)("%s 用自己的分段，天数总和不变，水平高也不缩短开头", (genre) => {
    for (const total of [7, 30, 90]) {
      const phases = allocatePhases("network_assoc", total, { genre, skillLevel: "l5" });
      expect(phases.map((p) => p.name)).toEqual(GENRES[genre].phases.map((p) => p.name));
      expect(phases.at(-1)?.endDay).toBe(total);
      expect(phases).toEqual(allocatePhases("network_assoc", total, { genre }));
    }
  });

  it("天数少于分段数时，路线图不列出 0 天的分段", () => {
    const roadmap = formatPhaseRoadmap(allocatePhases("network_assoc", 2, { genre: "person" }));
    expect(roadmap).not.toContain("共0天");
  });

  it("子类只对网络关联型生效，未知值按通用处理", () => {
    expect(resolveGenre("network_assoc", "law")).toBe("law");
    expect(resolveGenre("model_apply", "law")).toBeNull();
    expect(resolveGenre("network_assoc", "philosophy")).toBeNull();
    expect(resolveGenre("network_assoc", null)).toBeNull();
  });

  it.each(TRACK_KEYS)("操作逻辑型 %s 用自己的分段，天数总和不变", (track) => {
    for (const total of [2, 7, 30, 90]) {
      const phases = allocatePhases("operation_logic", total, { genre: track, skillLevel: "l5" });
      expect(phases.map((p) => p.name)).toEqual(TRACKS[track].phases.map((p) => p.name));
      expect(phases.reduce((n, p) => n + p.dayCount, 0)).toBe(total);
    }
    expect(resolveTrack("operation_logic", track)).toBe(track);
    expect(resolveTrack("network_assoc", track)).toBeNull();
    expect(resolveGenre("operation_logic", "person")).toBeNull();
  });

  it.each(FIELD_KEYS)("抽象逻辑型 %s 用自己的分段，天数总和不变", (field) => {
    for (const total of [2, 7, 30, 90]) {
      const phases = allocatePhases("abstract_logic", total, { genre: field, skillLevel: "l5" });
      expect(phases.map((p) => p.name)).toEqual(FIELDS[field].phases.map((p) => p.name));
      expect(phases.reduce((n, p) => n + p.dayCount, 0)).toBe(total);
    }
    expect(resolveField("abstract_logic", field)).toBe(field);
    expect(resolveField("operation_logic", field)).toBeNull();
    expect(resolveTrack("abstract_logic", "language")).toBeNull();
  });
});
