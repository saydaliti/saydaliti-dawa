// دليل الدواء — names of active ingredients, made comparable between the Egyptian data and the FDA drug labels
// (openFDA). Used twice, with the same rules: by scripts/build_fda_labels.ts (which label belongs to which
// ingredient) and by the page (which label file to open for a drug). No imports: the build script runs it with Node.

/** British / INN names the Egyptian data uses → the US name on FDA labels. Whole words or phrases. */
export const US_NAMES: ReadonlyArray<readonly [string, string]> = [
  ["paracetamol", "acetaminophen"],
  ["acetylsalicylic acid", "aspirin"],
  ["amoxycillin", "amoxicillin"],
  ["clavulanic acid", "clavulanate"],
  ["salbutamol", "albuterol"],
  ["levosalbutamol", "levalbuterol"],
  ["adrenaline", "epinephrine"],
  ["noradrenaline", "norepinephrine"],
  ["frusemide", "furosemide"],
  ["digoxine", "digoxin"],
  ["glibenclamide", "glyburide"],
  ["lignocaine", "lidocaine"],
  ["cefalexin", "cephalexin"],
  ["cephradine", "cefradine"],
  ["pethidine", "meperidine"],
  ["hyoscine", "scopolamine"],
  ["thyroxine", "levothyroxine"],
  ["aciclovir", "acyclovir"],
  ["valaciclovir", "valacyclovir"],
  ["ciclosporin", "cyclosporine"],
  ["cyclosporin", "cyclosporine"],
  ["rifampicin", "rifampin"],
  ["chlorphenamine", "chlorpheniramine"],
  ["dexchlorphenamine", "dexchlorpheniramine"],
  ["phenobarbitone", "phenobarbital"],
  ["oestradiol", "estradiol"],
  ["colecalciferol", "cholecalciferol"],
  ["vitamin d3", "cholecalciferol"],
  ["vit d3", "cholecalciferol"],
  ["glyceryl trinitrate", "nitroglycerin"],
  ["guaiphenesin", "guaifenesin"],
  ["simeticone", "simethicone"],
  ["dimeticone", "dimethicone"],
  ["bendroflumethiazide", "bendroflumethiazide"],
  ["sodium valproate", "valproate"],
  ["valproic acid", "valproate"],
  ["divalproex", "valproate"],
  ["lansoprazol", "lansoprazole"],
  ["omeprazol", "omeprazole"],
  ["esomeprazol", "esomeprazole"],
  ["pantoprazol", "pantoprazole"],
  ["metformin hcl", "metformin"],
  ["vitamin b12", "cyanocobalamin"],
  ["cyanocobalamine", "cyanocobalamin"],
  ["vitamin c", "ascorbic acid"],
  ["vit c", "ascorbic acid"],
  ["vitamin k1", "phytonadione"],
  ["phytomenadione", "phytonadione"],
  ["dothiepin", "dosulepin"],
  ["eformoterol", "formoterol"],
  ["methylene blue", "methylene blue"],
  ["isoprenaline", "isoproterenol"],
  ["mesalazine", "mesalamine"],
  ["sulfasalazine", "sulfasalazine"],
  ["tamsulocin", "tamsulosin"],
  ["sofenacin", "solifenacin"],
  ["benzylpenicillin", "penicillin g"],
  ["phenoxymethylpenicillin", "penicillin v"],
  ["trimethoprim sulfamethoxazole", "sulfamethoxazole trimethoprim"],
  ["co trimoxazole", "sulfamethoxazole trimethoprim"],
  ["ethinylestradiol", "ethinyl estradiol"],
  ["lysine acetylsalicylate", "aspirin"],
  ["piroxicam beta cyclodextrin", "piroxicam"],
  ["nitrofurantoin macrocrystals", "nitrofurantoin"],
  ["insulin glargin", "insulin glargine"],
  ["somatropin", "somatropin"],
  ["n acetyl cysteine", "acetylcysteine"],
  ["n acetylcysteine", "acetylcysteine"],
  ["insulin neutral human", "insulin human"],
  ["insulin isophane protamine human", "insulin human"],
  ["insulin isophane human", "insulin human"],
  ["erythropoietin alpha", "epoetin alfa"],
  ["erythropoietin alfa", "epoetin alfa"],
  ["epoetin alpha", "epoetin alfa"],
  ["aluminium", "aluminum"],
  ["human albumin", "albumin human"],
  ["calcitonin", "calcitonin salmon"],
  ["polymyxin", "polymyxin b"],
  ["vitamin b6", "pyridoxine"],
  ["vit b6", "pyridoxine"],
  ["b6", "pyridoxine"],
  ["vitamin b1", "thiamine"],
  ["vit b1", "thiamine"],
  ["b1", "thiamine"],
  ["vitamin b2", "riboflavin"],
  ["vit b2", "riboflavin"],
  ["b2", "riboflavin"],
  ["vit b12", "cyanocobalamin"],
  ["b12", "cyanocobalamin"],
  ["folate", "folic acid"],
  ["vit a", "vitamin a"],
];

/** Salt / water / form words: dropped when something else is left ("diclofenac sodium" → "diclofenac", but
 *  "sodium chloride" stays as it is). */
const SALT_WORDS = new Set(
  "hydrochloride hcl erbumine tertbutylamine tartarate dihydrochloride hydrobromide hbr sodium disodium monosodium potassium dipotassium calcium magnesium sulfate sulphate bisulfate maleate dimaleate mesylate mesilate dimesylate besylate besilate citrate dihydrogen phosphate acetate tartrate bitartrate succinate fumarate hemifumarate dihydrate monohydrate trihydrate hemihydrate sesquihydrate hydrate anhydrous hyclate dipropionate propionate valerate butyrate furoate bromide chloride nitrate lactate gluconate carbonate oxide trometamol tromethamine meglumine lysinate arginine pivoxil axetil proxetil medoxomil cilexetil hemihydrate hydrogen base free as salt ethanolate monoethanolamine olamine diethylamine trihydrochloride stearate palmitate pamoate embonate decanoate enanthate cypionate acetonide sodium succinate xinafoate pentahydrate tosylate edisylate napsylate saccharate oxalate".split(" ")
);

/** Words that are never an active ingredient on their own (units, forms, filler). */
const NOISE = new Set(
  "mg mcg g gm gram grams kg ml l iu i u ui unit units mmol meq percent w v tab tabs tablet tablets cap caps capsule capsules syrup susp suspension drops oral injection inj amp vial cream gel oint ointment eff effervescent er sr xr cr mr retard extended release film coated fc and with plus of the ext extract".split(" ")
);

/** lower case, letters and digits only, one space between words, "sulph" → "sulf". */
export function plainName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/sulph/g, "sulf")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** One ingredient name → its key on FDA labels ("diclofenac sodium 50 mg" → "diclofenac",
 *  "paracetamol" → "acetaminophen"). "" when nothing is left. */
export function ingredientKey(raw: string): string {
  let s = ` ${plainName(raw)} `;
  // numbers and units are never part of the name
  s = s.replace(/ \d+(?: \d+)*(?= )/g, " ");
  let words = s.split(" ").filter((w) => w && !NOISE.has(w));
  const stripped = words.filter((w) => !SALT_WORDS.has(w));
  if (stripped.length) words = stripped;
  let name = ` ${words.join(" ")} `;
  for (const [from, to] of US_NAMES) name = name.split(` ${from} `).join(` ${to} `);
  // a word said twice in a row once ("paracetamol acetaminophen" → "acetaminophen acetaminophen" → "acetaminophen")
  return name
    .trim()
    .split(" ")
    .filter((w, i, all) => w !== all[i - 1])
    .join(" ");
}

/** The ingredients of a product, from the data's «active_ingredient» text: split on «+» (and «,»), each one with
 *  the name in brackets as a second choice ("paracetamol(acetaminophen)" → [["acetaminophen", "acetaminophen"]]).
 *  Every item: the names to try, best first, no duplicates. */
export function productIngredients(activeIngredient: string | null | undefined): string[][] {
  if (!activeIngredient) return [];
  const out: string[][] = [];
  const seen = new Set<string>();
  for (const part of activeIngredient.split(/[+,;]/)) {
    const names: string[] = [];
    const inBrackets = [...part.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]);
    const outside = part.replace(/\([^()]*\)/g, " ");
    for (const n of [outside, ...inBrackets]) {
      const k = ingredientKey(n);
      if (k && !names.includes(k)) names.push(k);
    }
    if (!names.length) continue;
    const id = names.join("|");
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(names);
  }
  return out;
}

/** The file name of a label key: "amoxicillin+clavulanate" → "amoxicillin+clavulanate" (letters, digits, - and +). */
export function labelFile(key: string): string {
  return key.replace(/ /g, "-").replace(/[^a-z0-9+-]/g, "");
}

/** The key of a combination: its ingredient keys, sorted, joined by «+». */
export function comboKey(keys: string[]): string {
  return [...new Set(keys)].sort().join("+");
}

/** Ways of taking a medicine, as the guide groups the FDA label's routes. «oral» first; «oral-liquid» = a by-mouth
 *  label whose dosing is in ml (a syrup / suspension / drops), kept apart for children's liquids. */
export const ROUTES = ["oral", "oral-liquid", "injection", "topical", "ophthalmic", "otic", "nasal", "inhalation", "rectal", "vaginal", "other"] as const;
export type Route = (typeof ROUTES)[number];

/** An FDA label's routes (["INTRAVENOUS"], ["ORAL"] …) → one group. */
export function routeGroup(routes: readonly string[] | null | undefined): Route {
  const r = (routes ?? []).map((x) => x.toUpperCase());
  const has = (re: RegExp) => r.some((x) => re.test(x));
  if (has(/^(ORAL|SUBLINGUAL|BUCCAL)$/)) return "oral";
  if (has(/INTRAVENOUS|INTRAMUSCULAR|SUBCUTANEOUS|INTRADERMAL|INTRATHECAL|EPIDURAL|INTRA-?ARTICULAR|INTRAVITREAL|PARENTERAL|INFILTRATION/)) return "injection";
  if (has(/OPHTHALMIC/)) return "ophthalmic";
  if (has(/AURICULAR|OTIC/)) return "otic";
  if (has(/NASAL/)) return "nasal";
  if (has(/INHALATION|RESPIRATORY/)) return "inhalation";
  if (has(/RECTAL/)) return "rectal";
  if (has(/VAGINAL/)) return "vaginal";
  if (has(/TOPICAL|CUTANEOUS|TRANSDERMAL|DENTAL|PERIODONTAL/)) return "topical";
  return "other";
}

/** A product's way of taking it, from its form and name (Egyptian data): ampoule / vial → injection, cream → topical,
 *  eye drops → ophthalmic … ; by mouth otherwise. */
export function productRoute(formGroup: string | null | undefined, name: string | null | undefined): Route {
  const n = ` ${plainName(name ?? "")} `;
  const g = (formGroup ?? "").toLowerCase();
  if (/ (eye|opht|ophthalmic) /.test(n)) return "ophthalmic";
  if (/ (ear|otic) /.test(n)) return "otic";
  if (/ (nasal|nose) /.test(n)) return "nasal";
  if (/ (inhaler|inhalation|nebul|respule|rotacap|diskus|turbuhaler|evohaler|aerosol inh) /.test(n)) return "inhalation";
  if (/ (vaginal|vag) /.test(n) || /ovule|ovul/.test(n)) return "vaginal";
  if (/amp|vial|inj|infusion/.test(g) || / (amp|ampoule|ampoules|vial|vials|inj|injection|infusion|i v|i m|s c|prefilled|pen) /.test(n)) return "injection";
  if (/supp/.test(g) || / (supp|suppository|suppositories) /.test(n)) return "rectal";
  if (/cream|gel|oint|lotion|paste|spray|powder|shampoo|patch|solution top/.test(g) || / (cream|gel|ointment|oint|lotion|topical|patch|emulgel|foam) /.test(n)) return "topical";
  if (g === "liquid" || / (syrup|syr|susp|suspension|solution|sol|elixir|drops|drop|oral drops|liquid) /.test(n) || / \d+ ?mg ?\d* ?ml /.test(n)) return "oral-liquid";
  return "oral";
}

/** Does a by-mouth label dose in ml (a liquid)? */
export function dosesInMl(text: string | undefined, brand = ""): boolean {
  const t = text ?? "";
  // «30 mL/min» (kidney function) and «mL/hr» (infusions) are not a dose in ml: a tablet label said so and won the
  // children's-liquid place (amoxicillin/clavulanate, cefuroxime)
  return /\b\d+(?:\.\d+)?\s*(?:mL|ml)\b(?!\s*\/\s*(?:min|h|hr|hour|kg|m2|1\.73))/.test(t) && /suspension|solution|syrup|elixir|liquid|drops|oral syringe|dosing cup/i.test(`${t} ${brand}`);
}

/** How much a label looks like the children's liquid's own label (its title words, a dose per kg): ranks the
 *  candidates for the «oral-liquid» place above any tablet label that also mentions the suspension. */
export function liquidLabelScore(text: string | undefined, brand = ""): number {
  const t = text ?? "";
  const head = `${brand} ${t.slice(0, 600)}`;
  // a tablet label that only points to the suspension's own leaflet («see the prescribing information for
  // azithromycin for oral suspension») is not the suspension's label
  const pointsAway = /see the (?:full )?prescribing information for[^.]{0,80}(?:oral suspension|syrup|oral solution)/i.test(t);
  const liquid = !pointsAway && /for oral suspension|oral suspension|powder for suspension|oral solution|syrup|drops/i.test(head);
  // children's doses by weight: «mg/kg» more than once (one «15 mg/kg» of a co-drug is not a children's table)
  const perKg = (t.match(/mg\s*\/\s*kg/gi) ?? []).length >= 2;
  return (liquid ? 3 : 0) + (perKg ? 3 : 0) - (pointsAway ? 4 : 0);
}
