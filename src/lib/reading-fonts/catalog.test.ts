import { describe, expect, it } from "vitest";
import {
  CJK_UNICODE_RANGE,
  LATIN_FONT_FAMILY,
  LATIN_UNICODE_RANGE,
  READING_FONT_IDS,
  localCjkFamily,
  readingFontFaceCss,
  readingFontStack,
  restrictFontCssToCjk,
  subtractUnicodeRange,
} from "./catalog";

describe("阅读字体栈", () => {
  it("中文字体排在西文字体前面", () => {
    for (const id of READING_FONT_IDS) {
      if (id === "system") continue;
      const stack = readingFontStack(id);
      expect(stack.startsWith(`"${LATIN_FONT_FAMILY}"`)).toBe(false);
      expect(stack.startsWith('"Times New Roman"')).toBe(false);
      expect(stack.indexOf(`"${LATIN_FONT_FAMILY}"`)).toBeGreaterThan(0);
    }
  });

  it("思源宋体先用本机宋体别名，再接西文", () => {
    const stack = readingFontStack("song");
    expect(stack.indexOf(`"${localCjkFamily("SimSun")}"`)).toBe(0);
    expect(stack.indexOf(`"${localCjkFamily("SimSun")}"`)).toBeLessThan(stack.indexOf(`"${LATIN_FONT_FAMILY}"`));
    expect(stack.indexOf('"Yizhi Song"')).toBeLessThan(stack.indexOf(`"${LATIN_FONT_FAMILY}"`));
  });

  it("系统字体不插入西文专用字体", () => {
    expect(readingFontStack("system")).not.toContain(LATIN_FONT_FAMILY);
  });

  it("西文字体只覆盖拉丁字符，本机中文字体只覆盖汉字", () => {
    const css = readingFontFaceCss();
    expect(css).toContain(`font-family:"${LATIN_FONT_FAMILY}"`);
    expect(css).toContain(`unicode-range:${LATIN_UNICODE_RANGE}`);
    expect(css).toContain(`font-family:"${localCjkFamily("SimSun")}"`);
    expect(css).toContain(`unicode-range:${CJK_UNICODE_RANGE}`);
    expect(css).not.toMatch(/font-family:"Times New Roman"/);
    expect(css).toContain('url("/fonts/roman.woff2")');
  });

  it("样式表字体去掉西文后仍保留汉字", () => {
    expect(subtractUnicodeRange("U+20-60", LATIN_UNICODE_RANGE)).toBe("");
    expect(subtractUnicodeRange("U+20-22, U+4E00-4E01, U+3000", LATIN_UNICODE_RANGE)).toBe(
      "U+3000, U+4E00-4E01",
    );
    const css = restrictFontCssToCjk(
      `@font-face {font-family: 'LXGW Neo ZhiSong CHS';src: url('latin.woff2');unicode-range: U+20-60;}
@font-face {font-family: 'LXGW Neo ZhiSong CHS';src: url('cjk.woff2');unicode-range: U+4E00-4E02;}`,
      "https://cdn.example/font.css",
    );
    expect(css).not.toContain("latin.woff2");
    expect(css).toContain('url("https://cdn.example/cjk.woff2")');
    expect(css).toContain("U+4E00-4E02");
  });
});
