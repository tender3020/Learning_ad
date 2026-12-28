/**
 * 阅读字体唯一清单。服务器不用安装系统字体。
 *
 * 加一种字体（三步，缺一不可）：
 * 1. 下面追加一项（id / label / webFamily / urls）
 * 2. 把对应 woff2 放到 public/fonts/（或补进 scripts/fetch-reading-fonts.mjs）
 * 3. 本地 npm run build，把整个 dist（含 dist/public/fonts）上传到服务器
 *
 * 只把 woff2 丢进服务器 fonts 目录不会出现新按钮，按钮名单在这份 catalog 里。
 */
type FontSpecBase = {
  label: string;
  generic: "serif" | "sans-serif";
  /** 西文和数字走新罗马。中文字体排在它前面，避免整行按西文字体的高低来排。 */
  useRoman: boolean;
  /** 本机已有则不再下载 */
  systemFamilies: readonly string[];
  /** FontFace 注册名（下载兜底） */
  webFamily?: string;
  urls?: readonly string[];
  stylesheet?: string;
};

/** 只覆盖西文、数字和西文标点。中文继续用排在前面的阅读字体。 */
export const LATIN_UNICODE_RANGE =
  "U+0000-00FF, U+0100-024F, U+1E00-1EFF, U+2000-206F, U+2070-209F, U+20A0-20CF, U+2100-214F";

/** 汉字、假名和全角标点。不含拉丁字母和数字，好让这些字符落到后面的西文字体。 */
export const CJK_UNICODE_RANGE =
  "U+2E80-2EFF, U+2F00-2FDF, U+3000-303F, U+3040-30FF, U+3100-312F, U+31A0-31BF, U+3400-4DBF, U+4E00-9FFF, U+F900-FAFF, U+FE10-FE1F, U+FE30-FE4F, U+FF00-FFEF";

export const LATIN_FONT_FAMILY = "Yizhi Latin";

export const READING_FONT_CATALOG = {
  system: {
    label: "系统",
    generic: "sans-serif",
    useRoman: false,
    systemFamilies: [],
  },
  songti: {
    label: "宋体",
    generic: "serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "LXGW Neo ZhiSong CHS",
    stylesheet:
      "https://cdn.jsdelivr.net/npm/cn-fontsource-lxgw-neo-zhi-song-chs-regular-lxgw-neo-zhi-song@1.0.0/font.css",
  },
  heiti: {
    label: "黑体",
    generic: "sans-serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "LXGW Neo XiHei",
    stylesheet: "https://cdn.jsdelivr.net/npm/cn-fontsource-lxgw-neo-xi-hei-regular@1.0.1/font.css",
  },
  zhengkai: {
    label: "正楷",
    generic: "serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "LXGW WenKai Screen",
    stylesheet: "https://cdn.jsdelivr.net/npm/cn-fontsource-lxgw-wen-kai-screen@1.0.6/font.css",
  },
  song: {
    label: "思源宋体",
    generic: "serif",
    useRoman: true,
    systemFamilies: ["SimSun", "宋体", "Songti SC", "STSong", "NSimSun"],
    webFamily: "Yizhi Song",
    urls: [
      "/fonts/song.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.2.5/files/noto-serif-sc-chinese-simplified-400-normal.woff2",
    ],
  },
  hei: {
    label: "思源黑体",
    generic: "sans-serif",
    useRoman: true,
    systemFamilies: ["Microsoft YaHei", "微软雅黑", "PingFang SC", "Heiti SC", "Source Han Sans SC"],
    webFamily: "Yizhi Hei",
    urls: [
      "/fonts/hei.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.2.5/files/noto-sans-sc-chinese-simplified-400-normal.woff2",
    ],
  },
  kai: {
    label: "霞鹜文楷",
    generic: "serif",
    useRoman: true,
    systemFamilies: ["KaiTi", "楷体", "STKaiti", "Kaiti SC", "KaiTi_GB2312"],
    webFamily: "LXGW WenKai Lite",
    urls: ["/fonts/kai.woff2"],
    stylesheet: "https://cdn.jsdelivr.net/npm/lxgw-wenkai-lite-webfont@1.1.0/lxgwwenkailite-regular.css",
  },
  yuan: {
    label: "站酷小薇",
    generic: "sans-serif",
    useRoman: true,
    systemFamilies: ["YouYuan", "幼圆", "STYuanti", "Yuanti SC"],
    webFamily: "Yizhi Yuan",
    urls: [
      "/fonts/yuan.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/zcool-xiaowei@5.2.5/files/zcool-xiaowei-chinese-simplified-400-normal.woff2",
    ],
  },
  huangyou: {
    label: "黄油体",
    generic: "sans-serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "Yizhi Huangyou",
    urls: [
      "/fonts/huangyou.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/zcool-qingke-huangyou@5.2.5/files/zcool-qingke-huangyou-chinese-simplified-400-normal.woff2",
    ],
  },
  kuaile: {
    label: "快乐体",
    generic: "sans-serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "Yizhi Kuaile",
    urls: [
      "/fonts/kuaile.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/zcool-kuaile@5.2.5/files/zcool-kuaile-chinese-simplified-400-normal.woff2",
    ],
  },
  mashan: {
    label: "马善政楷",
    generic: "serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "Yizhi Mashan",
    urls: [
      "/fonts/mashan.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/ma-shan-zheng@5.2.5/files/ma-shan-zheng-chinese-simplified-400-normal.woff2",
    ],
  },
  longcang: {
    label: "龙藏体",
    generic: "serif",
    useRoman: true,
    systemFamilies: [],
    webFamily: "Yizhi Longcang",
    urls: [
      "/fonts/longcang.woff2",
      "https://cdn.jsdelivr.net/npm/@fontsource/long-cang@5.2.5/files/long-cang-chinese-simplified-400-normal.woff2",
    ],
  },
} as const satisfies Record<string, FontSpecBase>;

export type ReadingFontId = keyof typeof READING_FONT_CATALOG;

export type ReadingFontSpec = FontSpecBase & { id: ReadingFontId };

export const ROMAN_FONT = {
  family: "Yizhi Roman",
  systemFamilies: ["Times New Roman", "Times"] as const,
  urls: [
    "/fonts/roman.woff2",
    "https://cdn.jsdelivr.net/npm/@fontsource/tinos@5.2.5/files/tinos-latin-400-normal.woff2",
  ],
};

const SYSTEM_STACK = [
  "system-ui",
  "Roboto",
  '"Noto Sans CJK SC"',
  '"PingFang SC"',
  '"Microsoft YaHei"',
  "sans-serif",
] as const;

export const READING_FONT_IDS = Object.keys(READING_FONT_CATALOG) as ReadingFontId[];

export const READING_FONTS: ReadingFontSpec[] = READING_FONT_IDS.map((id) => ({
  id,
  ...READING_FONT_CATALOG[id],
}));

export const READING_FONT_LABELS = Object.fromEntries(
  READING_FONTS.map((font) => [font.id, font.label]),
) as Record<ReadingFontId, string>;

export function isReadingFontId(value: unknown): value is ReadingFontId {
  return typeof value === "string" && value in READING_FONT_CATALOG;
}

function quoteFamily(name: string) {
  return /[\s\u4e00-\u9fff]/.test(name) ? `"${name}"` : name;
}

/** 本机中文字体的别名。只拿来画汉字，避免宋体、雅黑把英文和数字也接走。 */
export function localCjkFamily(name: string) {
  return `Yizhi Local ${name}`;
}

export function readingFontStack(id: ReadingFontId): string {
  if (id === "system") return SYSTEM_STACK.join(", ");
  const spec = READING_FONT_CATALOG[id];
  const parts: string[] = [];
  for (const name of spec.systemFamilies) parts.push(quoteFamily(localCjkFamily(name)));
  if ("webFamily" in spec && spec.webFamily) parts.push(quoteFamily(spec.webFamily));
  if (spec.useRoman) parts.push(quoteFamily(LATIN_FONT_FAMILY));
  for (const name of spec.systemFamilies) parts.push(quoteFamily(name));
  parts.push(spec.generic);
  return parts.join(", ");
}

function localSources(names: readonly string[]) {
  return names.map((name) => `local(${quoteFamily(name)})`).join(", ");
}

type CodeSpan = { start: number; end: number };

function parseUnicodeRange(value: string): CodeSpan[] {
  const spans: CodeSpan[] = [];
  for (const raw of value.split(",")) {
    const token = raw.trim();
    const match = /^U\+([0-9A-F?]{1,6})(?:-([0-9A-F]{1,6}))?$/i.exec(token);
    if (!match) continue;
    const startToken = match[1].toUpperCase();
    if (startToken.includes("?")) {
      spans.push({
        start: Number.parseInt(startToken.replace(/\?/g, "0"), 16),
        end: Number.parseInt(startToken.replace(/\?/g, "F"), 16),
      });
      continue;
    }
    const start = Number.parseInt(startToken, 16);
    const end = match[2] ? Number.parseInt(match[2], 16) : start;
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) spans.push({ start, end });
  }
  return spans;
}

function mergeSpans(spans: CodeSpan[]): CodeSpan[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: CodeSpan[] = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (!last || span.start > last.end + 1) merged.push({ ...span });
    else last.end = Math.max(last.end, span.end);
  }
  return merged;
}

function formatUnicodeRange(spans: CodeSpan[]): string {
  return spans
    .map((span) =>
      span.start === span.end
        ? `U+${span.start.toString(16).toUpperCase()}`
        : `U+${span.start.toString(16).toUpperCase()}-${span.end.toString(16).toUpperCase()}`,
    )
    .join(", ");
}

/** 从字体覆盖范围里去掉西文，让字母和数字落到后面的新罗马。 */
export function subtractUnicodeRange(value: string, cutValue: string): string {
  const cuts = mergeSpans(parseUnicodeRange(cutValue));
  const kept: CodeSpan[] = [];
  for (const span of mergeSpans(parseUnicodeRange(value))) {
    let pieces = [span];
    for (const cut of cuts) {
      const next: CodeSpan[] = [];
      for (const piece of pieces) {
        if (cut.end < piece.start || cut.start > piece.end) {
          next.push(piece);
          continue;
        }
        if (cut.start > piece.start) next.push({ start: piece.start, end: cut.start - 1 });
        if (cut.end < piece.end) next.push({ start: cut.end + 1, end: piece.end });
      }
      pieces = next;
    }
    kept.push(...pieces);
  }
  return formatUnicodeRange(kept);
}

function absolutizeCssUrls(css: string, stylesheetUrl: string) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (_match, _quote, url: string) => {
    try {
      return `url("${new URL(url, stylesheetUrl).href}")`;
    } catch {
      return `url("${url}")`;
    }
  });
}

/** 样式表字体常自带西文。去掉西文覆盖后，汉字仍用该字体，字母和数字改走新罗马。 */
export function restrictFontCssToCjk(css: string, stylesheetUrl: string): string {
  return absolutizeCssUrls(css, stylesheetUrl).replace(/@font-face\s*\{[\s\S]*?\}/gi, (block) => {
    const rangeMatch = /unicode-range\s*:\s*([^;}{]+)/i.exec(block);
    if (!rangeMatch) return block.replace(/\}$/, `unicode-range:${CJK_UNICODE_RANGE};}`);
    const kept = subtractUnicodeRange(rangeMatch[1], LATIN_UNICODE_RANGE);
    if (!kept) return "";
    return block.replace(rangeMatch[0], `unicode-range:${kept}`);
  });
}

/** 西文字体和本机中文字体别名。阅读页启动时插入，避免先按西文字体的高低排中文。 */
export function readingFontFaceCss(): string {
  const romanSrc = [
    localSources(ROMAN_FONT.systemFamilies),
    ...ROMAN_FONT.urls.map((url) => `url("${url}") format("woff2")`),
  ].join(", ");
  const rules = [
    `@font-face{font-family:${quoteFamily(LATIN_FONT_FAMILY)};src:${romanSrc};unicode-range:${LATIN_UNICODE_RANGE};font-weight:400;font-style:normal;font-display:swap;}`,
  ];
  const seen = new Set<string>();
  for (const spec of Object.values(READING_FONT_CATALOG)) {
    for (const name of spec.systemFamilies) {
      if (seen.has(name)) continue;
      seen.add(name);
      rules.push(
        `@font-face{font-family:${quoteFamily(localCjkFamily(name))};src:local(${quoteFamily(name)});unicode-range:${CJK_UNICODE_RANGE};font-weight:400;font-style:normal;font-display:swap;}`,
      );
    }
  }
  return rules.join("");
}

export function getReadingFont(id: ReadingFontId): FontSpecBase {
  return READING_FONT_CATALOG[id];
}
