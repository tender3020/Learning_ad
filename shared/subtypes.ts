import { BOOK_ORDERS, TRACK_ORDERS, type BookOrder, type PlanKind } from "./bookPlan";
import { GENRES, resolveGenre, type GenreDefinition } from "./genres";
import { resolveTrack, TRACKS } from "./tracks";
import type { LearningType } from "./typeEngine";

/** 子类只属于网络关联型和操作逻辑型；与类型对不上或无法识别的值一律返回 null */
export function resolveSubtype(
  learningType: string | null | undefined,
  subtype: string | null | undefined,
): PlanKind | null {
  return resolveGenre(learningType, subtype) ?? resolveTrack(learningType, subtype);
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
  return (GENRES as Record<string, GenreDefinition | undefined>)[kind] ?? (TRACKS as Record<string, GenreDefinition>)[kind]!;
}

/** 模板和片段在 prompt 表里的 type_key，如 network_assoc:person、operation_logic:language */
export function subtypeTypeKey(kind: PlanKind): string {
  return `${kind in GENRES ? "network_assoc" : "operation_logic"}:${kind}`;
}

/** 全书或课程规划与大纲共用 purpose，用单独的 type_key 区分 */
export function subtypePlanTypeKey(kind: PlanKind): string {
  return `${subtypeTypeKey(kind)}:plan`;
}

/** 大纲和正文里一天的叫法：网络关联型按书写成「章」，操作逻辑型按课写成「天」 */
export function dayUnit(kind: PlanKind | null | undefined): "章" | "天" {
  return kind && kind in TRACKS ? "天" : "章";
}

export function subtypeOrders(kind: PlanKind): BookOrder[] {
  return (BOOK_ORDERS as Record<string, BookOrder[] | undefined>)[kind] ?? (TRACK_ORDERS as Record<string, BookOrder[]>)[kind] ?? [];
}
