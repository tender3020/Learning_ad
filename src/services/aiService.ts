import { createApiClient } from "@/lib/api-client";
import { readAiStream } from "@/lib/ai-stream";
import type { OutlineItem } from "@shared/outlineTypes";
import type { BookPlan } from "@shared/bookPlan";
import type { PlanKind } from "@shared/bookPlan";
import type { LearningType, TypeDetection } from "@shared/typeEngine";

type AssessmentQuestion = {
  questionIndex: number;
  question: string;
  optionsA: string;
  optionsB: string;
  optionsC: string;
  optionsD: string;
  correctAnswer: string;
  explanation: string;
  difficulty: "basic" | "intermediate" | "advanced" | "expert";
};

const trpcClient = createApiClient();

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem("yizhi_token");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/** 将浏览器 fetch 原生错误转为可操作的提示 */
function formatFetchError(error: unknown): string {
  if (!(error instanceof Error)) return "未知错误";

  const msg = error.message.toLowerCase();
  if (
    error.name === "TypeError" &&
    (msg.includes("failed to fetch") ||
      msg.includes("networkerror") ||
      msg.includes("load failed"))
  ) {
    return import.meta.env.DEV
      ? "无法连接服务器，请确认已在项目目录运行 npm run dev，并访问 http://localhost:3000"
      : "网络连接中断，请检查网络后重试";
  }
  return error.message;
}

export type LessonRequest = {
  planId: number;
  dayNumber: number;
  prompt: string;
  learningType: LearningType;
  skillLevel: string;
  phaseOrder?: number;
  totalDays?: number;
  phaseName?: string;
};

async function streamAi(url: string, body: unknown, onToken: (token: string) => void) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || `API 请求失败: ${response.status}`);
    }
    return await readAiStream(response, onToken);
  } catch (error) {
    throw new Error(formatFetchError(error), { cause: error });
  }
}

/**
 * AI 服务类 - 通过后端 API 调用 DeepSeek（密钥保存在服务端 .env）
 */
class AIService {
  async detectLearningType(goal: string): Promise<TypeDetection> {
    return trpcClient.ai.detectLearningType.mutate({ goal });
  }

  async planBook(goal: string, totalDays: number, genre: PlanKind, skillLevel: string): Promise<BookPlan | null> {
    return trpcClient.ai.planBook.mutate({ goal, totalDays, genre, skillLevel });
  }

  async generateOutline(
    goal: string,
    totalDays: number,
    learningType: LearningType = "abstract_logic",
    skillLevel: string = "l1",
    genre: PlanKind | null = null,
    bookPlan: BookPlan | null = null,
  ): Promise<OutlineItem[]> {
    return trpcClient.ai.generateOutline.mutate({
      goal,
      totalDays,
      learningType,
      genre,
      bookPlan,
      skillLevel,
    });
  }

  async generateAssessmentQuestions(
    goal: string,
    learningType: LearningType = "abstract_logic",
  ): Promise<AssessmentQuestion[]> {
    return trpcClient.ai.generateAssessmentQuestions.mutate({
      goal,
      learningType,
    });
  }

  /** 流式回答；回答由服务端保存 */
  async streamQA(
    request: { planId: number; dayNumber: number; question: string },
    onToken: (token: string) => void,
  ): Promise<void> {
    await streamAi("/api/ai/qa/stream", request, onToken);
  }

  /** 流式生成课程；正文由服务端保存，断开连接不影响保存 */
  async streamContent(
    request: LessonRequest,
    onToken: (token: string) => void,
  ): Promise<{ truncated: boolean }> {
    const done = await streamAi("/api/ai/stream", request, onToken);
    return { truncated: !!done.truncated };
  }
}

export const aiService = new AIService();
