import { useCallback, useEffect, useRef } from "react";
import { trpc } from "@/providers/trpc";
import { aiService, type LessonRequest } from "@/services/aiService";
import { lessonKey, useLessonDrafts } from "@/stores/useLessonDrafts";

const ILLUSTRATION_POLL_MS = 15_000;
const ILLUSTRATION_WAIT_MS = 180_000;

/** 某计划某天的课程：已保存的正文、生成过程，以及后台配图的刷新 */
export function useLesson(planId: number | null, dayNumber: number) {
  const utils = trpc.useUtils();
  const input = { planId: planId ?? 0, dayNumber };
  const key = lessonKey(input.planId, dayNumber);
  const draft = useLessonDrafts((s) => s.drafts[key]);
  const { start, append, finish } = useLessonDrafts.getState();

  const isStreaming = !!draft?.streaming;
  const illustratingUntil = draft?.illustratingUntil;
  const isIllustrating = !!illustratingUntil;

  const { data: saved } = trpc.content.getContent.useQuery(input, {
    enabled: !!planId,
    refetchInterval: isIllustrating ? ILLUSTRATION_POLL_MS : false,
  });
  // 刷新页面或换设备后，生成可能仍在服务端进行
  const { data: runningRemotely } = trpc.content.isGenerating.useQuery(input, {
    enabled: !!planId && !isStreaming,
    staleTime: 0,
    refetchInterval: (query) => (query.state.data ? 3_000 : false),
  });
  const isRemoteGenerating = !isStreaming && !!runningRemotely;

  const remoteKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (runningRemotely) {
      remoteKeyRef.current = key;
    } else if (runningRemotely === false && remoteKeyRef.current === key) {
      remoteKeyRef.current = null;
      void utils.content.getContent.invalidate({ planId: planId ?? 0, dayNumber });
      finish(key, { illustratingUntil: Date.now() + ILLUSTRATION_WAIT_MS });
    }
  }, [runningRemotely, key, planId, dayNumber, utils, finish]);

  // 配图写回时只更新 updatedAt（时间戳精度为秒）
  const illustrated =
    !!saved?.generatedAt && saved.updatedAt.getTime() - saved.generatedAt.getTime() > 1_000;
  const truncated = draft?.truncated;
  useEffect(() => {
    if (!illustratingUntil) return;
    const wait = illustrated ? 0 : Math.max(0, illustratingUntil - Date.now());
    const timer = setTimeout(() => finish(key, { truncated }), wait);
    return () => clearTimeout(timer);
  }, [illustratingUntil, illustrated, truncated, key, finish]);

  const generate = useCallback(
    async (request: Omit<LessonRequest, "planId" | "dayNumber">) => {
      if (!planId) return;
      const target = { planId, dayNumber };
      start(key);
      try {
        const { truncated } = await aiService.streamContent({ ...request, ...target }, (token) =>
          append(key, token),
        );
        await utils.content.getContent.refetch(target);
        finish(key, { truncated, illustratingUntil: Date.now() + ILLUSTRATION_WAIT_MS });
      } catch (error) {
        // 连接断开不等于生成失败：服务端会继续写完并保存
        const running = await utils.content.isGenerating
          .fetch(target, { staleTime: 0 })
          .catch(() => false);
        if (!running) await utils.content.getContent.invalidate(target);
        finish(key, running ? {} : { error: error instanceof Error ? error.message : "未知错误" });
      }
    },
    [planId, dayNumber, key, utils, start, append, finish],
  );

  const savedText = saved?.markdownContent ?? "";
  return {
    saved,
    content: isStreaming ? draft.text : savedText,
    hasSavedLesson: !!savedText.trim(),
    isStreaming,
    isRemoteGenerating,
    isIllustrating,
    error: draft?.error ?? "",
    truncated: !!truncated,
    generate,
  };
}
