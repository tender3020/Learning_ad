import { create } from "zustand";

/** 一课在本页面内的生成状态。按计划和天存放，切换天或离开页面都不会串内容 */
export type LessonDraft = {
  streaming: boolean;
  text: string;
  error?: string;
  /** 正文因长度上限被截断 */
  truncated?: boolean;
  /** 在此时间之前轮询配图结果 */
  illustratingUntil?: number;
};

type LessonDraftsState = {
  drafts: Record<string, LessonDraft>;
  start: (key: string) => void;
  append: (key: string, token: string) => void;
  finish: (key: string, result?: Omit<LessonDraft, "streaming" | "text">) => void;
};

export const lessonKey = (planId: number, dayNumber: number) => `${planId}:${dayNumber}`;

export const useLessonDrafts = create<LessonDraftsState>((set) => ({
  drafts: {},
  start: (key) =>
    set((s) => ({ drafts: { ...s.drafts, [key]: { streaming: true, text: "" } } })),
  append: (key, token) =>
    set((s) => {
      const draft = s.drafts[key];
      if (!draft?.streaming) return s;
      return { drafts: { ...s.drafts, [key]: { ...draft, text: draft.text + token } } };
    }),
  finish: (key, result) =>
    set((s) => ({ drafts: { ...s.drafts, [key]: { streaming: false, text: "", ...result } } })),
}));
