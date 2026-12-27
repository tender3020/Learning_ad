import type { OutlineItem } from "@shared/outlineTypes";

/** 解析大纲 JSON。输出被 max_tokens 截断时，保留已经完整输出的那些天 */
export function parseOutlineJson(content: string, unit: "章" | "天" = "章"): OutlineItem[] {
  const json = content.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```\s*$/, "").trim();
  if (!json) return [];

  let items: unknown;
  try {
    const parsed = JSON.parse(json);
    items = Array.isArray(parsed)
      ? parsed
      : parsed.o || parsed.outline || parsed.days || parsed.data;
  } catch {
    items = extractCompleteObjects(json);
  }
  if (!Array.isArray(items)) return [];

  return (items as Array<Record<string, unknown>>)
    .map((item, index) => ({
      dayNumber: Number(item.d ?? item.dayNumber ?? index + 1),
      title: String(item.t || item.title || "").trim(),
      goal: String(item.obj || item.goal || item.learningObjective || ""),
      keywords: String(item.k || item.keywords || ""),
      estimatedMinutes: (item.estimatedMinutes as number) || 30,
      phaseName: item.phaseName as string | undefined,
      phaseOrder: item.phaseOrder as number | undefined,
      difficulty: item.difficulty as OutlineItem["difficulty"],
      prerequisites: formatLink(item, unit) ?? (item.prerequisites as string | undefined),
      learningObjective: String(item.obj || item.learningObjective || item.goal || ""),
      anchor: optionalText(item.a)?.slice(0, 100),
      chapterForm: optionalText(item.f)?.slice(0, 50),
      beat: optionalText(item.b),
      hook: optionalText(item.h),
    }))
    .filter((item) => item.title && Number.isInteger(item.dayNumber));
}

/** 「承接第几章的什么」；指向自己或后面章节的无效 */
function formatLink(item: Record<string, unknown>, unit: string): string | undefined {
  const from = Number(item.p);
  const what = optionalText(item.l);
  return what && Number.isInteger(from) && from >= 1 && from < Number(item.d) ? `第 ${from} ${unit}：${what}` : undefined;
}

function optionalText(value: unknown): string | undefined {
  return (typeof value === "string" && value.trim()) || undefined;
}

/** 从首个数组里取出所有闭合的对象，忽略末尾被截断的那个 */
function extractCompleteObjects(json: string): Array<Record<string, unknown>> {
  const objects: Array<Record<string, unknown>> = [];
  let depth = 0;
  let start = -1;
  let inString = false;

  for (let i = json.indexOf("[") + 1; i > 0 && i < json.length; i++) {
    const char = json[i];
    if (inString) {
      if (char === "\\") i++;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if (char === "{") {
      if (depth++ === 0) start = i;
    } else if (char === "}" && depth > 0 && --depth === 0) {
      try {
        objects.push(JSON.parse(json.slice(start, i + 1)));
      } catch {
        // 单个对象格式错误时跳过，缺的天由补全请求处理
      }
    } else if (char === "]" && depth === 0) {
      break;
    }
  }
  return objects;
}
