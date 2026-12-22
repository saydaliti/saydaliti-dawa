// دليل الدواء — numbers as the screens write them (Western digits, like صيدليتي).
import type { Drug } from "./catalog";

/** 58 → «58 ج», 21.5 → «21.5 ج», null → «—» */
export function priceText(v: number | null | undefined): string {
  const n = Number(v);
  if (v === null || v === undefined || !Number.isFinite(n) || n <= 0) return "—";
  return `${Math.round(n * 100) / 100} ج`;
}

/** unit price: 2 decimals, 3 when under 0.1 (per ml of a cheap syrup) → «0.72 ج / قرص» */
export function unitPriceText(v: number | null | undefined, unit: string): string {
  const n = Number(v);
  if (v === null || v === undefined || !Number.isFinite(n) || n <= 0 || !unit) return "";
  const r = n < 0.1 ? Math.round(n * 1000) / 1000 : Math.round(n * 100) / 100;
  return `${r} ج / ${unit}`;
}

/** +7.4 → «▲ 7.4%», -12 → «▼ 12%» */
export function changeText(v: number | null | undefined): string {
  const n = Number(v);
  if (v === null || v === undefined || !Number.isFinite(n) || n === 0) return "";
  return `${n > 0 ? "▲" : "▼"} ${Math.abs(n)}%`;
}

/** 35 → 50 → «+15 ج», 50 → 35 → «-15 ج» (the sign stays before the number inside an Arabic line) */
export function diffText(oldPrice: number, price: number): string {
  const n = Math.round((price - oldPrice) * 100) / 100;
  return `\u200e${n > 0 ? "+" : "-"}${Math.abs(n)} ج`;
}

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
/** «2026-12-06» → «ديسمبر 2026» */
export function monthText(day: string): string {
  return `${MONTHS[Number(day.slice(5, 7)) - 1] ?? ""} ${day.slice(0, 4)}`.trim();
}

/** The drug's display name: English first, Arabic after it (only one → that one; the same text → once). */
export function nameParts(d: Pick<Drug, "nameEn" | "nameAr"> | null | undefined): { main: string; mainIsLatin: boolean; secondary: string | null } {
  const tidy = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
  const en = tidy(d?.nameEn);
  const ar = tidy(d?.nameAr);
  if (en && ar) return { main: en, mainIsLatin: true, secondary: en.toLowerCase() === ar.toLowerCase() ? null : ar };
  if (en) return { main: en, mainIsLatin: true, secondary: null };
  if (ar) return { main: ar, mainIsLatin: false, secondary: null };
  return { main: "صنف بدون اسم", mainIsLatin: false, secondary: null };
}

/** Only an https:// address becomes a link (a javascript: / data: address from a tampered data file never does). */
export function safeUrl(url: unknown, fallback: string): string {
  try {
    const u = new URL(String(url ?? ""));
    return u.protocol === "https:" ? u.href : fallback;
  } catch {
    return fallback;
  }
}
