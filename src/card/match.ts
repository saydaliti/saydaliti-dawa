// دليل الدواء — «كارت المريض»: which card fits a product, and the card as plain data (no page, no network).
// A card shows only for the EXACT ingredients, a tablet / capsule to swallow or a syrup, and the right kind of release. Anything
// the name leaves unclear gets no card: no text is better than the wrong text.
import { parsePack } from "../core/pack";
import { productIngredients, productRoute } from "../fda/names";
import { CARD_TEXTS, EVERY_CARD, EVERY_MAN, EVERY_SYRUP, type CardForm, type CardText } from "./texts";

export interface CardDrug {
  nameEn: string | null;
  nameAr: string | null;
  ingredient: string | null;
  pack?: { form: string; strength?: string } | null;
}

/** not a plain tablet to swallow: dissolved, chewed, under the tongue, vaginal … or made for children */
const OTHER_USE = /\b(eff|effer\w*|fizzy|solub\w*|disp\w*|chew\w*|quick\w*|instant|flash|films?(?! coated)|sublingual|s\.?l|buccal|vag\w*|rectal|sachets?|gran\w*|powder|loz\w*|baby|infan\w*|child\w*|kids?|junior|jr|pa?ed\w*)\b|فوار|مضغ|استحلاب|مهبل|تحت اللسان|اطفال|أطفال/i;
/** melts on the tongue («orodispersible», and «o.d. tablets» of prednisolone): only for words that don't say «swallow» */
const MELTS = /\b(odt|oro\w*|orally|(?:oral\s+)?disint\w*|oral\s+dis\b|melt\w*|discmelt|o\.d\.?)(?!\w)/i;
/** names whose data is not enough: solpadeine has more than paracetamol in it. Aspocid 75 mg, the pack of 20, is swallowed
 *  (هادي, Dec 22); the pack of 30 has no «chewable» in our data but shops sell it as chewable, so it gets no card.
 *  lovegra is sildenafil sold for women, and the card says men */
const NOT_THESE = /solpadeine|lovegra|aspocid(?! 75 ?mg 20 tab)/i;
/** slow release, in the ways the Egyptian names write it */
const SLOW = /\b(s\.?r|x\.?r|e\.?r|m\.?r|c\.?r|l\.?a|x\.?l|p\.?r|i\.?d|od|retard|long|prolong\w*|ext?\.? ?rel|extend\w*|modif\w*|sust\w*|dual rel\w*|joint|66[05] ?mg|control\w* rel\w*|slow|depot|24 ?h\w*|12 ?h\w*)\b|ممتد|ريتارد/i;

/** the one strength the name gives in mg («100mg», «81 mg»); null when it gives none or two */
const mgOf = (name: string): number | null => {
  const all = [...name.matchAll(/(\d+(?:\.\d+)?)\s?mg\b/gi)].map((m) => Number(m[1]));
  return all.length === 1 ? all[0] : null;
};
const TAB = /(?:^|[\s.\d])(?:tabs?|tablets?|tabl|caplets?)\b/i;
const CAP = /(?:^|[\s.\d])(?:caps?|capsules?)\b/i;
/** a syrup or a suspension by mouth, by its name. Not drops (another measure), sachets, a slow or a one-dose adult bottle, a drip */
const SYRUP = /\b(syrup|syr|syp|susp\w*)\b|شراب|معلق/i;
const NOT_SYRUP = /\b(drops?|dps|sachets?|e\.?r|i\.?v|inf|adults?)\b|(?<![\d.])2 ?gm?\s?\/|نقط|اكياس|كبار|ممتد/i;
function isSyrup(d: CardDrug, name: string): boolean {
  return SYRUP.test(name) && !NOT_SYRUP.test(name) && productRoute((d.pack ?? parsePack(d.nameEn, d.nameAr))?.form ?? "", d.nameEn || d.nameAr) === "oral-liquid";
}
/** tab / cap: from the box as read, else from the name when it says one of the two («14 gastroresistant tab») */
function formOf(d: CardDrug): CardForm | null {
  const f = (d.pack ?? parsePack(d.nameEn, d.nameAr))?.form;
  if (f) return f === "tab" || f === "cap" ? f : null;
  const n = d.nameEn ?? "";
  return TAB.test(n) === CAP.test(n) ? null : TAB.test(n) ? "tab" : "cap";
}

/** The card's words for this product, or null. `drafts` = also what هادي has not reviewed (localhost only). */
export function cardFor(d: CardDrug, opts: { drafts?: boolean } = {}): { text: CardText; form: CardForm } | null {
  const name = `${d.nameEn ?? ""} ${d.nameAr ?? ""}`;
  const form = isSyrup(d, name) ? "liq" : formOf(d);
  if (!form) return null;
  if (form !== "liq" && (productRoute(form, d.nameEn || d.nameAr) !== "oral" || OTHER_USE.test(name) || NOT_THESE.test(name))) return null;
  // every ingredient known by one of its names, and nothing else in the product
  const parts = productIngredients(d.ingredient);
  if (!parts.length) return null;
  const slow = SLOW.test(name);
  const melts = MELTS.test(name);
  for (const text of CARD_TEXTS) {
    if (!text.reviewed && !opts.drafts) continue;
    if (parts.length !== text.ingredients.length || !text.ingredients.every((i) => parts.some((names) => names.includes(i)))) continue;
    if (!text.forms.includes(form) || (melts && !text.melts)) continue;
    if ((text.release === "plain" && slow) || (text.release === "slow" && !slow)) continue;
    if (text.maxMg || text.minMg) {
      const mg = mgOf(d.nameEn ?? "");
      if (mg === null || mg > (text.maxMg ?? Infinity) || mg < (text.minMg ?? 0)) continue;
    }
    return { text, form };
  }
  return null;
}

/** What the pharmacist types. Nothing here is ever filled in, suggested or calculated by the guide. */
export interface Typed {
  pharmacy: string;
  dose: string;
  times: string;
  /** may stay empty: then the card says nothing about it */
  days: string;
}
export const TYPED_MAX: Record<keyof Typed, number> = { pharmacy: 50, dose: 60, times: 80, days: 40 };

/** one line, no WhatsApp marks (* _ ~ `), at most `max` letters */
export const tidy = (v: string, max: number): string => v.replace(/[*_~`\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
const said = (v: string) => /[\p{L}\p{N}]/u.test(v);

export function tidyTyped(t: Typed): Typed {
  return { pharmacy: tidy(t.pharmacy, TYPED_MAX.pharmacy), dose: tidy(t.dose, TYPED_MAX.dose), times: tidy(t.times, TYPED_MAX.times), days: tidy(t.days, TYPED_MAX.days) };
}

/** a syrup's dose says its measure («5 مل», «5 سم», "5 ml"): a bare «5» may be read as five spoons */
const ML = /مل(?!ع)|سم|سي\s?سي|\b(?:ml|cc)\b|\d(?:ml|cc)\b/i;

/** the first thing still missing before the card may be sent (null = ready). A dot or a dash is not a dose. */
export function missing(t: Typed, form?: CardForm): "pharmacy" | "dose" | "ml" | "times" | null {
  const c = tidyTyped(t);
  return !said(c.pharmacy) ? "pharmacy" : !said(c.dose) ? "dose" : form === "liq" && !ML.test(c.dose) ? "ml" : !said(c.times) ? "times" : null;
}

export interface Section {
  key: "how" | "care" | "urgent";
  title: string;
  items: string[];
}
export const SECTION_TITLE: Record<Section["key"], string> = { how: "طريقة الاستعمال", care: "خد بالك", urgent: "كلّم الطبيب فوراً أو روح الطوارئ لو" };

export function sectionsOf(text: CardText, form: CardForm): Section[] {
  const lines = (k: Section["key"]) => text[k].filter((l) => !l.only || l.only === form).map((l) => l.t);
  return [
    { key: "how", title: SECTION_TITLE.how, items: lines("how") },
    { key: "care", title: SECTION_TITLE.care, items: [...lines("care"), form === "liq" ? EVERY_SYRUP : text.men ? EVERY_MAN : EVERY_CARD] },
    { key: "urgent", title: SECTION_TITLE.urgent, items: lines("urgent") },
  ];
}

export const CREDIT = "من دليل الدواء";
export const SITE = "dawa.saydaliti.site";

export function doseRows(t: Typed): Array<[string, string]> {
  const c = tidyTyped(t);
  const rows: Array<[string, string]> = [["الجرعة", c.dose], ["المواعيد", c.times]];
  if (said(c.days)) rows.push(["المدة", c.days]);
  return rows;
}

/** The WhatsApp message. null while something is missing: an unfinished card can't leave the page. */
export function messageOf(d: CardDrug, found: { text: CardText; form: CardForm }, typed: Typed): string | null {
  if (missing(typed, found.form)) return null;
  const c = tidyTyped(typed);
  const b = (s: string) => `*${s}*`;
  const names = [d.nameEn, d.nameAr].map((x) => tidy(x ?? "", 90)).filter(Boolean);
  return [
    b(c.pharmacy),
    "",
    b(names[0]),
    ...names.slice(1),
    found.text.use.t,
    "",
    b("الجرعة اللي كتبها الصيدلي"),
    ...doseRows(typed).map(([k, v]) => `${k}: ${v}`),
    ...sectionsOf(found.text, found.form).flatMap((s) => ["", b(s.title), ...s.items.map((x) => `• ${x}`)]),
    "",
    `${CREDIT}: ${SITE}`,
  ].join("\n");
}

/** WhatsApp's own «click to chat» address with no number: WhatsApp opens and asks who to send it to. */
export const whatsappUrl = (message: string): string => `https://wa.me/?text=${encodeURIComponent(message)}`;
