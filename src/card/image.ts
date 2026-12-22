// دليل الدواء — «كارت المريض» as a picture (PNG), drawn on the phone itself: nothing is uploaded to make it.
import { CREDIT, SITE, doseRows, sectionsOf, tidyTyped, type CardDrug, type Typed } from "./match";
import { nameParts } from "../core/format";
import type { CardForm, CardText } from "./texts";

const W = 1080;
const PAD = 56;
const FONT = (bold: boolean, px: number) => `${bold ? 700 : 400} ${px}px Cairo, Tahoma, sans-serif`;
const COLORS = { brand: "#224e35", mint: "#81f8b8", soft: "#e3f8ec", text: "#14261c", muted: "#5a6e64", danger: "#b3261e", dangerSoft: "#fdeceb" };

export async function drawCard(d: CardDrug, found: { text: CardText; form: CardForm }, typed: Typed): Promise<Blob> {
  // the page's own font must be there before anything is measured
  await Promise.all([400, 700].map((w) => document.fonts?.load(`${w} 40px Cairo`, "كارت Aa1"))).catch(() => undefined);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("مقدرناش نرسم الصورة على الجهاز ده");
  const wrap = (text: string, width: number): string[] => {
    const out: string[] = [];
    let line = "";
    for (const w of text.split(" ")) {
      const next = line ? `${line} ${w}` : w;
      if (line && ctx.measureText(next).width > width) {
        out.push(line);
        line = w;
      } else line = next;
    }
    if (line) out.push(line);
    return out;
  };
  // twice: once to measure the height, once to draw
  const paint = (draw: boolean): number => {
    let y = 0;
    const text = (s: string, o: { px: number; bold?: boolean; color?: string; x?: number; width?: number; ltr?: boolean; gap?: number; center?: boolean }): void => {
      ctx.font = FONT(Boolean(o.bold), o.px);
      ctx.fillStyle = o.color ?? COLORS.text;
      ctx.direction = o.ltr ? "ltr" : "rtl";
      ctx.textAlign = o.center ? "center" : "right";
      ctx.textBaseline = "alphabetic";
      const right = o.center ? W / 2 : (o.x ?? W - PAD);
      const lh = Math.round(o.px * 1.62);
      for (const l of wrap(s, o.width ?? right - PAD)) {
        if (draw) ctx.fillText(l, right, y + Math.round(o.px * 1.15));
        y += lh;
      }
      y += o.gap ?? 0;
    };
    /** a coloured box behind what `inside` writes */
    const box = (fill: string, inside: () => void): void => {
      const top = y;
      const measure = draw;
      if (measure) {
        draw = false;
        inside();
        const bottom = y;
        draw = true;
        y = top;
        ctx.fillStyle = fill;
        ctx.fillRect(PAD - 24, top, W - 2 * (PAD - 24), bottom - top);
      }
      inside();
    };
    const c = tidyTyped(typed);
    const names = nameParts(d);
    if (draw) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, canvas.height);
    }
    const head = () => {
      y += 26;
      text(c.pharmacy, { px: 46, bold: true, color: "#ffffff", center: true, width: W - 2 * PAD });
      y += 22;
    };
    if (draw) {
      draw = false;
      head();
      const bottom = y;
      draw = true;
      y = 0;
      ctx.fillStyle = COLORS.brand;
      ctx.fillRect(0, 0, W, bottom);
    }
    head();
    y += 26;
    text(names.main, { px: 46, bold: true, color: COLORS.brand, ltr: names.mainIsLatin });
    if (names.secondary) text(names.secondary, { px: 34, color: COLORS.muted });
    text(found.text.use.t, { px: 34, gap: 22 });
    box(COLORS.mint, () => {
      y += 18;
      text("الجرعة اللي كتبها الصيدلي", { px: 32, bold: true, color: COLORS.brand });
      for (const [k, v] of doseRows(typed)) text(`${k}: ${v}`, { px: 42, bold: true });
      y += 18;
    });
    y += 22;
    for (const s of sectionsOf(found.text, found.form)) {
      const urgent = s.key === "urgent";
      const body = () => {
        if (urgent) y += 18;
        text(s.title, { px: 38, bold: true, color: urgent ? COLORS.danger : COLORS.brand, gap: 2 });
        for (const item of s.items) {
          const at = y;
          text(item, { px: 34, x: W - PAD - 34, gap: 8 });
          if (draw) {
            ctx.fillStyle = urgent ? COLORS.danger : COLORS.brand;
            ctx.beginPath();
            ctx.arc(W - PAD - 10, at + 29, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        y += 14;
      };
      if (urgent) box(COLORS.dangerSoft, body);
      else body();
      y += 8;
    }
    y += 10;
    text(`${CREDIT} · ${SITE}`, { px: 28, color: COLORS.muted, center: true, gap: 24 });
    return y;
  };
  canvas.height = Math.ceil(paint(false));
  paint(true);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("مقدرناش نعمل الصورة"))), "image/png"));
}
