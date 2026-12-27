import { describe, expect, it } from "vitest";
import {
  BOOK_ORDERS,
  findOutOfOrderDays,
  formatBookSpine,
  formatOrderOptions,
  TRACK_ORDERS,
  FIELD_ORDERS,
  parseAnchorYear,
  resolveBookPlan,
  type BookPlan,
} from "./bookPlan";
import { GENRE_KEYS } from "./genres";
import { TRACK_KEYS } from "./tracks";
import { FIELD_KEYS } from "./fields";
import { allocatePhases, formatBookParts } from "./outlinePhases";

const plan: BookPlan = {
  order: "life",
  question: "他为什么一再被贬",
  threads: ["与苏辙的往来"],
  parts: [
    { name: "成名", goal: "从眉山到京城", days: 3, must: ["科举", "丁忧"] },
    { name: "贬谪", goal: "从名臣到罪官", days: 7, must: ["乌台诗案"] },
  ],
};

describe("推进方式", () => {
  it.each(GENRE_KEYS)("%s 至少有两种推进方式，key 不重复，都写进选择说明", (genre) => {
    const orders = BOOK_ORDERS[genre];
    expect(orders.length).toBeGreaterThanOrEqual(2);
    expect(new Set(orders.map((o) => o.key)).size).toBe(orders.length);
    const options = formatOrderOptions(genre);
    for (const order of orders) {
      expect(options).toContain(`${order.key}（${order.name}）`);
      expect(options).toContain(order.cover);
    }
  });

  it("子类改选或推进方式不存在时不用原来的全书结构", () => {
    expect(resolveBookPlan("person", plan)).toBe(plan);
    expect(resolveBookPlan("law", plan)).toBeNull();
    expect(resolveBookPlan(null, plan)).toBeNull();
    expect(resolveBookPlan("person", { ...plan, order: "x" })).toBeNull();
  });

  it("有结构时只给选定的方式，没有时列出全部让模型选", () => {
    const spine = formatBookSpine("person", plan);
    expect(spine).toContain("按一生推进");
    expect(spine).toContain("他为什么一再被贬");
    expect(spine).not.toContain("按人物相继登场推进");
    expect(formatBookSpine("person", null)).toContain("按人物相继登场推进");
  });

  it("分部代替子类的固定分段", () => {
    const phases = allocatePhases("network_assoc", 10, { genre: "person", bookPlan: plan });
    expect(phases.map((p) => [p.name, p.startDay, p.endDay])).toEqual([
      ["成名", 1, 3],
      ["贬谪", 4, 10],
    ]);
    expect(formatBookParts(phases)).toContain("必须讲到：科举、丁忧");
  });
});

describe("年份顺序", () => {
  it.each([
    ["1079 年，42 岁", 1079],
    ["前 221 年", -221],
    ["公元前221年", -221],
    ["公元 25 年", 25],
    ["1069—1070 年", 1069],
    ["北魏，494 年", 494],
    ["1914 年 7 月 28 日", 1914],
    ["万历 15 年", null],
    ["1980 年代", null],
    ["第三回，黛玉进府", null],
    [undefined, null],
  ])("%s → %s", (anchor, year) => {
    expect(parseAnchorYear(anchor)).toBe(year);
  });

  const days = (...anchors: string[]) => anchors.map((anchor, i) => ({ dayNumber: i + 1, anchor }));

  it("只挑出错位的那一章，第 1 章可以倒叙，没有年份的章不检查", () => {
    expect(findOutOfOrderDays(days("1079 年", "1057 年", "1101 年", "1061 年", "黄州", "1071 年"))).toEqual([3]);
    expect(findOutOfOrderDays(days("1079 年", "前 221 年", "前 210 年", "公元 25 年"))).toEqual([]);
  });

  it("相差两年以内不算倒退", () => {
    expect(findOutOfOrderDays(days("1069 年", "1071 年", "1069 年", "1074 年"))).toEqual([]);
  });
});

describe("操作逻辑型的推进方式", () => {
  it.each(TRACK_KEYS)("%s 至少有两种推进方式，key 不重复，都写进选择说明", (track) => {
    const orders = TRACK_ORDERS[track];
    expect(orders.length).toBeGreaterThanOrEqual(2);
    expect(new Set(orders.map((o) => o.key)).size).toBe(orders.length);
    const options = formatOrderOptions(track);
    for (const order of orders) {
      expect(options).toContain(`${order.key}（${order.name}）`);
      expect(options).toContain(order.cover);
    }
  });

  it("网络关联型的子类拿不到操作逻辑型的推进方式，反过来也一样", () => {
    expect(resolveBookPlan("language", { ...plan, order: "basics" })?.order).toBe("basics");
    expect(resolveBookPlan("language", plan)).toBeNull();
    expect(resolveBookPlan("person", { ...plan, order: "basics" })).toBeNull();
  });
});

describe("抽象逻辑型的推进方式", () => {
  it.each(FIELD_KEYS)("%s 至少有两种推进方式，key 不重复，都写进选择说明", (field) => {
    const orders = FIELD_ORDERS[field];
    expect(orders.length).toBeGreaterThanOrEqual(2);
    expect(new Set(orders.map((o) => o.key)).size).toBe(orders.length);
    const options = formatOrderOptions(field);
    for (const order of orders) {
      expect(options).toContain(`${order.key}（${order.name}）`);
      expect(options).toContain(order.cover);
    }
    expect(options).toContain("前后天的关系");
  });

  it("抽象逻辑型的子类拿不到其他类型的推进方式", () => {
    expect(resolveBookPlan("math", { ...plan, order: "concepts" })?.order).toBe("concepts");
    expect(resolveBookPlan("math", plan)).toBeNull();
    expect(resolveBookPlan("person", { ...plan, order: "concepts" })).toBeNull();
    expect(formatBookSpine("math", null)).toContain("全课程只用这一种");
  });
});
