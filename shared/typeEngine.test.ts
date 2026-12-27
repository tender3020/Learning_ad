import { describe, expect, it } from "vitest";
import { parseTypeDetection } from "./typeEngine";

describe("parseTypeDetection", () => {
  it("解析把握程度、备选和理由", () => {
    expect(parseTypeDetection("2|operation_logic|中|model_apply|能写出量化程序。")).toEqual({
      type: "operation_logic",
      confidence: "medium",
      alternative: "model_apply",
      genre: null,
      reason: "能写出量化程序",
    });
  });

  it("没有备选，或备选与结果相同时返回 null", () => {
    expect(parseTypeDetection("3|language|高|none|能用英语交流")?.alternative).toBeNull();
    expect(parseTypeDetection("3|language|高|language|能用英语交流")?.alternative).toBeNull();
  });

  it("兼容未重新导入 Prompt 时的旧格式", () => {
    expect(parseTypeDetection("2|operation_logic|学习编程")).toEqual({
      type: "operation_logic",
      confidence: "medium",
      alternative: null,
      genre: null,
      reason: "学习编程",
    });
  });

  it("解析网络关联型的子类，备选是网络关联型时也保留", () => {
    expect(parseTypeDetection("4|network_assoc|高|none|person|读懂苏轼的一生")).toMatchObject({
      type: "network_assoc",
      genre: "person",
      reason: "读懂苏轼的一生",
    });
    expect(parseTypeDetection("6|perception|中|network_assoc|literature|写读书评论")?.genre).toBe("literature");
  });

  it("解析操作逻辑型的子类，子类与类型对不上时丢弃", () => {
    expect(parseTypeDetection("2|operation_logic|高|none|language|学会写 Python 程序")).toMatchObject({
      genre: "language",
      reason: "学会写 Python 程序",
    });
    expect(parseTypeDetection("5|model_apply|中|operation_logic|data|用数据做分析")?.genre).toBe("data");
    expect(parseTypeDetection("2|operation_logic|高|none|person|学编程")).toMatchObject({ genre: null, reason: "学编程" });
  });

  it("解析抽象逻辑型的子类，子类与类型对不上时丢弃", () => {
    expect(parseTypeDetection("1|abstract_logic|高|none|math|能推导极限")).toMatchObject({
      genre: "math",
      reason: "能推导极限",
    });
    expect(parseTypeDetection("5|model_apply|中|abstract_logic|statistics|用概率做判断")?.genre).toBe("statistics");
    expect(parseTypeDetection("1|abstract_logic|高|none|language|学微积分")).toMatchObject({ genre: null, reason: "学微积分" });
  });

  it("子类为 none 或类型不是网络关联型时没有子类", () => {
    expect(parseTypeDetection("4|network_assoc|高|none|none|理解细胞")).toMatchObject({ genre: null, reason: "理解细胞" });
    expect(parseTypeDetection("5|model_apply|高|none|history|分析经济")).toMatchObject({ genre: null, reason: "分析经济" });
  });

  it("忽略前面的说明文字，取最后一行结果", () => {
    const text = "先分析：可能是 language\n1|abstract_logic|低|none|x\n7|practical|高|none|能完成急救操作";
    expect(parseTypeDetection(text)).toMatchObject({ type: "practical", confidence: "high" });
  });

  it("无法识别时返回 null，不默认归类", () => {
    expect(parseTypeDetection("")).toBeNull();
    expect(parseTypeDetection("我不确定")).toBeNull();
  });
});
