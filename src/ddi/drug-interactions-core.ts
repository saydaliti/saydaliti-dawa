// ============================================================================
// Clinical Drug-Drug Interaction (DDI), Duplicate Therapy & Contraindication Engine
// High-performance, deterministic, offline-capable clinical rules engine
// Stage 4 Refined: Deep Clone Safety, Robust Arabic NLP, Localized Alerts
//
// ONE engine for two programs: this file and drug-interactions-db.ts are copied byte for byte into «دليل الدواء»
// (drug_finder/src/ddi/) by `node scripts/sync_web_brand.cjs`. Edit them here only, then run it. No imports other
// than the db file, so the copy works on its own.
// ============================================================================

import {
  DRUG_CLASSES,
  DRUG_DICTIONARY,
  CLINICAL_RULES,
  DUPLICATE_CLASS_RULES,
  PATIENT_CONDITION_RULES,
  COMBINATION_INGREDIENT_CLASSES,
  KNOWN_GROUP_INGREDIENTS,
  PAIR_RULES,
  InteractionSeverity,
  ClinicalRule,
  DrugMappingItem,
} from "./drug-interactions-db";

// ----------------------------------------------------------------------------
// Types & Interfaces
// ----------------------------------------------------------------------------

export interface DrugItemInput {
  id?: string;
  name: string;
  active_ingredient?: string | null;
  drug_class?: string | null;
  quantity?: number;
  unit_price?: number;
}

export interface ParsedDrugItem {
  id: string;
  rawName: string;
  normalizedName: string;
  activeIngredients: string[]; // Normalized generic names
  drugClasses: string[];       // Uppercase class codes
  warningConditionTags: string[];
  isMultiIngredient: boolean;
  /** The product's recorded ingredients as they are (for the FDA label notes, see ddi-labels.ts) */
  activeIngredientText?: string | null;
}

export interface DrugAlertItem {
  id: string;
  type: "contraindicated" | "duplicate_ingredient" | "duplicate_class" | "interaction" | "triple_whammy" | "condition_contraindication";
  severity: InteractionSeverity;
  titleAr: string;
  drugsInvolved: string[];
  mechanismAr: string;
  clinicalEffectAr: string;
  recommendationAr: string;
  pharmacistActionAr?: string;
  isCustomRule?: boolean;
  /** true → the sale is blocked until the pharmacist explicitly confirms (contraindicated / duplicate / major). */
  blocksSale: boolean;
}

export interface DrugInteractionReport {
  timestamp: string;
  totalDrugsAnalyzed: number;
  hasContraindicated: boolean;
  hasDuplicates: boolean;
  hasMajor: boolean;
  hasModerate: boolean;
  requiresPharmacistOverride: boolean;
  /** Alias of requiresPharmacistOverride (clinical policy: contraindicated, duplicate and major block the sale). */
  blocksSale: boolean;
  criticalAlertCount: number;
  alerts: DrugAlertItem[];
  parsedDrugs: ParsedDrugItem[];
}

// ----------------------------------------------------------------------------
// Global Synonym Map & Pre-computed Data Structures
// ----------------------------------------------------------------------------

/**
 * Explicit synonym map for generic active ingredients.
 * Ensures strict equality matching across different naming standards (USAN, BAN, INN).
 */
const INGREDIENT_SYNONYMS: Record<string, string> = {
  // Every alias maps to ONE canonical name (the canonical name maps to itself) → idempotent resolution
  acetaminophen: "paracetamol",
  paracetamol: "paracetamol",
  albuterol: "salbutamol",
  salbutamol: "salbutamol",
  rifampin: "rifampicin",
  rifampicin: "rifampicin",
  epinephrine: "adrenaline",
  adrenaline: "adrenaline",
  frusemide: "furosemide",
  furosemide: "furosemide",
  amoxicillin: "amoxycillin",
  amoxycillin: "amoxycillin",
  lignocaine: "lidocaine",
  lidocaine: "lidocaine",
  "acetylsalicylic acid": "aspirin",
  aspirin: "aspirin",
  ciclosporin: "cyclosporine",
  cyclosporin: "cyclosporine",
  cyclosporine: "cyclosporine",
  "glyceryl trinitrate": "nitroglycerin",
  nitroglycerin: "nitroglycerin",
  // one medicine (the same active acid), listed together in the dictionary (Depakine)
  "sodium valproate": "sodium valproate",
  valproate: "sodium valproate",
  "valproic acid": "sodium valproate",
  divalproex: "sodium valproate",
  // other spellings in the Egyptian encyclopedia
  "isosorbide 5 mononitrate": "isosorbide mononitrate",
  "lysine acetylsalicylate": "aspirin",
  "aluminium hydroxide": "aluminum hydroxide",
  orphenadrin: "orphenadrine",
  olmesratan: "olmesartan",
  metamizole: "dipyrone",
};

/**
 * Arabic display names for common ingredients to ensure professional UI presentation.
 */
const INGREDIENT_ARABIC_DISPLAY: Record<string, string> = {
  paracetamol: "باراسيتامول (Paracetamol)",
  ibuprofen: "إيبوبروفين (Ibuprofen)",
  diclofenac: "ديكلوفيناك (Diclofenac)",
  amoxycillin: "أموكسيسيلين (Amoxicillin)",
  warfarin: "وارفارين (Warfarin)",
  sildenafil: "سيلدينافيل (Sildenafil)",
  nitrates: "نترات (Nitrates)",
  salbutamol: "سالبيوتامول (Salbutamol)",
};

/**
 * Escapes regex special characters.
 */
function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Text normalizer for Arabic and English names.
 * - Unifies Arabic variants (أ, إ, آ -> ا), (ة -> ه), (ى -> ي)
 * - Strips ALL Arabic Tashkeel/Harakat (\u064B-\u0652, \u0670)
 * - Strips punctuation and normalizes whitespace
 */
export function normalizeText(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "") // Strip Arabic Tashkeel, Harakat & Tatweel (ـ)
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\w\s\u0600-\u06FF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolves a generic active ingredient string to its canonical form using the synonym map.
 */
export function resolveCanonicalIngredient(ingredient: string): string {
  let current = normalizeText(ingredient);
  // Follow aliases to a fixed point (guards against any future chained entries)
  for (let i = 0; i < 4; i++) {
    const next = INGREDIENT_SYNONYMS[current];
    if (!next || next === current) break;
    current = next;
  }
  return current;
}

/**
 * Gets a user-friendly Arabic display name for an ingredient.
 */
function getIngredientDisplayName(canonicalName: string): string {
  return INGREDIENT_ARABIC_DISPLAY[canonicalName] || canonicalName;
}

/**
 * Pre-normalized Drug Dictionary to avoid repeated O(N) normalization cost on lookups.
 */
const NORMALIZED_DICT: Array<{
  original: DrugMappingItem;
  normTradeNames: string[];
  normIngredients: string[];
}> = DRUG_DICTIONARY.map((item) => ({
  original: item,
  normTradeNames: item.tradeNames.map(normalizeText),
  normIngredients: item.activeIngredients.map(normalizeText),
}));

/** Canonical ingredient → the classes it carries on its own (never those of a combination it is part of). */
const INGREDIENT_CLASSES = new Map<string, Set<string>>();
const addIngredientClasses = (ingredient: string, classes: string[]) => {
  const key = resolveCanonicalIngredient(ingredient);
  const set = INGREDIENT_CLASSES.get(key) ?? new Set<string>();
  classes.forEach((c) => set.add(c.toUpperCase()));
  INGREDIENT_CLASSES.set(key, set);
};
for (const item of DRUG_DICTIONARY) if (item.activeIngredients.length === 1) addIngredientClasses(item.activeIngredients[0], item.drugClasses);
for (const [ingredient, classes] of Object.entries({ ...COMBINATION_INGREDIENT_CLASSES, ...KNOWN_GROUP_INGREDIENTS })) addIngredientClasses(ingredient, classes);

/** The classes of one ingredient alone; null when the dictionary does not list it. */
export function classesOfIngredient(ingredient: string): string[] | null {
  const set = INGREDIENT_CLASSES.get(resolveCanonicalIngredient(ingredient));
  return set ? Array.from(set) : null;
}

/**
 * «Trade names» of a combination that are really one of its ingredients ("calcium" of Osteocare, "valproate" of
 * Depakine): they name that ingredient only, not the whole combination.
 */
const isIngredientWord = (normTradeName: string) => INGREDIENT_CLASSES.has(resolveCanonicalIngredient(normTradeName));

/**
 * Pre-built Rule Matrix for O(1) pairwise interaction lookups.
 * Key format: "CLASS_A|CLASS_B" (canonical alphabetically sorted).
 */
const STATIC_RULE_MATRIX = new Map<string, ClinicalRule[]>();

for (const rule of CLINICAL_RULES) {
  const classes = [rule.classA, rule.classB].sort();
  const key = `${classes[0]}|${classes[1]}`;
  if (!STATIC_RULE_MATRIX.has(key)) {
    STATIC_RULE_MATRIX.set(key, []);
  }
  STATIC_RULE_MATRIX.get(key)!.push(rule);
}

/** The one-by-one pairs, on ingredients and classes (same key format). */
const PAIR_RULE_MATRIX = new Map<string, ClinicalRule[]>();
for (const rule of PAIR_RULES) {
  const key = [rule.classA, rule.classB].sort().join("|");
  PAIR_RULE_MATRIX.set(key, [...(PAIR_RULE_MATRIX.get(key) ?? []), rule]);
}

/**
 * Checks if a normalized trade name or active ingredient exists in a target string
 * using safe word boundaries (\p{L} and \p{N} unicode-aware boundaries).
 */
const WORD_BOUNDARY_CACHE = new Map<string, RegExp>();

export function matchesWordBoundary(normTarget: string, normKeyword: string): boolean {
  if (!normTarget || !normKeyword) return false;
  if (normTarget === normKeyword) return true;

  let regex = WORD_BOUNDARY_CACHE.get(normKeyword);
  if (!regex) {
    const boundaryChar = `(?:[^\\p{L}\\p{N}_]|$)`;
    const leadingBoundary = `(?:^|[^\\p{L}\\p{N}_])`;
    regex = new RegExp(`${leadingBoundary}${escapeRegExp(normKeyword)}${boundaryChar}`, "u");
    WORD_BOUNDARY_CACHE.set(normKeyword, regex);
  }
  return regex.test(normTarget);
}

// Arabic proclitics that may be attached to a condition word: و ف ب ل ك + optional ال / لل
const ARABIC_PREFIX = "(?:[وفبلك])?(?:ال|لل)?";
// Common Arabic suffixes: ة/ه، ها، ي، ات، ين، ية
const ARABIC_SUFFIX = "(?:ه|ها|ي|ات|ين|يه)?";
const CONDITION_REGEX_CACHE = new Map<string, RegExp>();

/**
 * Whole-word condition matching (normalized text):
 *  - "وحامل", "بالربو", "للمعده" match "حامل" / "ربو" / "معده"
 *  - "عدم تحمل" does NOT match "حمل"; "adrenal" does NOT match "renal"; "فولتارين" does NOT match "فول"
 */
export function matchesConditionKeyword(normNotes: string, keyword: string): boolean {
  const normK = normalizeText(keyword);
  if (!normNotes || !normK) return false;
  let regex = CONDITION_REGEX_CACHE.get(normK);
  if (!regex) {
    const isArabic = /[\u0600-\u06FF]/.test(normK);
    const body = normK.split(" ").map(escapeRegExp).join("\\s+");
    const pattern = isArabic
      ? `(?:^|[^\\p{L}\\p{N}])${ARABIC_PREFIX}${body}${ARABIC_SUFFIX}(?=$|[^\\p{L}\\p{N}])`
      : `(?:^|[^\\p{L}\\p{N}])${body}(?=$|[^\\p{L}\\p{N}])`;
    regex = new RegExp(pattern, "u");
    CONDITION_REGEX_CACHE.set(normK, regex);
  }
  return regex.test(normNotes);
}

// ----------------------------------------------------------------------------
// Drug Profile Resolution
// ----------------------------------------------------------------------------

/**
 * "calcium" of "atorvastatin calcium" is the salt of another medicine, not a calcium supplement. True when the word
 * is in the recorded ingredients only as such an ending ("calcium carbonate" is still calcium).
 */
function isSaltOnly(word: string, activeTokens: string[]): boolean {
  const holding = activeTokens.filter((tok) => matchesWordBoundary(tok, word));
  return holding.length > 0 && holding.every((tok) => tok !== word && tok.endsWith(` ${word}`));
}

/** Splits the recorded ingredient text on its separators BEFORE normalizing (normalizeText strips "+", "/", "," ...). */
function activeTokensOf(activeIngredient: string | null | undefined): string[] {
  return String(activeIngredient || "")
    .split(/[,+\/&،;]|\band\b|\s\u0648\s/i)
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

/** "paracetamol(acetaminophen)" (how the encyclopedia writes it) → paracetamol, acetaminophen: two names of one medicine. */
function recordedNamesOf(activeIngredient: string | null | undefined): string[] {
  return String(activeIngredient || "")
    .split(/[,+\/&،;()]|\band\b|\s\u0648\s/i)
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

/**
 * The dictionary ingredient that a recorded name means: the name itself, or its beginning when a salt or a strength
 * follows ("ketorolac tromethamine", "paracetamol 500 mg"). Minerals only by their exact name: "zinc oxide" of a cream
 * is not a zinc supplement.
 */
function knownIngredientIn(recorded: string): string | null {
  if (INGREDIENT_CLASSES.has(resolveCanonicalIngredient(recorded))) return resolveCanonicalIngredient(recorded);
  const words = recorded.split(" ");
  for (let n = words.length - 1; n > 0; n--) {
    const name = resolveCanonicalIngredient(words.slice(0, n).join(" "));
    const classes = INGREDIENT_CLASSES.get(name);
    if (classes && !classes.has("POLYVALENT_CATIONS")) return name;
  }
  return null;
}

/** Creams, gels, eye / ear / nose drops … (normalized name). */
const LOCAL_FORM = /(?:^| )(?:cream|gel|emulgel|lotion|oint|ointment|shampoo|eye|ear|nasal|ophth|ophthalmic|topical|كريم|جل|جيل|لوشن|مرهم|شامبو|للعين|للانف|للاذن)(?= |$)/;

/** A brand that is only digits ("1 2 3"): looked for in the product's name, never in its ingredients ("vitamin b 1,2,3"). */
const isNumericBrand = (norm: string) => /^[\d\s]+$/.test(norm);

/**
 * Common brands by a plain substring of the name, only for a name the dictionary does not match at all.
 * `legacy` = as up to 1.34, where "اريك" inside any word (اريكسترا = Arixtra, جاتاريكسيب) meant sildenafil.
 */
function fallbackOf(name: string, legacy = false): [ingredient: string, drugClass: string] | null {
  const raw = name.toLowerCase();
  const has = (...words: string[]) => words.some((w) => raw.includes(w));
  if (has("paracetamol", "panadol", "cetal", "باراسيتامول", "بانادول")) return ["paracetamol", "PARACETAMOL"];
  if (has("ibuprofen", "brufen", "بروفين", "ايبوبروفين")) return ["ibuprofen", "NSAIDS"];
  if (has("diclofenac", "cataflam", "voltaren", "فولتارين", "كاتافلام")) return ["diclofenac", "NSAIDS"];
  if (has("amoxicillin", "augmentin", "اوجمنتين")) return ["amoxycillin", "PENICILLIN_ANTIBIOTIC"];
  if (has("warfarin", "marevan", "ماريفان")) return ["warfarin", "ORAL_ANTICOAGULANTS"];
  if (has("sildenafil", "viagra", "فياجرا") || (legacy ? has("erec", "اريك") : /(?:^|[^a-z])erec|(?:^|[^\u0600-\u06FF])[اإأ]ريكت/.test(raw))) return ["sildenafil", "PDE5_INHIBITORS"];
  if (has("nitrate", "dinitra", "monomack", "دينيترا", "مونومك")) return ["nitrates", "NITRATES"];
  return null;
}

/**
 * The classes that versions up to 1.34 computed: any product sharing ONE ingredient with a combination took ALL
 * the combination's classes (plain paracetamol → NSAIDS). They were also SAVED with the product (drug_class) when it
 * was added from the encyclopedia or imported, so they must be recognised to be ignored (see resolveDrugProfile).
 */
function legacyClassesOf(name: string, activeIngredient: string | null | undefined): Set<string> {
  const normName = normalizeText(name);
  const normActive = normalizeText(activeIngredient || "");
  const tokens = activeTokensOf(activeIngredient);
  const out = new Set<string>();
  let matched = false;
  for (const entry of NORMALIZED_DICT) {
    if (entry.original.sinceV135) continue;
    const hit =
      entry.normTradeNames.some((tn) => matchesWordBoundary(normName, tn) || (normActive && matchesWordBoundary(normActive, tn))) ||
      entry.normIngredients.some((ai) => tokens.includes(ai) || matchesWordBoundary(normName, ai));
    if (!hit) continue;
    matched = true;
    entry.original.drugClasses.forEach((c) => out.add(c.toUpperCase()));
  }
  const fb = matched ? null : fallbackOf(name, true);
  if (fb) out.add(fb[1]);
  return out;
}

const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && Array.from(a).every((x) => b.has(x));

/** True when the saved classes are exactly what an older version computed by itself, not what a person typed. */
function isLegacyStoredClass(stored: Set<string>, item: DrugItemInput): boolean {
  return (
    sameSet(stored, legacyClassesOf(item.name || "", item.active_ingredient)) ||
    // the class was computed from the English name; the product's name may carry the Arabic one too, or be renamed since
    sameSet(stored, legacyClassesOf("", item.active_ingredient)) ||
    sameSet(stored, legacyClassesOf(item.name || "", null))
  );
}

export function resolveDrugProfile(item: DrugItemInput, index: number = 0): ParsedDrugItem {
  const normName = normalizeText(item.name || "");
  const normActiveInput = normalizeText(item.active_ingredient || "");
  const activeTokens = activeTokensOf(item.active_ingredient);
  const storedClasses = new Set(
    (item.drug_class || "")
      .toUpperCase()
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
  );

  const foundIngredients = new Set<string>();
  const foundClasses = new Set<string>();
  const foundConditionTags = new Set<string>();

  // 1. Process explicit active ingredients from Database
  activeTokens.forEach((p) => {
    if (p.length > 2) foundIngredients.add(resolveCanonicalIngredient(p));
  });

  // 2. Lookup in Pre-normalized Dictionary
  let matchedDictItem = false;
  const nameOrIngredientHas = (norm: string) =>
    matchesWordBoundary(normName, norm) || Boolean(normActiveInput && !isNumericBrand(norm) && matchesWordBoundary(normActiveInput, norm));

  // A recorded ingredient under any of its names ("acetylsalicylic acid", "paracetamol(acetaminophen)") → its own classes
  // or salts ("bisoprolol fumarate", "chlorpheniramine maleate")
  for (const recorded of recordedNamesOf(item.active_ingredient)) {
    const name = knownIngredientIn(recorded);
    if (!name) continue;
    // 1.35 recognises more names here; that must not start new locks for a cream or eye drops («Acular» + Marevan)
    const isNewlyKnown = name !== resolveCanonicalIngredient(recorded) || name in KNOWN_GROUP_INGREDIENTS;
    if (isNewlyKnown && LOCAL_FORM.test(normName)) continue;
    matchedDictItem = true;
    foundIngredients.add(name);
    classesOfIngredient(name)?.forEach((c) => foundClasses.add(c));
  }

  for (const dictEntry of NORMALIZED_DICT) {
    const isCombination = dictEntry.normIngredients.length > 1;

    // A. The product itself (its trade name), or an entry of one ingredient named by that ingredient → the whole entry
    const byTradeName = dictEntry.normTradeNames.some((tn) => !(isCombination && isIngredientWord(tn)) && nameOrIngredientHas(tn));
    const isNamed = (ai: string) => activeTokens.includes(ai) || matchesWordBoundary(normName, ai);
    if (byTradeName || (!isCombination && dictEntry.normIngredients.some(isNamed))) {
      matchedDictItem = true;
      dictEntry.normIngredients.forEach((ai) => foundIngredients.add(resolveCanonicalIngredient(ai)));
      dictEntry.original.drugClasses.forEach((dc) => foundClasses.add(dc.toUpperCase()));
      dictEntry.original.warningConditionTags?.forEach((tag) => foundConditionTags.add(tag));
      continue;
    }
    if (!isCombination) continue;

    // B. Only an ingredient of a COMBINATION is named → that ingredient and its own classes, never the other
    //    ingredients of the combination (plain paracetamol is not ibuprofen because Megafen holds both)
    const named = [
      ...dictEntry.normIngredients.filter(isNamed),
      ...dictEntry.normTradeNames.filter((tn) => isIngredientWord(tn) && (matchesWordBoundary(normName, tn) || activeTokens.some((tok) => matchesWordBoundary(tok, tn)))),
    ].filter((word) => !isSaltOnly(word, activeTokens));
    for (const word of named) {
      matchedDictItem = true;
      foundIngredients.add(resolveCanonicalIngredient(word));
      classesOfIngredient(word)?.forEach((c) => foundClasses.add(c));
    }
  }

  // 3. Fallback for Common Drugs if not mapped in dictionary
  if (!matchedDictItem && item.name) {
    const fb = fallbackOf(item.name);
    if (fb) {
      foundIngredients.add(resolveCanonicalIngredient(fb[0]));
      foundClasses.add(fb[1]);
    }
  }

  // 4. Classes saved with the product: kept, unless they are the wrong ones an older version saved by itself
  if (Array.from(storedClasses).some((c) => !foundClasses.has(c)) && !isLegacyStoredClass(storedClasses, item)) {
    storedClasses.forEach((c) => foundClasses.add(c));
  }

  const itemId = item.id ? item.id : `${item.name}_${index}`;

  return {
    id: itemId,
    rawName: item.name,
    normalizedName: normName,
    activeIngredients: Array.from(foundIngredients),
    drugClasses: Array.from(foundClasses),
    warningConditionTags: Array.from(foundConditionTags),
    isMultiIngredient: foundIngredients.size > 1,
    activeIngredientText: item.active_ingredient ?? null,
  };
}

// ----------------------------------------------------------------------------
// Core Interaction Analysis Engine
// ----------------------------------------------------------------------------

/** Drugs the engine knows nothing about (no ingredient, no class): nothing could be checked for them. */
export function unknownDrugNames(report: Pick<DrugInteractionReport, "parsedDrugs"> | null | undefined): string[] {
  return (report?.parsedDrugs ?? []).filter((d) => d.activeIngredients.length === 0 && d.drugClasses.length === 0).map((d) => d.rawName);
}

export function analyzeDrugInteractions(
  items: DrugItemInput[],
  patientNotesOrConditions?: string,
  customDbRules?: ClinicalRule[]
): DrugInteractionReport {
  // The same product sold as a box AND as strips in one invoice is ONE drug, not a duplicate therapy
  const seenIds = new Set<string>();
  const uniqueItems = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || typeof item.name !== "string") return false;
    if (!item.id) return true;
    if (seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  });
  const parsedDrugs: ParsedDrugItem[] = uniqueItems.map((item, idx) => resolveDrugProfile(item, idx));
  const alerts: DrugAlertItem[] = [];
  const processedRuleKeys = new Set<string>();

  if (parsedDrugs.length === 0) {
    return {
      timestamp: new Date().toISOString(),
      totalDrugsAnalyzed: 0,
      hasContraindicated: false,
      hasDuplicates: false,
      hasMajor: false,
      hasModerate: false,
      requiresPharmacistOverride: false,
      blocksSale: false,
      criticalAlertCount: 0,
      alerts: [],
      parsedDrugs: [],
    };
  }

  // --------------------------------------------------------------------------
  // 1. DUPLICATE ACTIVE INGREDIENTS DETECTION
  // --------------------------------------------------------------------------
  const ingredientIndex = new Map<string, ParsedDrugItem[]>();

  for (const drug of parsedDrugs) {
    for (const ing of drug.activeIngredients) {
      if (!ingredientIndex.has(ing)) {
        ingredientIndex.set(ing, []);
      }
      ingredientIndex.get(ing)!.push(drug);
    }
  }

  for (const [ingName, drugsUsingIng] of ingredientIndex.entries()) {
    if (drugsUsingIng.length > 1) {
      for (let i = 0; i < drugsUsingIng.length; i++) {
        for (let j = i + 1; j < drugsUsingIng.length; j++) {
          const drugA = drugsUsingIng[i];
          const drugB = drugsUsingIng[j];
          const displayIng = getIngredientDisplayName(ingName);
          const isParacetamol = ingName === "paracetamol" || ingName === "acetaminophen";

          alerts.push({
            blocksSale: true,
            id: `DUP_ING_${drugA.id}_${drugB.id}_${ingName}`,
            type: "duplicate_ingredient",
            severity: "duplicate",
            titleAr: `تكرار المادة الفعالة (${displayIng}) في أكثر من صنف!`,
            drugsInvolved: [drugA.rawName, drugB.rawName],
            mechanismAr: `الصنفان يحتويان معاً على نفس المادة الفعالة (${displayIng}).`,
            clinicalEffectAr: isParacetamol
              ? "خطر تجاوز الجرعة اليومية القصوى للباراسيتامول (4 جم/يومياً) مما يسبب تسمماً كبدياً حاداً (Acute Liver Toxicity) وفشلاً كبدياً."
              : `تناول نفس المادة الفعالة (${displayIng}) بجرعة مضاعفة يرفع خطر الآثار الجانبية والسمية الدوائية الحادة.`,
            recommendationAr: isParacetamol
              ? "يجب تنبيه المريض بعدم تناول الصنفين معاً دون مراعاة حساب مجموع الجرعات، أو الاكتفاء بأحدهما فقط."
              : "يجب إزالة أحد الصنفين لمنع تكرار المادة الفعالة وتجنب الجرعة الزائدة.",
            pharmacistActionAr: "احذف أحد الصنفين أو نبه المريض لجدول الجرعات لتجنب التسمم.",
          });
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. DUPLICATE DRUG CLASS DETECTION
  // --------------------------------------------------------------------------
  const classOccurrences = new Map<string, ParsedDrugItem[]>();
  for (const drug of parsedDrugs) {
    for (const c of drug.drugClasses) {
      if (!classOccurrences.has(c)) {
        classOccurrences.set(c, []);
      }
      classOccurrences.get(c)!.push(drug);
    }
  }

  for (const [classCode, drugList] of classOccurrences.entries()) {
    if (drugList.length > 1 && DUPLICATE_CLASS_RULES[classCode]) {
      const rule = DUPLICATE_CLASS_RULES[classCode];
      alerts.push({
        blocksSale: true,
        id: `DUP_CLASS_${classCode}`,
        type: "duplicate_class",
        severity: "duplicate",
        titleAr: rule.nameAr,
        drugsInvolved: drugList.map((d) => d.rawName),
        mechanismAr: `تم صرف ${drugList.length} أصناف من نفس المجموعة العلاجية (${DRUG_CLASSES[classCode]?.nameAr || classCode}).`,
        clinicalEffectAr: rule.clinicalEffectAr,
        recommendationAr: rule.recommendationAr,
        pharmacistActionAr: "راجع الطبيب أو العميل للاكتفاء بصنف واحد فقط من هذه المجموعة.",
      });
    }
  }

  // Check Dual RAAS Blockade: ACE_INHIBITORS + ARBS together
  const hasACEI = parsedDrugs.some((d) => d.drugClasses.includes("ACE_INHIBITORS"));
  const hasARB = parsedDrugs.some((d) => d.drugClasses.includes("ARBS"));

  if (hasACEI && hasARB) {
    const aceiDrugs = parsedDrugs.filter((d) => d.drugClasses.includes("ACE_INHIBITORS")).map((d) => d.rawName);
    const arbDrugs = parsedDrugs.filter((d) => d.drugClasses.includes("ARBS")).map((d) => d.rawName);
    alerts.push({
      blocksSale: true,
      id: "DUAL_RAAS_BLOCKADE",
      type: "duplicate_class",
      severity: "duplicate",
      titleAr: "ازدواجية محاصرة نظام الرينين-أنجيوتنسين (Dual RAAS Blockade: ACEI + ARB)",
      drugsInvolved: [...aceiDrugs, ...arbDrugs],
      mechanismAr: "الجمع بين مثبطات ACEI وحاصرات ARBs يؤدي إلى تثبيط مفرط لنظام RAAS دون أي زيادة في الفائدة السريرية.",
      clinicalEffectAr: "هبوط حاد في ضغط الدم، فرط بوتاسيوم الدم (Hyperkalemia)، وقصور كلوي حاد.",
      recommendationAr: "ممنوع الجمع بين ACEI و ARB وفقاً لجميع الإرشادات الطبية العالمية (KDIGO / ACC / AHA).",
      pharmacistActionAr: "تواصل مع الطبيب المعالج فوراً لإلغاء أحد الصنفين.",
    });
  }

  // --------------------------------------------------------------------------
  // 3. TRIPLE WHAMMY DETECTION (ACEI/ARB + Diuretic + NSAID)
  // --------------------------------------------------------------------------
  const hasRAAS = hasACEI || hasARB;
  const hasDiuretic = parsedDrugs.some(
    (d) => d.drugClasses.includes("THIAZIDE_DIURETICS") || d.drugClasses.includes("LOOP_DIURETICS")
  );
  const hasNSAID = parsedDrugs.some((d) => d.drugClasses.includes("NSAIDS"));

  if (hasRAAS && hasDiuretic && hasNSAID) {
    const raasDrugs = parsedDrugs
      .filter((d) => d.drugClasses.includes("ACE_INHIBITORS") || d.drugClasses.includes("ARBS"))
      .map((d) => d.rawName);
    const diureticDrugs = parsedDrugs
      .filter((d) => d.drugClasses.includes("THIAZIDE_DIURETICS") || d.drugClasses.includes("LOOP_DIURETICS"))
      .map((d) => d.rawName);
    const nsaidDrugs = parsedDrugs.filter((d) => d.drugClasses.includes("NSAIDS")).map((d) => d.rawName);

    alerts.push({
      blocksSale: true,
      id: "TRIPLE_WHAMMY",
      type: "triple_whammy",
      severity: "contraindicated",
      titleAr: "⚠️ خطر الفشل الكلوي الحاد الثلاثي (Triple Whammy: خافض ضغط + مدر بول + مسكن NSAID)",
      drugsInvolved: [...raasDrugs, ...diureticDrugs, ...nsaidDrugs],
      mechanismAr:
        "الجمع الثلاثي يوقف آليات الكلى التنظيمية: المدر يقلل الحجم، والـ NSAID يضيق الشريان الكلوي الوارد، والـ ACEI/ARB يوسع الشريان الصادر، فينهار الرشح الكبيبي.",
      clinicalEffectAr: "هبوط حاد مفاجئ في وظائف الكلى وفشل كلوي حاد (Acute Kidney Injury) بنسبة تفوق 300% خاصة لكبار السن.",
      recommendationAr: "ممنوع الجمع! استبدل مسكن NSAID بمسكن باراسيتامول فوراً لحماية كلى المريض.",
      pharmacistActionAr: "استبدل مسكن الـ NSAID بـ Paracetamol وحذر المريض من أخذ مسكنات خارجية.",
    });
  }

  // --------------------------------------------------------------------------
  // 4. PAIRWISE CLINICAL INTERACTION RULES MATRIX (DEEP CLONE SAFETY)
  // --------------------------------------------------------------------------
  // Static rules match on drug CLASSES. Pharmacy custom rules (drug_interaction_rules table) may reference
  // a class code OR an active ingredient, so they match on classes ∪ canonical ingredients.
  const customMatrix = new Map<string, ClinicalRule[]>();
  for (const rule of Array.isArray(customDbRules) ? customDbRules : []) {
    if (!rule || !rule.classA || !rule.classB) continue;
    const a = String(rule.classA).trim().toUpperCase();
    const b = String(rule.classB).trim().toUpperCase();
    const key = [a, b].sort().join("|");
    if (!customMatrix.has(key)) customMatrix.set(key, []);
    customMatrix.get(key)!.push(rule);
  }

  const tokensOf = (d: ParsedDrugItem): string[] =>
    Array.from(new Set([...d.drugClasses, ...d.activeIngredients.map((i) => i.toUpperCase())]));

  const pushRuleAlert = (rule: ClinicalRule, drugA: ParsedDrugItem, drugB: ParsedDrugItem, isCustom: boolean) => {
    const ruleKey = `${rule.id}_${drugA.id}_${drugB.id}`;
    if (processedRuleKeys.has(ruleKey)) return;
    processedRuleKeys.add(ruleKey);
    alerts.push({
      blocksSale: true,
      id: `RULE_${ruleKey}`,
      type: rule.severity === "contraindicated" ? "contraindicated" : "interaction",
      severity: rule.severity,
      titleAr: rule.clinicalEffectAr || rule.clinicalEffectEn || "تداخل دوائي",
      drugsInvolved: [drugA.rawName, drugB.rawName],
      mechanismAr: rule.mechanism,
      clinicalEffectAr: rule.clinicalEffectAr || rule.clinicalEffectEn,
      recommendationAr: rule.recommendationAr || rule.recommendationEn,
      pharmacistActionAr: rule.pharmacistActionAr,
      isCustomRule: isCustom,
    });
  };

  for (let i = 0; i < parsedDrugs.length; i++) {
    for (let j = i + 1; j < parsedDrugs.length; j++) {
      const drugA = parsedDrugs[i];
      const drugB = parsedDrugs[j];

      for (const classA of drugA.drugClasses) {
        for (const classB of drugB.drugClasses) {
          const key = [classA, classB].sort().join("|");
          for (const rule of STATIC_RULE_MATRIX.get(key) ?? []) pushRuleAlert(rule, drugA, drugB, false);
        }
      }

      const tokensB = tokensOf(drugB);
      for (const ta of tokensOf(drugA)) {
        for (const tb of tokensB) {
          const key = [ta, tb].sort().join("|");
          for (const rule of PAIR_RULE_MATRIX.get(key) ?? []) {
            if (rule.unlessClass && (drugA.drugClasses.includes(rule.unlessClass) || drugB.drugClasses.includes(rule.unlessClass))) continue;
            // the three together (with a diuretic) already have their own, stronger alert
            if (rule.id === "ARB_NSAIDS" && alerts.some((a) => a.id === "TRIPLE_WHAMMY")) continue;
            pushRuleAlert(rule, drugA, drugB, false);
          }
          for (const rule of customMatrix.get(key) ?? []) pushRuleAlert(rule, drugA, drugB, true);
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. PATIENT CONDITION CONTRAINDICATION MATCHING (ROBUST ARABIC NLP)
  // --------------------------------------------------------------------------
  if (patientNotesOrConditions) {
    const normNotes = normalizeText(patientNotesOrConditions);

    // Whole-word keywords only (bare "صدر" removed: chest pain ≠ asthma)
    const conditionMap: Record<string, string[]> = {
      pregnancy: ["حامل", "حمل", "رضاعه", "مرضع", "pregnant", "pregnancy", "lactation", "breastfeeding"],
      g6pd: ["فول", "انيميا الفول", "g6pd", "favism"],
      asthma: ["ربو", "حساسيه صدر", "حساسيه الصدر", "ضيق تنفس مزمن", "asthma", "bronchial asthma"],
      peptic_ulcer: ["قرحه", "قرحه معده", "نزيف معدي", "ulcer", "peptic ulcer", "gastric ulcer"],
      renal_failure: ["كلي", "كلوي", "غسيل كلوي", "قصور كلوي", "فشل كلوي", "renal", "ckd", "kidney", "dialysis"],
    };

    const activeConditionTags = new Set<string>();
    for (const [tag, keywords] of Object.entries(conditionMap)) {
      if (keywords.some((k) => matchesConditionKeyword(normNotes, k))) {
        activeConditionTags.add(tag);
      }
    }

    for (const drug of parsedDrugs) {
      for (const condRule of PATIENT_CONDITION_RULES) {
        if (activeConditionTags.has(condRule.conditionTag)) {
          const classMatch = drug.drugClasses.includes(condRule.drugClassOrIngredient);
          const ingMatch = drug.activeIngredients.some(
            (ing) => resolveCanonicalIngredient(ing) === resolveCanonicalIngredient(condRule.drugClassOrIngredient)
          );

          if (classMatch || ingMatch) {
            alerts.push({
              blocksSale: condRule.severity === "contraindicated" || condRule.severity === "major",
              id: `COND_${condRule.conditionTag}_${drug.id}`,
              type: "condition_contraindication",
              severity: condRule.severity,
              titleAr: `تعارض الصنف (${drug.rawName}) مع حالة المريض: ${condRule.conditionNameAr}`,
              drugsInvolved: [drug.rawName],
              mechanismAr: condRule.warningAr,
              clinicalEffectAr: condRule.warningAr,
              recommendationAr: condRule.recommendationAr,
              pharmacistActionAr: `تنبيه: المريض لديه (${condRule.conditionNameAr})، يجب استبدال هذا الدواء فوراً.`,
            });
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // Compute Summary Flags & Metrics
  // --------------------------------------------------------------------------
  const hasContraindicated = alerts.some((a) => a.severity === "contraindicated");
  const hasDuplicates = alerts.some((a) => a.severity === "duplicate");
  const hasMajor = alerts.some((a) => a.severity === "major");
  const hasModerate = alerts.some((a) => a.severity === "moderate");

  // Clinical policy (approved): contraindicated, duplicate therapy AND major interactions block the sale
  // until the pharmacist explicitly confirms the override.
  for (const a of alerts) {
    a.blocksSale = a.severity === "contraindicated" || a.severity === "duplicate" || a.severity === "major";
  }
  const requiresPharmacistOverride = alerts.some((a) => a.blocksSale);
  const criticalAlertCount = alerts.filter((a) => a.blocksSale).length;

  return {
    timestamp: new Date().toISOString(),
    totalDrugsAnalyzed: parsedDrugs.length,
    hasContraindicated,
    hasDuplicates,
    hasMajor,
    hasModerate,
    requiresPharmacistOverride,
    blocksSale: requiresPharmacistOverride,
    criticalAlertCount,
    alerts,
    parsedDrugs,
  };
}
