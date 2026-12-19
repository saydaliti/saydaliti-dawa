// دليل الدواء — «أقرب اسم»: a handwritten name read by the AI (often one or two letters off: «augmantin», «brufin»)
// matched to the trade names of the catalog. Pure (no DOM): the worker builds the name list once.
import { normalize, skeleton } from "./text";

/** Edit distance with swapped neighbours (Damerau, optimal string alignment). Stops early above `max`. */
export function editDistance(a: string, b: string, max = Infinity): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > max) return max + 1;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev2: number[] = new Array(n + 1).fill(0);
  let prev: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  let cur: number[] = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[n];
}

// words that are not the name: forms, units, routes
const NOT_NAME = new Set([
  "tab", "tabs", "tablet", "tablets", "cap", "caps", "capsule", "capsules", "syrup", "syr", "susp", "suspension", "amp", "amps",
  "ampoule", "vial", "inj", "injection", "cream", "gel", "oint", "ointment", "drops", "drop", "spray", "sachet", "sachets", "supp",
  "eff", "f", "c", "fc", "mg", "gm", "g", "ml", "mcg", "iu", "forte", "plus", "extra", "xr", "sr", "er", "mr", "od", "bid", "tid",
  "قرص", "اقراص", "كبسول", "كبسوله", "شراب", "حقن", "امبول", "كريم", "مرهم", "نقط", "اكياس", "كيس", "لبوس",
]);

/** The name word of a written line: «Augmantin 1gm tab» → «augmantin». Null when none. */
export function nameWord(text: unknown): string | null {
  for (const w of normalize(text).split(" ")) {
    if (w.length >= 3 && !/^\d/.test(w) && !NOT_NAME.has(w)) return w;
  }
  return null;
}

export interface NameHit {
  /** the catalog's name word */
  word: string;
  /** 0 = identical … 1 = nothing in common */
  score: number;
}

/**
 * Closest trade-name words to `word`: the edit distance on the letters (relative to the length) plus half of it on
 * the loose form (vowels dropped), a small preference for the popular names. Best first, at most `limit`, and only
 * under `cutoff` (0.4: «brufin» → «brufen» 0.15, a different drug is usually above 0.4).
 */
export function closestNames(word: string, names: ReadonlyArray<{ word: string; loose: string; popular: boolean }>, limit = 3, cutoff = 0.4): NameHit[] {
  const w = normalize(word).replace(/\s/g, "");
  if (w.length < 3) return [];
  const lw = skeleton(w);
  const maxEdits = Math.ceil(w.length * cutoff) + 1;
  const hits: NameHit[] = [];
  for (const n of names) {
    const d = editDistance(w, n.word, maxEdits);
    if (d > maxEdits) continue;
    const s = d / Math.max(w.length, n.word.length) + (0.5 * editDistance(lw, n.loose)) / Math.max(lw.length, n.loose.length, 1) - (n.popular ? 0.02 : 0);
    if (s <= cutoff) hits.push({ word: n.word, score: Math.max(0, Math.round(s * 1000) / 1000) });
  }
  return hits.sort((a, b) => a.score - b.score || a.word.localeCompare(b.word)).slice(0, limit);
}

const FORM_WORDS: Array<[string, RegExp]> = [
  ["tab", /^(tab|tabs|tablet|tablets|t|قرص|اقراص)$/],
  ["cap", /^(cap|caps|capsule|capsules|كبسول|كبسوله|كبسولات)$/],
  ["syrup", /^(syrup|syr|شراب)$/],
  ["susp", /^(susp|suspension|معلق)$/],
  ["amp", /^(amp|amps|ampoule|ampoules|inj|injection|حقن|حقنه|امبول)$/],
  ["vial", /^(vial|vials|فيال)$/],
  ["sachet", /^(sachet|sachets|sach|كيس|اكياس)$/],
  ["cream", /^(cream|كريم)$/],
  ["gel", /^(gel|emulgel|جل|جيل)$/],
  ["oint", /^(oint|ointment|مرهم)$/],
  ["drops", /^(drops|drop|gtt|نقط)$/],
  ["supp", /^(supp|supps|suppository|لبوس)$/],
  ["spray", /^(spray|بخاخ)$/],
];

/** The form group (as parsePack names them) of a written form / line, null when it doesn't say. */
export function formOfText(text: unknown): string | null {
  for (const w of normalize(text).split(" ")) {
    for (const [form, re] of FORM_WORDS) if (re.test(w)) return form;
  }
  return null;
}
