// دليل الدواء — what is in the box, read from the drug's name (the catalog has no reliable form / count columns).
// Used ONLY to compare prices fairly: tablets with tablets of the same strength, syrup with syrup per ml, and so on.
// When the name does not say clearly, the item is «not comparable» and never gets the «الأرخص» badge.
import { boxText, countText, UNIT_WORDS, type BoxInfo, type UnitKind } from "./box";
import { normalize } from "./text";

export type PackKind = "count" | "volume" | "weight";

export interface Pack {
  /** group of the form: tab, cap, sachet, amp, vial, supp, lozenge, syrup, drops, cream … */
  form: string;
  kind: PackKind;
  /** units in the box (tablets / ampoules …), ml or gm */
  amount: number;
  /** Arabic word for one unit: قرص، كبسولة، مل، جم … */
  unit: string;
  /** strength in a fixed form ("500mg", "0.1%"), "" when the name has none */
  strength: string;
}

interface CountForm {
  form: UnitKind;
  unit: string;
  en: string;
  ar: string;
}

// The order matters: the first form named in the name wins.
const COUNT_FORMS: CountForm[] = [
  { form: "tab", unit: UNIT_WORDS.tab.one, en: "tabs?|tablets?|tbs|tabls?|caplets?", ar: "قرص|اقراص|قرصا" },
  { form: "cap", unit: UNIT_WORDS.cap.one, en: "caps?|capsules?|softgels?|kaps?", ar: "كبسوله|كبسولات|كبسول" },
  { form: "sachet", unit: UNIT_WORDS.sachet.one, en: "sachets?|sach|sacs?", ar: "كيس|اكياس" },
  { form: "amp", unit: UNIT_WORDS.amp.one, en: "amps?|ampoules?|ampules?|ampoule", ar: "امبول|امبوله|امبولات|حقنه|حقن" },
  { form: "vial", unit: UNIT_WORDS.vial.one, en: "vials?", ar: "فيال|فيالات" },
  { form: "supp", unit: UNIT_WORDS.supp.one, en: "supp?s?|suppositor(?:y|ies)", ar: "لبوس|لبوسه|اقماع|قمع" },
  { form: "lozenge", unit: UNIT_WORDS.lozenge.one, en: "lozenges?|lozenge", ar: "استحلاب" },
  { form: "syringe", unit: UNIT_WORDS.syringe.one, en: "prefilled syringes?|pre filled syringes?", ar: "سرنجه|سرنجات" },
  { form: "patch", unit: UNIT_WORDS.patch.one, en: "patch(?:es)?", ar: "لزقه|لزقات" },
  { form: "cartridge", unit: UNIT_WORDS.cartridge.one, en: "cartridges?|carpules?", ar: "كارتريدج" },
  { form: "piece", unit: UNIT_WORDS.piece.one, en: "pieces?|pcs|pc|gumm(?:y|ies)", ar: "قطعه|قطع" },
];

// «500mg vial», «200000 i u ampoule»: ONE vial / ampoule when the name names a single one and no count
const SINGLE_RE = /(?:^|\s)(vial|ampoule|ampule|فيال|امبول)(?=\s|$)/;

// «1.5 ml 3 pens», «2 prefilled pen 1 ml»: the ml is of ONE pen, so the box is counted in pens, never as one bottle
const PENS_WITH_ML_RE = /(?:^|\s)(\d+)\s+(?:pre\s*filled\s+)?pens?(?=\s|$)/;

// A box of several bottles / ampoules / cartridges whose name gives the ml of ONE is priced on all its ml:
// «5*3ml» = 15 ml, «30 x 0.4 ml sdu» = 12 ml, «10 oral bottles 11 ml» = 110 ml, «10 ml 2 bottles» = 20 ml.
const PIECE_WORDS =
  "x|of|oral|nasal|topical|hair|drinkable|concentrate|mono|unit|single|use|re|closable|s|c|soln|solution|doses?|unidoses?|unitdoses?|bottles?|vials?|amps?|ampoules?|amoules|tubes?";
const PIECES_THEN_ML = new RegExp(`(?:^|\\s)(\\d{1,3})\\s+(?:(?:${PIECE_WORDS})\\s+)+(\\d+(?:\\.\\d+)?)\\s*(?:ml|مل)(?=\\s|$)`, "g");
const ML_THEN_PIECES = /(?:^|\s)(\d+(?:\.\d+)?)\s*ml\s+(\d{1,3})\s+(?:(?:oral|concentrate)\s+)?(?:bottles?|units?|vials?|amps?|ampoules?|tubes?)(?=\s|$)/g;
// only a syrup's doses are bottles of their own («syrup 2.5 ml 4 doses»); a spray's doses all come out of one bottle
const SYRUP_DOSES = /(?:^|\s)syrup\s+(\d+(?:\.\d+)?)\s*ml\s+(\d{1,3})\s+doses(?=\s|$)/g;

const TWO_BOTTLES = /2 bottles (\d+)\s*ml\s*\+\s*(\d+)\s*ml/i;

/** How many times the ml read from the name is in the box; 1 when the name gives one bottle, or the total itself («7*10ml (70ml)»). */
function piecesOfMl(raw: unknown, ml: number): number {
  // the star is kept as «x»: normalize() drops it, and «spf 50+ 75 ml» must never read as 50 bottles
  const n = String(raw ?? "")
    .toLowerCase()
    .replace(/[*×]/g, " x ")
    .replace(/(\d)x(?=[\s\d])/g, "$1 x ")
    .replace(/[()]/g, " ")
    .replace(/([a-z])-(?=[a-z])/g, "$1 ")
    .replace(/\.(?!\d)/g, " ")
    .replace(/\s+/g, " ");
  const found: number[] = [];
  for (const m of n.matchAll(PIECES_THEN_ML)) if (Number(m[2]) === ml) found.push(Number(m[1]));
  for (const re of [ML_THEN_PIECES, SYRUP_DOSES]) for (const m of n.matchAll(re)) if (Number(m[1]) === ml) found.push(Number(m[2]));
  const k = found[0] ?? 1;
  return k >= 1 && k <= 200 ? k : 1;
}

// words between the count and the form: "24 f.c. tabs", "20 film coated tabs", "10 eff. tabs", "30 chew. tabs"
const MODIFIER = "(?:f c|fc|film|coated|enteric|chew|chewable|eff|effervescent|scored|s r|sr|xr|er|cr|m r|mr|ext|rel|release|prolonged|orodispersible|odt|dispersible|sublingual|vaginal|vag|rectal|oral|hard|soft|gelatin|h g|sugar|free|disp|delayed|modified|sustained|extended|retard|plus|forte|mini|pediatric|adult|i v|i m|inj|for|injection|infusion|inf)";

function countRegex(words: string): RegExp {
  // (count)( x count)? (modifier words)* form
  return new RegExp(`(?:^|\\s)(\\d+)(?:\\s*x\\s*(\\d+))?\\s+(?:${MODIFIER}\\s+){0,4}(?:${words})(?=\\s|$)`);
}

const COUNT_RE = COUNT_FORMS.map((f) => ({ ...f, enRe: countRegex(f.en), arRe: countRegex(f.ar) }));

// liquids (priced per ml) and the word that tells which kind of liquid: syrup is compared with syrup only
const LIQUIDS: Array<[string, string, RegExp]> = [
  ["syrup", "شراب", /\bsyrup|\bsyr\b|شراب/],
  ["susp", "معلق", /\bsusp|suspension|معلق/],
  ["drops", "نقط", /\bdrops?\b|نقط|نقطه/],
  ["spray", "بخاخ", /\bspray|بخاخ|سبراي/],
  ["inf", "محلول وريدي", /\bi v\b|\biv\b|infusion|\binf\b|محلول/],
  ["solution", "محلول", /\bsolution|\bsoln\b|\bsol\b|\boral sol/],
  ["lotion", "لوشن", /\blotion|لوشن/],
  ["shampoo", "شامبو", /\bshampoo|شامبو/],
  ["wash", "غسول", /\bwash\b|\bcleanser|غسول/],
  ["mouthwash", "غسول فم", /mouth wash|mouthwash|غسول فم/],
  ["oil", "زيت", /\boil\b|زيت/],
  ["serum", "سيرم", /\bserum|سيرم/],
];

// creams / gels … (priced per gm)
const SEMISOLIDS: Array<[string, string, RegExp]> = [
  ["cream", "كريم", /\bcream|كريم/],
  ["gel", "جل", /\bgel\b|emulgel|جيل|جل\b/],
  ["oint", "مرهم", /\boint|ointment|مرهم/],
  ["paste", "معجون", /\bpaste|معجون/],
  ["powder", "بودرة", /\bpowder|\bpd\b|بودره/],
  ["milk", "لبن", /\bmilk\b|\bformula\b|لبن|حليب/],
  ["soap", "صابون", /\bsoap\b|صابون/],
  ["mask", "ماسك", /\bmask\b|ماسك/],
];

const ML_RE = /(?:^|\s)(\d+(?:\.\d+)?)\s*(?:ml|مل|ملي|مللي)(?=\s|$)/g;
const GM_RE = /(?:^|\s)(\d+(?:\.\d+)?)\s*(?:gm|g|gram|grams|gms|جم|جرام)(?=\s|$)/g;

/** strength: the first «number unit» of a dose (mg, mcg, gm, iu, %), unified to mg where it can. */
export function strengthOf(normalized: string, opts: { gramIsPack?: boolean } = {}): string {
  const units = opts.gramIsPack ? "mg|mcg|ug|iu|i u|%|مجم|ملجم|ميكروجرام|وحده" : "mg|mcg|ug|gm|g|iu|i u|%|مجم|ملجم|جم|جرام|ميكروجرام|وحده";
  // «5/10 mg» (two ingredients) stays «5/10mg»: 5/10 and 10/10 are not the same strength
  const re = new RegExp(`(?:^|\\s)(\\d+(?:\\.\\d+)?(?:/\\d+(?:\\.\\d+)?)*)\\s*(${units})(?=\\s|$|/)`);
  const m = normalized.match(re);
  if (!m) return "";
  const nums = m[1].split("/").map(Number);
  const u = m[2];
  if (!nums.every((n) => Number.isFinite(n) && n > 0)) return "";
  const fmt = (k: number) => nums.map((v) => String(Math.round(v * k * 1000) / 1000)).join("/");
  if (u === "gm" || u === "g" || u === "جم" || u === "جرام") return `${fmt(1000)}mg`;
  if (u === "mg" || u === "مجم" || u === "ملجم") return `${fmt(1)}mg`;
  if (u === "mcg" || u === "ug" || u === "ميكروجرام") return `${fmt(1)}mcg`;
  if (u === "%") return `${fmt(1)}%`;
  return `${fmt(1)}iu`;
}

function lastNumber(re: RegExp, text: string): number | null {
  let last: number | null = null;
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const v = Number(m[1]);
    if (Number.isFinite(v) && v > 0) last = v;
  }
  return last;
}

function fromText(raw: unknown): Pack | null {
  const n = normalize(raw, { keepSlash: true });
  if (!n) return null;
  // 1) counted units (tablets, capsules, sachets, ampoules …)
  let best: { form: CountForm; amount: number; at: number } | null = null;
  for (const f of COUNT_RE) {
    for (const re of [f.enRe, f.arRe]) {
      const m = n.match(re);
      if (!m || m.index === undefined) continue;
      const a = Number(m[1]);
      const b = m[2] ? Number(m[2]) : 1;
      const amount = a * b;
      if (!Number.isFinite(amount) || amount < 1 || amount > 2000) continue;
      if (!best || m.index < best.at) best = { form: f, amount, at: m.index };
    }
  }
  if (best) return { form: best.form.form, kind: "count", amount: best.amount, unit: best.form.unit, strength: strengthOf(n) };
  const single = n.match(SINGLE_RE);
  if (single && !/(?:^|\s)\d+(?:\.\d+)?\s*(?:ml|مل)(?=\s|$)/.test(n)) {
    const vial = single[1] === "vial" || single[1] === "فيال";
    return { form: vial ? "vial" : "amp", kind: "count", amount: 1, unit: vial ? UNIT_WORDS.vial.one : UNIT_WORDS.amp.one, strength: strengthOf(n) };
  }
  // 2) liquids per ml
  const oneMl = lastNumber(ML_RE, n);
  const pair = String(raw ?? "").match(TWO_BOTTLES); // «2 bottles 250ml+750ml»
  const ml = pair ? Number(pair[1]) + Number(pair[2]) : oneMl === null ? null : Math.round(oneMl * piecesOfMl(raw, oneMl) * 1000) / 1000;
  if (ml !== null && ml <= 5000) {
    const pens = Number(n.match(PENS_WITH_ML_RE)?.[1]);
    if (pens >= 1 && pens <= 100) return { form: "pen", kind: "count", amount: pens, unit: UNIT_WORDS.pen.one, strength: strengthOf(n) };
    const kind = LIQUIDS.find(([, , re]) => re.test(n));
    if (kind) return { form: kind[0], kind: "volume", amount: ml, unit: "مل", strength: strengthOf(n, { gramIsPack: true }) };
    return { form: "liquid", kind: "volume", amount: ml, unit: "مل", strength: strengthOf(n, { gramIsPack: true }) };
  }
  // 3) creams / gels … per gm
  const semi = SEMISOLIDS.find(([, , re]) => re.test(n));
  if (semi) {
    const gm = lastNumber(GM_RE, n);
    if (gm !== null && gm <= 5000) return { form: semi[0], kind: "weight", amount: gm, unit: "جم", strength: strengthOf(n, { gramIsPack: true }) };
  }
  return null;
}

/** The box of a drug from its names (English first, Arabic when the English one says nothing). */
export function parsePack(nameEn: unknown, nameAr: unknown): Pack | null {
  return fromText(nameEn) ?? fromText(nameAr);
}

/** Price of one unit (tablet / ml / gm), rounded to the piaster; null when it can't be known. */
export function unitPrice(price: number | null | undefined, pack: Pack | null): number | null {
  const p = Number(price);
  if (!pack || !(p > 0) || !(pack.amount > 0)) return null;
  // one tablet in a box is a valid unit price, but per-ml / per-gm needs a real amount
  return Math.round((p / pack.amount) * 1000) / 1000;
}

/** Items compare only inside the same key: the same form, the same kind of liquid / cream, the same strength. */
export function compareKey(pack: Pack | null): string | null {
  if (!pack) return null;
  return `${pack.kind}:${pack.form}:${pack.strength}`;
}

/** Arabic name of the form group (headings of the similars list). */
export function formLabel(pack: Pack | null): string {
  if (!pack) return "غير محدد";
  if (pack.kind === "count" && pack.form in UNIT_WORDS) return UNIT_WORDS[pack.form as UnitKind].many;
  const l = LIQUIDS.find(([f]) => f === pack.form) ?? SEMISOLIDS.find(([f]) => f === pack.form);
  if (l) return l[1];
  return pack.kind === "volume" ? "سائل" : "غير محدد";
}

/** «24 قرص», «5 خراطيش», «120 مل» */
export function packText(pack: Pack | null): string {
  if (!pack) return "";
  if (pack.kind === "count" && pack.form in UNIT_WORDS) return countText(pack.amount, pack.form as UnitKind);
  const n = Number.isInteger(pack.amount) ? String(pack.amount) : String(Math.round(pack.amount * 100) / 100);
  return `${n} ${pack.unit}`;
}

/** The «العلبة» line of both programs: the units of the box; for one bottle / tube / vial, what its name says («120 مل»). */
export function boxContentText(nameEn: unknown, nameAr: unknown, box: BoxInfo): string {
  return boxText(box) || (box.units === 1 ? packText(parsePack(nameEn, nameAr)) : "");
}
