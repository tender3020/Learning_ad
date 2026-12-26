import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPrefs } from "./useReadingPrefs";

function stubStoredPrefs(value: unknown) {
  vi.stubGlobal("localStorage", { getItem: () => (value === null ? null : JSON.stringify(value)) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("阅读设置：首行缩进", () => {
  it("没有保存过设置时默认顶格", () => {
    stubStoredPrefs(null);
    expect(loadPrefs().firstLine).toBe("flush");
  });

  it("旧版设置缺少该字段时补默认值，并保留其他设置", () => {
    stubStoredPrefs({ mode: "warm", fontSize: "lg", lineHeight: "tight", focusMode: false });
    expect(loadPrefs()).toMatchObject({
      mode: "warm",
      fontSize: "lg",
      lineHeight: "tight",
      focusMode: false,
      firstLine: "flush",
    });
  });

  it("读回已保存的首行缩进", () => {
    stubStoredPrefs({ firstLine: "indent" });
    expect(loadPrefs().firstLine).toBe("indent");
  });

  it("无法识别的值回退为顶格", () => {
    stubStoredPrefs({ firstLine: "4em" });
    expect(loadPrefs().firstLine).toBe("flush");
  });
});
