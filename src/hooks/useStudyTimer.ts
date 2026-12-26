import { useEffect } from "react";
import { trpc } from "@/providers/trpc";
import { createApiClient } from "@/lib/api-client";

const TICK_MS = 15_000;
const FLUSH_MS = 5 * 60_000;

/** keepalive 让页面关闭时发出的请求也能送达 */
const client = createApiClient({ keepalive: true });

/** 每课不足一分钟的余数，切走再回来时继续累计 */
const remainders = new Map<string, number>();

type StudyTimerOptions = {
  planId: number | null;
  dayNumber: number;
  knowledgeName: string | undefined;
  targetMinutes: number;
  /** 有课程正文时才计时 */
  enabled: boolean;
};

/** 统计页面可见时的学习时长，并在切换天、隐藏页面、离开时上报 */
export function useStudyTimer({
  planId,
  dayNumber,
  knowledgeName,
  targetMinutes,
  enabled,
}: StudyTimerOptions) {
  const utils = trpc.useUtils();

  useEffect(() => {
    if (!enabled || !planId || !knowledgeName) return;
    const key = `${planId}:${dayNumber}`;
    let activeMs = remainders.get(key) ?? 0;
    let since: number | null = document.hidden ? null : Date.now();
    let lastFlush = Date.now();

    const settle = () => {
      if (since === null) return;
      const now = Date.now();
      // 设备休眠期间定时器停摆，单次跨度过长的部分不算学习时间
      activeMs += Math.min(now - since, TICK_MS * 2);
      since = now;
    };

    const flush = () => {
      settle();
      lastFlush = Date.now();
      const minutes = Math.floor(activeMs / 60_000);
      activeMs -= minutes * 60_000;
      remainders.set(key, activeMs);
      if (minutes === 0) return;
      client.mastery.recordStudy
        .mutate({ planId, dayNumber, knowledgeName, minutes, targetMinutes })
        .then(() => {
          void utils.mastery.getScores.invalidate({ planId });
          void utils.mastery.getStats.invalidate({ planId });
        })
        .catch((error) => {
          console.error("学习时长上报失败:", error);
          remainders.set(key, (remainders.get(key) ?? 0) + minutes * 60_000);
        });
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        flush();
        since = null;
      } else {
        since = Date.now();
      }
    };

    const timer = setInterval(() => {
      settle();
      if (Date.now() - lastFlush >= FLUSH_MS) flush();
    }, TICK_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flush();
    };
  }, [enabled, planId, dayNumber, knowledgeName, targetMinutes, utils]);
}
