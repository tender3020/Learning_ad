import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import mermaid from "mermaid";
import { quoteMermaidLabels } from "@shared/mermaidLabels";
import { fitMermaidLabels } from "./fitMermaidLabels";

type Palette = "dark" | "light" | "warm";

function isLightTheme() {
  return document.documentElement.classList.contains("theme-light");
}

function readContext(el: HTMLElement | null): { palette: Palette; fontFamily: string } {
  const shell = el?.closest(".reading-shell") as HTMLElement | null;
  let palette: Palette = "dark";
  if (shell?.classList.contains("reading-shell--warm")) {
    palette = "warm";
  } else if (shell?.classList.contains("reading-shell--soft-dark")) {
    palette = "dark";
  } else if (isLightTheme()) {
    palette = "light";
  }
  const fontFamily =
    (shell ? getComputedStyle(shell).getPropertyValue("--reading-font-family") : "").trim() ||
    "system-ui, sans-serif";
  return { palette, fontFamily };
}

function themeVariables(palette: Palette) {
  if (palette === "warm") {
    return {
      primaryColor: "#E8DFD2",
      primaryTextColor: "#2A2520",
      primaryBorderColor: "#8A7E70",
      lineColor: "#8A7E70",
      secondaryColor: "#F4EDE4",
      tertiaryColor: "#FFF8F0",
      background: "transparent",
      mainBkg: "#EFE6D8",
      textColor: "#3D3835",
      nodeBorder: "#8A7E70",
      clusterBkg: "#E8DFD2",
      titleColor: "#2A2520",
      edgeLabelBackground: "#F4EDE4",
    };
  }
  if (palette === "light") {
    return {
      primaryColor: "#E8E8EC",
      primaryTextColor: "#1C1C1E",
      primaryBorderColor: "#6E6E76",
      lineColor: "#636366",
      secondaryColor: "#F2F2F7",
      tertiaryColor: "#FFFFFF",
      background: "transparent",
      mainBkg: "#F2F2F7",
      textColor: "#3A3A3C",
      nodeBorder: "#8E8E96",
      clusterBkg: "#F2F2F7",
      titleColor: "#1C1C1E",
      edgeLabelBackground: "#FFFFFF",
    };
  }
  return {
    primaryColor: "#2C2C30",
    primaryTextColor: "#F2F2F4",
    primaryBorderColor: "#8E8E96",
    lineColor: "#A1A1A6",
    secondaryColor: "#1C1C1E",
    tertiaryColor: "#121214",
    background: "transparent",
    mainBkg: "#2A2A2E",
    textColor: "#E4E4E8",
    nodeBorder: "#8E8E96",
    clusterBkg: "#1C1C1E",
    titleColor: "#F5F5F7",
    edgeLabelBackground: "#1C1C1E",
  };
}

function configureMermaid(palette: Palette, fontFamily: string) {
  mermaid.initialize({
    startOnLoad: false,
    theme: palette === "dark" ? "dark" : "base",
    themeVariables: themeVariables(palette),
    securityLevel: "strict",
    fontFamily,
    flowchart: {
      htmlLabels: true,
      curve: "basis",
      padding: 12,
      nodeSpacing: 36,
      rankSpacing: 32,
    },
  });
}

function readSvgNaturalSize(svg: SVGSVGElement): { w: number; h: number } | null {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) return { w: vb.width, h: vb.height };
  const widthAttr = svg.getAttribute("width") ?? "";
  const heightAttr = svg.getAttribute("height") ?? "";
  if (!widthAttr.includes("%") && !heightAttr.includes("%")) {
    const w = Number.parseFloat(widthAttr);
    const h = Number.parseFloat(heightAttr);
    if (w > 0 && h > 0) return { w, h };
  }
  try {
    const box = svg.getBBox();
    if (box.width > 0 && box.height > 0) return { w: box.width, h: box.height };
  } catch {
    /* SVG not in DOM yet */
  }
  return null;
}

function prepareSvg(svg: SVGSVGElement) {
  svg.style.maxWidth = "none";
  svg.style.maxHeight = "none";
  svg.style.transform = "none";
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
}

function fittedSize(svg: SVGSVGElement, availW: number, availH: number) {
  const size = readSvgNaturalSize(svg);
  if (!size || availW <= 0 || availH <= 0) return null;
  const contain = Math.min(availW / size.w, availH / size.h);
  const scale = Math.min(contain, 1.35);
  return { w: size.w * scale, h: size.h * scale };
}

const LIGHTBOX_MIN_SCALE = 1;
const LIGHTBOX_MAX_SCALE = 4;
const LIGHTBOX_TAP_PX = 8;

type View = { scale: number; x: number; y: number };

function swallowGhostTap() {
  const stop = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  document.addEventListener("pointerup", stop, true);
  document.addEventListener("click", stop, true);
  window.setTimeout(() => {
    document.removeEventListener("pointerup", stop, true);
    document.removeEventListener("click", stop, true);
  }, 400);
}

function clampScale(scale: number) {
  return Math.max(LIGHTBOX_MIN_SCALE, Math.min(LIGHTBOX_MAX_SCALE, scale));
}

function MermaidLightbox({ svgHtml, onClose }: { svgHtml: string; onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef({ w: 0, h: 0 });
  const viewRef = useRef<View>({ scale: 1, x: 0, y: 0 });
  const mouseRef = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);
  const apiRef = useRef<{
    place: (view: View, animate?: boolean) => void;
    close: () => void;
    reset: (animate?: boolean) => void;
  }>({
    place: () => {},
    close: () => {},
    reset: () => {},
  });

  const place = (next: View, animate = false) => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const svg = canvas?.querySelector("svg");
    const base = baseRef.current;
    if (!stage || !canvas || !(svg instanceof SVGSVGElement) || base.w <= 0 || base.h <= 0) return;
    const scale = clampScale(next.scale);
    const width = base.w * scale;
    const height = base.h * scale;
    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    const x = width <= stageW ? (stageW - width) / 2 : Math.min(0, Math.max(stageW - width, next.x));
    const y = height <= stageH ? (stageH - height) / 2 : Math.min(0, Math.max(stageH - height, next.y));
    viewRef.current = { scale, x, y };
    const transition = animate ? "0.22s ease-out" : "none";
    svg.style.transition = animate ? `width ${transition}, height ${transition}` : "none";
    canvas.style.transition = animate ? `left ${transition}, top ${transition}` : "none";
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.style.transform = "none";
    canvas.style.left = `${x}px`;
    canvas.style.top = `${y}px`;
    canvas.style.transform = "none";
    rootRef.current?.classList.toggle("is-zoomed", scale > 1.01);
  };

  const close = () => {
    swallowGhostTap();
    onClose();
  };

  apiRef.current.place = place;
  apiRef.current.close = close;
  apiRef.current.reset = (animate = false) => place({ scale: 1, x: 0, y: 0 }, animate);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (viewRef.current.scale > 1.01) {
        apiRef.current.reset(true);
        return;
      }
      swallowGhostTap();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevTouchAction = html.style.touchAction;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.touchAction = "none";
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.touchAction = prevTouchAction;
    };
  }, [onClose]);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;

    let gesture: "none" | "pan" | "pinch" = "none";
    let pinched = false;
    let moved = false;
    let pinch = { dist: 1, scale: 1, ux: 0, uy: 0 };
    let pan = { x: 0, y: 0, ox: 0, oy: 0 };

    const local = (clientX: number, clientY: number) => {
      const rect = stage.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const onStart = (event: TouchEvent) => {
      event.stopPropagation();
      const touches = event.touches;
      if (touches.length >= 2 && touches[0] && touches[1]) {
        const a = touches[0];
        const b = touches[1];
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
        const mid = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        const view = viewRef.current;
        pinch = {
          dist,
          scale: view.scale,
          ux: (mid.x - view.x) / view.scale,
          uy: (mid.y - view.y) / view.scale,
        };
        gesture = "pinch";
        pinched = true;
        moved = true;
        return;
      }
      const touch = touches[0];
      if (!touch) return;
      const view = viewRef.current;
      pan = { x: touch.clientX, y: touch.clientY, ox: view.x, oy: view.y };
      gesture = view.scale > 1.01 ? "pan" : "none";
      pinched = false;
      moved = false;
    };

    const onMove = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      if (gesture === "pinch" && event.touches.length >= 2 && event.touches[0] && event.touches[1]) {
        const a = event.touches[0];
        const b = event.touches[1];
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
        const mid = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        const scale = clampScale(pinch.scale * (dist / pinch.dist));
        apiRef.current.place({
          scale,
          x: mid.x - pinch.ux * scale,
          y: mid.y - pinch.uy * scale,
        });
        return;
      }
      const touch = event.touches[0];
      if (!touch) return;
      const dx = touch.clientX - pan.x;
      const dy = touch.clientY - pan.y;
      if (Math.hypot(dx, dy) > LIGHTBOX_TAP_PX) moved = true;
      if (gesture !== "pan") return;
      apiRef.current.place({ scale: viewRef.current.scale, x: pan.ox + dx, y: pan.oy + dy });
    };

    const onEnd = (event: TouchEvent) => {
      event.stopPropagation();
      if (event.type === "touchcancel") {
        gesture = "none";
        pinched = true;
        moved = true;
        return;
      }
      if (event.touches.length >= 2 && event.touches[0] && event.touches[1]) {
        const a = event.touches[0];
        const b = event.touches[1];
        const view = viewRef.current;
        const mid = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        pinch = {
          dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
          scale: view.scale,
          ux: (mid.x - view.x) / view.scale,
          uy: (mid.y - view.y) / view.scale,
        };
        gesture = "pinch";
        return;
      }
      if (event.touches.length === 1 && event.touches[0]) {
        const touch = event.touches[0];
        const view = viewRef.current;
        pan = { x: touch.clientX, y: touch.clientY, ox: view.x, oy: view.y };
        gesture = view.scale > 1.01 ? "pan" : "none";
        pinched = true;
        return;
      }
      const wasPinch = pinched;
      const didMove = moved;
      gesture = "none";
      pinched = false;
      moved = false;
      if (wasPinch || didMove) return;
      if (viewRef.current.scale > 1.01) apiRef.current.reset(true);
      else apiRef.current.close();
    };

    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: false });
    root.addEventListener("touchend", onEnd);
    root.addEventListener("touchcancel", onEnd);
    return () => {
      root.removeEventListener("touchstart", onStart);
      root.removeEventListener("touchmove", onMove);
      root.removeEventListener("touchend", onEnd);
      root.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    canvas.innerHTML = svgHtml;
    const svg = canvas.querySelector("svg");
    if (!(svg instanceof SVGSVGElement)) return;
    fitMermaidLabels(svg);
    prepareSvg(svg);
    viewRef.current = { scale: 1, x: 0, y: 0 };

    const fit = () => {
      const next = fittedSize(svg, Math.max(1, stage.clientWidth - 24), Math.max(1, stage.clientHeight - 24));
      if (!next) return;
      baseRef.current = next;
      apiRef.current.place(viewRef.current);
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [svgHtml]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const view = viewRef.current;
    mouseRef.current = { x: event.clientX, y: event.clientY, ox: view.x, oy: view.y, moved: false };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const mouse = mouseRef.current;
    if (!mouse || event.pointerType !== "mouse") return;
    const dx = event.clientX - mouse.x;
    const dy = event.clientY - mouse.y;
    if (Math.hypot(dx, dy) > LIGHTBOX_TAP_PX) mouse.moved = true;
    if (viewRef.current.scale <= 1.01) return;
    event.preventDefault();
    place({ scale: viewRef.current.scale, x: mouse.ox + dx, y: mouse.oy + dy });
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.pointerType !== "mouse") return;
    const moved = mouseRef.current?.moved ?? false;
    mouseRef.current = null;
    if (moved) return;
    if (viewRef.current.scale > 1.01) apiRef.current.reset(true);
    else close();
  };

  return (
    <div
      ref={rootRef}
      className="mermaid-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="流程图，双指缩放，点按还原"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        mouseRef.current = null;
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <div ref={stageRef} className="mermaid-lightbox__stage">
        <div ref={canvasRef} className="mermaid-lightbox__canvas" />
      </div>
    </div>
  );
}

interface MermaidDiagramProps {
  chart: string;
  deferRender?: boolean;
}

function MermaidDiagram({ chart, deferRender = false }: MermaidDiagramProps) {
  const reactId = useId().replace(/:/g, "");
  const renderCountRef = useRef(0);
  const boxRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const attachBox = useCallback((el: HTMLElement | null) => {
    boxRef.current = el;
  }, []);
  const [svgHtml, setSvgHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const trimmed = quoteMermaidLabels(chart.trim());
    if (!trimmed || deferRender) {
      setSvgHtml(null);
      return;
    }

    let cancelled = false;

    const renderChart = () => {
      const { palette, fontFamily } = readContext(boxRef.current);
      configureMermaid(palette, fontFamily);
      const renderId = `mermaid-${reactId}-${renderCountRef.current++}`;
      void mermaid
        .render(renderId, trimmed)
        .then(({ svg }) => {
          if (!cancelled) {
            setSvgHtml(svg);
            setError(null);
          }
        })
        .catch((err) => {
          const errorMessage = err instanceof Error ? err.message : String(err);
          console.error(`[Mermaid Render Error] ${renderId}:`, errorMessage);
          if (!cancelled) {
            setError(errorMessage);
            setSvgHtml(null);
          }
        });
    };

    renderChart();
    void document.fonts?.ready.then(() => {
      if (!cancelled) renderChart();
    });

    const shell = boxRef.current?.closest(".reading-shell") ?? document.documentElement;
    const classChanged = (mutation: MutationRecord) => {
      if (mutation.attributeName !== "class" || !(mutation.target instanceof Element)) return false;
      const meaningful = (value: string | null) =>
        (value ?? "")
          .split(/\s+/)
          .filter((token) => token && token !== "reading-immersive")
          .sort()
          .join(" ");
      return meaningful(mutation.oldValue) !== meaningful(mutation.target.getAttribute("class"));
    };
    const observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.attributeName === "style" || classChanged(mutation))) {
        renderChart();
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
      attributeOldValue: true,
    });
    if (shell !== document.documentElement) {
      observer.observe(shell, {
        attributes: true,
        attributeFilter: ["class", "style"],
        attributeOldValue: true,
      });
    }

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [chart, reactId, deferRender]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !svgHtml) return;
    canvas.innerHTML = svgHtml;
    const svg = canvas.querySelector("svg");
    if (svg instanceof SVGSVGElement) fitMermaidLabels(svg);
  }, [svgHtml]);

  if (!chart.trim()) return null;

  if (deferRender) {
    return <div ref={attachBox} className="mermaid-diagram mermaid-diagram-pending" aria-hidden />;
  }

  if (error) {
    return (
      <div ref={attachBox} className="mermaid-diagram-error">
        <button
          type="button"
          className="mermaid-diagram-error-toggle"
          onClick={() => setCollapsed((v) => !v)}
        >
          流程图暂时无法显示 {collapsed ? "▸" : "▾"}
        </button>
        {!collapsed && <pre className="mermaid-diagram-error-detail">{error}</pre>}
      </div>
    );
  }

  if (!svgHtml) {
    return (
      <div ref={attachBox} className="mermaid-diagram mermaid-diagram-pending">
        <span className="mermaid-diagram__status">流程图加载中</span>
      </div>
    );
  }

  return (
    <>
      <button
        ref={attachBox}
        type="button"
        className="mermaid-diagram mermaid-diagram--interactive"
        aria-label="放大查看流程图"
        onClick={() => setExpanded(true)}
      >
        <div ref={canvasRef} className="mermaid-diagram__canvas" />
        <span className="mermaid-diagram__hint">点按放大</span>
      </button>
      {expanded &&
        typeof document !== "undefined" &&
        createPortal(<MermaidLightbox svgHtml={svgHtml} onClose={() => setExpanded(false)} />, document.body)}
    </>
  );
}

export default memo(MermaidDiagram);
