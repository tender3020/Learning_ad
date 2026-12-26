import { describe, expect, it } from "vitest";
import { LEARNING_TYPES } from "@shared/typeEngine";
import { getPhaseTemplates } from "@shared/outlinePhases";
import { ALL_COMPONENTS, TEMPLATES } from "./seed-prompts";
import { PHASE_CONTENT_SEEDS, PHASE_COUNT_BY_TYPE } from "./seed-content-phases";

const contentByKey = new Map(ALL_COMPONENTS.map((c) => [c.key, c.content]));

function contentParts(typeKey: string): string[] {
  const template = TEMPLATES.find((t) => t.key === `content:${typeKey}`)!;
  return template.items.map((item) => contentByKey.get(item.componentKey) ?? "");
}

describe("Prompt 种子", () => {
  it("片段 key 唯一，模板引用的片段都存在", () => {
    expect(contentByKey.size).toBe(ALL_COMPONENTS.length);
    const missing = TEMPLATES.flatMap((t) => t.items)
      .filter((item) => !contentByKey.has(item.componentKey))
      .map((item) => item.componentKey);
    expect(missing).toEqual([]);
  });

  it("片段里没有多余的反斜杠，也不引用不存在的变体", () => {
    for (const { key, content } of ALL_COMPONENTS) {
      expect(content, key).not.toContain("\\`");
      expect(content, key).not.toContain("变体");
    }
  });

  it.each(LEARNING_TYPES)("%s 的正文结构覆盖全部阶段", (type) => {
    expect(PHASE_COUNT_BY_TYPE[type]).toBe(getPhaseTemplates(type).length);
  });

  it.each(PHASE_CONTENT_SEEDS.map((s) => [s.key, s.content]))("%s 以今日小结收尾必写内容", (_key, content) => {
    const required = content.split("必写")[1].split("选写")[0].trim().split("\n");
    expect(required.at(-1)).toContain("今日小结");
  });

  it.each(LEARNING_TYPES)("%s 正文带有准确性规则，提到 Mermaid 时也给出语法要求", (type) => {
    const system = contentParts(type).join("\n\n");
    expect(system).toContain("【准确性");
    if (system.includes("mermaid")) expect(system).toContain("【Mermaid 语法要求】");
  });
});
