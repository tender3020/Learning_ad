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

  it("读取子类大纲的写法、内容和悬念，空悬念当作没有", () => {
    const [first, last] = parseOutlineJson(
      '{"o":[{"d":1,"t":"乌台","f":"场景开场","b":"1079 年湖州被捕","h":"谁救了他"},{"d":2,"t":"常州","h":""}]}',
    );
    expect(first).toMatchObject({ chapterForm: "场景开场", beat: "1079 年湖州被捕", hook: "谁救了他" });
    expect(last.hook).toBeUndefined();
    expect(last.chapterForm).toBeUndefined();
  });

  it("读取位置和承接关系，指向自己或后面章节的承接无效", () => {
    const outline = parseOutlineJson(
      JSON.stringify({
        o: [
          { d: 1, t: "眉山", a: "1057 年，21 岁", p: 0, l: "" },
          { d: 2, t: "丁忧", a: "", p: 1, l: "刚中进士" },
          { d: 3, t: "变法", p: 3, l: "自己" },
          { d: 4, t: "杭州", p: 9, l: "后面" },
        ],
      }),
    );
    expect(outline.map((item) => item.prerequisites)).toEqual([undefined, "第 1 章：刚中进士", undefined, undefined]);
    expect(outline.map((item) => item.anchor)).toEqual(["1057 年，21 岁", undefined, undefined, undefined]);
  });

  it("丢弃没有标题或天数无效的条目", () => {
    expect(parseOutlineJson('[{"d":1},{"d":"x","t":"a"},{"d":3,"t":"b"}]')).toHaveLength(1);
    expect(parseOutlineJson("不是 JSON")).toEqual([]);
  });

  it("操作逻辑型的承接写成第几天", () => {
    const [, second] = parseOutlineJson('{"o":[{"d":1,"t":"跑起来","p":0,"l":""},{"d":2,"t":"判断","p":1,"l":"会用变量"}]}', "天");
    expect(second.prerequisites).toBe("第 1 天：会用变量");
  });
});
