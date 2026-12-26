import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { z } from "zod";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { getUserFromRequest } from "./lib/request-auth";
import { streamContent, streamQAWithContext } from "./services/aiService";
import {
  prepareQARequest,
  saveQARecord,
  QAContextError,
} from "./services/qaService";
import { getDb } from "./queries/connection";
import { synthesizeSentence } from "./lib/volcengine-tts";
import { applyMasteryDelta } from "./services/masteryService";
import { DATA_ROOT, ensureUploadDirs } from "./lib/uploads";
import { buildLearnerContext } from "./services/learnerContext";
import { relaySse } from "./lib/sse-relay";
import { claimLessonGeneration, getOutlineId, getPlanGenre, ownsPlan, saveLesson } from "./services/contentService";

const app = new Hono<{ Bindings: HttpBindings }>();

const dataRoot = DATA_ROOT;

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));

// 学习内容配图静态资源
app.use(
  "/uploads/*",
  serveStatic({
    root: dataRoot,
  }),
);

// tRPC 路由
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});

const streamInputSchema = z.object({
  prompt: z.string().min(1),
  learningType: z
    .enum([
      "abstract_logic",
      "operation_logic",
      "language",
      "network_assoc",
      "model_apply",
      "perception",
      "practical",
    ])
    .default("abstract_logic"),
  skillLevel: z.string().default("l1"),
  dayNumber: z.number().int().min(1).default(1),
  phaseOrder: z.number().int().min(1).optional(),
  totalDays: z.number().int().min(1).optional(),
  phaseName: z.string().optional(),
  /** 传入后由服务端在生成结束时保存课程；旧版客户端不传，仍由客户端保存 */
  planId: z.number().int().positive().optional(),
});

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
};

app.post("/api/ai/stream", async (c) => {
  const user = await getUserFromRequest(c.req.raw);
  if (!user) {
    return c.json({ error: "请先登录" }, 401);
  }

  let body: z.infer<typeof streamInputSchema>;
  try {
    body = streamInputSchema.parse(await c.req.json());
  } catch {
    return c.json({ error: "请求参数无效" }, 400);
  }

  const { planId, dayNumber } = body;
  const db = getDb();
  if (planId && !(await ownsPlan(db, user.id, planId))) {
    return c.json({ error: "学习计划不存在" }, 404);
  }
  const release = planId ? claimLessonGeneration(user.id, planId, dayNumber) : null;
  if (planId && !release) {
    return c.json({ error: "这一课正在后台生成，请稍候" }, 409);
  }

  let relaying = false;
  try {
    const learnerContext = planId ? await buildLearnerContext(db, user.id, planId, dayNumber) : "";
    const prompt = [body.prompt, learnerContext].filter(Boolean).join("\n\n");
    const upstream = await streamContent(prompt, body.learningType, body.skillLevel, {
      dayNumber,
      phaseOrder: body.phaseOrder,
      totalDays: body.totalDays,
      phaseName: body.phaseName,
      genre: planId ? await getPlanGenre(db, planId) : null,
      signal: planId ? undefined : c.req.raw.signal,
    });

    if (!upstream.ok) {
      const errorData = await upstream.json().catch(() => ({}));
      return c.json(
        { error: (errorData as { error?: { message?: string } }).error?.message || "AI 请求失败" },
        502,
      );
    }

    if (!upstream.body) {
      return c.json({ error: "无法读取 AI 响应流" }, 502);
    }

    if (!planId) return new Response(upstream.body, { headers: SSE_HEADERS });

    const stream = relaySse(upstream, {
      onComplete: async ({ text, finishReason }) => {
        if (!text.trim()) throw new Error("AI 没有返回内容，请重试");
        // 生成期间计划可能已被删除
        if (!(await ownsPlan(db, user.id, planId))) throw new Error("学习计划不存在");
        await saveLesson(db, {
          userId: user.id,
          planId,
          outlineId: (await getOutlineId(db, planId, dayNumber)) ?? dayNumber,
          dayNumber,
          markdownContent: text,
        });
        return { truncated: finishReason === "length" };
      },
      onSettled: () => release?.(),
    });
    relaying = true;
    return new Response(stream, { headers: SSE_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : "未知错误";
    return c.json({ error: message }, 500);
  } finally {
    if (!relaying) release?.();
  }
});

const qaStreamInputSchema = z.object({
  planId: z.number(),
  dayNumber: z.number().min(1),
  question: z.string().min(1).max(2000),
});

app.post("/api/ai/qa/stream", async (c) => {
  const user = await getUserFromRequest(c.req.raw);
  if (!user) {
    return c.json({ error: "请先登录" }, 401);
  }

  let body: z.infer<typeof qaStreamInputSchema>;
  try {
    body = qaStreamInputSchema.parse(await c.req.json());
  } catch {
    return c.json({ error: "请求参数无效" }, 400);
  }

  const db = getDb();

  try {
    const prepared = await prepareQARequest(
      db,
      user.id,
      body.planId,
      body.dayNumber,
    );

    const upstream = await streamQAWithContext(
      body.question,
      prepared.dayContext,
      prepared.history,
    );

    if (!upstream.ok) {
      const errorData = await upstream.json().catch(() => ({}));
      return c.json(
        {
          error:
            (errorData as { error?: { message?: string } }).error?.message ||
            "AI 请求失败",
        },
        502,
      );
    }

    const stream = relaySse(upstream, {
      onComplete: async ({ text }) => {
        if (!text.trim()) throw new Error("AI 没有返回内容，请重试");
        const qaId = await saveQARecord(
          db,
          user.id,
          body.planId,
          body.dayNumber,
          body.question,
          text,
          prepared.contextSnapshot,
        );
        await applyMasteryDelta(
          db,
          {
            userId: user.id,
            planId: body.planId,
            knowledgeName: prepared.dayContext.dayTitle,
            targetMinutes: prepared.targetMinutes,
          },
          { questionsAsked: 1 },
        );
        return { qaId };
      },
    });

    return new Response(stream, { headers: SSE_HEADERS });
  } catch (error) {
    if (error instanceof QAContextError) {
      return c.json({ error: error.message }, error.status as 404 | 412);
    }
    const message = error instanceof Error ? error.message : "未知错误";
    return c.json({ error: message }, 500);
  }
});

const ttsInputSchema = z.object({
  text: z.string().min(1).max(500),
});

/** 单句 TTS：前端流水线按句请求，停止后不再消耗后续字符 */
app.post("/api/tts/speak", async (c) => {
  const user = await getUserFromRequest(c.req.raw);
  if (!user) {
    return c.json({ error: "请先登录" }, 401);
  }

  let body: z.infer<typeof ttsInputSchema>;
  try {
    body = ttsInputSchema.parse(await c.req.json());
  } catch {
    return c.json({ error: "单句文本无效或超过 500 字" }, 400);
  }

  try {
    const audio = await synthesizeSentence(body.text);
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "语音合成失败";
    return c.json({ error: message }, 500);
  }
});

// 生产环境静态文件服务
if (env.isProduction) {
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);
}

app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const port = parseInt(process.env.PORT || "3000");
  try {
    await ensureUploadDirs();
  } catch (error) {
    console.error("[boot] 无法创建上传目录，头像/配图写入会失败：", dataRoot, error);
  }
  serve({ fetch: app.fetch, port }, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}
