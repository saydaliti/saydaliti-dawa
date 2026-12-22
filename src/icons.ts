// دليل الدواء — one set of line icons (SVG built with DOM calls: no innerHTML, CSP-safe), instead of emoji that
// look different on every phone. 24×24, stroke = currentColor, so they take the text colour.
const NS = "http://www.w3.org/2000/svg";

type Shape = ["path", string] | ["circle", number, number, number] | ["rect", number, number, number, number, number?] | ["ellipse", number, number, number, number];

const SHAPES: Record<string, Shape[]> = {
  search: [["circle", 11, 11, 7], ["path", "M20 20l-4-4"]],
  camera: [["path", "M4 8h3l2-3h6l2 3h3v11H4z"], ["circle", 12, 13, 3.5]],
  swap: [["path", "M7 4l-3 3 3 3"], ["path", "M4 7h13"], ["path", "M17 14l3 3-3 3"], ["path", "M20 17H7"]],
  pill: [["path", "M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7z"], ["path", "M7 7l7 7"]],
  image: [["rect", 3, 4, 18, 16, 2], ["circle", 9, 10, 1.8], ["path", "M21 16l-5-5-9 9"]],
  refresh: [["path", "M20 12a8 8 0 1 1-2.3-5.6"], ["path", "M20 4v5h-5"]],
  phone: [["rect", 7, 2.5, 10, 19, 2], ["path", "M11 18h2"]],
  database: [["ellipse", 12, 6, 7, 3], ["path", "M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"], ["path", "M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"]],
  tag: [["path", "M3 12V4h8l10 10-8 8z"], ["circle", 7.5, 8.5, 1.5]],
  bell: [["path", "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"], ["path", "M10 21h4"]],
  offline: [["path", "M3 3l18 18"], ["path", "M8.5 8.6A7 7 0 0 0 6 14a4 4 0 0 0 4 4h8"], ["path", "M12 6a6 6 0 0 1 6 6 3 3 0 0 1 2.2 5"]],
  doc: [["path", "M6 2h9l4 4v16H6z"], ["path", "M14 2v5h5"], ["path", "M9 12h7"], ["path", "M9 16h7"]],
  back: [["path", "M5 12h14"], ["path", "M13 6l6 6-6 6"]],
};

export type IconName = keyof typeof SHAPES;

/** An icon (decorative: aria-hidden) of `size` px. */
export function svgIcon(name: IconName, size = 20): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", `ic ic-${name}`);
  for (const s of SHAPES[name] ?? []) {
    let el: SVGElement;
    if (s[0] === "path") {
      el = document.createElementNS(NS, "path");
      el.setAttribute("d", s[1]);
    } else if (s[0] === "circle") {
      el = document.createElementNS(NS, "circle");
      el.setAttribute("cx", String(s[1]));
      el.setAttribute("cy", String(s[2]));
      el.setAttribute("r", String(s[3]));
    } else if (s[0] === "rect") {
      el = document.createElementNS(NS, "rect");
      el.setAttribute("x", String(s[1]));
      el.setAttribute("y", String(s[2]));
      el.setAttribute("width", String(s[3]));
      el.setAttribute("height", String(s[4]));
      if (s[5]) el.setAttribute("rx", String(s[5]));
    } else {
      el = document.createElementNS(NS, "ellipse");
      el.setAttribute("cx", String(s[1]));
      el.setAttribute("cy", String(s[2]));
      el.setAttribute("rx", String(s[3]));
      el.setAttribute("ry", String(s[4]));
    }
    svg.append(el);
  }
  return svg;
}

/** «amoxicillin+clavulanic acid» with a line-break chance right after each «+» (not in the middle of a word). */
export function plusBreaks(text: string | null | undefined): DocumentFragment {
  const f = document.createDocumentFragment();
  const parts = String(text ?? "").split("+");
  parts.forEach((p, i) => {
    f.append(document.createTextNode(i < parts.length - 1 ? `${p}+` : p));
    if (i < parts.length - 1) f.append(document.createElement("wbr"));
  });
  return f;
}
