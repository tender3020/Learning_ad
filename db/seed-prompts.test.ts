import { describe, expect, it } from "vitest";
import { LEARNING_TYPES } from "@shared/typeEngine";
import { bookPlanTypeKey, GENRE_KEYS, GENRES, genreTypeKey } from "@shared/genres";
import { TRACKS, TRACK_KEYS, trackPlanTypeKey, trackTypeKey } from "@shared/tracks";
import { FIELDS, FIELD_KEYS, fieldPlanTypeKey, fieldTypeKey } from "@shared/fields";
import { getPhaseTemplates } from "@shared/outlinePhases";
import { ALL_COMPONENTS, TEMPLATES } from "./seed-prompts";
import { BOOK_FRAMEWORKS } from "./seed-book-frameworks";
import { PHASE_CONTENT_SEEDS, PHASE_COUNT_BY_TYPE } from "./seed-content-phases";

const contentByKey = new Map(ALL_COMPONENTS.map((c) => [c.key, c.content]));

function contentParts(typeKey: string, purpose = "content"): string[] {
  const template = TEMPLATES.find((t) => t.key === `${purpose}:${typeKey}`)!;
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

  it.each(GENRE_KEYS)("子类 %s 有自己的大纲和正文模板，写法名称一致，不混入通用的固定结构", (genre) => {
    const outline = contentParts(genreTypeKey(genre), "outline").join("\n\n");
    const content = contentParts(genreTypeKey(genre)).join("\n\n");
    for (const { name } of GENRES[genre].forms) {
      expect(outline).toContain(name);
      expect(content).toContain(`- ${name}：`);
    }
    expect(outline).toContain("{{bookStructure}}");
    expect(content).toContain("{{bookCraft}}");
    expect(content).toContain("今日小结");
    expect(content).toContain("【准确性");
    expect(content).not.toContain("必写");
    if (content.includes("mermaid")) expect(content).toContain("【Mermaid 语法要求】");

    const plan = contentParts(bookPlanTypeKey(genre), "outline").join("\n\n");
    expect(plan).toContain("{{orderOptions}}");
    expect(outline).toContain("{{bookSpine}}");
  });

  it.each(TRACK_KEYS)("操作逻辑型子类 %s 有自己的课程规划、大纲和正文模板，上课方式名称一致", (track) => {
    const outline = contentParts(trackTypeKey(track), "outline").join("\n\n");
    const content = contentParts(trackTypeKey(track)).join("\n\n");
    for (const { name } of TRACKS[track].forms) {
      expect(outline).toContain(name);
      expect(content).toContain(`- ${name}：`);
    }
    expect(outline).toContain("{{bookSpine}}");
    expect(content).toContain("{{bookCraft}}");
    expect(content).toContain("今日小结");
    expect(content).toContain("【准确性");
    expect(content).toContain("第 1 天");
    expect(content).toContain("节点文字写短");
    expect(content).not.toContain("必写");
    const plan = contentParts(trackPlanTypeKey(track), "outline").join("\n\n");
    expect(plan).toContain("{{orderOptions}}");
  });

  it.each(FIELD_KEYS)("抽象逻辑型子类 %s 有自己的课程规划、大纲和正文模板，讲法名称一致", (field) => {
    const outline = contentParts(fieldTypeKey(field), "outline").join("\n\n");
    const content = contentParts(fieldTypeKey(field)).join("\n\n");
    for (const { name } of FIELDS[field].forms) {
      expect(outline).toContain(name);
      expect(content).toContain(`- ${name}：`);
    }
    expect(outline).toContain("{{bookSpine}}");
    expect(content).toContain("{{bookCraft}}");
    expect(content).toContain("今日小结");
    expect(content).toContain("【准确性");
    expect(content).toContain("xychart-beta");
    expect(content).toContain("第 1 天");
    expect(content).toContain("节点文字写短");
    expect(content).not.toContain("必写");
    const plan = contentParts(fieldPlanTypeKey(field), "outline").join("\n\n");
    expect(plan).toContain("{{orderOptions}}");
  });
});

describe("书籍框架种子", () => {
  it("每个子类至少 3 本，同一子类书名不重复，且都有来源", () => {
    for (const genre of [...GENRE_KEYS, ...TRACK_KEYS, ...FIELD_KEYS]) {
      const titles = BOOK_FRAMEWORKS.filter((b) => b.genre === genre).map((b) => b.title);
      expect(titles.length, genre).toBeGreaterThanOrEqual(3);
      expect(new Set(titles).size, genre).toBe(titles.length);
    }
    for (const book of BOOK_FRAMEWORKS) expect(book.sourceUrl, book.title).toMatch(/^https?:\/\//);
  });

  it("写进 prompt 的内容不带书名", () => {
    for (const { title, structure, craft } of BOOK_FRAMEWORKS) {
      expect(`${structure}${craft}`).not.toContain(title);
      expect(`${structure}${craft}`).not.toContain("《");
    }
  });
});
