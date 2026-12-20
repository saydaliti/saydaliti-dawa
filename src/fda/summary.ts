// دليل الدواء — «النشرة المختصرة»: the few sentences of a FDA label a pharmacist looks for first, under Arabic
// headings. The sentences are the label's OWN words (whole sentences, word for word, picked by fixed rules — no AI,
// no rewriting); the whole label stays one tap away. A block the label has nothing for is left out.
import type { LabelFile, SectionKey } from "./match";

export type SummaryBlockKey = "dose" | "use" | "max" | "warn" | "preg" | "lact";

export interface SummaryBlock {
  key: SummaryBlockKey;
  title: string;
  sentences: string[];
}

export const SUMMARY_TITLES: Record<SummaryBlockKey, string> = {
  dose: "الجرعة المعتادة",
  use: "طريقة الاستعمال",
  max: "الحد الأقصى",
  warn: "تحذيرات سريعة",
  preg: "الحمل",
  lact: "الرضاعة",
};

/** one sentence at most this long (a longer one is cut, with «…») */
export const MAX_SENTENCE = 360;

/** The label text → its sentences (whitespace tidied; OTC «■ / •» bullets end a sentence too). A sentence that ends
 *  with «:» keeps the 3 items after it («contraindicated in: • … • …»). */
export function sentencesOf(text: string | null | undefined): string[] {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  const raw = t
    .split(/(?<=[.;])\s+(?=[A-Z(■•])|\s*[■•]\s*/)
    .map((s) => s.trim())
    // a section number + its CAPITAL title at the start («2 DOSAGE AND ADMINISTRATION», «8.1 Pregnancy») is a heading
    .map((s) => s.replace(/^(?:\d{1,2}(?:\.\d{1,2})?\s+)?(?:[A-Z][A-Z&/,-]+(?:\s+[A-Z][A-Z&/,-]*)*|Pregnancy|Lactation|Nursing Mothers)\s+(?=[A-Z][a-z]|[A-Z]\s|\()/, ""))
    // a leftover reference «( 2.3 )» and a sub-heading in Title Case («2.1 Important Administration Instructions»)
    .map((s) => s.replace(/^\(\s*[\d.,\s]+\)\s*/, ""))
    .map((s) => s.replace(/^\d{1,2}\.\d{1,2}\s+(?:[A-Z][a-z]+\s+){1,4}(?=[A-Z])/, ""))
    .map((s) => s.replace(/^\d{1,2}(?:\.\d{1,2})?\s+(?=[A-Z])/, ""))
    .filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    let s = raw[i];
    if (/:$/.test(s)) {
      const items = raw.slice(i + 1, i + 4).filter((x) => x.length < 160);
      if (items.length) {
        s = `${s} ${items.map((x) => `• ${x}`).join(" ")}`;
        i += items.length;
      }
    }
    // a heading alone («4 CONTRAINDICATIONS») or a bit of a table is not a sentence
    if (s.length < 12 || !/[a-z]/.test(s)) continue;
    out.push(s);
  }
  return out;
}

function cut(s: string): string {
  return s.length > MAX_SENTENCE ? `${s.slice(0, MAX_SENTENCE).replace(/\s+\S*$/, "")} …` : s;
}

function pick(text: string | undefined, re: RegExp, n: number, also?: (s: string) => boolean): string[] {
  const out: string[] = [];
  for (const s of sentencesOf(text)) {
    if (out.length >= n) break;
    if (!re.test(s) || (also && !also(s))) continue;
    const c = cut(s);
    if (!out.includes(c)) out.push(c);
  }
  return out;
}

const DOSE_RE = /\b(adults?|pediatric|children|child|infants?|adolescents?)\b.*\d|\d.*\b(mg|mcg|g|mL|tablets?|capsules?|caplets?)\b.*\b(every|once|twice|daily|times|q\d+h|hours)\b|\bmg\s*\/\s*kg\b/i;
const USE_RE = /\b(with food|without food|with or without food|regardless of meals|without regard to (?:meals|food)|empty stomach|before (?:a )?meals?|after (?:a )?meals?|with (?:a )?meals?|with milk|shake (?:well|the bottle)|swallow(?:ed)? whole|do not (?:crush|chew|break)|chewed|dissolve|glass of water|refrigerat|reconstitut|measuring (?:device|spoon|cup)|dosing (?:cup|syringe))\b/i;
const MAX_RE = /\b(not (?:to )?exceed|do not exceed|maximum (?:daily |single |recommended )?dos(?:e|age)|max(?:imum)? of \d|do not (?:take|use|give) more than|no more than|not more than|up to a maximum)\b/i;
const HAS_NUMBER = (s: string) => /\d/.test(s);

/** The short leaflet of one label (blocks in a fixed order, empty ones left out). */
export function leafletSummary(l: Pick<LabelFile, "sec"> | null | undefined): SummaryBlock[] {
  const sec = (l?.sec ?? {}) as Partial<Record<SectionKey, string>>;
  // each section on its own: a sentence never runs from the end of one section into the next
  const from = (keys: SectionKey[], re: RegExp, n: number, also?: (s: string) => boolean) => [...new Set(keys.flatMap((k) => pick(sec[k], re, n, also)))].slice(0, n);
  const blocks: SummaryBlock[] = [];
  const add = (key: SummaryBlockKey, sentences: string[]) => sentences.length && blocks.push({ key, title: SUMMARY_TITLES[key], sentences });
  add("dose", from(["d", "o"], DOSE_RE, 3, HAS_NUMBER));
  add("use", from(["d", "o"], USE_RE, 3));
  add("max", from(["d", "o", "b", "n"], MAX_RE, 2, HAS_NUMBER));
  add("warn", from(["b", "c", "n"], /./, 1).concat(from(["c"], /./, 1), from(["n"], /./, 1)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3));
  add("preg", from(["pr", "pb"], /./, 2));
  add("lact", from(["l", "l2"], /./, 2));
  return blocks;
}

/** An OTC label doses in ITS OWN product's units («1 tablet» = a U.S. tablet of its strength). */
export function otcUnitNote(l: Pick<LabelFile, "rx" | "brand"> | null | undefined): string | null {
  if (!l || l.rx) return null;
  const brand = String(l.brand ?? "").trim();
  return `الجرعة دي مكتوبة ${brand ? `لمنتج «${brand}»` : "للمنتج"} الأمريكي (من غير روشتة) بوحداته هو: «قرص» أو «مل» بتركيزه. قارن التركيز بالعلبة اللي معاك قبل ما تستخدمها.`;
}
