import { describe, expect, it } from "vitest";
import { parseIllustrationMarkers } from "./contentImageService";

describe("配图标记", () => {
  it("读出 mermaid 标记里的图，抽象逻辑型的示意图允许必要标注", () => {
    const markdown = `极限是无限接近。
<!-- illustration: {"anchor":"极限是无限接近。","intent":"数列逼近某个值","medium":"mermaid","mermaidCode":"flowchart TD\\n  A[数列] --> B[极限]"} -->
<!-- illustration: {"anchor":"极限是无限接近。","intent":"数轴上的点靠近原点","medium":"wanxiang"} -->`;
    const plans = parseIllustrationMarkers(markdown, "abstract_logic");
    expect(plans[0]).toMatchObject({ visualMedium: "mermaid", mermaidCode: "flowchart TD\n  A[数列] --> B[极限]" });
    expect(plans[1]?.prompt).toContain("可以标注必要的符号");
    expect(parseIllustrationMarkers(markdown, "operation_logic")[1]?.prompt).toContain("不要出现任何文字");
  });
});
