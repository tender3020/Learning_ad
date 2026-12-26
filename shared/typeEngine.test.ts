import { describe, expect, it } from "vitest";
import { parseTypeDetection } from "./typeEngine";

describe("parseTypeDetection", () => {
  it("解析把握程度、备选和理由", () => {
    expect(parseTypeDetection("2|operation_logic|中|model_apply|能写出量化程序。")).toEqual({
      type: "operation_logic",
      confidence: "medium",
      alternative: "model_apply",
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
      reason: "学习编程",
    });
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
