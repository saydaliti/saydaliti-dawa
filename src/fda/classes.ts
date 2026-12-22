// دليل الدواء — the group of a drug, where openFDA gives none. The label search (match.ts) finds another drug by its
// name or by its FDA class words; openFDA lists no class for many common drugs (warfarin, escitalopram, bisoprolol …),
// so a label that says «oral anticoagulants» or «SSRIs» was not tied to them. This list adds the missing words.
// It only finds and shows the label's own English words: no Arabic warning and no level comes from here.
// Used by the guide alone (load.ts); صيدليتي reads its own index and is not touched by this list.
import { findMentions, type FdaIndex, type SectionKey } from "./match";

export interface ClassGroup {
  /** the group's name in the review list */
  ar: string;
  /** the words that labels use for the group */
  words: readonly string[];
  /** ingredient keys, as in names.ts */
  drugs: readonly string[];
}

export const CLASS_GROUPS: readonly ClassGroup[] = [
  { ar: "أدوية السيولة", words: ["anticoagulant"], drugs: ["warfarin", "phenindione", "dabigatran etexilate", "edoxaban", "enoxaparin", "heparin", "tinzaparin", "dalteparin", "fondaparinux"] },
  // «oral anticoagulants» is apart from the group above: never the injections (LEAVES_OUT)
  { ar: "أدوية السيولة بالفم", words: ["oral anticoagulant"], drugs: ["warfarin", "phenindione", "dabigatran etexilate", "edoxaban"] },
  { ar: "وارفارين ومجموعته", words: ["vitamin k antagonist", "coumarin anticoagulant", "coumarin-type anticoagulant", "coumarin derivative"], drugs: ["warfarin"] },
  { ar: "مضادات الصفايح", words: ["antiplatelet", "platelet aggregation inhibitor"], drugs: ["prasugrel", "ticlopidine", "cilostazol"] },
  { ar: "مضادات الاكتئاب SSRI", words: ["ssri", "selective serotonin reuptake inhibitor", "serotonin reuptake inhibitor"], drugs: ["escitalopram", "citalopram", "fluoxetine", "sertraline", "paroxetine", "fluvoxamine", "dapoxetine"] },
  { ar: "مضادات الاكتئاب SNRI", words: ["snri", "serotonin and norepinephrine reuptake inhibitor", "serotonin norepinephrine reuptake inhibitor"], drugs: ["venlafaxine", "duloxetine", "milnacipran"] },
  { ar: "مضادات الاكتئاب ثلاثية الحلقة", words: ["tricyclic antidepressant", "tricyclic"], drugs: ["amitriptyline", "imipramine", "clomipramine", "trimipramine"] },
  { ar: "مثبطات MAO", words: ["maoi", "mao inhibitor", "monoamine oxidase inhibitor"], drugs: ["tranylcypromine", "moclobemide", "linezolid"] },
  // 4 and 5 of the review: apart from the non-selective ones, and tied to text on MAO-B too
  { ar: "مثبطات MAO-B انتقائية", words: ["maoi", "mao inhibitor", "monoamine oxidase inhibitor", "mao-b inhibitor", "mao b inhibitor", "monoamine oxidase type b inhibitor", "monoamine oxidase b inhibitor"], drugs: ["rasagiline", "safinamide"] },
  { ar: "المسكنات NSAIDs", words: ["nsaid", "nonsteroidal anti-inflammatory", "non-steroidal anti-inflammatory"], drugs: ["ketorolac", "tolmetin", "etoricoxib", "aceclofenac", "tenoxicam", "lornoxicam", "dexketoprofen", "etofenamate"] },
  { ar: "أدوية الضغط ACE", words: ["ace inhibitor", "angiotensin converting enzyme inhibitor", "angiotensin-converting enzyme inhibitor"], drugs: ["perindopril", "enalapril", "lisinopril", "benazepril", "fosinopril", "moexipril"] },
  { ar: "أدوية الضغط ARB", words: ["arb", "angiotensin receptor blocker", "angiotensin ii receptor blocker", "angiotensin ii receptor antagonist"], drugs: ["olmesartan", "candesartan", "losartan", "azilsartan", "eprosartan"] },
  { ar: "حاصرات بيتا", words: ["beta blocker", "beta-blocker", "beta-adrenergic blocker", "beta-adrenergic blocking agent"], drugs: ["bisoprolol", "metoprolol", "propranolol", "sotalol", "esmolol", "timolol", "betaxolol", "levobunolol"] },
  { ar: "حاصرات الكالسيوم", words: ["calcium channel blocker"], drugs: ["verapamil", "diltiazem"] },
  { ar: "مدرات بتحافظ على البوتاسيوم", words: ["potassium-sparing diuretic", "potassium-sparing"], drugs: ["spironolactone", "amiloride", "eplerenone"] },
  { ar: "أدوية ضربات القلب", words: ["antiarrhythmic"], drugs: ["amiodarone", "flecainide", "propafenone", "quinidine", "sotalol"] },
  { ar: "أدوية الحموضة PPI", words: ["ppi", "proton pump inhibitor"], drugs: ["pantoprazole", "rabeprazole"] },
  // 8 of the review: not a PPI; only text on medicines that reduce acid in general, or on P-CABs
  { ar: "مثبطات إفراز الحمض (P-CAB)", words: ["acid-reducing", "gastric acid", "gastric acidity", "gastric ph", "stomach acid", "stomach acidity", "antisecretory", "p-cab", "potassium-competitive acid blocker"], drugs: ["vonoprazan"] },
  { ar: "أدوية الكوليسترول (ستاتين)", words: ["statin", "hmg-coa reductase inhibitor"], drugs: ["pravastatin", "fluvastatin"] },
  { ar: "السكر: سلفونيل يوريا", words: ["sulfonylurea"], drugs: ["gliclazide", "chlorpropamide"] },
  { ar: "السكر: DPP-4", words: ["dpp-4 inhibitor", "dipeptidyl peptidase-4 inhibitor"], drugs: ["vildagliptin", "alogliptin", "saxagliptin"] },
  { ar: "أدوية الصرع", words: ["antiepileptic", "anticonvulsant"], drugs: ["carbamazepine", "levetiracetam", "phenobarbital", "topiramate", "gabapentin", "pregabalin"] },
  { ar: "المهدئات بنزوديازيبين", words: ["benzodiazepine"], drugs: ["bromazepam", "chlordiazepoxide", "clorazepate", "tetrazepam"] },
  { ar: "المسكنات الأفيونية", words: ["opioid", "mixed agonist/antagonist"], drugs: ["tramadol", "codeine", "hydromorphone", "meperidine", "nalbuphine"] },
  { ar: "مضادات الذهان", words: ["antipsychotic"], drugs: ["chlorpromazine", "lurasidone", "trifluoperazine", "amisulpride", "sulpiride"] },
  { ar: "أدوية الحساسية", words: ["antihistamine"], drugs: ["chlorpheniramine", "loratadine", "levocetirizine", "fexofenadine", "hydroxyzine", "promethazine", "cyproheptadine", "doxylamine"] },
  { ar: "مضاد حيوي: كينولون", words: ["fluoroquinolone", "quinolone"], drugs: ["moxifloxacin", "norfloxacin", "ofloxacin"] },
  { ar: "مضاد حيوي: ماكروليد", words: ["macrolide"], drugs: ["azithromycin", "spiramycin", "roxithromycin"] },
  { ar: "مضاد حيوي: تتراسيكلين", words: ["tetracycline"], drugs: ["minocycline"] },
  { ar: "مضاد حيوي: أمينوجليكوزيد", words: ["aminoglycoside"], drugs: ["streptomycin", "gentamicin", "neomycin"] },
  { ar: "الكورتيزون", words: ["corticosteroid"], drugs: ["betamethasone"] },
  { ar: "هرمونات منع الحمل", words: ["oral contraceptive", "hormonal contraceptive", "estrogen"], drugs: ["ethinyl estradiol"] },
];

/** What sets a drug apart in its group: shown beside the group's name, so the reader can judge the sentence. */
export const TAGS: Readonly<Record<string, string>> = {
  cilostazol: "بيمنع تجمّع الصفايح",
  dapoxetine: "SSRI بيتاخد عند اللزوم",
  linezolid: "مضاد حيوي بيثبّط MAO",
  rasagiline: "مثبط MAO-B انتقائي",
  safinamide: "مثبط MAO-B انتقائي",
  vonoprazan: "P-CAB، مش PPI",
  gabapentin: "للصرع وألم الأعصاب",
  pregabalin: "للصرع وألم الأعصاب",
  nalbuphine: "أفيوني ناهض ومضاد",
};

/** هادي's exception, Dec 22: beta-blocker eye drops reach the blood and can tighten the chest of an asthma patient. */
export const DROPS_REACH_BLOOD: ReadonlySet<string> = new Set(["timolol", "betaxolol", "levobunolol"]);

/** Another name that labels use for the same drug. */
export const ALSO_NAMED: Readonly<Record<string, readonly string[]>> = {
  "dabigatran etexilate": ["dabigatran"],
};

/** Class members that the index doesn't know, but that labels name («the antihistamines terfenadine and astemizole»). */
const OTHER_MEMBERS: Readonly<Record<string, readonly string[]>> = {
  antihistamine: ["terfenadine", "astemizole"],
  benzodiazepine: ["triazolam", "flurazepam", "midazolam"],
  statin: ["cerivastatin"],
  "beta blocker": ["nadolol", "nebivolol"],
};

/** Labels whose own drug is in the group, where the index says nothing: they speak of themselves, not of the other. */
const OWN_GROUP: Readonly<Record<string, readonly string[]>> = {
  antihistamine: ["dexchlorpheniramine", "carbinoxamine", "clemastine", "brompheniramine", "triprolidine", "meclizine", "dimenhydrinate"],
  antipsychotic: ["prochlorperazine", "perphenazine", "thioridazine", "fluphenazine", "pimozide", "loxapine"],
  nsaid: ["fenoprofen", "oxaprozin", "bromfenac", "nepafenac", "diclofenac epolamine", "salsalate"],
  benzodiazepine: ["temazepam", "estazolam"],
  opioid: ["methadone", "buprenorphine", "oxymorphone", "tapentadol"],
  "beta blocker": ["nadolol", "nebivolol"],
};

const HEPARINS = new Set(["enoxaparin", "heparin", "tinzaparin", "dalteparin", "fondaparinux"]);
const NEW_ORAL = new Set(["dabigatran etexilate", "edoxaban"]);
const EXAMPLES = /\be\.?\s?g\b|such as|including|includes?\b|for example|\bexamples?\b|\blike\b|\bother\b/i;
const ALLERGY = /hypersensitiv|allerg|urticaria|angioedema/i;

/** A phrase that names the class but leaves this drug out. */
const LEAVES_OUT: Array<[ReadonlySet<string>, RegExp]> = [
  [HEPARINS, /(?:oral|coumarin|coumarin[ -]type|coumarin derivative)[ -]anti-?coagulants?/gi],
  [new Set(["spironolactone", "amiloride", "eplerenone"]), /non-?\s?potassium-sparing(?: diuretics?)?/gi],
  [new Set(["warfarin", "phenindione"]), /anti-?coagulant (?:action|effects?) of heparin/gi],
  [new Set(["tramadol", "codeine", "hydromorphone", "meperidine"]), /mixed agonist\s?\/\s?antagonists?(?:[\w\s/-]*?(?:opioid\s+)?analgesics?|\s+opioids?)?/gi],
  [new Set(["rasagiline", "safinamide"]), /non-?\s?selective (?:and irreversible )?(?:MAO|monoamine oxidase)[ -]?(?:inhibitors?|I(?:s\b|\b))/gi],
  [new Set(["tranylcypromine", "moclobemide", "linezolid"]), /(?:selective )?(?:MAO|monoamine oxidase)(?:[ -](?:type )?B inhibitors?| inhibitors?,?(?: of)? type B| inhibitors? with selectivity for MAO type B)/gi],
  [new Set(["tramadol", "codeine", "hydromorphone", "meperidine", "nalbuphine"]), /opioid (?:receptors?|level|antagonists?|dependence|addiction|use disorder)|diphenylhep\w* opioids?/gi],
  [new Set(["bromazepam", "tetrazepam", "chlordiazepoxide", "clorazepate"]), /triazolo-?\s?benzodiazepines|related benzodiazepines/gi],
  [new Set(["betamethasone"]), /inhaled corticosteroids?|corticosteroid effects?/gi],
  [new Set(["escitalopram", "citalopram", "fluoxetine", "sertraline", "paroxetine", "fluvoxamine", "dapoxetine", "amitriptyline", "imipramine", "clomipramine", "trimipramine"]), /SSRIs, Tricyclics and Related Antidepressants Venlafaxine/gi],
  [new Set(["carbamazepine", "levetiracetam", "phenobarbital", "topiramate", "gabapentin", "pregabalin"]), /intrinsic anticonvulsant effect/gi],
  [new Set(["ketorolac", "tolmetin", "etoricoxib", "aceclofenac", "tenoxicam", "lornoxicam", "dexketoprofen", "etofenamate"]), /Non-Steroidal Anti-inflammatory Drugs\s*-\s?Fenamates/gi],
  [new Set([...HEPARINS, ...NEW_ORAL, "warfarin", "phenindione"]), /Anticoagulants and Antiplatelets Ticagrelor/gi],
  [new Set(["vonoprazan"]), /\(via gastric pH[^)]*\)/gi],
  [new Set(["chlordiazepoxide", "clorazepate"]), /short-acting benzodiazepines?/gi],
];

const MAOI_NOT_FOR_MOOD = new Set(["rasagiline", "safinamide", "linezolid"]);
const REDUCES_ACID = new Set(["omeprazole", "esomeprazole", "lansoprazole", "dexlansoprazole", "pantoprazole", "rabeprazole", "famotidine", "nizatidine", "cimetidine", "ranitidine", "bicarbonate+omeprazole", "zirconium cyclosilicate"]);

/** «Class 1A … antiarrhythmics»: only the drugs of that class. */
const RHYTHM: Readonly<Record<string, RegExp>> = {
  amiodarone: /(?:class|type)\s+(?:iii|3)\b|\bor iii\b|and iii\b/i,
  sotalol: /(?:class|type)\s+(?:iii|3)\b|\bor iii\b|and iii\b/i,
  flecainide: /(?:class|type)\s+(?:1|i)c?\b/i,
  propafenone: /(?:class|type)\s+(?:1|i)c?\b/i,
  quinidine: /(?:class|type)\s+(?:1|i)a?\b/i,
};
/** Drugs that don't share the group's effect on a liver enzyme. */
const NOT_BY_ENZYME: Readonly<Record<string, RegExp>> = {
  azithromycin: /CYP\s?3A|P-?\s?450\s+3A/i,
  spiramycin: /CYP\s?3A|P-?\s?450\s+3A/i,
  moxifloxacin: /CYP\s?1A2/i,
  ofloxacin: /CYP\s?1A2/i,
  pravastatin: /CYP\s?3A\w*[ -](?:metaboli|substrate|inhibition\))|metaboli[sz]ed (?:through|by) CYP\s?3A/i,
  fluvastatin: /CYP\s?3A\w*[ -](?:metaboli|substrate|inhibition\))|metaboli[sz]ed (?:through|by) CYP\s?3A/i,
  levetiracetam: /CYP\s?3A induc/i,
  amisulpride: /metabolized by CYP/i,
  sulpiride: /metabolized by CYP/i,
};

export function withClasses(index: FdaIndex): FdaIndex {
  const classes: Record<string, string[]> = {};
  for (const g of CLASS_GROUPS) for (const d of g.drugs) (classes[d] ??= []).push(...g.words.filter((w) => !classes[d]?.includes(w)));

  const wordsOf = (d: string) => [...(index.keys[d]?.[1] ?? []), ...(classes[d] ?? [])];
  const members = new Map<string, Set<string>>();
  for (const d of new Set([...Object.keys(index.keys).filter((k) => !k.includes("+")), ...Object.keys(classes)])) for (const w of wordsOf(d)) members.set(w, (members.get(w) ?? new Set()).add(d));
  for (const [w, ds] of Object.entries(OTHER_MEMBERS)) for (const d of ds) members.set(w, (members.get(w) ?? new Set()).add(d));

  const own = new Map<string, string>();
  for (const [w, ds] of Object.entries(OWN_GROUP)) for (const d of ds) own.set(d, w);

  const keep = (about: string, from: string, section: SectionKey, sentence: string): boolean => {
    let s = sentence;
    for (const [drugs, re] of LEAVES_OUT) if (drugs.has(about)) s = s.replace(re, " ");
    // a urine test read wrong is not an interaction; «as with other NSAIDs, … ibuprofen and aspirin» is about aspirin
    s = s.replace(/false-positive[^.;]*/gi, " ").replace(/\bas with other [^,.;]*,/gi, " ");
    const words = classes[about] ?? [];
    if (!findMentions(s, [...words], 1).length) return false;
    if (about === "nalbuphine" && /mixed agonist\s?\/\s?antagonist/i.test(s)) return true;
    // MAO-B only: not a heading on the non-selective ones, nor the MAOIs «intended to treat psychiatric disorders»
    if ((about === "rasagiline" || about === "safinamide") && /non-?\s?selective (?:MAO|monoamine oxidase)[ -]?\s?inhibitors/i.test(sentence) && !/type B|MAO-?\s?B\b/i.test(sentence)) return false;
    if (MAOI_NOT_FOR_MOOD.has(about) && /intended to treat (?:psychiatric|depression)/i.test(s)) return false;
    // gabapentin and pregabalin don't share the older antiepileptics' effect on liver enzymes and levels
    if ((about === "gabapentin" || about === "pregabalin") && /CYP|induc|enzyme|barbiturates; |\bthese anti|carbamazepine|phenytoin|hydantoin|valpro|primidone|(?:plasma|serum) (?:levels?|concentrations?)|levels of anticonvulsants/i.test(s)) return false;
    // the label of another medicine that reduces acid speaks of its own effect
    if (about === "vonoprazan" && REDUCES_ACID.has(from)) return false;
    // «gastric acid» alone is not a medicine: the sentence has to speak of reducing it
    if (about === "vonoprazan" && !/acid[- ](?:reduc|suppress|lower|inhib)|antisecretory|p-cab|potassium-competitive|(?:reduc|suppress|lower|decreas|inhib|neutraliz)\w*[^.;]{0,40}(?:gastric|stomach) acid|(?:elevat|increas|rais|alter|affect|chang)\w*[^.;]{0,40}gastric pH/i.test(s)) return false;
    // «anticoagulant effect of warfarin» is warfarin's: the others need the group itself
    if (HEPARINS.has(about) || NEW_ORAL.has(about)) {
      // the penicillins' paragraph on «oral anticoagulants», its second sentence
      if (/monitoring should be undertaken when anticoagulants are prescribed concurrently/i.test(s)) return false;
      if (!/anti-?coagulants\b|\b(?:an|or|and|other) anti-?coagulant\b(?! (?:effect|activity|response|action))/i.test(s)) return false;
      if (/warfarin|coumarin/i.test(s) && !/(?:such as|e\.?\s?g\.?,?|like|including|\()\s*(?:warfarin|coumarin)|(?:warfarin|coumarin)[^.;]{0,30}\b(?:and|or)\b[^.;]{0,20}anti-?coagulants\b/i.test(s)) return false;
    }
    if ((HEPARINS.has(about) || NEW_ORAL.has(about)) && /\bINR\b|prothrombin/i.test(s)) return false;
    const rhythm = RHYTHM[about];
    if (rhythm && words.includes("antiarrhythmic") && /anti-?arrhythmic/i.test(s) && /(?:class|type)\s+(?:1|3|i)/i.test(s) && !rhythm.test(s)) return false;
    if (NOT_BY_ENZYME[about]?.test(s)) return false;
    const group = words.map((w) => w.replace(/[\s-]+/g, "[\\s-]+")).join("|");
    // «certain macrolides», «specific antipsychotics (e.g. …)»: not known to be this one
    if (new RegExp(`\\b(?:some|certain|specific|select)\\s(?:[\\w-]+\\s){0,2}(?:${group})`, "i").test(s)) return false;
    // an allergy to the group is not an interaction
    if ((section === "c" || section === "b" || section === "n") && ALLERGY.test(s) && !/concomitant|co-?administ/i.test(s)) return false;
    // a label that speaks of its own group (its boxed warning …) is not speaking of the other drug
    if (words.some((w) => wordsOf(from).includes(w) || own.get(from) === w)) {
      const both = new RegExp(`\\bdual (?:block|inhib|anti|ther)|\\b(?:other|another|two|multiple|more than one|commonly (?:used|co-?administered))\\s(?:[\\w-]+\\s){0,3}(?:${group})`, "i");
      // «CONTRAINDICATED in patients currently receiving aspirin or NSAIDs»: the other drug of the group, taken with it
      const taken = new RegExp(`\\b(?:currently (?:receiving|taking)|taking any)\\b[^.;]{0,60}\\b(?:${group})|\\breceiving an? (?:${group})s? orally`, "i");
      if (taken.test(s)) return true;
      const use = words.includes("anticoagulant") && /concomitant use of other drugs/i.test(s);
      if (!((section === "i" || use) && both.test(s))) return false;
    }
    // «Anticonvulsants: carbamazepine, clonazepam»: only the named ones, unless they are examples
    const listed = words.flatMap((w) => [...(members.get(w) ?? [])]).filter((m) => m !== about && m !== from && findMentions(s, [m], 1).length);
    // «MAO inhibitors or linezolid»: the group, and one more drug beside it
    const beside = listed.length > 0 && new RegExp(`(?:${group})s?\\s+(?:or|and)\\s+(?:${listed.join("|")})\\b`, "i").test(s);
    if (listed.length && !beside && !EXAMPLES.test(s)) return false;
    if (listed.length && new RegExp(`(?:${group})s?(?:\\s*\\([A-Za-z]+\\))?\\s*:?\\s+(?:${listed.join("|")})\\b`, "i").test(s)) return false;
    return true;
  };
  return { ...index, more: { classes, names: ALSO_NAMED, tags: TAGS, dropsReachBlood: DROPS_REACH_BLOOD, keep } };
}
