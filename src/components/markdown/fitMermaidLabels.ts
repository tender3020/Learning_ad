/** 标签比节点框更宽或更高时，把框和文字区域一起放大，避免字被裁掉 */
export function fitMermaidLabels(svg: SVGSVGElement) {
  for (const node of svg.querySelectorAll<SVGGElement>("g.node")) {
    const foreign = node.querySelector("foreignObject");
    const box = foreign?.querySelector("div");
    if (!foreign || !box) continue;

    const foW = Number(foreign.getAttribute("width") || 0);
    const foH = Number(foreign.getAttribute("height") || 0);
    if (foW <= 0 || foH <= 0) continue;

    const text = box.querySelector("p") ?? box;
    const neededW = Math.ceil(Math.max(box.scrollWidth, text.scrollWidth));
    const neededH = Math.ceil(Math.max(box.scrollHeight, text.scrollHeight));
    if (neededW <= foW + 1 && neededH <= foH + 1) continue;

    const nextW = Math.max(foW, neededW);
    const nextH = Math.max(foH, neededH);
    foreign.setAttribute("width", String(nextW));
    foreign.setAttribute("height", String(nextH));
    if (box.style.maxWidth) box.style.maxWidth = `${nextW}px`;

    const label = foreign.parentElement;
    if (label instanceof SVGGElement) {
      label.setAttribute("transform", `translate(${-nextW / 2}, ${-nextH / 2})`);
    }

    const shape = node.querySelector<SVGRectElement>("rect.label-container");
    if (!shape) continue;
    const padX = Math.max(0, (Number(shape.getAttribute("width") || 0) - foW) / 2);
    const padY = Math.max(0, (Number(shape.getAttribute("height") || 0) - foH) / 2);
    const shapeW = nextW + padX * 2;
    const shapeH = nextH + padY * 2;
    shape.setAttribute("width", String(shapeW));
    shape.setAttribute("height", String(shapeH));
    shape.setAttribute("x", String(-shapeW / 2));
    shape.setAttribute("y", String(-shapeH / 2));
  }

  try {
    const bounds = svg.getBBox();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const pad = 8;
    svg.setAttribute(
      "viewBox",
      `${bounds.x - pad} ${bounds.y - pad} ${bounds.width + pad * 2} ${bounds.height + pad * 2}`,
    );
  } catch {
    /* SVG 尚未完成布局 */
  }
}
