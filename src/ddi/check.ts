// دليل الدواء — «فحص التداخلات» بالعربي: runs the engine shared with صيدليتي on the chosen drugs and gives each match
// its entry of guide.ts. Pure (no page, no network): it works without the internet.
// It also says what it could NOT check: a drug no rule knows, and a cream or eye drops (the rules are written for
// medicines that reach the blood). No match is never «safe».
import { productIngredients, productRoute, type Route } from "../fda/names";
import { analyzeDrugInteractions, classesOfIngredient, resolveDrugProfile, type ParsedDrugItem } from "./drug-interactions-core";
import { CLINICAL_RULES, DRUG_CLASSES, DUPLICATE_CLASS_RULES, PAIR_RULES } from "./drug-interactions-db";
import { GUIDE_ONLY, GUIDE_RULES, LEVELS, type GuideRule, type Level } from "./guide";

export interface CheckDrug {
  id: string;
  nameEn: string | null;
  nameAr: string | null;
  ingredient: string | null;
  pack?: { form: string } | null;
}

export interface Finding {
  entry: GuideRule & { level: Level; what: string; advice: string };
  /** ids of the drugs it is about (two, or three for the kidney rule) */
  drugs: string[];
}

export interface GuideResult {
  /** the most serious first */
  findings: Finding[];
  /** creams, eye drops …: the rules don't apply to them as they are */
  local: string[];
  /** drugs our rules don't cover: in no rule at all, or only in a one-pair rule that is not about these drugs */
  unknown: string[];
  /** engine rules matched with no entry in guide.ts (always empty: the test checks) */
  missing: string[];
}

const LOCAL_ROUTES: ReadonlySet<Route> = new Set<Route>(["topical", "ophthalmic", "otic", "nasal", "inhalation", "vaginal"]);
const BY_MOUTH: ReadonlySet<Route> = new Set<Route>(["oral", "oral-liquid"]);

/** Every group that some rule looks at. */
const RULE_TOKENS = new Set<string>([
  ...CLINICAL_RULES.flatMap((r) => [r.classA, r.classB]),
  ...Object.keys(DUPLICATE_CLASS_RULES),
  "THIAZIDE_DIURETICS",
  "LOOP_DIURETICS",
]);

const RULES = new Map([...CLINICAL_RULES, ...PAIR_RULES].map((r) => [r.id, r]));
const ENTRIES = new Map<string, GuideRule[]>();
for (const g of GUIDE_RULES) ENTRIES.set(g.rule, [...(ENTRIES.get(g.rule) ?? []), g]);

interface Item {
  drug: CheckDrug;
  profile: ParsedDrugItem;
  route: Route;
}

/** The drug's ingredients that belong to a rule's side (a group, or the ingredient itself). */
function ingredientsOf(p: ParsedDrugItem, token: string): string[] {
  if (!DRUG_CLASSES[token]) return p.activeIngredients.filter((i) => i.toUpperCase() === token);
  const own = p.activeIngredients.filter((i) => classesOfIngredient(i)?.includes(token));
  // the group came with the brand name, the ingredient is not in the dictionary under this name
  return own.length ? own : p.activeIngredients;
}

const fits = (list: readonly string[] | undefined, x: string) => !list || list.includes(x);

/** The entry for one pair of ingredients: the first that fits, in the order of guide.ts. */
function entryFor(rule: string, x: string, y: string, sameSide: boolean, byMouth: boolean): GuideRule | undefined {
  return ENTRIES.get(rule)?.find((g) => (!g.oralOnly || byMouth) && ((fits(g.a, x) && fits(g.b, y)) || (sameSide && fits(g.a, y) && fits(g.b, x))));
}

const rank = (g: GuideRule) => (g.level ? LEVELS.indexOf(g.level) : LEVELS.length);

/** The catalog writes one co-trimoxazole with « - » between the two (Coprimasept). Only this one: in other rows a
 *  dash is part of a name («peginterferon alfa - 2b»). */
const cleanIngredient = (x: string | null | undefined) => x?.replace(/(trimethoprim)\s+-\s+(sul(?:ph|f)amethoxazole)/i, "$1+$2");

/** A paint or a «2% solution» is for the skin, but its form reads as a liquid by mouth (an erythromycin acne paint). */
const SKIN_LIQUID = /\bpaint\b|\d\s?%\s*(?:topical\s+)?sol(?:ution|n)?\b/i;

export function guideCheck(drugs: readonly CheckDrug[], opts: { drafts?: boolean } = {}): GuideResult {
  const all: Item[] = drugs.map((raw, i) => {
    const drug = { ...raw, ingredient: cleanIngredient(raw.ingredient) ?? null };
    const name = [drug.nameEn, drug.nameAr].filter(Boolean).join(" ");
    return { drug, profile: resolveDrugProfile({ id: String(i), name, active_ingredient: drug.ingredient }, i), route: productRoute(drug.pack?.form, drug.nameEn || drug.nameAr) };
  });
  // nitrate patches, sprays and ointments do reach the blood; so do fentanyl patches and its nasal spray
  const isLocal = (x: Item) => (LOCAL_ROUTES.has(x.route) || (x.route.startsWith("oral") && SKIN_LIQUID.test(x.drug.nameEn ?? ""))) && !x.profile.drugClasses.includes("NITRATES") && !productIngredients(x.drug.ingredient).some((names) => names.includes("fentanyl"));
  const local = all.filter(isLocal).map((x) => x.drug.id);
  const items = all.filter((x) => !isLocal(x));

  const found = new Map<string, { entry: GuideRule; drugs: string[] }>();
  const missing = new Set<string>();
  const put = (rule: string, entry: GuideRule | undefined, of: Item[]) => {
    if (!entry) {
      missing.add(rule);
      return;
    }
    const ids = of.map((x) => x.drug.id);
    const key = `${rule}|${[...ids].sort().join("|")}`;
    const before = found.get(key);
    // one line per rule and pair: the most serious of its entries (a combination product can fit two)
    if (!before || rank(entry) < rank(before.entry)) found.set(key, { entry, drugs: ids });
  };
  const pair = (rule: string, tokenA: string, tokenB: string, A: Item, B: Item) => {
    const same = tokenA === tokenB;
    const byMouth = BY_MOUTH.has(A.route) && BY_MOUTH.has(B.route);
    for (const x of ingredientsOf(A.profile, tokenA)) {
      for (const y of ingredientsOf(B.profile, tokenB)) {
        // the same ingredient twice is said once, as «نفس المادة الفعالة»
        if (x !== y) put(rule, entryFor(rule, x, y, same, byMouth), [A, B]);
      }
    }
  };
  const having = (...classes: string[]) => items.filter((x) => classes.some((c) => x.profile.drugClasses.includes(c)));

  const report = analyzeDrugInteractions(items.map((x, i) => ({ id: String(i), name: x.profile.rawName, active_ingredient: x.drug.ingredient })));
  for (const alert of report.alerts) {
    const m = /^RULE_(.+)_(\d+)_(\d+)$/.exec(alert.id);
    if (m) {
      const r = RULES.get(m[1]);
      const [A, B] = [items[Number(m[2])], items[Number(m[3])]];
      if (!r) {
        missing.add(m[1]);
        continue;
      }
      const has = (x: Item, t: string) => x.profile.drugClasses.includes(t) || x.profile.activeIngredients.some((i) => i.toUpperCase() === t);
      if (has(A, r.classA) && has(B, r.classB)) pair(r.id, r.classA, r.classB, A, B);
      if (r.classA !== r.classB && has(B, r.classA) && has(A, r.classB)) pair(r.id, r.classA, r.classB, B, A);
    } else if (alert.id.startsWith("DUP_CLASS_")) {
      const c = alert.id.slice("DUP_CLASS_".length);
      const of = having(c);
      of.forEach((A, i) => of.slice(i + 1).forEach((B) => pair(alert.id, c, c, A, B)));
    } else if (alert.id === "DUAL_RAAS_BLOCKADE") {
      for (const A of having("ACE_INHIBITORS")) for (const B of having("ARBS")) if (A !== B) put(alert.id, ENTRIES.get(alert.id)?.[0], [A, B]);
    } else if (alert.id === "TRIPLE_WHAMMY") {
      put(alert.id, ENTRIES.get(alert.id)?.[0], having("ACE_INHIBITORS", "ARBS", "THIAZIDE_DIURETICS", "LOOP_DIURETICS", "NSAIDS"));
    } else if (!alert.id.startsWith("DUP_ING_")) missing.add(alert.id);
  }

  // the guide's own pairs (no rule in the engine): by ingredient, under any of its names
  for (const g of GUIDE_ONLY) {
    const has = (x: Item, list: readonly string[]) => x.profile.activeIngredients.some((i) => list.includes(i)) || productIngredients(x.drug.ingredient).some((names) => names.some((i) => list.includes(i)));
    const alone = (x: Item) => productIngredients(x.drug.ingredient).length <= 1;
    for (const A of items) {
      if (!has(A, g.a) || (g.aAlone && !alone(A))) continue;
      for (const B of items) {
        if (A === B || !has(B, g.b)) continue;
        const covered = [...found.values()].some((f) => f.entry.rule === g.notWith && (f.entry.reviewed || opts.drafts) && f.drugs.includes(A.drug.id) && f.drugs.includes(B.drug.id));
        if (!covered) put(g.rule, g, [A, B]);
      }
    }
  }

  const findings = [...found.values()]
    .filter((f): f is Finding => !f.entry.skip && Boolean(f.entry.level && f.entry.what && f.entry.advice) && (f.entry.reviewed || Boolean(opts.drafts)))
    .sort((p, q) => rank(p.entry) - rank(q.entry));
  const told = new Set(findings.flatMap((f) => f.drugs));
  const unknown = items.filter((x) => !told.has(x.drug.id) && !x.profile.drugClasses.some((c) => RULE_TOKENS.has(c))).map((x) => x.drug.id);
  return { findings, local, unknown, missing: [...missing] };
}
