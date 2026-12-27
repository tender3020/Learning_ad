import { BOOK_ORDERS, FIELD_ORDERS, TRACK_ORDERS, type BookOrder, type PlanKind } from "./bookPlan";
import { FIELDS, resolveField } from "./fields";
import { GENRES, resolveGenre, type GenreDefinition } from "./genres";
import { resolveTrack, TRACKS } from "./tracks";
import type { LearningType } from "./typeEngine";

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
  return (
    (GENRES as Record<string, GenreDefinition | undefined>)[kind] ??
    (TRACKS as Record<string, GenreDefinition | undefined>)[kind] ??
    (FIELDS as Record<string, GenreDefinition>)[kind]!
  );
}

function learningTypeOf(kind: PlanKind): LearningType {
  if (kind in GENRES) return "network_assoc";
  if (kind in TRACKS) return "operation_logic";
  return "abstract_logic";
}

/** 模板和片段在 prompt 表里的 type_key，如 network_assoc:person、operation_logic:language、abstract_logic:math */
export function subtypeTypeKey(kind: PlanKind): string {
  return `${learningTypeOf(kind)}:${kind}`;
}

/** 全书或课程规划与大纲共用 purpose，用单独的 type_key 区分 */
export function subtypePlanTypeKey(kind: PlanKind): string {
  return `${subtypeTypeKey(kind)}:plan`;
}

/** 规划时用的学习类型，决定取哪一类模板 */
export function subtypeLearningType(kind: PlanKind): LearningType {
  return learningTypeOf(kind);
}

/** 大纲和正文里一天的叫法：网络关联型按书写成「章」，操作逻辑型和抽象逻辑型按课写成「天」 */
export function dayUnit(kind: PlanKind | null | undefined): "章" | "天" {
  return kind && !(kind in GENRES) ? "天" : "章";
}

/** 正文和确认页的说法：书、动手课、推导课 */
export function planVoice(kind: PlanKind | null | undefined): "book" | "course" | "theory" | null {
  if (!kind) return null;
  if (kind in FIELDS) return "theory";
  if (kind in TRACKS) return "course";
  return "book";
}

export function subtypeOrders(kind: PlanKind): BookOrder[] {
  return (
    (BOOK_ORDERS as Record<string, BookOrder[] | undefined>)[kind] ??
    (TRACK_ORDERS as Record<string, BookOrder[] | undefined>)[kind] ??
    (FIELD_ORDERS as Record<string, BookOrder[]>)[kind] ??
    []
  );
}
