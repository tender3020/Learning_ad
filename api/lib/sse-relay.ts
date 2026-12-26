export type RelayResult = {
  text: string;
  /** 上游给出的结束原因；"length" 表示被 max_tokens 截断 */
  finishReason: string | null;
};

type RelayOptions = {
  /** 上游完整结束后调用，返回值合并进发给客户端的 done 事件 */
  onComplete: (result: RelayResult) => Promise<Record<string, unknown>>;
  /** 无论成功失败都会调用一次 */
  onSettled?: () => void;
};

/**
 * 把 DeepSeek 的 SSE 转发给客户端，并在服务端累积全文。
 * 客户端中途断开时仍会读完上游并执行 onComplete，已经付费的生成结果不会丢。
 */
export function relaySse(upstream: Response, options: RelayOptions): ReadableStream<Uint8Array> {
  if (!upstream.body) throw new Error("无法读取 AI 响应流");

  const reader = upstream.body.getReader();
  const encoder = new TextEncoder();
  let clientOpen = true;

  const pump = async (controller: ReadableStreamDefaultController<Uint8Array>) => {
    const send = (text: string) => {
      if (clientOpen) controller.enqueue(encoder.encode(text));
    };
    const decoder = new TextDecoder();
    const result: RelayResult = { text: "", finishReason: null };
    let buffer = "";

    const consumeLine = (line: string) => {
      send(`${line}\n`);
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ") || trimmed === "data: [DONE]") return;
      try {
        const choice = (
          JSON.parse(trimmed.slice(6)) as {
            choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>;
          }
        ).choices?.[0];
        result.text += choice?.delta?.content ?? "";
        result.finishReason = choice?.finish_reason ?? result.finishReason;
      } catch {
        // 忽略非 JSON 行
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        lines.forEach(consumeLine);
        if (done) break;
      }
      if (buffer.trim()) consumeLine(buffer);
    } catch (error) {
      console.error("[sse-relay] 上游中断:", error instanceof Error ? error.message : error);
      if (clientOpen) controller.error(error);
      return;
    }

    let event: Record<string, unknown>;
    try {
      event = { type: "done", ...(await options.onComplete(result)) };
    } catch (error) {
      console.error("[sse-relay] 保存失败:", error);
      event = { type: "error", message: error instanceof Error ? error.message : "保存失败" };
    }
    send(`\ndata: ${JSON.stringify(event)}\n\n`);
    if (clientOpen) controller.close();
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      void pump(controller).finally(() => options.onSettled?.());
    },
    cancel() {
      clientOpen = false;
    },
  });
}
