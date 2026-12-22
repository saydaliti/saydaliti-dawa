// دليل الدواء — «فحص التداخلات» بالعربي: what the guide says about a pair that the interaction rules of صيدليتي find.
//
// Which pairs match is decided by ONE engine for the two programs: drug-interactions-core.ts + drug-interactions-db.ts
// here are byte copies of src/lib/ (scripts/sync_web_brand.cjs). GUIDE_RULES only gives each rule of that engine its
// wording for the guide, which anyone can open, not only pharmacists:
//   • the level, by one measure:  no   = an official source writes «contraindicated» for every patient
//                                 high = the source writes «avoid», asks for a dose change, or names a serious harm
//                                 care = the source asks to monitor, or to separate the times
//   • one line «ممكن يحصل إيه» and one line «تعمل إيه». Never «stop your medicine»: ask first.
//   • the source: a sentence of the FDA label file the site carries, word for word (tests/dawa-ddi.test.ts checks it is
//     there), or an official page (UK SmPC on the emc) with its link.
// Where a rule of the engine is wider than its source, the guide narrows it (`a` / `b`: ingredients) or leaves the
// pair out (`skip`, with the reason). Every rule of the engine must have an entry here: the test fails otherwise, so a
// rule added to صيدليتي can't reach the guide without wording and a source.
// An entry shows on the site ONLY when `reviewed` is true: هادي (صيدلي) reviews the wording and the level.
export type Level = "no" | "high" | "care";
export const LEVELS: readonly Level[] = ["no", "high", "care"];
export const LEVEL_AR: Record<Level, string> = { no: "ممنوع مع بعض", high: "خطير", care: "محتاج متابعة" };

/** A sentence of a label the site carries: public/fda/l/<label>.json, section `sec`, word for word. */
export interface LabelSource {
  label: string;
  sec: "b" | "c" | "i" | "a" | "d" | "g";
  quote: string;
}
/** An official page outside the site's files. The test can't open it: هادي checks it on the link. */
export interface PageSource {
  /** the ingredient the page is about */
  about: string;
  title: string;
  url: string;
  quote: string;
  /** the quote's language when it is not English */
  lang?: string;
}
export type Source = LabelSource | PageSource;
export const isLabelSource = (s: Source): s is LabelSource => "label" in s;

export interface GuideRule {
  /** the engine's rule: ClinicalRule.id, «DUP_CLASS_<class>», «DUAL_RAAS_BLOCKADE» or «TRIPLE_WHAMMY» */
  rule: string;
  /** which of the rule's pairs (canonical ingredient names); absent = any. The first entry that fits is used. */
  a?: readonly string[];
  b?: readonly string[];
  /** only when both are taken by mouth (binding in the stomach) */
  oralOnly?: boolean;
  /** matched by the engine, not said by the guide, and why (Arabic, for the review) */
  skip?: string;
  level?: Level;
  /** ممكن يحصل إيه */
  what?: string;
  /** تعمل إيه */
  advice?: string;
  sources?: readonly Source[];
  /** full = the source says it for these medicines; part = for part of them, or weakly; group = no label sentence
   *  found: it rests only on the two being of one group */
  basis?: "full" | "part" | "group";
  /** what هادي should look at first (Arabic, never on the page) */
  doubt?: string;
  reviewed: boolean;
  reviewedBy?: string;
  reviewedAt?: string;
}

const STRONG_3A4 = ["clarithromycin", "itraconazole"] as const;
const OPIOIDS = ["tramadol", "codeine", "pholcodine"] as const;
const EMC = "https://www.medicines.org.uk/emc/product/";

/** QT medicines whose labels ask for caution, not to avoid the pair */
const QT_CAUTION = ["azithromycin", "levofloxacin", "fluconazole", "ondansetron", "amitriptyline"] as const;

export const GUIDE_RULES: readonly GuideRule[] = [
  // ------------------------------------------------------------------ nitrates
  {
    rule: "NITRATES_PDE5",
    level: "no",
    what: "الضغط ممكن ينزل فجأة لدرجة خطيرة.",
    advice: "ما يتاخدوش مع بعض خالص. لو المنشط اتاخد وحصل ألم في الصدر، روح الطوارئ وقول لهم إنك أخدته.",
    sources: [
      { label: "sildenafil", sec: "i", quote: "Concomitant use of REVATIO with nitrates in any form is contraindicated" },
      { label: "tadalafil", sec: "c", quote: "Do not use nitrates within 48 hours of the last dose of ADCIRCA." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ blood thinners
  {
    rule: "ANTICOAG_NSAIDS",
    b: ["aspirin"],
    level: "high",
    what: "خطر النزيف بيزيد، خصوصاً نزيف المعدة.",
    advice: "ما يتاخدوش مع بعض غير لو طبيب القلب كاتب الاتنين. لو هو كاتبهم، ما توقفش واحد منهم من نفسك.",
    sources: [
      { label: "apixaban", sec: "i", quote: "Coadministration of antiplatelet agents, fibrinolytics, heparin, aspirin, and chronic NSAID use increases the risk of bleeding." },
      { label: "warfarin", sec: "i", quote: "Because bleeding risk is increased when these drugs are used concomitantly with warfarin, closely monitor patients receiving any such drug with warfarin." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ANTICOAG_NSAIDS",
    level: "high",
    what: "خطر نزيف شديد، خصوصاً من المعدة.",
    advice: "اسأل الطبيب أو الصيدلي قبل أي مسكن مع دوا السيولة. علامات النزيف: براز أسود، كدمات كتير، نزيف لثة.",
    sources: [
      { label: "diclofenac", sec: "i", quote: "The concomitant use of diclofenac and anticoagulants have an increased risk of serious bleeding compared to the use of either drug alone." },
      { label: "ibuprofen", sec: "i", quote: "the users of both drugs together have a risk of serious GI bleeding higher than users of either drug alone." },
      { label: "rivaroxaban", sec: "i", quote: "Coadministration of enoxaparin, warfarin, aspirin, clopidogrel and chronic NSAID use may increase the risk of bleeding" },
      { about: "dabigatran", title: "Pradaxa 150 mg, UK SmPC 4.5", url: `${EMC}4703/smpc`, quote: "With chronic use in the RE-LY study, NSAIDs increased the risk of bleeding by approximately 50 %" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ANTICOAG_CYP_INHIBITORS",
    a: ["warfarin"],
    level: "high",
    what: "مضاد الفطريات بيزوّد مفعول الوارفارين، وممكن يحصل نزيف.",
    advice: "لازم الطبيب يعرف قبل أول جرعة، عشان يتابع تحليل INR وممكن يعدّل جرعة الوارفارين.",
    sources: [
      { label: "fluconazole", sec: "i", quote: "Dose adjustment of warfarin may be necessary." },
      { label: "warfarin", sec: "i", quote: "Closely monitor INR if a concomitant drug is a CYP2C9, 1A2, and/or 3A4 inhibitor or inducer." },
      { label: "itraconazole", sec: "i", quote: "Cilostazol Dabigatran Warfarin Monitor for adverse reactions." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ANTICOAG_CYP_INHIBITORS",
    a: ["dabigatran"],
    b: ["itraconazole"],
    level: "no",
    what: "الإيتراكونازول بيرفع نسبة الدابيجاتران في الدم، وخطر النزيف بيزيد.",
    advice: "ما يتاخدوش مع بعض. ارجع للطبيب يختار بديل لمضاد الفطريات.",
    sources: [{ about: "dabigatran", title: "Pradaxa 150 mg, UK SmPC 4.3", url: `${EMC}4703/smpc`, quote: "Concomitant treatment with the following strong P-gp inhibitors: systemic ketoconazole, cyclosporine, itraconazole" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ANTICOAG_CYP_INHIBITORS",
    a: ["apixaban", "rivaroxaban"],
    b: ["itraconazole"],
    level: "high",
    what: "الإيتراكونازول بيرفع نسبة دوا السيولة في الدم، وخطر النزيف بيزيد.",
    advice: "النشرة مش بتنصح بيهم مع بعض، ولا لمدة أسبوعين بعد الإيتراكونازول. ارجع للطبيب.",
    sources: [{ label: "itraconazole", sec: "i", quote: "Apixaban Rivaroxaban Vorapaxar Not recommended during and 2 weeks after itraconazole treatment." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ANTICOAG_CYP_INHIBITORS",
    a: ["rivaroxaban"],
    b: ["fluconazole"],
    level: "care",
    what: "الفلوكونازول بيرفع نسبة الريفاروكسابان شوية. غالباً من غير مشكلة، بس مهم مع ضعف الكلى أو كبار السن.",
    advice: "بلّغ الطبيب لو عندك مشكلة في الكلى أو نزيف قبل كده.",
    sources: [{ about: "rivaroxaban", title: "Xarelto 20 mg, UK SmPC 4.5", url: `${EMC}2793/smpc`, quote: "The interaction with fluconazole is likely not clinically relevant in most patients" }],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  { rule: "ANTICOAG_CYP_INHIBITORS", a: ["apixaban", "dabigatran"], b: ["fluconazole"], skip: "ما لقيتش في النشرات اللي راجعتها تحذير للفلوكونازول مع الأبيكسابان أو الدابيجاتران. النشرة بتحذّر من المثبطات القوية زي الإيتراكونازول.", reviewed: false },
  {
    rule: "ANTICOAG_METRONIDAZOLE",
    a: ["warfarin"],
    level: "high",
    what: "الميترونيدازول بيزوّد مفعول الوارفارين، وممكن يحصل نزيف.",
    advice: "لازم الطبيب يعرف قبل أول جرعة، عشان يتابع تحليل INR وممكن يعدّل جرعة الوارفارين.",
    sources: [{ label: "metronidazole", sec: "i", quote: "Metronidazole has been reported to potentiate the anticoagulant effect of warfarin and other oral coumarin anticoagulants, resulting in a prolongation of prothrombin time." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  { rule: "ANTICOAG_METRONIDAZOLE", a: ["rivaroxaban", "apixaban", "dabigatran"], skip: "نشرة الميترونيدازول بتتكلم عن الوارفارين ومجموعته بس، مش أدوية السيولة الجديدة.", reviewed: false },
  {
    rule: "ANTICOAG_P2Y12",
    level: "high",
    what: "خطر النزيف بيزيد، لأن الاتنين بيقللوا التجلط بطريقتين مختلفتين.",
    advice: "بيتاخدوا مع بعض بس لو طبيب القلب كاتب الاتنين ومحدد المدة. ما توقفش واحد منهم من نفسك.",
    sources: [
      { label: "clopidogrel", sec: "i", quote: "coadministration of clopidogrel with warfarin increases the risk of bleeding because of independent effects on hemostasis." },
      { label: "apixaban", sec: "i", quote: "Coadministration of antiplatelet agents, fibrinolytics, heparin, aspirin, and chronic NSAID use increases the risk of bleeding." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ASPIRIN_P2Y12_DAPT",
    level: "care",
    what: "علاج معروف بعد الجلطة أو الدعامة، بس خطر النزيف بيزيد معاه.",
    advice: "لو الطبيب كاتبهم كمّل عليهم، وما توقفش واحد من نفسك. لو مش هو اللي كتبهم مع بعض، اسأله الأول.",
    sources: [
      { label: "ticagrelor", sec: "d", quote: "Use ticagrelor tablets with a daily maintenance dose of aspirin of 75 to 100 mg." },
      { label: "ticagrelor", sec: "b", quote: "Ticagrelor tablets , like other antiplatelet agents, can cause significant, sometimes fatal bleeding." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "WARFARIN_ETORICOXIB",
    level: "high",
    what: "تحليل INR ممكن يعلى (حوالي 13% مع 120 مجم في اليوم)، وخطر النزيف بيزيد.",
    advice: "اسأل الطبيب الأول. لو هتاخدهم، لازم متابعة INR عن قرب، خصوصاً أول أيام.",
    sources: [{ about: "etoricoxib", title: "Arcoxia 90 mg, UK SmPC 4.5", url: `${EMC}10617/smpc`, quote: "was associated with an approximate 13 % increase in prothrombin time International Normalised Ratio (INR)." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 3. the leaflet: pyrazolones interact with oral anticoagulants; how far metamizole does is not established
    rule: "WARFARIN_DIPYRONE",
    level: "care",
    what: "الديبيرون ممكن يأثر على مفعول الوارفارين. الدليل عليه قليل ومش محسوم.",
    advice: "اسأل الطبيب أو الصيدلي الأول. لو أخدتهم مع بعض، تابع INR، وما تكررش المسكن من نفسك.",
    sources: [
      { about: "dipyrone", title: "نشرة Algominal (ميتاميزول، شركة Krka، سلوفينيا) 4.5", url: "https://www.krka.si/_assets/Algominal-PI_Text095123_2-SI-SmPC.pdf", quote: "Znano je, da lahko učinkovine iz pirazolonske skupine povzročijo interakcije s peroralnimi antikoagulanti, … V kolikšni meri takšne interakcije povzroča metamizol, ni ugotovljeno.", lang: "sl" },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "WARFARIN_PARACETAMOL",
    level: "care",
    what: "الباراسيتامول كل يوم لفترة ممكن يزوّد مفعول الوارفارين. جرعة أو اتنين عند اللزوم عادي.",
    advice: "لو هتاخده كل يوم لفترة، بلّغ الطبيب عشان يتابع INR.",
    sources: [{ label: "acetaminophen", sec: "a", quote: "Ask a doctor or pharmacist before use if the user is ■ taking the blood thinning drug warfarin" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ cholesterol
  {
    rule: "STATIN_CYP3A4_INHIBITOR",
    a: ["simvastatin"],
    b: STRONG_3A4,
    level: "no",
    what: "نسبة السيمفاستاتين بتعلى جداً، وممكن يحصل تكسير في العضلات يأذي الكلى.",
    advice: "ما يتاخدوش مع بعض. اسأل الطبيب: يوقف السيمفاستاتين مدة العلاج ولا يغيّر الدوا التاني.",
    sources: [
      { label: "clarithromycin", sec: "c", quote: "Concomitant administration of clarithromycin tablets with HMG-CoA reductase inhibitors (statins) that are extensively metabolized by CYP3A4 (lovastatin or simvastatin) is contraindicated, due to the increased risk of myopathy, including rhabdomyolysis" },
      { label: "itraconazole", sec: "i", quote: "Simvastatin a Contraindicated during and 2 weeks after itraconazole treatment." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "STATIN_CYP3A4_INHIBITOR",
    a: ["atorvastatin"],
    b: STRONG_3A4,
    level: "high",
    what: "نسبة الأتورفاستاتين بتعلى، وخطر ألم وتكسير العضلات بيزيد.",
    advice: "النشرة بتقول ما يزيدش الأتورفاستاتين عن 20 مجم في اليوم معاه. راجع الجرعة مع الطبيب أو الصيدلي.",
    sources: [{ label: "atorvastatin", sec: "i", quote: "In patients taking clarithromycin or itraconazole, do not exceed atorvastatin 20 mg" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "STATIN_CYP3A4_INHIBITOR",
    a: ["simvastatin"],
    b: ["verapamil"],
    level: "high",
    what: "نسبة السيمفاستاتين بتعلى، وخطر تكسير العضلات بيزيد.",
    advice: "النشرة بتقول ما يزيدش السيمفاستاتين عن 10 مجم في اليوم معاه. راجع الجرعة مع الطبيب.",
    sources: [{ label: "simvastatin", sec: "i", quote: "For patients taking verapamil, diltiazem, or dronedarone, do not exceed simvastatin 10 mg daily" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "STATIN_CYP3A4_INHIBITOR",
    a: ["simvastatin"],
    b: ["amiodarone"],
    level: "high",
    what: "نسبة السيمفاستاتين بتعلى، وخطر تكسير العضلات بيزيد.",
    advice: "النشرة بتقول ما يزيدش السيمفاستاتين عن 20 مجم في اليوم معاه. راجع الجرعة مع الطبيب.",
    sources: [{ label: "simvastatin", sec: "i", quote: "For patients taking amiodarone, amlodipine, or ranolazine, do not exceed simvastatin 20 mg daily" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "STATIN_CYP3A4_INHIBITOR",
    a: ["atorvastatin"],
    b: ["verapamil", "amiodarone"],
    level: "care",
    what: "نسبة الأتورفاستاتين ممكن تعلى شوية.",
    advice: "بلّغ الطبيب لو حصل ألم أو ضعف في العضلات من غير سبب، أو لون البول غمق.",
    sources: [
      { label: "verapamil", sec: "i", quote: "Lower starting and maintenance doses of other CYP3A4 substrates (e.g., atorvastatin) may be required as verapamil may increase the plasma concentration of these drugs." },
      { label: "amiodarone", sec: "i", quote: "simvastatin,lovastatin,atorvastatin Increasedplasma concentration of HMG-CoA reductaseinhibitor." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ heart rhythm (QT)
  {
    rule: "QT_SYNERGY",
    a: ["domperidone"],
    level: "no",
    what: "ممكن يحصل اضطراب خطير في ضربات القلب.",
    advice: "ما يتاخدوش مع بعض. اسأل الطبيب أو الصيدلي عن بديل للدومبيريدون.",
    sources: [{ about: "domperidone", title: "Domperidone 10 mg (Epzit), UK SmPC 4.3", url: `${EMC}101741/smpc`, quote: "Co-administration with QT-prolonging drugs, at the exception of apomorphine (see sections 4.4 and 4.5)" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 5د. the label says itraconazole raises other medicines' levels, not that it prolongs QT itself: only the label's
    // English text shows. With amiodarone it is said below (that label names the azoles).
    rule: "QT_SYNERGY",
    a: ["itraconazole"],
    b: ["escitalopram", "moxifloxacin", "ciprofloxacin", "clarithromycin", "clomipramine", ...QT_CAUTION],
    skip: "نشرة الإيتراكونازول بتقول إنه بيرفع نسبة أدوية تانية، ومش بتقول إنه بيطوّل QT بنفسه. هادي وافق إن التحذير ما يظهرش هنا.",
    reviewed: false,
  },
  {
    // 5أ. the UK SmPC forbids it and names these groups in 4.5; the FDA label doesn't: هادي chose the stricter
    rule: "QT_SYNERGY",
    a: ["escitalopram"],
    b: ["amiodarone", "moxifloxacin", "amitriptyline", "clomipramine"],
    level: "no",
    what: "الاتنين بيأثروا على كهربية القلب (QT)، وممكن يحصل اضطراب خطير في ضربات القلب.",
    advice: "ما يتاخدوش مع بعض. ارجع للطبيب يختار بديل، وما توقفش دوا الاكتئاب أو القلب فجأة من نفسك.",
    sources: [
      { about: "escitalopram", title: "Cipralex، النشرة البريطانية 4.3", url: `${EMC}4307/smpc`, quote: "Escitalopram is contraindicated together with medicinal products that are known to prolong the QT interval" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 5ب. one of the two has a label that says «avoid»
    rule: "QT_SYNERGY",
    a: ["amiodarone", "moxifloxacin", "ciprofloxacin", "clarithromycin", "clomipramine"],
    level: "high",
    what: "الاتنين ممكن يأثروا على كهربية القلب (QT). الخطر أعلى مع مرض القلب أو نقص البوتاسيوم أو كبر السن.",
    advice: "النشرة بتقول تجنبهم مع بعض. اسأل الطبيب أو الصيدلي عن بديل. لو حصل خفقان أو دوخة شديدة أو إغماء، روح الطوارئ.",
    sources: [
      { label: "amiodarone", sec: "i", quote: "Avoid coadministration of amiodarone with other antiarrhythmics and drugs known to prolong the QT interval." },
      { label: "moxifloxacin", sec: "g", quote: "moxifloxacin hydrochloride should be avoided in patients taking drugs that can result in prolongation of the QT interval" },
      { label: "ciprofloxacin", sec: "i", quote: "Drugs Known to Prolong QT Interval Avoid Use" },
      { about: "clarithromycin", title: "نشرة FDA: clarithromycin 5.2", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ba216276-b0bd-420a-9e0d-090bdfcc2460", quote: "Avoid clarithromycin in the following patients: … patients receiving drugs known to prolong the QT interval" },
      { about: "clomipramine", title: "Clomipramine 25 mg، النشرة البريطانية 4.4", url: `${EMC}2550/smpc`, quote: "concomitant administration of drugs that can prolong the QTc interval should be avoided" },
      { about: "escitalopram", title: "Cipralex، النشرة البريطانية 4.3", url: `${EMC}4307/smpc`, quote: "Escitalopram is contraindicated together with medicinal products that are known to prolong the QT interval" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 5ب too: the UK SmPC speaks of every QT medicine, without naming these
    rule: "QT_SYNERGY",
    a: ["escitalopram"],
    b: ["azithromycin", "levofloxacin", "fluconazole", "ondansetron"],
    level: "high",
    what: "الاتنين ممكن يأثروا على كهربية القلب (QT). الخطر أعلى مع مرض القلب أو نقص البوتاسيوم أو كبر السن.",
    advice: "النشرة بتقول تجنبهم مع بعض. اسأل الطبيب أو الصيدلي عن بديل. لو حصل خفقان أو دوخة شديدة أو إغماء، روح الطوارئ.",
    sources: [
      { about: "escitalopram", title: "Cipralex، النشرة البريطانية 4.3", url: `${EMC}4307/smpc`, quote: "Escitalopram is contraindicated together with medicinal products that are known to prolong the QT interval" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 5ج. the labels say «caution»; «بدرجة أقل» is our reading of that
    rule: "QT_SYNERGY",
    a: QT_CAUTION,
    b: QT_CAUTION,
    level: "care",
    what: "كل واحد منهم ممكن يأثر على كهربية القلب (QT) بدرجة أقل، والتأثير ممكن يزيد مع بعض.",
    advice: "بلّغ الطبيب لو عندك مرض في القلب أو نقص بوتاسيوم أو سنك كبير. لو حصل خفقان أو دوخة شديدة أو إغماء، روح الطوارئ.",
    sources: [
      { about: "azithromycin", title: "نشرة FDA: azithromycin 5.4", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=943b9246-7733-44b1-875c-91d2ade78ac4", quote: "Providers should consider the risk of QT prolongation which can be fatal when weighing the risks and benefits of azithromycin for at-risk groups" },
      { label: "levofloxacin", sec: "g", quote: "precaution should be taken when using levofloxacin with concomitant drugs that can result in prolongation of the QT interval" },
      { about: "fluconazole", title: "نشرة FDA: fluconazole، Precautions", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=91adb548-9875-47e9-8054-578ed8c7572e", quote: "Some azoles, including fluconazole, have been associated with prolongation of the QT interval on the electrocardiogram." },
      { about: "ondansetron", title: "Ondansetron 4 mg، النشرة البريطانية 4.5", url: `${EMC}10159/smpc`, quote: "Use of ondansetron with QT prolonging drugs may result in additional QT prolongation" },
      { about: "amitriptyline", title: "Amitriptyline 50 mg، النشرة البريطانية 4.5", url: `${EMC}100842/smpc`, quote: "may increase the likelihood of ventricular arrhythmias when taken with tricyclic antidepressants." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ serotonin + sedation
  {
    rule: "SEROTONIN_SYNERGY",
    level: "high",
    what: "السيروتونين ممكن يزيد زيادة خطيرة: رعشة، عرق، سخونية، لخبطة، تشنجات.",
    advice: "ما تجمعش بينهم غير لو الطبيب عارف بالاتنين. لو ظهرت العلامات دي، روح الطوارئ. وما توقفش دوا الاكتئاب فجأة.",
    sources: [
      { label: "tramadol", sec: "i", quote: "The concomitant use of opioids with other drugs that affect the serotonergic neurotransmitter system has resulted in serotonin syndrome." },
      { label: "sertraline", sec: "i", quote: "The concomitant use of serotonergic drugs with sertraline hydrochloride tablets increases the risk of serotonin syndrome." },
      { label: "escitalopram", sec: "i", quote: "Monitor patients for signs and symptoms of serotonin syndrome, particularly during escitalopram oxalate initiation and dosage increases." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "CNS_DEPRESSANTS_SYNERGY",
    a: OPIOIDS,
    level: "high",
    what: "نعاس شديد، والتنفس ممكن يبطأ لدرجة خطيرة.",
    advice: "ما تجمعش بينهم غير بأمر الطبيب. ما تسوقش ولا تشرب كحول معاهم. لو حد نام ومش بيصحى أو نفسه بطيء، اطلب الإسعاف.",
    sources: [
      { label: "tramadol", sec: "b", quote: "Concomitant use of opioids with benzodiazepines or other central nervous system (CNS) depressants, including alcohol, may result in profound sedation, respiratory depression, coma, and death." },
      { label: "gabapentin", sec: "i", quote: "Respiratory depression and sedation, sometimes resulting in death, have been reported following coadministration of gabapentin with opioids" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "CNS_DEPRESSANTS_SYNERGY",
    level: "care",
    what: "الاتنين بيعملوا نعاس، ومع بعض النعاس وقلة التركيز بيزيدوا.",
    advice: "ما تسوقش ولا تشغّل ماكينات لحد ما تعرف تأثيرهم عليك، وخلي بالك أكتر مع كبار السن. اسأل الصيدلي لو لازم الاتنين.",
    sources: [{ label: "chlorpheniramine", sec: "a", quote: "Ask a doctor or pharmacist before use if you are taking sedatives or tranquilizers." }],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "CETIRIZINE_TRAMADOL",
    level: "care",
    what: "النعاس وقلة التركيز ممكن يزيدوا.",
    advice: "ما تسوقش ولا تشغّل ماكينات لحد ما تعرف تأثيرهم عليك.",
    sources: [{ label: "tramadol", sec: "b", quote: "Concomitant use of opioids with benzodiazepines or other central nervous system (CNS) depressants, including alcohol, may result in profound sedation, respiratory depression, coma, and death." }],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ narrow-margin medicines
  {
    rule: "MTX_NSAIDS",
    level: "high",
    what: "نسبة الميثوتريكسات ممكن تعلى وتأثر على نخاع العظم والكلى.",
    advice: "ما تاخدش مسكن مع الميثوتريكسات غير لما الطبيب المتابع يوافق. لو كاتبهم، التزم بتحاليل الدم والكلى.",
    sources: [
      { label: "diclofenac", sec: "i", quote: "Concomitant use of NSAIDs and methotrexate may increase the risk for methotrexate toxicity (e.g., neutropenia, thrombocytopenia, renal dysfunction)." },
      { label: "methotrexate", sec: "i", quote: "If coadministration cannot be avoided, monitor closely for methotrexate adverse reactions" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "COLCHICINE_CYP3A4",
    b: STRONG_3A4,
    level: "high",
    what: "نسبة الكولشيسين بتعلى لدرجة سامة، واتسجلت حالات وفاة.",
    advice: "ممنوع لمريض الكلى أو الكبد. لغيرهم: لازم الطبيب يعدّل جرعة الكولشيسين أو يغيّر الدوا التاني.",
    sources: [
      { label: "colchicine", sec: "i", quote: "Fatal drug interactions have been reported when colchicine is administered with clarithromycin, a dual inhibitor of CYP3A4 and P-glycoprotein." },
      { label: "itraconazole", sec: "c", quote: "coadministration with colchicine, fesoterodine, and solifenacin is contraindicated in subjects with varying degrees of renal or hepatic impairment" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "COLCHICINE_CYP3A4",
    b: ["verapamil", "amiodarone"],
    level: "high",
    what: "نسبة الكولشيسين ممكن تعلى لدرجة سامة: إسهال وقيء شديد، وضعف في العضلات.",
    advice: "النشرة بتقول تجنبهم مع بعض لو ينفع. اسأل الطبيب، لأن جرعة الكولشيسين ممكن تحتاج تقل.",
    sources: [
      { label: "colchicine", sec: "i", quote: "Concomitant use of colchicine capsules and inhibitors of CYP3A4 or P-gp should be avoided if possible." },
      { label: "amiodarone", sec: "i", quote: "Amiodarone inhibits P-glycoprotein and CYP1A2, CYP2C9, CYP2D6, and CYP3A, increasing exposure to other drugs." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "CARBAPENEM_VALPROATE",
    level: "high",
    what: "نسبة دوا الصرع بتنزل، والتشنجات ممكن ترجع.",
    advice: "النشرة مش بتنصح بيهم مع بعض. الطبيب المعالج لازم يعرف إن المريض بياخد فالبروات قبل المضاد الحيوي.",
    sources: [
      { label: "meropenem", sec: "i", quote: "The concomitant use of meropenem and valproic acid or divalproex sodium is generally not recommended." },
      { label: "valproate", sec: "i", quote: "A clinically significant reduction in serum valproic acid concentration has been reported in patients receiving carbapenem antibiotics" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ALLOPURINOL_AZATHIOPRINE",
    level: "high",
    what: "نسبة الآزاثيوبرين أو الميركابتوبيورين بتعلى، ونخاع العظم وكرات الدم ممكن تنزل لدرجة خطيرة.",
    advice: "بيتاخدوا بس لو الطبيب قلل الجرعة (النشرة: لتلت أو ربع الجرعة المعتادة) وبيتابع صورة الدم.",
    sources: [
      { label: "azathioprine", sec: "i", quote: "Patients receiving azathioprine and allopurinol concomitantly should have a dose reduction of azathioprine, to approximately 1/3 to 1/4 the usual dose." },
      { label: "allopurinol", sec: "i", quote: "Concomitant use of allopurinol increases the exposure of either mercaptopurine or azathioprine which may increase the risk of their adverse reactions, including myelosuppression" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DIGOXIN_CYP_PGP",
    b: ["azithromycin"],
    level: "care",
    what: "نسبة الديجوكسين ممكن تعلى، بس قد إيه مش معروف.",
    advice: "بلّغ الطبيب. علامات الزيادة: غثيان، زغللة أو اصفرار في النظر، ضربات قلب مش منتظمة.",
    sources: [{ label: "azithromycin", sec: "i", quote: "Until further data are developed regarding drug interactions when digoxin, colchicine or phenytoin are used with azithromycin careful monitoring of patients is advised." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DIGOXIN_CYP_PGP",
    b: ["clarithromycin"],
    level: "high",
    what: "نسبة الديجوكسين بتعلى وممكن توصل لدرجة سامة.",
    advice: "لازم الطبيب يعرف قبل أول جرعة، عشان يقيس نسبة الديجوكسين. علامات الزيادة: غثيان، زغللة، ضربات قلب مش منتظمة.",
    sources: [{ label: "clarithromycin", sec: "i", quote: "When clarithromycin and digoxin are co-administered, inhibition of Pgp by clarithromycin may lead to increased exposure of digoxin." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ blood pressure, heart, kidney
  {
    rule: "ACEI_ARB_K_SPARING",
    level: "high",
    what: "البوتاسيوم ممكن يعلى لدرجة تأثر على ضربات القلب.",
    advice: "الطبيب ممكن يكتبهم مع بعض عن قصد، بس لازم تحليل بوتاسيوم ووظايف كلى. اسأل عن ميعاد التحليل.",
    sources: [
      { label: "lisinopril", sec: "i", quote: "Potassium-sparing diuretics (spironolactone, amiloride, triamterene, and others) can increase the risk of hyperkalemia." },
      { label: "spironolactone", sec: "i", quote: "Concomitant administration of spironolactone with potassium supplementation or drugs that can increase potassium may lead to severe hyperkalemia." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ARB_K_SPARING",
    level: "high",
    what: "البوتاسيوم ممكن يعلى لدرجة تأثر على ضربات القلب.",
    advice: "الطبيب ممكن يكتبهم مع بعض عن قصد، بس لازم تحليل بوتاسيوم ووظايف كلى. اسأل عن ميعاد التحليل.",
    sources: [
      { label: "valsartan", sec: "i", quote: "Potassium-sparing diuretics, potassium supplements or salt substitutes may lead to increases in serum potassium" },
      { label: "spironolactone", sec: "i", quote: "Check serum potassium levels when ACE inhibitor or ARB therapy is altered in patients receiving spironolactone." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "BB_NON_DHP_CCB",
    level: "high",
    what: "ضربات القلب ممكن تبطأ زيادة عن اللزوم، والضغط ينزل.",
    advice: "ما يتاخدوش مع بعض غير بمتابعة طبيب القلب. لو حصل دوخة شديدة أو إغماء، روح الطوارئ. وما توقفش دوا القلب من نفسك.",
    sources: [
      { label: "propranolol", sec: "i", quote: "There have been reports of significant bradycardia, heart failure, and cardiovascular collapse with concurrent use of verapamil and beta-blockers." },
      { label: "bisoprolol", sec: "i", quote: "should be used with care when myocardial depressants or inhibitors of AV conduction, such as certain calcium antagonists" },
      { label: "carvedilol", sec: "i", quote: "it is recommended that ECG and blood pressure be monitored." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ALISKIREN_ACEI",
    level: "high",
    what: "الضغط ممكن ينزل زيادة، والبوتاسيوم يعلى، ووظايف الكلى تتأثر.",
    advice: "ممنوع لمريض السكر. لغيره النشرة بتقول الأفضل تجنبهم مع بعض. ارجع للطبيب.",
    sources: [
      { label: "aliskiren", sec: "c", quote: "Do not use Tekturna with ARBs or ACEIs in patients with diabetes" },
      { label: "aliskiren", sec: "i", quote: "In general, avoid combined use of aliskiren with ACE inhibitors or ARBs, particularly in patients with CrCl less than 60 mL/min." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "ARB_NSAIDS",
    level: "care",
    what: "المسكن ممكن يضعّف علاج الضغط، ويأثر على الكلى مع كبار السن أو ضعف الكلى أو مدر البول.",
    advice: "خد المسكن أقل مدة ممكنة وتابع الضغط. لو هيطوّل، اسأل الطبيب عن تحليل وظايف الكلى.",
    sources: [{ label: "valsartan", sec: "i", quote: "The antihypertensive effect of angiotensin II receptor antagonists, including valsartan, may be attenuated by NSAIDs, including selective COX-2 inhibitors." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "TRIPLE_WHAMMY",
    level: "high",
    what: "علاج الضغط مع مدر البول مع المسكن: وظايف الكلى ممكن تنزل فجأة.",
    advice: "ما تاخدش المسكن من نفسك مع الاتنين دول. اسأل الطبيب أو الصيدلي عن مسكن تاني.",
    sources: [
      { label: "lisinopril", sec: "i", quote: "In patients who are elderly, volume-depleted (including those on diuretic therapy), or with compromised renal function, coadministration of NSAIDs, including selective COX-2 inhibitors, with ACE inhibitors, including lisinopril, may result in deterioration of renal function, including possible acute renal failure." },
      { label: "valsartan", sec: "i", quote: "In patients who are elderly, volume-depleted (including those on diuretic therapy), or with compromised renal function, coadministration of NSAIDs" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUAL_RAAS_BLOCKADE",
    level: "high",
    what: "نوعين علاج ضغط بيشتغلوا على نفس النظام: الضغط ممكن ينزل زيادة، والبوتاسيوم يعلى، والكلى تتأثر.",
    advice: "غالباً واحد منهم بديل للتاني. راجع الطبيب قبل ما تكمل عليهم مع بعض.",
    sources: [{ label: "valsartan", sec: "i", quote: "Dual blockade of the RAS with angiotensin receptor blockers, ACE inhibitors, or aliskiren is associated with increased risks of hypotension, hyperkalemia, and changes in renal function (including acute renal failure) compared to monotherapy." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ stomach
  {
    rule: "CLOPIDOGREL_PPIS",
    a: ["clopidogrel"],
    b: ["omeprazole", "esomeprazole"],
    level: "high",
    what: "دوا الحموضة ده بيضعّف مفعول الكلوبيدوجريل في منع الجلطات.",
    advice: "النشرة بتقول تجنبهم مع بعض. اسأل الطبيب أو الصيدلي عن بانتوبرازول بداله، وما توقفش الكلوبيدوجريل.",
    sources: [
      { label: "clopidogrel", sec: "i", quote: "Avoid concomitant use of clopidogrel with omeprazole or esomeprazole." },
      { label: "pantoprazole", sec: "i", quote: "No dose adjustment of clopidogrel is necessary when administered with an approved dose of pantoprazole sodium." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "CLOPIDOGREL_PPIS",
    skip: "القاعدة في صيدليتي مكتوبة على كل مضادات الصفائح مع كل أدوية الحموضة، فبتقفل البيع على أسبوسيد + كنترولوك، وعلى بلافيكس + كنترولوك اللي القاعدة نفسها بتنصح بيه. النشرة بتحذّر من كلوبيدوجريل مع أوميبرازول أو إيزوميبرازول بس.",
    reviewed: false,
  },
  {
    rule: "STEROIDS_NSAIDS",
    level: "care",
    what: "خطر قرحة ونزيف المعدة بيزيد.",
    advice: "اسأل الطبيب أو الصيدلي قبل ما تجمع بينهم، خصوصاً لو عندك قرحة أو سنك كبير. ما توقفش الكورتيزون فجأة.",
    sources: [{ label: "prednisolone", sec: "i", quote: "Concomitant use of aspirin (or other non-steroidal anti-inflammatory agents) and corticosteroids increases the risk of gastrointestinal side effects." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  // ------------------------------------------------------------------ absorption, sugar
  {
    rule: "CHELATION_QUINOLONES_CATIONS",
    a: ["moxifloxacin"],
    oralOnly: true,
    level: "care",
    what: "الكالسيوم والحديد والزنك والماغنسيوم وأدوية الحموضة بيقللوا امتصاص المضاد الحيوي، فمفعوله بيضعف.",
    advice: "خد المضاد الحيوي قبلهم بـ 4 ساعات على الأقل، أو بعدهم بـ 8 ساعات.",
    sources: [{ label: "moxifloxacin", sec: "i", quote: "Take moxifloxacin tablet at least 4 hours before or 8 hours after these products." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "CHELATION_QUINOLONES_CATIONS",
    oralOnly: true,
    level: "care",
    what: "الكالسيوم والحديد والزنك والماغنسيوم وأدوية الحموضة بيقللوا امتصاص المضاد الحيوي، فمفعوله بيضعف.",
    advice: "خد المضاد الحيوي قبلهم بساعتين على الأقل، أو بعدهم بـ 6 ساعات.",
    sources: [
      { label: "ciprofloxacin", sec: "i", quote: "Ciprofloxacin should be taken at least two hours before or six hours after Multivalent cation-containing products administration" },
      { label: "levofloxacin", sec: "i", quote: "These agents should be taken at least two hours before or two hours after oral levofloxacin administration." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  { rule: "CHELATION_QUINOLONES_CATIONS", skip: "الارتباط بيحصل في المعدة، فمش بينطبق على الحقن.", reviewed: false },
  {
    rule: "CHELATION_THYROID_CATIONS",
    oralOnly: true,
    level: "care",
    what: "الكالسيوم والحديد وأدوية الحموضة بيقللوا امتصاص دوا الغدة، فمفعوله بيضعف.",
    advice: "خد دوا الغدة على الريق، وسيب 4 ساعات على الأقل بينه وبينهم.",
    sources: [{ label: "levothyroxine", sec: "i", quote: "Administer THYQUIDITY at least 4 hours apart from these agents." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  { rule: "CHELATION_THYROID_CATIONS", skip: "الارتباط بيحصل في المعدة، فمش بينطبق على الحقن.", reviewed: false },
  {
    rule: "SULFONYLUREA_CYP_HYPOGLYCEMIA",
    b: ["fluconazole"],
    level: "high",
    what: "السكر ممكن ينزل نزول شديد.",
    advice: "بلّغ الطبيب قبل أول جرعة، وقيس السكر أكتر من المعتاد، وخلي معاك حاجة مسكّرة. علامات النزول: رعشة، عرق، دوخة.",
    sources: [
      { label: "fluconazole", sec: "i", quote: "Clinically significant hypoglycemia may be precipitated by the use of fluconazole with oral hypoglycemic agents; one fatality has been reported from hypoglycemia in association with combined fluconazole and glyburide use." },
      { about: "gliclazide", title: "Gliclazide 80 mg, UK SmPC 4.5", url: `${EMC}7023/smpc`, quote: "beta-blockers, fluconazole, angiotensin converting enzyme inhibitors" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  { rule: "SULFONYLUREA_CYP_HYPOGLYCEMIA", b: ["itraconazole"], skip: "النشرات اللي راجعتها بتسمّي الفلوكونازول والميكونازول بس، مش الإيتراكونازول.", reviewed: false },
  // ------------------------------------------------------------------ two of the same group
  {
    rule: "SITAGLIPTIN_VILDAGLIPTIN",
    level: "care",
    what: "الاتنين من نفس مجموعة علاج السكر (DPP-4)، يعني علاج مكرر.",
    advice: "غالباً واحد منهم بديل للتاني. اتأكد من الطبيب أنهي واحد تكمل عليه.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_NSAIDS",
    b: ["aspirin"],
    level: "high",
    what: "خطر قرحة ونزيف المعدة بيزيد. والإيبوبروفين كمان ممكن يضعّف مفعول أسبرين القلب.",
    advice: "لو بتاخد أسبرين للقلب ما توقفوش، واسأل الطبيب أو الصيدلي عن مسكن مناسب.",
    sources: [
      { label: "celecoxib", sec: "i", quote: "the concomitant use of an NSAID and aspirin was associated with a significantly increased incidence of GI adverse reactions as compared to use of the NSAID alone" },
      { label: "ibuprofen", sec: "i", quote: "interference with the antiplatelet activity of aspirin when ibuprofen 400 mg, given three times daily, is administered with enteric-coated low-dose aspirin." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_NSAIDS",
    level: "high",
    what: "مسكنين من نفس المجموعة: خطر قرحة ونزيف المعدة بيزيد، من غير ما الألم يخف أكتر.",
    advice: "خد مسكن واحد بس منهم.",
    sources: [{ label: "diclofenac", sec: "i", quote: "Concomitant use of diclofenac with other NSAIDs or salicylates (e.g., diflunisal, salsalate) increases the risk of GI toxicity, with little or no increase in efficacy" }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_P2Y12_INHIBITORS",
    level: "no",
    what: "الاتنين بيمنعوا التجلط بنفس الطريقة، وخطر النزيف بيزيد.",
    advice: "ما يتاخدوش مع بعض. كلّم طبيب القلب النهارده يحدد أنهي واحد، وما توقفش الاتنين من نفسك.",
    sources: [{ label: "ticagrelor", sec: "d", quote: "Do not administer ticagrelor tablets with another oral P2Y 12 platelet inhibitor." }],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_PPIS",
    level: "care",
    what: "الاتنين من نفس مجموعة أدوية الحموضة، يعني علاج مكرر.",
    advice: "غالباً واحد يكفي. اسأل الطبيب أو الصيدلي أنهي واحد تكمل عليه.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_ACE_INHIBITORS",
    level: "high",
    what: "الاتنين من نفس مجموعة علاج الضغط، يعني جرعة مكررة: الضغط ممكن ينزل زيادة.",
    advice: "غالباً واحد منهم بديل للتاني. راجع الطبيب أو الصيدلي قبل ما تكمل عليهم.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_ARBS",
    level: "high",
    what: "الاتنين من نفس مجموعة علاج الضغط، يعني جرعة مكررة: الضغط ممكن ينزل زيادة.",
    advice: "غالباً واحد منهم بديل للتاني. راجع الطبيب أو الصيدلي قبل ما تكمل عليهم.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_BETA_BLOCKERS",
    level: "high",
    what: "الاتنين من نفس مجموعة أدوية القلب والضغط: ضربات القلب والضغط ممكن ينزلوا زيادة.",
    advice: "غالباً واحد منهم بديل للتاني. راجع الطبيب، وما توقفش الاتنين فجأة.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_STATINS_CYP3A4",
    level: "high",
    what: "الاتنين من نفس مجموعة أدوية الكوليسترول، يعني جرعة مكررة، وألم العضلات احتماله بيزيد.",
    advice: "غالباً واحد منهم بديل للتاني. راجع الطبيب أو الصيدلي.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    rule: "DUP_CLASS_FLUOROQUINOLONES",
    level: "high",
    what: "الاتنين مضاد حيوي من نفس المجموعة، يعني علاج مكرر، والآثار الجانبية بتزيد.",
    advice: "راجع الطبيب أو الصيدلي أنهي واحد المطلوب.",
    basis: "group",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  { rule: "DUP_CLASS_STATINS_OTHER", skip: "المجموعة فيها روزوفاستاتين بس، فاللي بيظهر هو «نفس المادة الفعالة».", reviewed: false },
];

const BENZODIAZEPINES = ["alprazolam", "bromazepam", "chlordiazepoxide", "clonazepam", "potassium clorazepate", "diazepam", "lorazepam", "midazolam", "oxazepam", "tetrazepam"] as const;
const POTASSIUM = ["potassium chloride", "potassium gluconate", "potassium citrate", "potassium"] as const;
// («benazapril hydrochlorothiazide»: how the drug list writes one product)
const ACE_INHIBITORS = ["captopril", "enalapril", "ramipril", "lisinopril", "perindopril", "benazepril", "benazapril hydrochlorothiazide", "fosinopril", "moexipril", "cilazapril", "trandolapril", "imidapril"] as const;
const ARBS = ["valsartan", "losartan", "candesartan", "telmisartan", "irbesartan", "olmesartan", "eprosartan", "azilsartan"] as const;
const NSAIDS_NOT_ASPIRIN = ["ibuprofen", "dexibuprofen", "diclofenac", "diclofenac epolamine", "aceclofenac", "ketoprofen", "dexketoprofen", "naproxen", "fenoprofen", "flurbiprofen", "loxoprofen", "tiaprofenic acid", "ketorolac", "indomethacin", "etodolac", "nabumetone", "piroxicam", "tenoxicam", "meloxicam", "lornoxicam", "mefenamic acid", "diflunisal", "celecoxib", "etoricoxib", "rofecoxib"] as const;

/** A rule of the guide alone: which medicines it is about is written here, by ingredient. */
export interface GuideOnlyRule extends GuideRule {
  a: readonly string[];
  b: readonly string[];
  /** only a product whose one ingredient is in `a` */
  aAlone?: boolean;
  /** not said for a pair that this other rule already covers */
  notWith?: string;
}

/**
 * Pairs the engine of صيدليتي has no rule for. They are here and not in the engine on purpose: a new engine rule would
 * also lock sales in the program, and هادي approved them for the guide (22-12-2026, «راجعت، نزّل السبعة», then
 * «موافق، نزّلهم» for the last five; the numbers are those of his review file).
 * The linezolid rules (82-90) went on the site at his request BEFORE he read the wording: `reviewedBy` says so. Put his
 * name there once he has. Where the labels differ in strength, the stricter one sets the level (the US Zyvox label of
 * June 2026 only asks to monitor). 84 and 88ب-94 followed on his «تمام» to their list and levels.
 */
export const GUIDE_ONLY: readonly GuideOnlyRule[] = [
  {
    // 64. ماريفان + سيبرالكس أو بروزاك أو لوسترال
    rule: "WARFARIN_SSRI",
    a: ["warfarin"],
    b: ["escitalopram", "fluoxetine", "sertraline"],
    level: "care",
    what: "خطر النزيف بيزيد شوية.",
    advice: "لو الطبيب كاتبهم مع بعض، تابع INR وخلي بالك من علامات النزيف. وما توقفش دوا الاكتئاب فجأة.",
    sources: [
      { label: "escitalopram", sec: "i", quote: "Concomitant use of escitalopram oxalate and an antiplatelet or anticoagulant may potentiate the risk of bleeding." },
      { label: "escitalopram", sec: "i", quote: "For patients taking warfarin, carefully monitor the international normalized ratio" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 65. زاناكس أو فاليوم أو أي بنزوديازيبين + ترامادول أو كودايين
    rule: "BENZO_OPIOID",
    a: BENZODIAZEPINES,
    b: ["tramadol", "codeine"],
    level: "high",
    what: "نعاس شديد، والتنفس ممكن يبطأ لدرجة تهدد الحياة.",
    advice: "ما تجمعش بينهم غير بأمر الطبيب. وما توقفش البنزوديازيبين فجأة من نفسك. لو حد نام ومش بيصحى أو نفسه بطيء، اطلب الإسعاف.",
    sources: [
      { label: "alprazolam", sec: "b", quote: "Concomitant use of benzodiazepines and opioids may result in profound sedation, respiratory depression, coma, and death." },
      { label: "tramadol", sec: "b", quote: "Concomitant use of opioids with benzodiazepines or other central nervous system (CNS) depressants, including alcohol, may result in profound sedation, respiratory depression, coma, and death." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 67. لانوكسين + فيراباميل
    rule: "DIGOXIN_VERAPAMIL",
    a: ["digoxin"],
    b: ["verapamil"],
    level: "high",
    what: "نسبة الديجوكسين بتعلى 50 لـ75% في أول أسبوع، وممكن توصل لدرجة سامة.",
    advice: "لازم الطبيب يظبط جرعة الديجوكسين ويقيس نسبته. علامات الزيادة: غثيان، زغللة، ضربات قلب مش منتظمة.",
    sources: [
      { label: "verapamil", sec: "i", quote: "chronic verapamil treatment can increase serum digoxin levels by 50% to 75% during the first week of therapy, and this can result in digitalis toxicity." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 68. لانوكسين + كوردارون
    rule: "DIGOXIN_AMIODARONE",
    a: ["digoxin"],
    b: ["amiodarone"],
    level: "high",
    what: "نسبة الديجوكسين بتعلى، وضربات القلب ممكن تبطأ زيادة.",
    advice: "النشرة بتقول الديجوكسين يقل للنص أو يتوقف. ده قرار الطبيب، فبلّغه قبل أول جرعة.",
    sources: [
      { label: "amiodarone", sec: "i", quote: "Digoxin Increaseddigoxinconcentration.Reducedigoxinby half or discontinue." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 70. بوتاسيوم (سلو كي) + ألداكتون
    rule: "POTASSIUM_SPIRONOLACTONE",
    a: POTASSIUM,
    b: ["spironolactone"],
    // a supplement, not the potassium of a rehydration salt or a multivitamin
    aAlone: true,
    level: "high",
    what: "البوتاسيوم ممكن يعلى علوّ شديد ويأثر على ضربات القلب.",
    advice: "ما يتاخدوش مع بعض غير لو الطبيب كاتبهم وبيتابع تحليل البوتاسيوم.",
    sources: [
      { label: "spironolactone", sec: "i", quote: "Concomitant administration of spironolactone with potassium supplementation or drugs that can increase potassium may lead to severe hyperkalemia." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 71. علاج ضغط ACE (تريتاس، كابوتن) + مسكن
    rule: "ACEI_NSAID",
    a: ACE_INHIBITORS,
    b: NSAIDS_NOT_ASPIRIN,
    // with a diuretic too, the kidney rule already says it, and says more
    notWith: "TRIPLE_WHAMMY",
    level: "care",
    what: "المسكن ممكن يضعّف علاج الضغط، ويأثر على الكلى مع كبار السن أو ضعف الكلى أو مدر البول.",
    advice: "خد المسكن أقل مدة ممكنة وتابع الضغط. لو هيطوّل، اسأل الطبيب عن تحليل وظايف الكلى.",
    sources: [
      { label: "lisinopril", sec: "i", quote: "The antihypertensive effect of ACE inhibitors, including lisinopril, may be attenuated by NSAIDs." },
      { label: "lisinopril", sec: "i", quote: "Monitor renal function periodically in patients receiving lisinopril and NSAID therapy." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 73. تجريتول + زاريلتو أو إليكويس أو براداكسا
    rule: "CARBAMAZEPINE_DOAC",
    a: ["carbamazepine"],
    b: ["rivaroxaban", "apixaban", "dabigatran"],
    level: "high",
    what: "نسبة دوا السيولة بتقل، وممكن ما يحميش من الجلطة.",
    advice: "النشرة بتقول تجنبهم مع بعض. ارجع للطبيب يختار بديل، وما توقفش واحد منهم من نفسك.",
    sources: [
      { label: "carbamazepine", sec: "i", quote: "In general, coadministration of carbamazepine with rivaroxaban, apixaban, dabigatran, and edoxaban should be avoided." },
      { label: "rivaroxaban", sec: "i", quote: "Avoid concomitant use of XARELTO with drugs that are combined P-gp and strong CYP3A inducers (e.g., carbamazepine, phenytoin, rifampin, St." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 62. ماريفان + كوردارون
    // «بيفضل فترة بعد ما يتوقف» is general knowledge, not this quote: هادي kept it
    rule: "WARFARIN_AMIODARONE",
    a: ["warfarin"],
    b: ["amiodarone"],
    level: "high",
    what: "الكوردارون بيزوّد مفعول الوارفارين جداً، وممكن يحصل نزيف خطير. وتأثيره بيفضل فترة بعد ما يتوقف.",
    advice: "لازم الطبيب يعرف قبل أول جرعة. النشرة بتقلل الوارفارين التلت للنص، مع متابعة INR.",
    sources: [
      { label: "amiodarone", sec: "i", quote: "Potentiatesanticoagulant response and can resultinserious or fatalbleeding.Coadministrationincreasesprothrombintimeby 100% after 3 to 4 days.Reducewarfarin dose byone-thirdtoone-halfandmonitorprothrombin times." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 63. ماريفان + كلاسيد
    // the label says «caution» and monitoring; هادي set the level to high, as with metronidazole
    rule: "WARFARIN_CLARITHROMYCIN",
    a: ["warfarin"],
    b: ["clarithromycin"],
    level: "high",
    what: "الكلاسيد ممكن يزوّد مفعول الوارفارين وخطر النزيف.",
    advice: "بلّغ الطبيب قبل أول جرعة عشان يتابع INR طول الكورس.",
    sources: [
      { label: "clarithromycin", sec: "i", quote: "concomitant administration of clarithromycin and oral anticoagulants may potentiate the effects of the oral anticoagulants." },
      { label: "warfarin", sec: "i", quote: "Closely monitor INR if a concomitant drug is a CYP2C9, 1A2, and/or 3A4 inhibitor or inducer." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 66. أركوكسيا + زاريلتو أو إليكويس أو براداكسا
    // the labels speak of the NSAIDs as a group, not of etoricoxib by name: هادي approved it so
    rule: "ETORICOXIB_DOAC",
    a: ["etoricoxib"],
    b: ["rivaroxaban", "apixaban", "dabigatran"],
    level: "high",
    what: "خطر النزيف بيزيد.",
    advice: "اسأل الطبيب أو الصيدلي قبل أي مسكن مع دوا السيولة. علامات النزيف: براز أسود، كدمات كتير، نزيف لثة.",
    sources: [
      { label: "apixaban", sec: "i", quote: "Coadministration of antiplatelet agents, fibrinolytics, heparin, aspirin, and chronic NSAID use increases the risk of bleeding." },
      { label: "rivaroxaban", sec: "i", quote: "chronic NSAID use may increase the risk of bleeding" },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 69. بوتاسيوم (سلو كي) + علاج ضغط ACE أو ARB
    // the label asks to monitor; high, as the approved ACE inhibitor / ARB + spironolactone rule
    rule: "POTASSIUM_ACEI_ARB",
    a: POTASSIUM,
    b: [...ACE_INHIBITORS, ...ARBS],
    aAlone: true,
    level: "high",
    what: "البوتاسيوم ممكن يعلى لدرجة تأثر على ضربات القلب.",
    advice: "ما تاخدش بوتاسيوم من نفسك مع علاج الضغط ده. لو الطبيب كاتبه، لازم تحليل بوتاسيوم ووظايف كلى.",
    sources: [
      { label: "potassium-chloride", sec: "i", quote: "including angiotensin converting enzyme (ACE) inhibitors, angiotensin receptor blockers (ARBs), spironolactone, eplerenone, or aliskiren produce potassium retention" },
      { label: "ramipril", sec: "i", quote: "Coadministration of ramipril with other drugs that raise serum potassium levels may result in hyperkalemia." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 72. تجريتول + ماريفان
    // what happens when carbamazepine is stopped is an inference, not this quote: هادي kept it
    rule: "CARBAMAZEPINE_WARFARIN",
    a: ["carbamazepine"],
    b: ["warfarin"],
    level: "high",
    what: "التجريتول ممكن يضعّف مفعول الوارفارين، فخطر الجلطة يزيد. ولو التجريتول اتوقف، المفعول ممكن يعلى تاني.",
    advice: "لازم الطبيب يعرف قبل ما تبدأ أو توقف أي واحد منهم، عشان يتابع INR ويظبط الجرعة.",
    sources: [
      { label: "carbamazepine", sec: "i", quote: "anticoagulant effect can be reduced in the presence of carbamazepine." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 74. ماريفان + سيبرو
    // the label says «caution» and monitoring; high as with clarithromycin, approved so by هادي
    rule: "WARFARIN_CIPROFLOXACIN",
    a: ["warfarin"],
    b: ["ciprofloxacin"],
    level: "high",
    what: "السيبرو ممكن يزوّد مفعول الوارفارين، وخطر النزيف يزيد.",
    advice: "بلّغ الطبيب قبل أول جرعة، عشان يتابع INR طول الكورس وبعده بشوية.",
    sources: [
      { label: "ciprofloxacin", sec: "i", quote: "Warfarin Anticoagulant effect enhanced." },
      { label: "ciprofloxacin", sec: "i", quote: "Monitor prothrombin time and INR frequently during and shortly after co- administration of ciprofloxacin with an oral anti-coagulant (for example, warfarin)." },
      { label: "warfarin", sec: "i", quote: "Closely monitor INR when starting or stopping any antibiotic or antifungal in patients taking warfarin." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 75. ماريفان + زيثروماكس
    rule: "WARFARIN_AZITHROMYCIN",
    a: ["warfarin"],
    b: ["azithromycin"],
    level: "care",
    what: "الزيثروماكس ممكن يزوّد مفعول الوارفارين. اللي وصل عنه بلاغات، والدراسة ما لقتش تأثير.",
    advice: "بلّغ الطبيب، وتابع INR طول الكورس. لو ظهر نزيف أو كدمات من غير سبب، روح للطبيب فوراً.",
    sources: [
      { label: "azithromycin", sec: "i", quote: "Spontaneous postmarketing reports suggest that concomitant administration of azithromycin may potentiate the effects of oral anticoagulants such as warfarin, although the prothrombin time was not affected in the dedicated drug interaction study with azithromycin and warfarin." },
      { label: "azithromycin", sec: "i", quote: "Prothrombin times should be carefully monitored while patients are receiving azithromycin and oral anticoagulants concomitantly." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 76. ماريفان + تافانيك أو أفالوكس
    rule: "WARFARIN_QUINOLONES",
    a: ["warfarin"],
    b: ["levofloxacin", "moxifloxacin"],
    level: "high",
    what: "المضاد ده ممكن يزوّد مفعول الوارفارين، وخطر النزيف يزيد.",
    advice: "بلّغ الطبيب قبل أول جرعة، عشان يتابع INR طول الكورس.",
    sources: [
      { label: "levofloxacin", sec: "i", quote: "Elevations of the prothrombin time in the setting of concurrent warfarin and levofloxacin use have been associated with episodes of bleeding." },
      { label: "moxifloxacin", sec: "i", quote: "Fluoroquinolones, including moxifloxacin hydrochloride, have been reported to enhance the anticoagulant effects of warfarin or its derivatives in the patient population." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 77. ماريفان + أوجمنتين أو أي أموكسيسيلين
    // the label speaks of oral anticoagulants as a group; amoxicillin alone has the same words
    rule: "WARFARIN_AMOXICILLIN",
    a: ["warfarin"],
    b: ["amoxicillin"],
    level: "care",
    what: "الأموكسيسيلين ممكن يزوّد مفعول الوارفارين، فـ INR يعلى.",
    advice: "بلّغ الطبيب، وتابع INR طول الكورس. الطبيب ممكن يعدّل جرعة الوارفارين.",
    sources: [
      { label: "amoxicillin+clavulanate", sec: "i", quote: "Abnormal prolongation of prothrombin time (increased international normalized ratio [INR]) has been reported in patients receiving amoxicillin and oral anticoagulants." },
      { label: "amoxicillin+clavulanate", sec: "i", quote: "Adjustments in the dose of oral anticoagulants may be necessary to maintain the desired level of anticoagulation." },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 78. ماريفان + فيبرامايسين
    // the label speaks of the tetracyclines and of anticoagulants as groups
    rule: "WARFARIN_DOXYCYCLINE",
    a: ["warfarin"],
    b: ["doxycycline"],
    level: "care",
    what: "الدوكسيسيكلين ممكن يزوّد مفعول الوارفارين.",
    advice: "بلّغ الطبيب، وتابع INR طول الكورس. جرعة الوارفارين ممكن تحتاج تقل، وده قرار الطبيب.",
    sources: [
      { label: "doxycycline", sec: "i", quote: "Because tetracyclines have been shown to depress plasma prothrombin activity, patients who are on anticoagulant therapy may require downward adjustment of their anticoagulant dosage." },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 79. ماريفان + سوتريم
    // «خطر النزيف» is an inference from the longer clotting time, not this quote: هادي was told and approved it
    rule: "WARFARIN_COTRIMOXAZOLE",
    a: ["warfarin"],
    b: ["sulfamethoxazole"],
    level: "high",
    what: "السوتريم ممكن يزوّد مفعول الوارفارين، وخطر النزيف يزيد.",
    advice: "لازم الطبيب يعرف قبل أول جرعة، عشان يتابع INR وممكن يعدّل جرعة الوارفارين.",
    sources: [
      { label: "sulfamethoxazole+trimethoprim", sec: "i", quote: "It has been reported that sulfamethoxazole and trimethoprim may prolong the prothrombin time in patients who are receiving the anticoagulant warfarin (a CYP2C9 substrate)." },
      { label: "sulfamethoxazole+trimethoprim", sec: "i", quote: "the coagulation time should be reassessed." },
      { label: "warfarin", sec: "i", quote: "Closely monitor INR if a concomitant drug is a CYP2C9, 1A2, and/or 3A4 inhibitor or inducer." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 80. ماريفان + إريثروسين
    // «خطر النزيف» is an inference from the longer clotting time, not this quote: هادي was told and approved it
    rule: "WARFARIN_ERYTHROMYCIN",
    a: ["warfarin"],
    b: ["erythromycin"],
    level: "high",
    what: "الإريثروميسين ممكن يزوّد مفعول الوارفارين وخطر النزيف، وأكتر في كبار السن.",
    advice: "بلّغ الطبيب قبل أول جرعة، عشان يتابع INR طول الكورس.",
    sources: [
      { label: "erythromycin", sec: "i", quote: "There have been reports of increased anticoagulant effects when erythromycin and oral anticoagulants were used concomitantly." },
      { label: "erythromycin", sec: "i", quote: "Increased anticoagulation effects due to interactions of erythromycin with oral anticoagulants may be more pronounced in the elderly." },
      { label: "warfarin", sec: "i", quote: "Closely monitor INR if a concomitant drug is a CYP2C9, 1A2, and/or 3A4 inhibitor or inducer." },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 81. ماريفان + سوبراكس
    rule: "WARFARIN_CEFIXIME",
    a: ["warfarin"],
    b: ["cefixime"],
    level: "care",
    what: "فيه بلاغات إن السوبراكس مع الوارفارين بيطوّل زمن التجلط، وأحياناً مع نزيف.",
    advice: "بلّغ الطبيب، وتابع INR طول الكورس. لو ظهر نزيف أو كدمات من غير سبب، روح للطبيب فوراً.",
    sources: [
      { label: "cefixime", sec: "i", quote: "Increased prothrombin time, with or without clinical bleeding, has been reported when cefixime is administered concomitantly with warfarin and anticoagulants." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    // 82أ. زيفوكس + سيبرالكس، سيبرام، لوسترال، سيروكسات
    rule: "LINEZOLID_SSRI",
    a: ["linezolid"],
    b: ["escitalopram", "citalopram", "sertraline", "paroxetine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده ويتابعك. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "escitalopram", sec: "c", quote: "Starting escitalopram tablets in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "citalopram", sec: "i", quote: "Citalopram is contraindicated in patients taking MAOIs, including MAOIs such as linezolid or intravenous methylene blue" },
      { label: "sertraline", sec: "i", quote: "Sertraline hydrochloride tablets is contraindicated in patients taking MAOIs, including MAOIs such as linezolid or intravenous methylene blue" },
      { label: "paroxetine", sec: "i", quote: "Paroxetine is contraindicated in patients taking MAOIs, including MAOIs such as linezolid or intravenous methylene blue" },
      { about: "escitalopram", title: "Cipralex، النشرة البريطانية 4.3", url: `${EMC}4307/smpc`, quote: "or the reversible non-selective MAO-inhibitor linezolid is contraindicated" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 82ب. زيفوكس + فافرين
    rule: "LINEZOLID_FLUVOXAMINE",
    a: ["linezolid"],
    b: ["fluvoxamine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده، ويتابعك أسبوعين أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "fluvoxamine", sec: "c", quote: "Starting Fluvoxamine Maleate Tablets in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "fluvoxamine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for two weeks or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 83. زيفوكس + بروزاك
    rule: "LINEZOLID_FLUOXETINE",
    a: ["linezolid"],
    b: ["fluoxetine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده، ويتابعك 5 أسابيع أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "fluoxetine", sec: "c", quote: "Starting fluoxetine capsules in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "fluoxetine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for five weeks or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
      { label: "fluoxetine", sec: "d", quote: "Therapy with fluoxetine capsules may be resumed 24 hours after the last dose of linezolid or intravenous methylene blue" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 85أ. زيفوكس + إفكسور، بريستيك
    rule: "LINEZOLID_VENLAFAXINE",
    a: ["linezolid"],
    b: ["venlafaxine", "desvenlafaxine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده، ويتابعك 7 أيام أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "venlafaxine", sec: "c", quote: "Starting venlafaxine extended-release tablets in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "venlafaxine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for 7 days or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
      { label: "desvenlafaxine", sec: "c", quote: "Starting desvenlafaxine in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "desvenlafaxine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for 7 days or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 85ب. زيفوكس + سيمبالتا، إكسيل
    rule: "LINEZOLID_DULOXETINE",
    a: ["linezolid"],
    b: ["duloxetine", "milnacipran"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده، ويتابعك 5 أيام أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "duloxetine", sec: "c", quote: "Starting duloxetine in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "duloxetine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for 5 days or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
      { label: "milnacipran", sec: "c", quote: "Starting milnacipran hydrochloride in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "milnacipran", sec: "d", quote: "Monitor the patient for symptoms of serotonin syndrome for 5 days or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 86. زيفوكس + أنافرانيل، هيرفونال
    rule: "LINEZOLID_CLOMIPRAMINE",
    a: ["linezolid"],
    b: ["clomipramine", "trimipramine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده، ويتابعك أسبوعين أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "clomipramine", sec: "c", quote: "Starting clomipramine in a patient who is being treated with linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "clomipramine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for two weeks or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
      { label: "trimipramine", sec: "c", quote: "Starting trimipramine capsules in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "trimipramine", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for 2 weeks or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 87. زيفوكس + تريبتيزول، توفرانيل
    // the two labels forbid MAO inhibitors as a group; linezolid's own label says it is one
    rule: "LINEZOLID_AMITRIPTYLINE",
    a: ["linezolid"],
    b: ["amitriptyline", "imipramine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع النوع ده من الأدوية ممكن يحصل سخونية شديدة وتشنجات، وفيه وفيات متسجلة.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده ويتابعك. ما توقفش دوا الاكتئاب من نفسك. لو ظهرت سخونية شديدة أو تشنجات، روح الطوارئ.",
    sources: [
      { label: "amitriptyline", sec: "c", quote: "It should not be given concomitantly with monoamine oxidase inhibitors." },
      { label: "amitriptyline", sec: "c", quote: "Hyperpyretic crises, severe convulsions, and deaths have occurred in patients receiving tricyclic antidepressant and monoamine oxidase inhibiting drugs simultaneously." },
      { label: "imipramine", sec: "c", quote: "The concomitant use of monoamine oxidase inhibiting compounds is contraindicated." },
      { label: "linezolid", sec: "i", quote: "Linezolid is a reversible, nonselective inhibitor of monoamine oxidase" },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 88. زيفوكس + ريميرون، تريتيكو، فورتيوكسيتين، فيلازودون
    rule: "LINEZOLID_OTHER_ANTIDEPRESSANTS",
    a: ["linezolid"],
    b: ["mirtazapine", "trazodone", "vortioxetine", "vilazodone"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده ويتابعك. ما توقفش دوا الاكتئاب من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "mirtazapine", sec: "i", quote: "Mirtazapine is contraindicated in patients taking MAOIs, including MAOIs such as linezolid or intravenous methylene blue" },
      { label: "trazodone", sec: "i", quote: "Trazodone hydrochloride tablets are contraindicated in patients taking MAOIs, including MAOIs such as linezolid or intravenous methylene blue" },
      { label: "vortioxetine", sec: "c", quote: "Starting TRINTELLIX in a patient who is being treated with MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome" },
      { label: "vilazodone", sec: "i", quote: "Vilazodone hydrochloride is contraindicated in patients taking MAOIs, including MAOIs such as linezolid or intravenous methylene blue" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 89. زيفوكس + ويلبوترين
    rule: "LINEZOLID_BUPROPION",
    a: ["linezolid"],
    b: ["bupropion"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع بوبروبيون الضغط ممكن يعلى لدرجة خطيرة.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف بوبروبيون، ويتابعك أسبوعين أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفوش من نفسك. لو حصل صداع شديد أو ألم في الصدر، روح الطوارئ.",
    sources: [
      { label: "bupropion", sec: "c", quote: "Starting bupropion hydrochloride extended-release tablets (SR) in a patient treated with reversible MAOIs such as linezolid or intravenous methylene blue is contraindicated" },
      { label: "bupropion", sec: "c", quote: "There is an increased risk of hypertensive reactions when bupropion hydrochloride extended-release tablets (SR) are used concomitantly with MAOIs." },
      { label: "bupropion", sec: "d", quote: "The patient should be monitored for 2 weeks or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 90. زيفوكس + أوروريكس، بارنتيل
    rule: "LINEZOLID_MAOI",
    a: ["linezolid"],
    b: ["moclobemide", "tranylcypromine"],
    level: "no",
    what: "الاتنين بيوقفوا نفس الإنزيم (MAO)، ومع بعض الضغط أو السيروتونين ممكن يزيدوا لدرجة خطيرة.",
    advice: "ما يتاخدوش مع بعض. لازم يعدّي أسبوعين بعد وقف الدوا ده قبل زيفوكس، والوقف قرار الطبيب. ما توقفش دوا الاكتئاب من نفسك.",
    sources: [
      { label: "linezolid", sec: "c", quote: "Linezolid should not be used in patients taking any medicinal product which inhibits monoamine oxidases A or B (e.g., phenelzine, isocarboxazid) or within two weeks of taking any such medicinal product." },
      { about: "moclobemide", title: "Moclobemide، النشرة البريطانية 4.5", url: `${EMC}7295/smpc`, quote: "Co-administration of Moclobemide with selegiline or with linezolid is contraindicated." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بطلب د. هادي قبل مراجعة النص",
    reviewedAt: "2026-12-22",
  },
  {
    // 84. زيفوكس + دابوكستين
    rule: "LINEZOLID_DAPOXETINE",
    a: ["linezolid"],
    b: ["dapoxetine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض. استنى 14 يوم بعد آخر جرعة زيفوكس قبل دابوكستين. ولو أخدت دابوكستين في آخر 7 أيام، قول للطبيب قبل ما تبدأ زيفوكس. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { about: "dapoxetine", title: "Priligy، النشرة البريطانية 4.3", url: `${EMC}1269`, quote: "[e.g., L-tryptophan, triptans, tramadol, linezolid, lithium, St. John's Wort (Hypericum perforatum)]" },
      { about: "dapoxetine", title: "Priligy، النشرة البريطانية 4.3", url: `${EMC}1269`, quote: "or within 14 days of discontinuing treatment with these medicinal/herbal products." },
      { about: "dapoxetine", title: "Priligy، النشرة البريطانية 4.3", url: `${EMC}1269`, quote: "Similarly, these medicinal/herbal products should not be administered within 7 days after Priligy has been discontinued" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 88ب. زيفوكس + بوسبار
    rule: "LINEZOLID_BUSPIRONE",
    a: ["linezolid"],
    b: ["buspirone"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع الدوا ده السيروتونين ممكن يزيد زيادة خطيرة: سخونية، رعشة، عرق، لخبطة، تيبّس في العضلات.",
    advice: "ما يتاخدوش مع بعض، وبلّغ الطبيب بالاتنين. لو زيفوكس ضروري بسرعة ومفيش بديل، الطبيب هو اللي يقرر يوقف الدوا ده، ويتابعك أسبوعين أو لحد 24 ساعة بعد آخر جرعة زيفوكس، أيهما أقرب. ما توقفش الدوا ده من نفسك. لو العلامات دي ظهرت، روح الطوارئ.",
    sources: [
      { label: "buspirone", sec: "c", quote: "Starting buspirone in a patient who is being treated with reversible MAOIs such as linezolid or intravenous methylene blue is also contraindicated because of an increased risk of serotonin syndrome." },
      { label: "buspirone", sec: "d", quote: "The patient should be monitored for symptoms of serotonin syndrome for 2 weeks or until 24 hours after the last dose of linezolid or intravenous methylene blue, whichever comes first." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 90ب. زيفوكس + أدوية باركنسون selegiline، rasagiline، safinamide
    rule: "LINEZOLID_MAOB",
    a: ["linezolid"],
    b: ["selegiline", "rasagiline", "safinamide"],
    level: "no",
    what: "الاتنين بيوقفوا نفس الإنزيم (MAO)، ومع بعض الضغط أو السيروتونين ممكن يزيدوا لدرجة خطيرة.",
    advice: "ما يتاخدوش مع بعض. لازم يعدّي أسبوعين بعد وقف الدوا ده قبل زيفوكس، والوقف قرار الطبيب. ما توقفش دوا باركنسون من نفسك.",
    sources: [
      { label: "linezolid", sec: "c", quote: "Linezolid should not be used in patients taking any medicinal product which inhibits monoamine oxidases A or B (e.g., phenelzine, isocarboxazid) or within two weeks of taking any such medicinal product." },
      { label: "safinamide", sec: "c", quote: "Concomitant use of other drugs in the monoamine oxidase inhibitor (MAOI) class or other drugs that are potent inhibitors of monoamine oxidase, including linezolid." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 91. زيفوكس + ترامادول، بيثيدين، مورفين، كودايين
    rule: "LINEZOLID_OPIOIDS_NO",
    a: ["linezolid"],
    b: ["tramadol", "pethidine", "meperidine", "morphine", "codeine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع المسكن ده ممكن يحصل زيادة خطيرة في السيروتونين، أو بطء شديد في التنفس وغيبوبة.",
    advice: "ما يتاخدوش مع بعض، ولا خلال 14 يوم بعد آخر جرعة زيفوكس. اسأل الطبيب عن مسكن تاني. لو بتاخد المسكن ده بانتظام، ما توقفوش فجأة من نفسك. لو نفس المريض بطيء أو مش بيصحى، اطلب الإسعاف.",
    sources: [
      { label: "tramadol", sec: "c", quote: "Concurrent use of monoamine oxidase inhibitors (MAOIs) or use within the last 14 days" },
      { label: "tramadol", sec: "i", quote: "Do not use tramadol hydrochloride tablet in patients taking MAOIs or within 14 days of stopping such treatment. Examples: phenelzine, tranylcypromine, linezolid" },
      { label: "meperidine", sec: "i", quote: "Do not use Meperidine Hydrochloride Tablets or Oral Solution in patients taking MAOIs or within 14 days of stopping such treatment." },
      { label: "morphine", sec: "i", quote: "Do not use morphine sulfate extended-release tablets in patients taking MAOIs or within 14 days of stopping such treatment. Examples: phenelzine, tranylcypromine, linezolid" },
      { label: "codeine", sec: "i", quote: "Do not use codeine sulfate tablets in patients taking MAOIs or within 14 days of stopping such treatment." },
      { label: "tramadol", sec: "i", quote: "MAOI interactions with opioids may manifest as serotonin syndrome" },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 92. زيفوكس + فنتانيل، نالبوفين، أوكسي كودون
    rule: "LINEZOLID_OPIOIDS_HIGH",
    a: ["linezolid"],
    b: ["fentanyl", "nalbuphine", "oxycodone"],
    level: "high",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع المسكن ده ممكن يحصل زيادة خطيرة في السيروتونين، أو بطء في التنفس.",
    advice: "ما تجمعش بينهم غير لو الطبيب عارف بالاتنين وبيتابع. نفس الكلام لمدة 14 يوم بعد آخر جرعة زيفوكس. لو نفس المريض بطيء أو مش بيصحى، اطلب الإسعاف.",
    sources: [
      { label: "fentanyl", sec: "i", quote: "The use of Fentanyl Citrate Injection is not recommended for patients taking MAOIs or within 14 days of stopping such treatment. Examples: Phenelzine, tranylcypromine, linezolid" },
      { label: "nalbuphine", sec: "i", quote: "The use of Nalbuphine Hydrochloride Injection is not recommended for patients taking MAOIs or within 14 days of stopping such treatment." },
      { label: "oxycodone", sec: "i", quote: "The use of Oxycodone Hydrochloride Oral Solution is not recommended for patients taking MAOIs or within 14 days of stopping such treatment." },
    ],
    basis: "full",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 93أ. زيفوكس + إيميجران، زوميج
    // the labels forbid MAO-A inhibitors as a group; هادي agreed to «ممنوع» («تمام»)
    rule: "LINEZOLID_SUMATRIPTAN",
    a: ["linezolid"],
    b: ["sumatriptan", "zolmitriptan"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مستوى دوا الصداع ده ممكن يعلى في الدم، والسيروتونين ممكن يزيد زيادة خطيرة.",
    advice: "ما يتاخدوش مع بعض، ولا خلال أسبوعين بعد آخر جرعة زيفوكس. اسأل الطبيب عن علاج تاني للصداع. لو ظهرت سخونية أو رعشة أو عرق أو لخبطة، روح الطوارئ.",
    sources: [
      { label: "sumatriptan", sec: "c", quote: "Concurrent administration of a monoamine oxidase (MAO)-A inhibitor or recent (within 2 weeks) use of an MAO-A inhibitor" },
      { label: "zolmitriptan", sec: "i", quote: "the use of zolmitriptan in patients receiving MAO-A inhibitors is contraindicated" },
      { label: "zolmitriptan", sec: "c", quote: "Concurrent administration of a monoamine oxidase (MAO)-A inhibitor or recent use of a MAO-A inhibitor (that is within 2 weeks)" },
      { label: "sumatriptan", sec: "i", quote: "MAO-A inhibitors increase systemic exposure by 7-fold." },
      { label: "linezolid", sec: "i", quote: "Linezolid is a reversible, nonselective inhibitor of monoamine oxidase" },
      { label: "linezolid", sec: "i", quote: "Linezolid has the potential for interaction with adrenergic and serotonergic agents" },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 93ب. زيفوكس + ريلباكس وباقي التريبتان
    // no label here for rizatriptan and almotriptan: they rest on the group
    rule: "LINEZOLID_OTHER_TRIPTANS",
    a: ["linezolid"],
    b: ["rizatriptan", "naratriptan", "eletriptan", "almotriptan", "frovatriptan"],
    level: "high",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع دوا الصداع ده السيروتونين ممكن يزيد زيادة خطيرة.",
    advice: "ما تجمعش بينهم غير لو الطبيب عارف بالاتنين. لو ظهرت سخونية أو رعشة أو عرق أو لخبطة، روح الطوارئ.",
    sources: [
      { label: "eletriptan", sec: "i", quote: "Cases of serotonin syndrome have been reported during co-administration of triptans and SSRIs, SNRIs, TCAs and MAO inhibitors" },
      { label: "naratriptan", sec: "i", quote: "Cases of serotonin syndrome have been reported during co-administration of triptans and SSRIs, SNRIs, TCAs, and MAO inhibitors" },
      { label: "frovatriptan", sec: "i", quote: "Cases of serotonin syndrome have been reported during combined use of triptans and SSRIs, SNRIs, TCAs, and MAO inhibitors" },
      { label: "linezolid", sec: "i", quote: "Linezolid has the potential for interaction with adrenergic and serotonergic agents" },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
  {
    // 94. زيفوكس + سيكلوبنزابرين
    // the label forbids MAO inhibitors as a group; linezolid's own label says it is one
    rule: "LINEZOLID_CYCLOBENZAPRINE",
    a: ["linezolid"],
    b: ["cyclobenzaprine"],
    level: "no",
    what: "زيفوكس مضاد حيوي، وكمان بيوقف إنزيم MAO. مع باسط العضلات ده ممكن يحصل سخونية شديدة وتشنجات، وفيه وفيات متسجلة.",
    advice: "ما يتاخدوش مع بعض، ولا خلال 14 يوم بعد آخر جرعة زيفوكس. اسأل الطبيب عن بديل لباسط العضلات.",
    sources: [
      { label: "cyclobenzaprine", sec: "c", quote: "Concomitant use of monoamine oxidase (MAO) inhibitors or within 14 days after their discontinuation." },
      { label: "cyclobenzaprine", sec: "c", quote: "Hyperpyretic crisis seizures and deaths have occurred in patients receiving cyclobenzaprine (or structurally similar tricyclic antidepressants) concomitantly with MAO inhibitor drugs." },
      { label: "linezolid", sec: "i", quote: "Linezolid is a reversible, nonselective inhibitor of monoamine oxidase" },
    ],
    basis: "part",
    reviewed: true,
    reviewedBy: "نُشرت بموافقة د. هادي على الدرجات",
    reviewedAt: "2026-12-22",
  },
];

/** The DailyMed page of each label quoted above (the label file's `set`; the test compares them), so the link works
 *  before the label files are here. */
export const LABEL_SETS: Readonly<Record<string, string>> = {
  acetaminophen: "ba5a0286-3e0f-4bef-96e5-29d92f51f432",
  aliskiren: "3dd61fa5-1620-4ebf-bbdb-ede29b92fce2",
  allopurinol: "7f9ad8db-ae68-4a0c-b858-1e727bc98130",
  alprazolam: "3fbad967-00f7-483e-8943-ddab8d8c7404",
  amiodarone: "51a88e8e-da02-4b97-9e7e-442fbffd908d",
  amitriptyline: "623b7c69-e8b3-974c-e063-6394a90adb86",
  "amoxicillin+clavulanate": "af4c2ea8-73bd-429b-8392-fa20fec6fb3f",
  apixaban: "7be1f4c1-bb2f-4ded-ae9a-515d2a22f93e",
  atorvastatin: "b0bbab86-6789-4ffb-8f84-ee91b69fdb34",
  azathioprine: "59f3219f-898f-4d05-a430-c2b3f5255af1",
  azithromycin: "943b9246-7733-44b1-875c-91d2ade78ac4",
  bisoprolol: "6517d564-ea55-4084-a8ab-34fea548c24e",
  bupropion: "161637d2-bc9d-4a2b-ad1f-6cc39ffd69ce",
  buspirone: "e80d83a6-7c2a-478e-bdf1-c481824fc301",
  carbamazepine: "46eef194-760d-43ea-86c5-341927277c91",
  carvedilol: "454054f1-0730-41b3-844a-c7b65f1b47c5",
  cefixime: "a5128554-118a-4d8e-8425-c0000037c59d",
  celecoxib: "76f9bcb7-0e94-485f-816d-61d4e1ed24e0",
  chlorpheniramine: "c948e612-a491-4ad0-adb9-cf31ef76e4d8",
  ciprofloxacin: "acb03e72-ce94-58c5-e053-2a95a90a683a",
  citalopram: "31a18cdf-b0aa-18f5-e054-00144ff8d46c",
  clarithromycin: "ba216276-b0bd-420a-9e0d-090bdfcc2460",
  clomipramine: "eff91018-5a5e-4426-96ae-71ecd82273b7",
  clopidogrel: "edae8df1-caf9-ff72-1304-5ae8b355f8e7",
  codeine: "5819bdf7-300e-45b8-8f3a-447b53656293",
  colchicine: "4cdda5d9-e13b-4ed6-8787-8342314dfe89",
  cyclobenzaprine: "2998c9e6-2f60-ef35-e063-6394a90a7bc7",
  desvenlafaxine: "5e78c812-7fe6-4a4e-8465-0415df2e9851",
  diclofenac: "70156824-e5dd-42b1-9b4f-a49acb28d316",
  doxycycline: "61822dc2-682b-4706-e063-6294a90ab103",
  duloxetine: "ac903bda-76af-4aba-9c8a-ebf7066e05ee",
  eletriptan: "49686c51-bbd9-45f0-92b1-8ffa81612e35",
  erythromycin: "e54d66fa-93bb-4339-a75e-194a2e4488aa",
  escitalopram: "4a1d5ca0-4098-4588-a45e-cddc81fcd840",
  fentanyl: "58dcd3f7-e3d8-4929-a186-8f680a51ff11",
  fluconazole: "91adb548-9875-47e9-8054-578ed8c7572e",
  fluoxetine: "b8666383-462d-4a21-8f49-1d572da386d1",
  fluvoxamine: "47daea9e-545d-4a67-b2b2-d12c3c98734b",
  frovatriptan: "92c91060-c06e-4a8a-b586-a3fb25c33433",
  gabapentin: "f7c1fd34-d615-43a2-8989-898fe11f90df",
  ibuprofen: "446e50f4-c662-4ce3-b976-033f68692689",
  imipramine: "bcd3b62a-88d4-49eb-b0aa-71e28cf40919",
  itraconazole: "23126370-8d6a-4027-bd8f-860e2776ba3a",
  levofloxacin: "794d69ae-5e24-49c5-a9ba-096e9128e8ca",
  levothyroxine: "028c0d6e-fb4c-4121-a8fb-340a2ef96371",
  linezolid: "3e0d868d-f419-47e8-a3bc-41ececac468b",
  lisinopril: "4aa518e1-d989-1fde-e054-00144ff88e88",
  meperidine: "15bc51a8-1e24-4d33-9a2f-05a41c29acf0",
  meropenem: "b0075b72-c3cc-f844-e053-2a95a90a417f",
  methotrexate: "6f14ced9-c16b-905a-e053-2a91aa0a031e",
  metronidazole: "c239f6e3-6fde-47a9-801e-9d5be2b83de3",
  milnacipran: "e39b4890-99e4-4e48-9f45-978d5ac9f402",
  mirtazapine: "d1b59d87-8442-4c15-8bb9-e39b198d8677",
  morphine: "f915420d-981d-455b-b4cf-67c8e201a136",
  moxifloxacin: "815d71cf-02de-4190-9bd1-3fdc67ef0f06",
  nalbuphine: "a99fe500-f52b-483c-807c-178f1a78a02b",
  naratriptan: "63ea356f-0895-4540-b242-8e611eacd938",
  oxycodone: "0a6b0659-6816-4f44-81bd-9bac4da5380d",
  pantoprazole: "510b7e0d-795b-4eea-a116-d17040a3d361",
  paroxetine: "84417b25-3ee5-4ea8-97bc-8e3dbf5c1aa1",
  "potassium-chloride": "a9d68a40-75e3-4c5c-b5d7-1d6160527fa7",
  prednisolone: "9318c0a1-6871-45b2-86b1-953ac88a915f",
  propranolol: "9852f558-2b40-4640-813e-9b69ca0dcec1",
  ramipril: "3806abdc-6aec-4252-bd79-e2c115b849aa",
  rivaroxaban: "d0e105f6-28f3-45ee-83bd-7d458835242b",
  safinamide: "c4d65f28-983f-42b4-bb23-023ae0fe81b2",
  sertraline: "c9e89324-0834-4434-8168-b4f2fa1e0a08",
  sildenafil: "3bb9363e-b28d-4019-8aae-539233dca214",
  simvastatin: "871251c0-36a1-4a32-9eab-ff6c1e925ca9",
  spironolactone: "0347c155-4164-46bb-a554-2d5b96489b6f",
  "sulfamethoxazole+trimethoprim": "7f82e5e0-b627-a3f3-e053-2991aa0abaa5",
  sumatriptan: "1bf70380-8272-4c0d-8841-d39ef2772351",
  tadalafil: "ff61b237-be8e-461b-8114-78c52a8ad0ae",
  ticagrelor: "3225098b-3138-4aec-a866-de94c3006e8e",
  tramadol: "6b0b95b2-ae4c-42e8-9f2e-bcdaffda62e2",
  trazodone: "5bc5f266-6c0e-4b9a-b6e0-ea694928b948",
  trimipramine: "4f31df66-7dc2-1f04-e054-00144ff88e88",
  valproate: "1004e77e-b572-4d39-8ddd-5325612dad7b",
  valsartan: "506ab3dd-c5eb-4755-ad10-bc116f4443c7",
  venlafaxine: "1ce5786e-22e6-4afa-8052-6eababc6aa4e",
  verapamil: "60027309-1b7f-9c92-e063-6294a90a82d1",
  vilazodone: "061efdcc-40ea-4647-8cc8-01cd1ccca68b",
  vortioxetine: "bd0107e5-1cb9-4b40-a6af-fa65fcbe6b4e",
  warfarin: "ba65ae56-ca3b-4895-9938-1dde2c3d34bf",
  zolmitriptan: "e6628b7a-0b63-4e6f-a5e7-2fa195265235",
};

/** The sources to show for these medicines: those about one of them; when none is, all of the rule's. */
export function sourcesFor(g: GuideRule, ingredients: readonly string[]): readonly Source[] {
  const all = g.sources ?? [];
  const own = all.filter((s) => ingredients.includes(isLabelSource(s) ? s.label.replace(/-/g, " ") : s.about));
  return own.length ? own : all;
}
