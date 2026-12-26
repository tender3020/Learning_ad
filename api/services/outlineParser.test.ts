import { describe, expect, it } from "vitest";
import { parseOutlineJson } from "./outlineParser";

describe("parseOutlineJson", () => {
  it("解析完整 JSON 和代码块包裹的 JSON", () => {
    const json = '{"o":[{"d":1,"t":"变量","obj":"会用变量","k":"int"}]}';
    expect(parseOutlineJson(json)[0]).toMatchObject({ dayNumber: 1, title: "变量", goal: "会用变量" });
    expect(parseOutlineJson("```json\n" + json + "\n```")).toHaveLength(1);
  });

  it("输出被截断时保留已完整的天", () => {
    const outline = parseOutlineJson('{"o":[{"d":1,"t":"含 } 和 \\" 的标题"},{"d":2,"t":"循环"},{"d":3,"t":"函');
    expect(outline.map((item) => [item.dayNumber, item.title])).toEqual([
      [1, '含 } 和 " 的标题'],
      [2, "循环"],
    ]);
  });

  it("丢弃没有标题或天数无效的条目", () => {
    expect(parseOutlineJson('[{"d":1},{"d":"x","t":"a"},{"d":3,"t":"b"}]')).toHaveLength(1);
    expect(parseOutlineJson("不是 JSON")).toEqual([]);
  });
});
