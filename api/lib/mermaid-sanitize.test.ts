import { describe, expect, it } from "vitest";
import { isValidMermaidSyntax, prepareMermaidCode } from "./mermaid-sanitize";

describe("mermaid 语法检查", () => {
  it("接受流程图和函数图像", () => {
    expect(isValidMermaidSyntax("flowchart TD\n  A --> B")).toBe(true);
    expect(isValidMermaidSyntax("xychart-beta\n  x-axis [1, 2]\n  line [1, 4]")).toBe(true);
    expect(prepareMermaidCode("```mermaid\nxychart-beta\n  line [1, 2]\n```")).toContain("xychart-beta");
  });

  it("拒绝没有图表类型的文本", () => {
    expect(isValidMermaidSyntax("A --> B")).toBe(false);
    expect(prepareMermaidCode("随便写一点")).toBeNull();
  });
});
