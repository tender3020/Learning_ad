import { describe, expect, it, vi } from "vitest";
import { relaySse } from "./sse-relay";

const encoder = new TextEncoder();
const token = (content: string, finish: string | null = null) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: finish }] })}\n\n`;

function upstreamOf(chunks: Uint8Array[], fail = false) {
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        for (const chunk of chunks) {
          await new Promise((resolve) => setTimeout(resolve, 5));
          controller.enqueue(chunk);
        }
        if (fail) controller.error(new Error("上游断开"));
        else controller.close();
      },
    }),
  );
}

describe("relaySse", () => {
  it("转发内容并附上保存结果，跨分块的多字节字符不损坏", async () => {
    const bytes = encoder.encode(token("你好") + token("世界", "length") + "data: [DONE]\n\n");
    const cut = bytes.indexOf(0xe4) + 1;
    const onComplete = vi.fn(async () => ({ truncated: true }));

    const stream = relaySse(upstreamOf([bytes.slice(0, cut), bytes.slice(cut)]), { onComplete });
    const output = await new Response(stream).text();

    expect(onComplete).toHaveBeenCalledWith({ text: "你好世界", finishReason: "length" });
    expect(output).toContain("你好");
    expect(output).toContain('data: {"type":"done","truncated":true}');
  });

  it("客户端断开后仍读完上游并保存", async () => {
    const onComplete = vi.fn(async () => ({}));
    const settled = new Promise<void>((resolve) => {
      const upstream = upstreamOf(["a", "b", "c"].map((text) => encoder.encode(token(text))));
      const reader = relaySse(upstream, { onComplete, onSettled: resolve }).getReader();
      void reader.read().then(() => reader.cancel());
    });
    await settled;
    expect(onComplete).toHaveBeenCalledWith({ text: "abc", finishReason: null });
  });

  it("上游中断时不保存半截内容", async () => {
    const onComplete = vi.fn(async () => ({}));
    const onSettled = vi.fn();
    const stream = relaySse(upstreamOf([encoder.encode(token("a"))], true), { onComplete, onSettled });
    await expect(new Response(stream).text()).rejects.toThrow();
    expect(onComplete).not.toHaveBeenCalled();
    expect(onSettled).toHaveBeenCalledOnce();
  });

  it("保存失败时通知客户端", async () => {
    const stream = relaySse(upstreamOf([encoder.encode(token("a"))]), {
      onComplete: async () => {
        throw new Error("写入失败");
      },
    });
    expect(await new Response(stream).text()).toContain('{"type":"error","message":"写入失败"}');
  });
});
