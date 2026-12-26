type StreamEvent = {
  type?: "done" | "error";
  message?: string;
  qaId?: number;
  truncated?: boolean;
  choices?: Array<{ delta?: { content?: string } }>;
};

/** 读取 AI 的 SSE 响应，返回服务端保存完成后的 done 事件 */
export async function readAiStream(
  response: Response,
  onToken: (token: string) => void,
): Promise<StreamEvent> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("无法读取响应流");

  const decoder = new TextDecoder();
  let buffer = "";
  let doneEvent: StreamEvent | null = null;

  const consumeLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data: ") || trimmed === "data: [DONE]") return;
    let event: StreamEvent;
    try {
      event = JSON.parse(trimmed.slice(6)) as StreamEvent;
    } catch {
      return;
    }
    if (event.type === "error") throw new Error(event.message || "保存失败");
    if (event.type === "done") doneEvent = event;
    const token = event.choices?.[0]?.delta?.content;
    if (token) onToken(token);
  };

  while (true) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(consumeLine);
    if (done) break;
  }
  consumeLine(buffer);

  if (!doneEvent) throw new Error("连接中断，请重试");
  return doneEvent;
}
