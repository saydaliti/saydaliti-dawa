// دليل الدواء — interactions and dosing from the FDA drug labels (openFDA, CC0). Pure functions (no page, no
// network): which label belongs to a drug, where one label names another drug or its class, and the weight-based
// dose arithmetic. Nothing here is a medical judgement: it only finds and shows the label's own words.
import { comboKey, productIngredients, routeGroup, type Route } from "./names";

export const ROUTE_AR: Record<Route, string> = {
  oral: "بالفم",
  "oral-liquid": "شراب أو نقط بالفم",
  injection: "حقن",
  topical: "موضعي",
  ophthalmic: "للعين",
  otic: "للأذن",
  nasal: "للأنف",
  inhalation: "استنشاق",
  rectal: "لبوس",
  vaginal: "مهبلي",
  other: "تاني",
};

/** Which file of a key to open for a product taken this way: its own route's label when there is one, else the
 *  key's first label (with `other` = that label's route, to say so). */
export function routeFile(index: FdaIndex, key: string, want: Route): { route: string | null; other: string | null } {
  const routes = index.keys[key]?.[2] ?? [];
  if (!routes.length) return { route: null, other: null };
  // a liquid with no liquid label: the by-mouth one, said by the label itself (no warning: same way of taking it)
  const route: Route = want === "oral-liquid" && !routes.includes("oral-liquid") ? "oral" : want;
  if (routes[0] === route) return { route: null, other: null };
  if (routes.includes(route)) return { route, other: null };
  return { route: null, other: routes[0] };
}

/** public/fda/index.json */
export interface FdaIndex {
  v: number;
  source: string;
  exported: string;
  built: string;
  /** key → [0 = prescription label / 1 = OTC label, FDA class words of the ingredient, ways of taking it with a
   *  label (the first = the file <key>.json, the others <key>.<route>.json)] */
  keys: Record<string, [number, string[], string[]?]>;
  /** the guide's own additions (classes.ts); صيدليتي's index has none */
  more?: {
    /** ingredient → class words that openFDA doesn't give */
    classes: Readonly<Record<string, readonly string[]>>;
    /** ingredient → other names of it */
    names: Readonly<Record<string, readonly string[]>>;
    /** ingredient → what sets it apart in its group, shown beside the group («MAO-B انتقائي») */
    tags: Readonly<Record<string, string>>;
    /** ingredients whose eye drops reach the blood enough to matter: group text is shown for them as for a tablet */
    dropsReachBlood: ReadonlySet<string>;
    /** is a sentence found by these class words really about this drug? */
    keep: (about: string, from: string, section: SectionKey, sentence: string) => boolean;
  };
}

/** public/fda/l/<key>.json: one label, only the sections the guide shows */
export interface LabelFile {
  k: string;
  set: string;
  date: string;
  rx: boolean;
  brand: string;
  route: string[];
  sec: Partial<Record<SectionKey, string>>;
}

export type SectionKey = "i" | "c" | "b" | "d" | "p" | "g" | "o" | "n" | "a" | "a2" | "pr" | "l" | "l2" | "pb";

export const SECTION_TITLES: Record<SectionKey, string> = {
  b: "تحذير مهم (Boxed Warning)",
  c: "موانع الاستعمال",
  i: "التداخلات الدوائية",
  n: "ما تستخدموش لو (Do not use)",
  a: "اسأل الطبيب أو الصيدلي قبل الاستخدام",
  a2: "اسأل الطبيب قبل الاستخدام",
  d: "الجرعة وطريقة الاستعمال",
  o: "طريقة الاستعمال (Directions)",
  p: "الأطفال (Pediatric use)",
  g: "كبار السن (Geriatric use)",
  pr: "الحمل (Pregnancy)",
  l: "الرضاعة (Lactation)",
  l2: "الرضاعة (Nursing mothers)",
  pb: "الحمل والرضاعة (OTC)",
};

/** where interactions are looked for, the strongest wording first */
export const IX_SECTIONS: readonly SectionKey[] = ["b", "c", "n", "i", "a", "a2"];
/** what the drug card shows under «الجرعة والنشرة», in this order */
export const DOSE_SECTIONS: readonly SectionKey[] = ["d", "o", "p", "g", "b", "c"];

export const DAILYMED = "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=";

/** A product's ingredients and the label of each (by key), plus the combination's own label when there is one. */
export interface Resolved {
  parts: Array<{ name: string; names: string[]; key: string | null }>;
  combo: string | null;
}

export function resolveProduct(activeIngredient: string | null | undefined, index: FdaIndex | null): Resolved {
  const ings = productIngredients(activeIngredient);
  const has = (k: string) => Boolean(index && Object.prototype.hasOwnProperty.call(index.keys, k));
  const parts = ings.map((names) => ({ name: names[0], names, key: names.find(has) ?? null }));
  const ck = ings.length > 1 ? comboKey(ings.map((n) => n[0])) : "";
  return { parts, combo: ck && has(ck) ? ck : null };
}

/** The label's flat text, made readable: a new paragraph before numbered headings («7.1 Anticoagulants …»). */
export function readableText(raw: string): string {
  return raw
    .replace(/\s+(\d{1,2}\.\d{1,2})\s+(?=[A-Z])/g, "\n\n$1 ")
    .replace(/\s+(\d{1,2})\s+(?=[A-Z][A-Z]+ [A-Z])/g, "\n\n$1 ")
    .replace(/\s*•\s*/g, "\n• ")
    .trim();
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** One word or phrase → a case-free whole-word pattern; a space or a hyphen between words, a plural at the end. */
export function termPattern(term: string): RegExp {
  const words = term.toLowerCase().split(/[\s-]+/).filter(Boolean).map(escapeRe);
  const last = words.pop() ?? "";
  const body = [...words, `${last}(?:s|es)?`].join("[\\s-]+");
  return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, "gi");
}

export interface Mention {
  /** one sentence of the label */
  text: string;
  /** [start, end) of every match inside `text` */
  ranges: Array<[number, number]>;
}

/** The label's sentences that name one of the terms (at most `max`), with where. */
export function findMentions(text: string, terms: string[], max = 4): Mention[] {
  const pats = [...new Set(terms.map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 3))].map(termPattern);
  if (!pats.length || !text) return [];
  const out: Mention[] = [];
  for (const raw of text.split(/(?<=[.;!?])\s+(?=[A-Z(•\d])|\n+/)) {
    let s = raw.trim();
    const first = matchRanges(s, pats);
    if (!first.length) continue;
    // a very long «sentence» (a table flattened into text): only the part around the first match
    if (s.length > 700) {
      let from = Math.max(0, first[0][0] - 300);
      let to = Math.min(s.length, first[0][0] + 400);
      if (from > 0) from = s.indexOf(" ", from) + 1 || from;
      if (to < s.length) to = s.lastIndexOf(" ", to) > first[0][1] ? s.lastIndexOf(" ", to) : to;
      s = (from > 0 ? "… " : "") + s.slice(from, to).trim() + (to < s.length ? " …" : "");
    }
    out.push({ text: s, ranges: matchRanges(s, pats) });
    if (out.length >= max) break;
  }
  return out;
}

function matchRanges(s: string, pats: RegExp[]): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (const p of pats) {
    p.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = p.exec(s))) ranges.push([m.index, m.index + m[0].length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

/** «dosage_form_scope»: reaches the blood, or stays on the skin / in the eye. */
export type DosageFormScope = "systemic" | "topical" | "eye";
/** «match_mode»: the label names the drug itself, or only its group (then the reader has to check the sentence). */
export type MatchMode = "direct" | "warning";

/** One drug of the interaction check, as the page knows it. */
export interface IxDrug {
  id: string;
  title: string;
  resolved: Resolved;
  /** the guide's own (scope.ts); صيدليتي sets none: every product is read as reaching the blood */
  scope?: DosageFormScope;
  /** ingredient key → the label of this product's own form (a cream's label, not the tablet's) */
  ownLabels?: ReadonlyMap<string, LabelFile>;
}

export interface IxHit {
  /** whose label speaks */
  from: IxDrug;
  fromIngredient: string;
  /** about which drug */
  about: IxDrug;
  aboutIngredient: string;
  /** "name" = the label names it, "class" = the label names its FDA drug class */
  by: "name" | "class";
  /** what sets the drug apart in its group (index.more.tags) */
  tag?: string;
  section: SectionKey;
  mentions: Mention[];
  label: LabelFile;
}

export interface IxResult {
  hits: IxHit[];
  /** the same ingredient in two of the drugs (a double dose) */
  duplicates: Array<{ ingredient: string; drugs: IxDrug[] }>;
  /** ingredients with no FDA label: not checked */
  unchecked: Array<{ drug: IxDrug; ingredient: string }>;
  /** pairs of drugs where no label names the other (nor its class) */
  quietPairs: Array<[IxDrug, IxDrug]>;
  /** creams and eye drops for which some label text on their group was left out (it is about forms that reach the blood) */
  scopeLeftOut?: IxDrug[];
}

/** The same ingredient in two of the drugs (needs no label: works without the internet too). */
export function duplicatesOf(drugs: IxDrug[]): IxResult["duplicates"] {
  const byIngredient = new Map<string, IxDrug[]>();
  for (const d of drugs) {
    for (const p of d.resolved.parts) {
      const id = p.key ?? p.name;
      const list = byIngredient.get(id) ?? [];
      if (!list.includes(d)) list.push(d);
      byIngredient.set(id, list);
    }
  }
  return [...byIngredient.entries()].filter(([, ds]) => ds.length > 1).map(([ingredient, ds]) => ({ ingredient, drugs: ds }));
}

export const matchMode = (hit: Pick<IxHit, "by">): MatchMode => (hit.by === "name" ? "direct" : "warning");

/** The label's own words that say a skin or an eye form is meant too. */
const SAYS_FORM: Readonly<Record<Exclude<DosageFormScope, "systemic">, RegExp>> = {
  topical: /\btopical|\bcreams?\b|\bointments?\b|\btransdermal|\bdermal|\bvaginal|applied to the skin/i,
  eye: /\bophthalmic|\bocular\b|\beye\s?-?drops?\b|\bintraocular|\btwo topical/i,
};
/** The route file of a skin or eye product's own label, when the key has one beside its by-mouth label. */
export function localRoute(index: FdaIndex, key: string, scope: DosageFormScope): Route | null {
  const routes = index.keys[key]?.[2] ?? [];
  const want: Route[] = scope === "eye" ? ["ophthalmic"] : scope === "topical" ? ["topical", "vaginal", "otic"] : [];
  const found = want.find((r) => routes.includes(r));
  return found && routes[0] !== found ? found : null;
}
/** A cortisone foam or eye injection filed as «topical / ophthalmic» carries the tablets' interaction text: not one of these. */
const isLocalLabel = (l: LabelFile) => ["topical", "ophthalmic", "otic", "vaginal"].includes(routeGroup(l.route)) && !/amphotericin B/i.test(l.sec.i ?? "");

/** Text on a whole group is about medicines that reach the blood: for a cream or eye drops only when it says so, or
 *  when the label read is the one of a skin or eye product. */
function inScope(from: IxDrug, about: IxDrug, label: LabelFile, sentence: string, dropReaches: boolean): boolean {
  const says = (d: IxDrug) => !d.scope || d.scope === "systemic" || SAYS_FORM[d.scope].test(sentence);
  if (/\btwo topical\b/i.test(sentence) && [from, about].some((d) => !d.scope || d.scope === "systemic")) return false;
  // drops that reach the blood: not by a sentence on tablets («oral beta-adrenergic blocking agents may be beneficial»), or one
  // that gives a beta-blocker as a treatment («with therapeutic doses of a beta-blocker»)
  const drop = dropReaches && about.scope === "eye" && !/\boral\s+beta|therapeutic doses|negative chronotropic therapy/i.test(sentence);
  return (drop || says(about)) && (says(from) || isLocalLabel(label));
}

/** All pairs of the chosen drugs, both directions, every section that can carry an interaction. */
export function checkInteractions(drugs: IxDrug[], index: FdaIndex, labels: Map<string, LabelFile>): IxResult {
  const hits: IxHit[] = [];
  const unchecked: IxResult["unchecked"] = drugs.flatMap((d) => (d.resolved.combo ? [] : d.resolved.parts.filter((p) => !p.key).map((p) => ({ drug: d, ingredient: p.name }))));
  const duplicates = duplicatesOf(drugs);
  const quietPairs: IxResult["quietPairs"] = [];
  const leftOut = new Set<IxDrug>();
  for (let x = 0; x < drugs.length; x++) {
    for (let y = x + 1; y < drugs.length; y++) {
      const before = hits.length;
      let hidden: IxDrug[] = [];
      for (const [A, B] of [
        [drugs[x], drugs[y]],
        [drugs[y], drugs[x]],
      ] as const) {
        const sources = labelSources(A, labels);
        for (const bp of B.resolved.parts) {
          if (A.resolved.parts.some((ap) => (ap.key ?? ap.name) === (bp.key ?? bp.name))) continue; // a duplicate, said above
          const id = bp.key ?? bp.name;
          const nameTerms = [...new Set([...bp.names, bp.name, ...(index.more?.names[id] ?? [])])].filter((t) => t.length >= 4);
          const classTerms = bp.key ? index.keys[bp.key]?.[1] ?? [] : [];
          const moreTerms = [...(index.more?.classes[id] ?? [])];
          for (const { ingredient, label } of sources) {
            for (const section of IX_SECTIONS) {
              const text = label.sec[section];
              if (!text) continue;
              const byName = findMentions(text, nameTerms);
              if (byName.length) {
                hits.push({ from: A, fromIngredient: ingredient, about: B, aboutIngredient: bp.name, by: "name", section, mentions: byName, label });
                continue;
              }
              const local = [A, B].filter((d) => d.scope && d.scope !== "systemic");
              let byClass = findMentions(text, classTerms, local.length ? 60 : 4);
              if (!byClass.length && moreTerms.length) byClass = findMentions(text, moreTerms, 60).filter((m) => index.more!.keep(id, label.k, section, m.text));
              if (local.length && byClass.length) {
                const reaches = B.scope === "eye" && Boolean(index.more?.dropsReachBlood.has(id));
                byClass = byClass.filter((m) => inScope(A, B, label, m.text, reaches) && (!reaches || index.more!.keep(id, label.k, section, m.text)));
                if (!byClass.length) hidden = local;
              }
              byClass = byClass.slice(0, 4);
              if (byClass.length) hits.push({ from: A, fromIngredient: ingredient, about: B, aboutIngredient: bp.name, by: "class", ...(index.more?.tags[id] ? { tag: index.more.tags[id] } : {}), section, mentions: byClass, label });
            }
          }
        }
      }
      if (!hits.slice(before).some((h) => h.by === "class")) hidden.forEach((d) => leftOut.add(d));
      if (hits.length === before) quietPairs.push([drugs[x], drugs[y]]);
    }
  }
  return { hits, duplicates, unchecked, quietPairs, ...(leftOut.size ? { scopeLeftOut: [...leftOut] } : {}) };
}

/** The labels to read for a drug: the combination's own label when there is one, else each ingredient's. */
export function labelSources(d: IxDrug, labels: Map<string, LabelFile>): Array<{ ingredient: string; label: LabelFile }> {
  const out: Array<{ ingredient: string; label: LabelFile }> = [];
  if (d.resolved.combo) {
    const l = labels.get(d.resolved.combo);
    if (l) out.push({ ingredient: d.resolved.parts.map((p) => p.name).join(" + "), label: l });
  }
  for (const p of d.resolved.parts) {
    if (!p.key) continue;
    const l = d.ownLabels?.get(p.key) ?? labels.get(p.key);
    if (l && !out.some((o) => o.label === l)) out.push({ ingredient: p.name, label: l });
  }
  return out;
}

/** The keys whose label files a set of drugs needs. */
export function neededKeys(drugs: Array<{ resolved: Resolved }>): string[] {
  const out = new Set<string>();
  for (const d of drugs) {
    if (d.resolved.combo) out.add(d.resolved.combo);
    for (const p of d.resolved.parts) if (p.key) out.add(p.key);
  }
  return [...out];
}

// ---------------------------------------------------------------- dose arithmetic

/** mg in one ml, from a liquid's name: «120mg/5ml» → 24, «100 mg/ml» → 100, «250mg/5 ml» → 50. null otherwise. */
export function concentrationOf(name: string | null | undefined): number | null {
  if (!name) return null;
  const m = /(\d+(?:\.\d+)?)\s*(mg|mcg|gm?)\s*\/\s*(\d+(?:\.\d+)?)?\s*ml\b/i.exec(name);
  if (!m) {
    // «ibufen 2% susp.»: a liquid's percent is grams in 100 ml (2% = 20 mg in 1 ml)
    const pct = /(\d+(?:\.\d+)?)\s*%/.exec(name);
    if (pct && /susp|syrup|syp|drops?|solution|soln|liquid|elixir|\bml\b/i.test(name)) {
      const v = Number(pct[1]);
      return v > 0 && v <= 100 ? Math.round(v * 10 * 10000) / 10000 : null;
    }
    return null;
  }
  const amount = Number(m[1]);
  const unit = m[2].toLowerCase();
  const ml = m[3] ? Number(m[3]) : 1;
  if (!(amount > 0) || !(ml > 0)) return null;
  const mg = unit === "mcg" ? amount / 1000 : unit.startsWith("g") ? amount * 1000 : amount;
  return Math.round((mg / ml) * 10000) / 10000;
}

// amoxicillin/clavulanate suspensions are named by the TOTAL of the two (457 = 400 + 57), but the dose is the
// amoxicillin's: the total → the amoxicillin in the same 5 ml
const AMOX_CLAV_TOTAL: Record<string, number> = { "156": 125, "156.25": 125, "228": 200, "228.5": 200, "312": 250, "312.5": 250, "457": 400, "642.9": 600, "643": 600 };

export interface DoseConcentration {
  /** mg of the dosed ingredient in 1 ml; null when it can't be known from the name */
  mgPerMl: number | null;
  /** the ingredient the dose is counted on, for a combination («amoxicillin», «trimethoprim»); null = single */
  component: string | null;
  /** Arabic hint under the field */
  hint: string;
}

/**
 * The concentration the dose is counted on. One ingredient: the name's «mg/ml». A combination: the right
 * ingredient only (amoxicillin of «457mg/5ml» = 80 mg/ml, not 91.4; trimethoprim of co-trimoxazole = total ÷ 6),
 * and nothing for any other combination (the pharmacist types it): the old calculator took the total and gave
 * ~12 % too little.
 */
export function doseConcentration(name: string | null | undefined, ingredient: string | null | undefined): DoseConcentration {
  const ing = String(ingredient ?? "").toLowerCase();
  const combo = /\+|\band\b|\//.test(ing.replace(/\s+/g, " "));
  const n = String(name ?? "").toLowerCase();
  if (!combo) {
    const c = concentrationOf(name);
    return { mgPerMl: c, component: null, hint: c ? "من اسم الصنف — اتأكد منه" : "للشراب والنقط بس" };
  }
  // British spellings too («amoxycillin», «sulphamethoxazole»: how the Egyptian list writes them)
  if (/amox[iy]cill?in/.test(ing) && /clavul/.test(ing)) {
    if (/\bes[\s-]*600\b/.test(n)) return { mgPerMl: 120, component: "amoxicillin", hint: "أموكسيسيلين 600 مجم في 5 مل (ES-600) — اتأكد من العلبة" };
    // «156.25/5ml» (no mg) too
    const m = /(\d+(?:\.\d+)?)\s*(?:mg)?\s*\/\s*5\s*ml/.exec(n);
    const amox = m ? AMOX_CLAV_TOTAL[String(Number(m[1]))] : undefined;
    if (amox) return { mgPerMl: amox / 5, component: "amoxicillin", hint: `الأموكسيسيلين بس: ${amox} مجم في 5 مل (من ${m![1]}) — اتأكد من العلبة` };
    // «250mg/62.5mg susp.»: the two amounts of a 5 ml spoon (4 : 1), the first is the amoxicillin
    const two = /\b(\d{2,4}(?:\.\d+)?)\s*mg\s*\/\s*(\d{1,3}(?:\.\d+)?)\s*mg\b/.exec(n);
    if (two && /susp|syrup|\bml\b/.test(n) && Math.abs(Number(two[1]) / Number(two[2]) - 4) < 0.01) {
      return { mgPerMl: Number(two[1]) / 5, component: "amoxicillin", hint: `الأموكسيسيلين بس: ${two[1]} مجم في 5 مل (من ${two[1]}/${two[2]}) — اتأكد من العلبة` };
    }
    // infant drops «62.5mg/ml»: 50 mg amoxicillin + 12.5 mg clavulanate in 1 ml
    if (/drops?/.test(n) && /\b62\.5\s*mg\s*\/\s*ml\b/.test(n)) return { mgPerMl: 50, component: "amoxicillin", hint: "الأموكسيسيلين بس: 50 مجم في 1 مل (من 62.5) — اتأكد من العلبة" };
    return { mgPerMl: null, component: "amoxicillin", hint: "تركيبة: اكتب تركيز الأموكسيسيلين بس (مش المجموع)" };
  }
  if (/sul(?:f|ph)amethoxazole/.test(ing) && /trimethoprim/.test(ing)) {
    const m = /(\d+(?:\.\d+)?)\s*mg\s*\/\s*5\s*ml/.exec(n);
    // co-trimoxazole is always 5 : 1 (200 + 40 = 240 in 5 ml)
    if (m && Number(m[1]) > 0) return { mgPerMl: Math.round((Number(m[1]) / 6 / 5) * 10000) / 10000, component: "trimethoprim", hint: `التريميثوبريم بس: ${Math.round((Number(m[1]) / 6) * 10) / 10} مجم في 5 مل — اتأكد من العلبة` };
    // «septrin paediatric 200/40 susp»: the two amounts (5 : 1) of a 5 ml spoon, the second is trimethoprim
    const pair = /\b(\d{2,4})\s*\/\s*(\d{1,3})\b(?!\s*(?:ml|mg\/?\s*\d|\.))/.exec(n);
    if (pair && /susp|syrup|liquid|ml/.test(n) && Math.abs(Number(pair[1]) / Number(pair[2]) - 5) < 0.01) {
      const tmp = Number(pair[2]);
      return { mgPerMl: Math.round((tmp / 5) * 10000) / 10000, component: "trimethoprim", hint: `التريميثوبريم بس: ${tmp} مجم في 5 مل (من ${pair[1]}/${pair[2]}) — اتأكد من العلبة` };
    }
    return { mgPerMl: null, component: "trimethoprim", hint: "تركيبة: اكتب تركيز التريميثوبريم بس (مثلاً 40 مجم في 5 مل = 8)" };
  }
  return { mgPerMl: null, component: "?", hint: "تركيبة: اكتب تركيز المادة اللي الجرعة بتتحسب عليها" };
}

export interface DoseInput {
  weightKg: number;
  /** the dose the user read from the label, in mg per kg */
  mgPerKg: number;
  /** is mgPerKg for one dose or for the whole day? */
  per: "dose" | "day";
  /** doses a day (for "day": the day's amount is divided by it) */
  times: number;
  /** mg in one ml of the liquid; null for tablets */
  mgPerMl: number | null;
  /** the label's highest single dose in mg, if the user typed one */
  maxMgPerDose: number | null;
}

export interface DoseOutput {
  mgPerDose: number;
  mgPerDay: number;
  mlPerDose: number | null;
  /** the dose is above the typed highest dose */
  overMax: boolean;
}

export type DoseError = "weight" | "dose" | "times" | "conc" | "max";

export function doseCheck(i: DoseInput): DoseError | null {
  if (!(i.weightKg >= 0.3 && i.weightKg <= 250)) return "weight";
  if (!(i.mgPerKg > 0 && i.mgPerKg <= 2000)) return "dose";
  if (!(Number.isInteger(i.times) && i.times >= 1 && i.times <= 12)) return "times";
  if (i.mgPerMl !== null && !(i.mgPerMl > 0 && i.mgPerMl <= 10000)) return "conc";
  if (i.maxMgPerDose !== null && !(i.maxMgPerDose > 0)) return "max";
  return null;
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/** mg per dose = weight × mg/kg (÷ doses a day when the mg/kg is for the day); ml = mg ÷ (mg in one ml). */
export function doseCalc(i: DoseInput): DoseOutput {
  const perDose = i.per === "dose" ? i.weightKg * i.mgPerKg : (i.weightKg * i.mgPerKg) / i.times;
  return {
    mgPerDose: round(perDose, 1),
    mgPerDay: round(perDose * i.times, 1),
    mlPerDose: i.mgPerMl ? round(perDose / i.mgPerMl, 1) : null,
    overMax: i.maxMgPerDose !== null && perDose > i.maxMgPerDose + 1e-9,
  };
}

/** Forms counted in units (a tablet, a capsule …): the dose becomes «1 قرص» instead of ml. */
export const SOLID_FORMS: Readonly<Record<string, { one: string; halves: boolean }>> = {
  // halves only where the name says the tablet is scored: see canHalve (Hady, Dec 20)
  tab: { one: "قرص", halves: true },
  cap: { one: "كبسولة", halves: false },
  sachet: { one: "كيس", halves: false },
  supp: { one: "لبوس", halves: false },
};

/**
 * May this tablet be split in half? Only when its name says it is scored (a break line), and never a
 * modified-release, enteric-coated, orodispersible or effervescent one. The catalog has no other data on
 * scoring, so a name that doesn't say «scored» gets no half (Hady, Dec 20: «ظبط نص القرص»).
 */
export function canHalve(name: string | null | undefined): boolean {
  const n = ` ${String(name ?? "").toLowerCase()} `;
  if (!/scored|\bscore\b|مقسم|خط تقسيم|خط للتقسيم/.test(n)) return false;
  return !/(?:^|[\s.(])(?:s\.?\s?r|e\.?\s?r|x\.?\s?r|x\.?\s?l|m\.?\s?r|c\.?\s?r|e\.?\s?c|l\.?\s?a|odt)(?=[\s.)]|$)|retard|prolong|extended|modified|sustained|controlled|delayed|enteric|gastro|durule|orodispers|disintegrat|efferves|chew|ممتد|مغلف معوي|فوار|استحلاب/.test(n);
}

// amoxicillin/clavulanate tablets are named by the total: 1 gm = 875 + 125, 625 = 500 + 125, 375 = 250 + 125;
// chewables 457 = 400 + 57, 228.5 = 200 + 28.5
const AMOX_CLAV_TAB: Record<string, number> = { "1000": 875, "625": 500, "375": 250, "457": 400, "228.5": 200, "228": 200 };

export interface UnitStrength {
  /** mg of the dosed ingredient in one unit; null when it can't be known from the name */
  mg: number | null;
  hint: string;
}

/**
 * The strength of one tablet / capsule / sachet / suppository of the dosed ingredient, from the product's name
 * (the strength the pharmacist picked by opening this product). A combination: the right ingredient only
 * (amoxicillin of «augmentin 1 gm» = 875; trimethoprim of «800/160»), nothing for any other combination.
 */
export function unitStrength(strength: string | null | undefined, ingredient: string | null | undefined): UnitStrength {
  const ing = String(ingredient ?? "").toLowerCase();
  const combo = /\+|\band\b|\//.test(ing.replace(/\s+/g, " "));
  const m = /^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?mg$/.exec(String(strength ?? ""));
  if (!m) return { mg: null, hint: "" };
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : null;
  if (!combo) return b === null && a > 0 ? { mg: a, hint: `${String(a)} مجم في الوحدة، من اسم الصنف` } : { mg: null, hint: "" };
  if (/amox[iy]cill?in/.test(ing) && /clavul/.test(ing)) {
    const amox = b !== null ? a : AMOX_CLAV_TAB[String(a)];
    return amox ? { mg: amox, hint: `الأموكسيسيلين بس: ${String(amox)} مجم في القرص، من اسم الصنف` } : { mg: null, hint: "" };
  }
  if (/sul(?:f|ph)amethoxazole/.test(ing) && /trimethoprim/.test(ing) && b !== null && Math.abs(a / b - 5) < 0.01) {
    return { mg: b, hint: `التريميثوبريم بس: ${String(b)} مجم في القرص، من اسم الصنف` };
  }
  return { mg: null, hint: "" };
}
