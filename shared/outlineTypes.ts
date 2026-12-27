import type { OutlineDifficulty } from "./outlinePhases";

export type { OutlineDifficulty };

export interface OutlineItem {
  dayNumber: number;
  title: string;
  goal: string;
  keywords: string;
  estimatedMinutes: number;
  phaseName?: string;
  phaseOrder?: number;
  phaseGoal?: string;
  difficulty?: OutlineDifficulty;
  prerequisites?: string;
  learningObjective?: string;
  /** 以下几项只有带子类的计划才有：在主线上的位置、本章写法、写哪一段、留给下一章的悬念 */
  anchor?: string;
  chapterForm?: string;
  beat?: string;
  hook?: string;
}

export interface SyllabusPhase {
  order: number;
  name: string;
  goal: string;
  dayCount: number;
  startDay: number;
  endDay: number;
  difficulty: OutlineDifficulty;
  topics: string[];
}
