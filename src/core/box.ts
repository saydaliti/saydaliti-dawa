// Names of what is inside the box: شريط، خرطوشة، قلم، أمبول … ONE source for both programs:
//  • صيدليتي: the encyclopedia card, and every screen that names the unit an item is sold by (src/lib/pharma-units.ts)
//  • دليل الدواء: the «العلبة» line and the group names (core/pack.ts takes its words from here)
// Only words come from here. The number of units, prices and stock are the data's own and are never changed.
import { normalize } from "./text";

export interface UnitWord {
  /** one of it: «خرطوشة» */
  one: string;
  /** 3 – 10 of it: «5 خراطيش» */
  many: string;
}

export const UNIT_WORDS = {
  strip: { one: "شريط", many: "شرايط" },
  tab: { one: "قرص", many: "أقراص" },
  cap: { one: "كبسولة", many: "كبسولات" },
  lozenge: { one: "قرص استحلاب", many: "أقراص استحلاب" },
  piece: { one: "قطعة", many: "قطع" },
  film: { one: "فيلم", many: "أفلام" },
  supp: { one: "لبوسة", many: "لبوس" },
  sachet: { one: "كيس", many: "أكياس" },
  amp: { one: "أمبول", many: "أمبولات" },
  vial: { one: "فيال", many: "فيالات" },
  syringe: { one: "سرنجة", many: "سرنجات" },
  pen: { one: "قلم", many: "أقلام" },
  cartridge: { one: "خرطوشة", many: "خراطيش" },
  patch: { one: "لزقة", many: "لزقات" },
  enema: { one: "حقنة شرجية", many: "حقن شرجية" },
  tube: { one: "أنبوبة", many: "أنابيب" },
  bottle: { one: "عبوة", many: "عبوات" },
  /** the box is divided, but the name does not say into what */
  part: { one: "وحدة", many: "وحدات" },
} as const satisfies Record<string, UnitWord>;

export type UnitKind = keyof typeof UNIT_WORDS;

/** «5 خراطيش»، «30 قرص»، «1 شريط» */
export function countText(n: number, kind: UnitKind): string {
  const w = UNIT_WORDS[kind];
  const v = Number.isInteger(n) ? n : Math.round(n * 100) / 100;
  return `${v} ${v >= 3 && v <= 10 ? w.many : w.one}`;
}

/** Swallowed / inserted items that come in strips: the box count is strips unless it equals the number of pieces. */
const IN_STRIPS: ReadonlySet<UnitKind> = new Set<UnitKind>(["tab", "cap", "lozenge", "piece", "film", "supp"]);

const W = (words: string) => new RegExp(`(?:^|\\s)(?:${words})(?=\\s|$)`);
// words allowed between the number and the unit: «5 pre filled pens», «24 f c tabs»
const BETWEEN =
  "pre|filled|prefilled|disposable|single|dose|unidose|x|f|c|fc|s|r|sr|xr|er|cr|mr|m|e|i|v|film|coated|enteric|gastro|resistant|gastroresistant|chew|chews|chewable|eff|effervescent|scored|ext|extended|rel|release|prolonged|sustained|modified|delayed|retard|orodispersible|orodissolvable|oro|dispersible|disp|odt|sublingual|vaginal|vag|rectal|oral|hard|soft|gelatin|gel|h|g|sugar|free|mini|adult|adults|infantile|children|hair|nebulizer|inj|for|or|gr|granules|in|وحده|اورو|مغلف|مغلفه|فوار|فواره|شرجي|شرجيه|مهبلي|مهبليه|معباه|مملوءه|مسبقه|جاهزه";
// «24 tabs», «10 x 5 amp», «20*10 tabs» (the star is a space after normalize)
const COUNTED = (words: string) => new RegExp(`(?:^|\\s)(?:(\\d+)\\s+(?:x\\s+)?)?(\\d+)\\s+(?:(?:${BETWEEN})\\s+){0,5}(?:${words})(?=\\s|$)`, "g");

interface NameRule {
  kind: UnitKind;
  words: string;
}
// The most telling word wins, whatever else the name holds: «5 penfill cartridges» are cartridges, «s c prefilled
// syringes» are syringes. Whole words only: «pentasa» has no pen, «shampoo» no amp, «capoten» no cap.
const RULES: NameRule[] = [
  { kind: "cartridge", words: "cartridges?|carpules?|penfills?|خرطوش|خرطوشه|خرطوشات|خراطيش|خرطوشتين|كارتريدج|كارتردج" },
  { kind: "pen", words: "pens?|kwikpens?|flexpens?|flextouch|solostar|autoinjectors?|auto injectors?|قلم|اقلام|قلمين" },
  { kind: "enema", words: "enemas?|حقنه شرجيه|حقن شرجيه" },
  { kind: "syringe", words: "syringes?|syr inges?|pfs|سرنجه|سرنجات|سرنجتين" },
  { kind: "vial", words: "vials?|فيال|فيالات" },
  { kind: "amp", words: "amps?|ampoules?|ampules?|امبول|امبوله|امبولات" },
  { kind: "sachet", words: "sachets?|sach|packets?|كيس|اكياس" },
  { kind: "patch", words: "patch|patches|invisipatch|لزقه|لزقات|لصقه|لصقات" },
  { kind: "supp", words: "supps?|suppository|suppositories|ovules?|pessary|pessaries|لبوس|لبوسه|اقماع|قمع|تحاميل" },
  { kind: "film", words: "films|odf|oral film|فيلم|افلام" },
  { kind: "lozenge", words: "lozenges?|استحلاب" },
  { kind: "tab", words: "tabs?|tablets?|tbs|tabls?|caplets?|pills?|discmelt|قرص|اقراص" },
  { kind: "cap", words: "caps?|capsules?|softgels?|kaps?|كبسول|كبسوله|كبسولات" },
  { kind: "piece", words: "pieces?|pcs|pc|gummy|gummies|chews?|قطعه|قطع" },
  { kind: "strip", words: "strips?|شريط|شرايط|شرائط" },
  {
    kind: "tube",
    words: "cream|creams|gel|jel|emulgel|oint|ointment|paste|toothpaste|tubes?|كريم|جل|جيل|مرهم|معجون|انبوبه|انابيب",
  },
  {
    kind: "bottle",
    words:
      "syrup|syr|susp|suspension|drops?|dps|spray|solution|soln|sol|lotion|shampoo|wash|cleanser|mouthwash|oil|serum|milk|formula|powder|soap|infusion|inf|inhaler|bottles?|foam|toner|conditioner|mask|gargle|elixir|emulsion|paint|شراب|معلق|نقط|قطره|بخاخ|محلول|لوشن|شامبو|غسول|زيت|سيرم|لبن|حليب|بودره|صابون|زجاجه|زجاجات",
  },
];
const NAME_RULES = RULES.map((r) => ({ ...r, any: W(r.words), counted: COUNTED(r.words) }));

/** The forms a pharmacy (or the catalog) writes in «الشكل الصيدلاني». */
const FORM_KINDS: Array<[UnitKind, RegExp]> = [
  ["cartridge", /خرطوش|خراطيش|كارتريدج|cartridge/],
  ["pen", /قلم|اقلام|(?:^|\s)pens?(?:\s|$)/],
  ["syringe", /سرنج|syringe/],
  ["enema", /شرجي|enema/],
  ["vial", /فيال|vial/],
  ["amp", /امبول|حقن|(?:^|\s)amp|injection/],
  ["sachet", /كيس|اكياس|sachet/],
  ["patch", /لزق|لصق|patch/],
  ["supp", /لبوس|تحاميل|قمع|اقماع|supp/],
  ["film", /فيلم|film/],
  ["lozenge", /استحلاب|lozenge/],
  ["cap", /كبسول|(?:^|\s)cap/],
  ["tab", /قرص|اقراص|(?:^|\s)tab/],
  // «فوار» alone: sachets, unless the name says tablets (FORM_FIRST is not used for it)
  ["sachet", /فوار/],
  ["piece", /قطع|piece/],
  ["tube", /كريم|مرهم|معجون|(?:^|\s)(?:جل|gel)(?:\s|$)|cream|ointment/],
  ["bottle", /شراب|معلق|محلول|نقط|قطر|بخاخ|لوشن|شامبو|غسول|زيت|بودر|syrup|drops|spray|solution|lotion/],
];
/** Forms set by a person that say more than the name; «أقراص / كبسولات / حقن / علبة» never beat a clear name. */
const FORM_FIRST: ReadonlySet<UnitKind> = new Set<UnitKind>(["cartridge", "pen", "syringe", "vial", "sachet", "patch", "supp", "film", "enema"]);

function kindOfForm(form: unknown): UnitKind | null {
  const f = normalize(form);
  if (!f) return null;
  return FORM_KINDS.find(([, re]) => re.test(f))?.[0] ?? null;
}

/** The unit named in the name and how many of it. With several numbers, the one that fits the box count wins. */
function readName(name: string, units: number): { kind: UnitKind; count: number | null } | null {
  if (!name) return null;
  const hit = NAME_RULES.find((r) => r.any.test(name));
  if (!hit) return null;
  const counts: number[] = [];
  for (const m of name.matchAll(hit.counted)) {
    const last = Number(m[2]);
    // «20*10 tabs» sold in 20 parts = 200 tablets; any other number before it is a strength («500 5 amp»)
    if (m[1] && units > 1 && Number(m[1]) === units && IN_STRIPS.has(hit.kind)) counts.unshift(units * last);
    counts.push(last);
  }
  const fits = counts.filter((n) => n >= 1 && n <= 2000);
  return { kind: hit.kind, count: fits.find((n) => n === units && units > 1) ?? fits[0] ?? null };
}

const hasNumber = (name: string, n: number) => new RegExp(`(?:^|\\s)${n}(?=\\s|$)`).test(name);

export interface BoxInput {
  nameEn?: unknown;
  nameAr?: unknown;
  form?: unknown;
  /** units_per_box / units_per_pack: how many parts the box is sold in */
  units?: unknown;
}

export interface BoxInfo {
  /** the part a box is divided into (what «البيع بالوحدة» sells) */
  unit: UnitKind;
  /** what the drug itself is: a tablet inside a strip, or the same as `unit` */
  piece: UnitKind;
  units: number;
  /** pieces in the whole box when the name says it */
  pieces: number | null;
  /** pieces in one strip, only when it is a whole number */
  perUnit: number | null;
  /** false: neither the name nor the form says what is inside */
  known: boolean;
}

export function readBox(input: BoxInput): BoxInfo {
  const units = Math.max(1, Math.round(Number(input.units) || 1));
  const byForm = kindOfForm(input.form);
  // «i.v. inf. 500 ml (rubber cap)»: the cap of the bottle, not a capsule
  const enText = normalize(input.nameEn).replace(/(?:rubber|silicone?|plastic) caps?/g, " ");
  const arText = normalize(input.nameAr);
  const en = readName(enText, units);
  const ar = readName(arText, units);
  // the Arabic name decides only when the English one names no counted unit
  const byName = en && en.kind !== "tube" && en.kind !== "bottle" ? en : ar && ar.kind !== "tube" && ar.kind !== "bottle" ? ar : (en ?? ar);
  const formWins = byForm !== null && ((FORM_FIRST.has(byForm) && !/فوار/.test(normalize(input.form))) || !byName);
  const piece: UnitKind = (formWins ? byForm : byName?.kind) ?? "tab";
  const known = formWins || byName !== null;
  const pieces = byName && byName.kind === piece ? byName.count : null;

  let unit: UnitKind = piece;
  let perUnit: number | null = null;
  if (units > 1 && new RegExp(`(?:^|\\s)${units}\\s+(?:strips?|شريط|شرايط|شرائط)(?=\\s|$)`).test(`${enText} ${arText}`)) {
    unit = "strip"; // «8 cap * 30 strips»
  } else if (IN_STRIPS.has(piece)) {
    if (units === 1 || pieces === null || pieces > units) {
      unit = "strip";
      if (pieces !== null && units > 1 && pieces % units === 0) perUnit = pieces / units;
    } else if (pieces < units) unit = "part";
  } else if (units > 1) {
    // «10 amp» sold in 2 parts: a part is not one ampoule. A cream or a syrup in parts: only when the name has that number
    const single = piece === "tube" || piece === "bottle";
    if (single ? !hasNumber(enText, units) && !hasNumber(arText, units) : pieces !== null && pieces !== units) unit = "part";
  }
  return { unit, piece, units, pieces, perUnit, known };
}

/** What is in the box, in words: «5 خراطيش»، «3 شرايط · 30 قرص»، «30 كيس»؛ "" when nothing says it. */
export function boxText(b: BoxInfo): string {
  const pieces = b.pieces !== null && b.piece !== "tube" && b.piece !== "bottle" ? countText(b.pieces, b.piece) : "";
  if (b.units === 1) return pieces;
  if (!b.known) return countText(b.units, "part");
  if (b.unit === b.piece) return countText(b.units, b.unit);
  const whole = b.pieces !== null && b.pieces > b.units && (b.unit === "strip" || b.pieces % b.units === 0);
  return [countText(b.units, b.unit), whole ? pieces : ""].filter(Boolean).join(" · ");
}

/** The word for one part of the box in «سعر …»: «الخرطوشة»، «الشريط»؛ «الوحدة» when nothing says what it is. */
export function unitTitle(b: BoxInfo): string {
  return `ال${UNIT_WORDS[b.known ? b.unit : "part"].one}`;
}
