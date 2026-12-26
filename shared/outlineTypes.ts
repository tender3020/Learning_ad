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
  /** 以下三项只有带子类的计划才有：本章写法、写哪一段、留给下一章的悬念 */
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
