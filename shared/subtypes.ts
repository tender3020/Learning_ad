import { BOOK_ORDERS, FIELD_ORDERS, TRACK_ORDERS, type BookOrder, type PlanKind } from "./bookPlan";
import { FIELDS, FIELD_KEYS, resolveField } from "./fields";
import { GENRES, GENRE_KEYS, resolveGenre, type GenreDefinition } from "./genres";
import { resolveTrack, TRACK_KEYS, TRACKS } from "./tracks";
import type { LearningType } from "./typeEngine";

const DEFINITIONS: Record<PlanKind, GenreDefinition> = { ...GENRES, ...TRACKS, ...FIELDS };

const ORDERS: Record<PlanKind, BookOrder[]> = { ...BOOK_ORDERS, ...TRACK_ORDERS, ...FIELD_ORDERS };

/** 三类学习里全部子类的键，供接口校验 */
export const SUBTYPE_KEYS = [...GENRE_KEYS, ...TRACK_KEYS, ...FIELD_KEYS] as [PlanKind, ...PlanKind[]];

const KEYS_BY_TYPE: Partial<Record<LearningType, readonly PlanKind[]>> = {
  network_assoc: GENRE_KEYS,
  operation_logic: TRACK_KEYS,
  abstract_logic: FIELD_KEYS,
};

const TYPE_BY_KIND = Object.fromEntries([
  ...GENRE_KEYS.map((key) => [key, "network_assoc"]),
  ...TRACK_KEYS.map((key) => [key, "operation_logic"]),
  ...FIELD_KEYS.map((key) => [key, "abstract_logic"]),
]) as Record<PlanKind, LearningType>;

/** 子类属于网络关联型、操作逻辑型或抽象逻辑型；与类型对不上或无法识别的值一律返回 null */
export function resolveSubtype(
  learningType: string | null | undefined,
  subtype: string | null | undefined,
): PlanKind | null {
  return resolveGenre(learningType, subtype) ?? resolveTrack(learningType, subtype) ?? resolveField(learningType, subtype);
}

/** 识别结果里的子类：类型或备选类型带有这个子类时保留 */
export function detectionSubtype(
  types: Array<LearningType | null>,
  subtype: string | null | undefined,
): PlanKind | null {
  for (const type of types) {
    const kind = resolveSubtype(type, subtype);
    if (kind) return kind;
  }
  return null;
}

export function subtypeDefinition(kind: PlanKind): GenreDefinition {
  return DEFINITIONS[kind];
}

/** 确认页上这一类学习可选的子类 */
export function subtypeChoices(learningType: string | null | undefined): Array<{ key: PlanKind; name: string; desc: string }> {
  const keys = learningType ? KEYS_BY_TYPE[learningType as LearningType] : undefined;
  return (keys ?? []).map((key) => {
    const { name, desc } = DEFINITIONS[key];
    return { key, name, desc };
  });
}

/** 模板和片段在 prompt 表里的 type_key，如 network_assoc:person、operation_logic:language、abstract_logic:math */
export function subtypeTypeKey(kind: PlanKind): string {
  return `${TYPE_BY_KIND[kind]}:${kind}`;
}

/** 全书或课程规划与大纲共用 purpose，用单独的 type_key 区分 */
export function subtypePlanTypeKey(kind: PlanKind): string {
  return `${subtypeTypeKey(kind)}:plan`;
}

/** 规划时用的学习类型，决定取哪一类模板 */
export function subtypeLearningType(kind: PlanKind): LearningType {
  return TYPE_BY_KIND[kind];
}

/** 大纲和正文里一天的叫法：网络关联型按书写成「章」，操作逻辑型和抽象逻辑型按课写成「天」 */
export function dayUnit(kind: PlanKind | null | undefined): "章" | "天" {
  return kind && TYPE_BY_KIND[kind] !== "network_assoc" ? "天" : "章";
}

/** 正文和确认页的说法：书、动手课、推导课 */
export function planVoice(kind: PlanKind | null | undefined): "book" | "course" | "theory" | null {
  if (!kind) return null;
  const type = TYPE_BY_KIND[kind];
  if (type === "abstract_logic") return "theory";
  if (type === "operation_logic") return "course";
  return "book";
}

export function subtypeOrders(kind: PlanKind): BookOrder[] {
  return ORDERS[kind] ?? [];
}
