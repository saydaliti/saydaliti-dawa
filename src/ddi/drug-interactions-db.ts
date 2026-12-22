// ============================================================================
// Clinical Drug-Drug Interaction (DDI), Duplicate Therapy & Contraindication DB
// Comprehensive offline pharmacological knowledge base for Egyptian & International Drugs
// ============================================================================

export type InteractionSeverity = "contraindicated" | "duplicate" | "major" | "moderate" | "minor";

export interface DrugClassDefinition {
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  mechanismTags: string[];
}

export interface DrugMappingItem {
  id?: string;
  tradeNames: string[];        // Egyptian & International brand names (Arabic + English)
  activeIngredients: string[]; // Normalized English generic names
  drugClasses: string[];       // Codes referencing DrugClassDefinition
  warningConditionTags?: string[]; // E.g., 'pregnancy', 'g6pd', 'asthma', 'ulcer', 'renal'
  maxDailyDoseMg?: number;     // If applicable (e.g. Paracetamol: 4000)
  /** Added in v1.35: not part of what older versions computed and saved with the products (see legacyClassesOf) */
  sinceV135?: boolean;
}

export interface ClinicalRule {
  id: string;
  classA: string;
  classB: string;
  severity: InteractionSeverity;
  mechanism: string;
  clinicalEffectEn: string;
  clinicalEffectAr: string;
  recommendationEn: string;
  recommendationAr: string;
  pharmacistActionAr: string;
  /** The rule is not raised for a drug that also has this class (aspirin among the NSAIDs) */
  unlessClass?: string;
}

export interface ConditionRule {
  conditionTag: string; // 'pregnancy', 'g6pd', 'asthma', 'peptic_ulcer', 'renal_failure'
  conditionNameAr: string;
  drugClassOrIngredient: string;
  severity: InteractionSeverity;
  warningAr: string;
  recommendationAr: string;
}

// ----------------------------------------------------------------------------
// 1. Pharmacological Drug Classes & Mechanism Tags
// ----------------------------------------------------------------------------
export const DRUG_CLASSES: Record<string, DrugClassDefinition> = {
  NITRATES: {
    code: "NITRATES",
    nameAr: "النترات الموسعة للشرايين التاجية",
    nameEn: "Nitrates (Vasodilators)",
    descriptionAr: "موسعات أوعية تاجية تزيد من أكسيد النيتريك و cGMP",
    mechanismTags: ["vasodilation", "hypotension"],
  },
  PDE5_INHIBITORS: {
    code: "PDE5_INHIBITORS",
    nameAr: "مثبطات فوسفودايستراز 5 (أدوية الانتصاب)",
    nameEn: "PDE5 Inhibitors",
    descriptionAr: "تثبيط PDE5 لزيادة cGMP، تسبب توسع وعائي شديد",
    mechanismTags: ["vasodilation", "hypotension"],
  },
  ORAL_ANTICOAGULANTS: {
    code: "ORAL_ANTICOAGULANTS",
    nameAr: "مضادات التخثر الفموية (سيولة الدم)",
    nameEn: "Oral Anticoagulants (DOACs & Warfarin)",
    descriptionAr: "مضادات تجلط الدم مثل الوارفارين والريفاكوسابان والأبيكسابان",
    mechanismTags: ["bleeding", "anticoagulation"],
  },
  ANTIPLATELETS: {
    code: "ANTIPLATELETS",
    nameAr: "مضادات تجمع الصفائح الدموية",
    nameEn: "Antiplatelet Agents",
    descriptionAr: "مثبطات تراكم الصفائح مثل الأسبرين والكلوبيدوجريل والتيكاجريلور",
    mechanismTags: ["bleeding", "antiplatelet"],
  },
  // v1.31 (Hady, 2026-12-18): sub-groups of the antiplatelets, so the bleeding rules can tell them apart
  P2Y12_INHIBITORS: {
    code: "P2Y12_INHIBITORS",
    nameAr: "مثبطات مستقبلات P2Y12",
    nameEn: "P2Y12 Inhibitors",
    descriptionAr: "مضادات صفائح مثل الكلوبيدوجريل (بلافيكس) والتيكاجريلور (بريليك)",
    mechanismTags: ["bleeding", "antiplatelet"],
  },
  ASPIRIN: {
    code: "ASPIRIN",
    nameAr: "الأسبرين",
    nameEn: "Aspirin (acetylsalicylic acid)",
    descriptionAr: "الأسبرين بجرعة حماية القلب أو جرعة المسكن",
    mechanismTags: ["bleeding", "antiplatelet"],
  },
  NSAIDS: {
    code: "NSAIDS",
    nameAr: "مضادات الالتهاب غير الستيرويدية (المسكنات)",
    nameEn: "Non-Steroidal Anti-Inflammatory Drugs",
    descriptionAr: "مسكنات ومضادات التهاب تثبط COX-1 و COX-2",
    mechanismTags: ["bleeding", "nephrotoxicity", "gastric_ulcer", "cox_inhibition"],
  },
  PPIS: {
    code: "PPIS",
    nameAr: "مثبطات مضخة البروتون (أدوية حموضة المعدة)",
    nameEn: "Proton Pump Inhibitors",
    descriptionAr: "تثبيط إفراز حمض الهيدروكلوريك المعدي وتثبيط إنزيمات CYP2C19",
    mechanismTags: ["acid_suppression", "cyp2c19_inhibition", "chelation"],
  },
  H2_BLOCKERS: {
    code: "H2_BLOCKERS",
    nameAr: "مضادات مستقبلات الهيستامين H2",
    nameEn: "H2 Receptor Blockers",
    descriptionAr: "تقليل إفراز الحمض المعدي مثل الفاموتيدين",
    mechanismTags: ["acid_suppression"],
  },
  BETA_BLOCKERS: {
    code: "BETA_BLOCKERS",
    nameAr: "حاصرات بيتا (Beta Blockers)",
    nameEn: "Beta-Adrenergic Blockers",
    descriptionAr: "تبطئ ضربات القلب وتقلل ضغط الدم وانقباض العضلة القلبية",
    mechanismTags: ["bradycardia", "bronchoconstriction", "hypotension"],
  },
  BETA_BLOCKERS_NON_SELECTIVE: {
    code: "BETA_BLOCKERS_NON_SELECTIVE",
    nameAr: "حاصرات بيتا غير الانتقائية",
    nameEn: "Non-selective Beta Blockers",
    descriptionAr: "تغلق مستقبالت بيتا 1 وبيتا 2 مما قد يثير نوبات الربو الشعبي",
    mechanismTags: ["bradycardia", "bronchoconstriction"],
  },
  ACE_INHIBITORS: {
    code: "ACE_INHIBITORS",
    nameAr: "مثبطات الإنزيم المحول للأنجيوتنسين (ACEI)",
    nameEn: "ACE Inhibitors",
    descriptionAr: "أدوية ضغط الدم مثل الكابتوبريل والراميبريل، ترفع البوتاسيوم",
    mechanismTags: ["hyperkalemia", "nephrotoxicity_raas", "teratogenic"],
  },
  ARBS: {
    code: "ARBS",
    nameAr: "حاصرات مستقبلات الأنجيوتنسين (ARBs)",
    nameEn: "Angiotensin Receptor Blockers",
    descriptionAr: "أدوية ضغط الدم مثل فالسارتان وكانديسارتان، ترفع البوتاسيوم",
    mechanismTags: ["hyperkalemia", "nephrotoxicity_raas", "teratogenic"],
  },
  CALCIUM_CHANNEL_BLOCKERS_NON_DHP: {
    code: "CALCIUM_CHANNEL_BLOCKERS_NON_DHP",
    nameAr: "حاصرات قنوات الكالسيوم غير الديهيدروبيريدينية",
    nameEn: "Non-DHP Calcium Channel Blockers (Verapamil, Diltiazem)",
    descriptionAr: "تثبط التوصيل الأذيني البطيني وانقباض القلب بقوة",
    mechanismTags: ["bradycardia", "heart_block", "cyp3a4_inhibition"],
  },
  CALCIUM_CHANNEL_BLOCKERS_DHP: {
    code: "CALCIUM_CHANNEL_BLOCKERS_DHP",
    nameAr: "حاصرات قنوات الكالسيوم الديهيدروبيريدينية (أملوديبين)",
    nameEn: "DHP Calcium Channel Blockers (Amlodipine, Nifedipine)",
    descriptionAr: "توسع الشرايين الطرفية لخفض ضغط الدم",
    mechanismTags: ["vasodilation", "hypotension"],
  },
  THIAZIDE_DIURETICS: {
    code: "THIAZIDE_DIURETICS",
    nameAr: "مدرات البول الثيازيدية",
    nameEn: "Thiazide Diuretics",
    descriptionAr: "تزيد إخراج الصوديوم والماء، تخفض حجم البلازما",
    mechanismTags: ["volume_depletion", "hypokalemia"],
  },
  LOOP_DIURETICS: {
    code: "LOOP_DIURETICS",
    nameAr: "مدرات البول العروية (مثل لازيكس)",
    nameEn: "Loop Diuretics (Furosemide)",
    descriptionAr: "إدرار قوي للبول وخفض حجم السوائل وضغط الدم",
    mechanismTags: ["volume_depletion", "hypokalemia", "ototoxicity"],
  },
  K_SPARING_DIURETICS: {
    code: "K_SPARING_DIURETICS",
    nameAr: "مدرات البول الموفرة للبوتاسيوم (سبيرونولاكتون)",
    nameEn: "Potassium-Sparing Diuretics (Spironolactone)",
    descriptionAr: "تمنع إفراز البوتاسيوم في البول وتسبب احتباسه",
    mechanismTags: ["hyperkalemia"],
  },
  POTASSIUM_SUPPLEMENTS: {
    code: "POTASSIUM_SUPPLEMENTS",
    nameAr: "مكملات البوتاسيوم",
    nameEn: "Potassium Supplements",
    descriptionAr: "أملاح البوتاسيوم الفموية أو الوريدية",
    mechanismTags: ["hyperkalemia"],
  },
  STATINS_CYP3A4: {
    code: "STATINS_CYP3A4",
    nameAr: "الستاتينات المتأيضة بإنزيم CYP3A4",
    nameEn: "CYP3A4-Metabolized Statins (Atorvastatin, Simvastatin)",
    descriptionAr: "أدوية الكوليسترول المعرضة لارتفاع خطير بالتثبيط الإنزيمي",
    mechanismTags: ["rhabdomyolysis", "hepatotoxicity", "cyp3a4_substrate"],
  },
  STATINS_OTHER: {
    code: "STATINS_OTHER",
    nameAr: "الستاتينات الأخرى (روزوفاستاتين، برافاستاتين)",
    nameEn: "Other Statins (Rosuvastatin, Pravastatin)",
    descriptionAr: "أقل تأثراً بتثبيط إنزيم CYP3A4",
    mechanismTags: ["rhabdomyolysis"],
  },
  STRONG_CYP3A4_INHIBITORS: {
    code: "STRONG_CYP3A4_INHIBITORS",
    nameAr: "مثبطات إنزيم كبدي قوي CYP3A4",
    nameEn: "Strong CYP3A4 Inhibitors",
    descriptionAr: "تمنع تكسير عشرات الأدوية كبدياً فترفع مستوياتها لدرجة السمية",
    mechanismTags: ["cyp3a4_inhibition"],
  },
  MACROLIDES: {
    code: "MACROLIDES",
    nameAr: "مضادات حيوية ماكروليدية (كلاريثرو، أزيثروميسين)",
    nameEn: "Macrolide Antibiotics",
    descriptionAr: "تطيل فترة QT وتثبط إنزيمات الكبد",
    mechanismTags: ["qt_prolongation", "cyp3a4_inhibition"],
  },
  FLUOROQUINOLONES: {
    code: "FLUOROQUINOLONES",
    nameAr: "مضادات حيوية كينولونية (سيبروفلوكساسين، ليفوفلوكساسين)",
    nameEn: "Fluoroquinolone Antibiotics",
    descriptionAr: "تطيل فترة QT، ترتبط بالمعادن، وتؤثر على الأوتار والغضاريف",
    mechanismTags: ["qt_prolongation", "chelation", "tendonitis", "chondrotoxicity"],
  },
  QT_PROLONGING: {
    code: "QT_PROLONGING",
    nameAr: "أدوية تطيل موجة QT القلبية",
    nameEn: "QT Prolonging Agents",
    descriptionAr: "تأخير استقطاب البطين مما يمهد لخلل نظم قلبي مميت",
    mechanismTags: ["qt_prolongation", "arrhythmia"],
  },
  SEROTONERGIC: {
    code: "SEROTONERGIC",
    nameAr: "أدوية سيروتونينية (مضادات اكتئاب وترامادول)",
    nameEn: "Serotonergic Agents",
    descriptionAr: "ترفع مستويات السيروتونين في الجهاز العصبي المركزي",
    mechanismTags: ["serotonin_syndrome"],
  },
  CNS_DEPRESSANTS: {
    code: "CNS_DEPRESSANTS",
    nameAr: "مهبطات الجهاز العصبي المركزي (مهدئات ومسكنات أفيونية)",
    nameEn: "Central Nervous System Depressants",
    descriptionAr: "تثبيط الجهاز العصبي والتنفس مثل البنزوديازيبين والترامادول",
    mechanismTags: ["sedation", "respiratory_depression"],
  },
  METHOTREXATE: {
    code: "METHOTREXATE",
    nameAr: "ميثوتريكسات (مثبط مناعة وأورام)",
    nameEn: "Methotrexate",
    descriptionAr: "دواء عالي الخطورة حساس لأي تغير في الإخراج الكلوي",
    mechanismTags: ["bone_marrow_suppression", "hepatotoxicity", "teratogenic"],
  },
  COLCHICINE: {
    code: "COLCHICINE",
    nameAr: "كولشيسين (علاج النقرس)",
    nameEn: "Colchicine",
    descriptionAr: "هامش أمان ضيق جداً وسمية عالية مع مثبطات CYP3A4 و P-gp",
    mechanismTags: ["colchicine_toxicity", "myopathy"],
  },
  DIGOXIN: {
    code: "DIGOXIN",
    nameAr: "ديجوكسين (مقوي عضلة القلب)",
    nameEn: "Digoxin",
    descriptionAr: "هامش أمان ضيق وتسمم قلبي خطير عند تغير الإخراج الكلوي",
    mechanismTags: ["digoxin_toxicity", "arrhythmia"],
  },
  ANTIDIABETIC_SULFONYLUREAS: {
    code: "ANTIDIABETIC_SULFONYLUREAS",
    nameAr: "أدوية السكر سلفونيل يوريا (أماريل، دياميكرون)",
    nameEn: "Sulfonylureas",
    descriptionAr: "تحفز إفراز الإنسولين، معرضة لإحداث هبوط سكر حاد بالتداخل",
    mechanismTags: ["hypoglycemia"],
  },
  ANTIDIABETIC_BIGUANIDES: {
    code: "ANTIDIABETIC_BIGUANIDES",
    nameAr: "ميتفورمين (جلوكوفاج، سيدوفاج)",
    nameEn: "Metformin (Biguanides)",
    descriptionAr: "منظم سكر يحذر معه الجفاف والقصور الكلوي",
    mechanismTags: ["lactic_acidosis"],
  },
  POLYVALENT_CATIONS: {
    code: "POLYVALENT_CATIONS",
    nameAr: "أملاح المعادن متعددة التكافؤ (كالسيوم، حديد، ماغنسيوم، زنك)",
    nameEn: "Polyvalent Cations (Antacids & Minerals)",
    descriptionAr: "ترتبط مع المضادات الحيوية والهرمونات وتمنع امتصاصها",
    mechanismTags: ["chelation"],
  },
  THYROID_HORMONES: {
    code: "THYROID_HORMONES",
    nameAr: "هرمونات الغدة الدرقية (ليفوثيروكسين)",
    nameEn: "Thyroid Hormones (Levothyroxine)",
    descriptionAr: "علاج قصور الغدة الدرقية، شديد التأثر بالامتصاص المعوي",
    mechanismTags: ["chelation", "absorption_loss"],
  },
  CORTICOSTEROIDS: {
    code: "CORTICOSTEROIDS",
    nameAr: "الكورتيكوستيرويدات الجهازية (الكورتيزون)",
    nameEn: "Systemic Corticosteroids",
    descriptionAr: "مضادات التهاب ومثبطات مناعة تسبب تهيج بطانة المعدة",
    mechanismTags: ["gastric_ulcer", "hyperglycemia", "immunosuppression"],
  },
  XANTHINES: {
    code: "XANTHINES",
    nameAr: "مشتقات الزانثين (ثيوفيللين، أمينوفيللين)",
    nameEn: "Xanthines (Theophylline)",
    descriptionAr: "موسعات للشعب الهوائية ذات نافذة علاجية ضيقة وسمية سريعة",
    mechanismTags: ["xanthine_toxicity", "arrhythmia", "cyp1a2_substrate"],
  },
  URIC_ACID_LOWERING: {
    code: "URIC_ACID_LOWERING",
    nameAr: "أدوية خفض حمض اليوريك (ألوبيورينول، فيبوكسوستات)",
    nameEn: "Uric Acid Lowering (Allopurinol, Febuxostat)",
    descriptionAr: "تثبيط إنزيم الزانثين أوكسيديز",
    mechanismTags: ["xanthine_oxidase_inhibition"],
  },
  AZOLE_ANTIFUNGALS: {
    code: "AZOLE_ANTIFUNGALS",
    nameAr: "مضادات الفطريات الآزولية (فلوكونازول، إيتراكونازول)",
    nameEn: "Azole Antifungals",
    descriptionAr: "تثبيط قوي لأنزيمات السيتوكروم CYP3A4 و CYP2C9",
    mechanismTags: ["cyp3a4_inhibition", "cyp2c9_inhibition", "qt_prolongation"],
  },
  METRONIDAZOLE: {
    code: "METRONIDAZOLE",
    nameAr: "مترونيدازول وتينيدازول (فلاجيل، أمريزول)",
    nameEn: "Metronidazole & Nitroimidazoles",
    descriptionAr: "مضاد طفيليات وبكتيريا لا هوائية، يثبط أيض الوارفارين",
    mechanismTags: ["cyp2c9_inhibition", "disulfiram_reaction"],
  },
  ANTICONVULSANTS_ENZYME_INDUCERS: {
    code: "ANTICONVULSANTS_ENZYME_INDUCERS",
    nameAr: "مضادات الصرع المحفزة للإنزيمات (كارمامازيبين، فينيتوين)",
    nameEn: "Enzyme-Inducing Anticonvulsants (Carbamazepine, Phenytoin)",
    descriptionAr: "تحفز إنزيمات الكبد وتسرع هدم عشرات الأدوية",
    mechanismTags: ["cyp_induction"],
  },
  ANTICONVULSANTS_VALPROATE: {
    code: "ANTICONVULSANTS_VALPROATE",
    nameAr: "حمض الفالبرويك وفالبروات الصوديوم (ديباكين)",
    nameEn: "Valproate Derivatives",
    descriptionAr: "مضاد للصرع واضطراب المزاج، حساس للتثبيط بمركبات الكاربابينيم",
    mechanismTags: ["teratogenic", "hepatotoxicity"],
  },
  CARBAPENEMS: {
    code: "CARBAPENEMS",
    nameAr: "مضادات حيوية كاربابينيم (ميروبينيم، إيميبينيم)",
    nameEn: "Carbapenem Antibiotics",
    descriptionAr: "تخفض مستويات الفالبروات بالدم فوراً بنسبة 80%",
    mechanismTags: ["valproate_depletion"],
  },
  PARACETAMOL: {
    code: "PARACETAMOL",
    nameAr: "الباراسيتامول (أسيتامينوفين)",
    nameEn: "Paracetamol (Acetaminophen)",
    descriptionAr: "مسكن وخافض للحرارة آمن إذا لم تتجاوز الجرعة 4 جم/يومياً",
    mechanismTags: ["hepatotoxicity_overdose"],
  },
  DECONGESTANTS_SYMPATHOMIMETIC: {
    code: "DECONGESTANTS_SYMPATHOMIMETIC",
    nameAr: "مضادات الاحتقان المحاكية للودي (سودوإيفيدرين، فينيليفرين)",
    nameEn: "Oral Sympathomimetic Decongestants",
    descriptionAr: "تضيق الأوعية وترفع ضغط الدم وتسرع نبضات القلب",
    mechanismTags: ["hypertension", "vasoconstriction"],
  },
  AZATHIOPRINE: {
    code: "AZATHIOPRINE",
    nameAr: "مثبطات المناعة الثيوبيورين (آزاثيوبرين، ميركابتوبيورين)",
    nameEn: "Thiopurine Immunosuppressants (Azathioprine, Mercaptopurine)",
    descriptionAr: "تُكسَّر بواسطة إنزيم Xanthine Oxidase؛ تثبيطه يرفع مستواها لدرجة سامة لنخاع العظم",
    mechanismTags: ["myelosuppression", "xanthine_oxidase_substrate"],
  },
  PENICILLIN_ANTIBIOTIC: {
    code: "PENICILLIN_ANTIBIOTIC",
    nameAr: "مضادات حيوية بنسلين (أموكسيسيلين، أموكسيسيلين/كلافولانيك)",
    nameEn: "Penicillin Antibiotics",
    descriptionAr: "مضادات حيوية بيتا لاكتام؛ تكرارها في نفس الوصفة ازدواجية علاجية",
    mechanismTags: ["beta_lactam"],
  },
};

// ----------------------------------------------------------------------------
// 2. Comprehensive Drug & Trade Name Mapping (Egyptian & International Brands)
// ----------------------------------------------------------------------------
export const DRUG_DICTIONARY: DrugMappingItem[] = [
  // Multi-ingredient Cold & Flu
  {
    tradeNames: ["congestal", "كونجستال", "congestal tablets", "congestal syrup"],
    activeIngredients: ["paracetamol", "chlorpheniramine", "pseudoephedrine"],
    drugClasses: ["PARACETAMOL", "CNS_DEPRESSANTS", "DECONGESTANTS_SYMPATHOMIMETIC"],
    warningConditionTags: ["hypertension", "glaucoma"],
    maxDailyDoseMg: 4000,
  },
  {
    tradeNames: ["comtrex", "كومتركس"],
    activeIngredients: ["paracetamol", "chlorpheniramine", "pseudoephedrine", "brompheniramine"],
    drugClasses: ["PARACETAMOL", "CNS_DEPRESSANTS", "DECONGESTANTS_SYMPATHOMIMETIC"],
    warningConditionTags: ["hypertension"],
  },
  {
    tradeNames: ["123", "one two three", "وان تو ثري", "1 2 3"],
    activeIngredients: ["paracetamol", "chlorpheniramine", "pseudoephedrine"],
    drugClasses: ["PARACETAMOL", "CNS_DEPRESSANTS", "DECONGESTANTS_SYMPATHOMIMETIC"],
    warningConditionTags: ["hypertension"],
  },
  {
    tradeNames: ["flurest", "فلورست"],
    activeIngredients: ["paracetamol", "clemastine", "pseudoephedrine", "caffeine"],
    drugClasses: ["PARACETAMOL", "CNS_DEPRESSANTS", "DECONGESTANTS_SYMPATHOMIMETIC"],
  },
  {
    tradeNames: ["power caps", "باور كابس"],
    activeIngredients: ["ibuprofen", "pseudoephedrine"],
    drugClasses: ["NSAIDS", "DECONGESTANTS_SYMPATHOMIMETIC"],
    warningConditionTags: ["peptic_ulcer", "hypertension", "renal_failure", "pregnancy"],
  },
  {
    tradeNames: ["cetal sinus", "سيتال سينوس"],
    activeIngredients: ["paracetamol", "pseudoephedrine"],
    drugClasses: ["PARACETAMOL", "DECONGESTANTS_SYMPATHOMIMETIC"],
  },
  {
    tradeNames: ["panadol cold & flu", "بانادول كولد اند فلو", "panadol cold", "panadol cold and flu day"],
    activeIngredients: ["paracetamol", "phenylephrine", "caffeine"],
    drugClasses: ["PARACETAMOL", "DECONGESTANTS_SYMPATHOMIMETIC"],
  },
  {
    tradeNames: ["panadol cold and flu night", "بانادول الأخضر", "panadol cold & flu night", "panadol night"],
    activeIngredients: ["paracetamol", "chlorpheniramine", "pseudoephedrine"],
    drugClasses: ["PARACETAMOL", "CNS_DEPRESSANTS", "DECONGESTANTS_SYMPATHOMIMETIC"],
  },
  {
    tradeNames: ["panadol extra", "بانادول اكسترا", "panadol red"],
    activeIngredients: ["paracetamol", "caffeine"],
    drugClasses: ["PARACETAMOL"],
  },
  {
    tradeNames: ["panadol advance", "بانادول الأزرق", "panadol", "بانادول"],
    activeIngredients: ["paracetamol"],
    drugClasses: ["PARACETAMOL"],
    maxDailyDoseMg: 4000,
  },
  {
    tradeNames: ["cetal", "سيتال", "cetal cold and flu"],
    activeIngredients: ["paracetamol"],
    drugClasses: ["PARACETAMOL"],
  },
  {
    tradeNames: ["abimol", "ابيمول"],
    activeIngredients: ["paracetamol"],
    drugClasses: ["PARACETAMOL"],
  },
  {
    tradeNames: ["novaldol", "نوفالدول", "novaldol 1000"],
    activeIngredients: ["paracetamol"],
    drugClasses: ["PARACETAMOL"],
  },
  {
    tradeNames: ["paramol", "بارامول"],
    activeIngredients: ["paracetamol"],
    drugClasses: ["PARACETAMOL"],
  },
  {
    tradeNames: ["megafen", "ميجافين"],
    activeIngredients: ["ibuprofen", "paracetamol"],
    drugClasses: ["NSAIDS", "PARACETAMOL"],
    warningConditionTags: ["peptic_ulcer", "renal_failure", "pregnancy"],
  },
  {
    tradeNames: ["spasmofen", "سباسموفرين", "سباسموفين"],
    activeIngredients: ["ketoprofen", "hyoscine"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "renal_failure"],
  },

  // Cardiovascular - Nitrates & PDE5
  {
    tradeNames: ["dinitra", "دينيترا", "dinitra 5", "dinitra 10", "dinitra 20"],
    activeIngredients: ["isosorbide dinitrate"],
    drugClasses: ["NITRATES"],
  },
  {
    tradeNames: ["monomack", "مونومك", "monomack 20", "monomack 40", "monomack retard"],
    activeIngredients: ["isosorbide mononitrate"],
    drugClasses: ["NITRATES"],
  },
  {
    tradeNames: ["nitromack", "نيتروماك", "effox", "ايفوكس", "imdur", "إمدور"],
    activeIngredients: ["isosorbide mononitrate"],
    drugClasses: ["NITRATES"],
  },
  {
    tradeNames: ["nitroglycerin", "نيتروجليسرين", "nitroderm", "نيتروديرم", "angised"],
    activeIngredients: ["nitroglycerin"],
    drugClasses: ["NITRATES"],
  },
  {
    tradeNames: ["viagra", "فياجرا", "erec", "اريك", "firecta", "فيريكتا", "silagra", "vega"],
    activeIngredients: ["sildenafil"],
    drugClasses: ["PDE5_INHIBITORS"],
  },
  {
    tradeNames: ["cialis", "سياليس", "snafi", "سنافي", "tadalafil", "تادالافيل", "startcop"],
    activeIngredients: ["tadalafil"],
    drugClasses: ["PDE5_INHIBITORS"],
  },
  {
    tradeNames: ["levitra", "ليفترا", "vardenafil", "وردنافيل"],
    activeIngredients: ["vardenafil"],
    drugClasses: ["PDE5_INHIBITORS"],
  },

  // Anticoagulants & Antiplatelets
  {
    tradeNames: ["marevan", "ماريفان", "coumadin", "كومادين", "warfarin", "وارفارين"],
    activeIngredients: ["warfarin"],
    drugClasses: ["ORAL_ANTICOAGULANTS"],
    warningConditionTags: ["pregnancy", "peptic_ulcer", "bleeding"],
  },
  {
    tradeNames: ["xarelto", "كسارلتو", "rivaroxaban", "ريفاروكسابان"],
    activeIngredients: ["rivaroxaban"],
    drugClasses: ["ORAL_ANTICOAGULANTS"],
    warningConditionTags: ["pregnancy", "peptic_ulcer", "bleeding"],
  },
  {
    tradeNames: ["eliquis", "إليكويس", "apixaban", "أبيكسابان"],
    activeIngredients: ["apixaban"],
    drugClasses: ["ORAL_ANTICOAGULANTS"],
    warningConditionTags: ["pregnancy", "peptic_ulcer", "bleeding"],
  },
  {
    tradeNames: ["pradaxa", "براداكسا", "dabigatran", "دابيجاتران"],
    activeIngredients: ["dabigatran"],
    drugClasses: ["ORAL_ANTICOAGULANTS"],
    warningConditionTags: ["pregnancy", "peptic_ulcer", "bleeding"],
  },
  {
    tradeNames: ["plavix", "بلافيكس", "clopidogrel", "كلوبيدوجريل", "myogrel", "كلوبكس"],
    activeIngredients: ["clopidogrel"],
    drugClasses: ["ANTIPLATELETS", "P2Y12_INHIBITORS"],
    warningConditionTags: ["peptic_ulcer", "bleeding"],
  },
  {
    tradeNames: ["brilique", "بريليك", "ticagrelor", "تيكاجريلور"],
    activeIngredients: ["ticagrelor"],
    drugClasses: ["ANTIPLATELETS", "P2Y12_INHIBITORS"],
    warningConditionTags: ["peptic_ulcer", "bleeding"],
  },
  {
    tradeNames: ["aspocid", "اسبوسيد", "jusprin", "جوسبرين", "ezacard", "ايزاكارد", "aspirin protect", "اسبرين بروتكت"],
    activeIngredients: ["aspirin"],
    drugClasses: ["ANTIPLATELETS", "NSAIDS", "ASPIRIN"],
    warningConditionTags: ["peptic_ulcer", "asthma", "g6pd", "pregnancy"],
  },

  // NSAIDs
  {
    tradeNames: ["cataflam", "كاتافلام", "catafly", "كاتافلاي"],
    activeIngredients: ["diclofenac potassium"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy", "hypertension"],
  },
  {
    tradeNames: ["voltaren", "فولتارين", "olphen", "اولفين", "declophen", "ديكلوفين"],
    activeIngredients: ["diclofenac sodium"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy", "hypertension"],
  },
  {
    tradeNames: ["brufen", "بروفين", "advil", "ادفيل", "motrin"],
    activeIngredients: ["ibuprofen"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy", "hypertension"],
  },
  {
    tradeNames: ["ketofan", "كيتوفان", "bi-profenid", "باي بروفينيد", "profenid", "بروفينيد"],
    activeIngredients: ["ketoprofen"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy", "hypertension"],
  },
  {
    tradeNames: ["ketolac", "كيتولاك", "toradol"],
    activeIngredients: ["ketorolac"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy"],
  },
  {
    tradeNames: ["celebrex", "سيليبريكس", "celecox", "سيليكوكس"],
    activeIngredients: ["celecoxib"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "renal_failure", "hypertension"],
  },
  {
    tradeNames: ["mobic", "موبيك", "melocam", "ميلوكام"],
    activeIngredients: ["meloxicam"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy"],
  },
  {
    tradeNames: ["feldene", "فيلدين"],
    activeIngredients: ["piroxicam"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "asthma", "renal_failure", "pregnancy"],
  },
  {
    tradeNames: ["ponstan", "بونستان"],
    activeIngredients: ["mefenamic acid"],
    drugClasses: ["NSAIDS"],
    warningConditionTags: ["peptic_ulcer", "renal_failure", "pregnancy"],
  },

  // Antihypertensives - Beta Blockers
  {
    tradeNames: ["concor", "كونكور", "bisocard", "بيسوكارد", "lodoz", "لودوز"],
    activeIngredients: ["bisoprolol"],
    drugClasses: ["BETA_BLOCKERS"],
    warningConditionTags: ["bradycardia", "asthma"],
  },
  {
    tradeNames: ["inderal", "اندرال", "propranolol", "بروبرانولول"],
    activeIngredients: ["propranolol"],
    drugClasses: ["BETA_BLOCKERS", "BETA_BLOCKERS_NON_SELECTIVE"],
    warningConditionTags: ["asthma", "bradycardia"],
  },
  {
    tradeNames: ["dilatrend", "ديلاتزند", "carvid", "كارفيد", "carvedilol"],
    activeIngredients: ["carvedilol"],
    drugClasses: ["BETA_BLOCKERS", "BETA_BLOCKERS_NON_SELECTIVE"],
    warningConditionTags: ["asthma", "bradycardia"],
  },
  {
    tradeNames: ["betaloc", "بيتالوك", "seloken", "metoprolol"],
    activeIngredients: ["metoprolol"],
    drugClasses: ["BETA_BLOCKERS"],
    warningConditionTags: ["bradycardia"],
  },
  {
    tradeNames: ["nevilob", "نيفيلوب", "nebilet", "نيبيليت", "nebivolol"],
    activeIngredients: ["nebivolol"],
    drugClasses: ["BETA_BLOCKERS"],
  },
  {
    tradeNames: ["tenormin", "تينورمين", "atenolol", "اتينولول"],
    activeIngredients: ["atenolol"],
    drugClasses: ["BETA_BLOCKERS"],
  },

  // ACE Inhibitors & ARBs
  {
    tradeNames: ["capoten", "كابوتن", "captopril", "كابتوبريل"],
    activeIngredients: ["captopril"],
    drugClasses: ["ACE_INHIBITORS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["tritace", "تريتاس", "ramipril", "راميبريل"],
    activeIngredients: ["ramipril"],
    drugClasses: ["ACE_INHIBITORS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["ezapril", "ايزبريل", "enalapril", "انالابريل", "renitec"],
    activeIngredients: ["enalapril"],
    drugClasses: ["ACE_INHIBITORS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["zestril", "زيستريل", "lisinopril", "ليزينوبريل"],
    activeIngredients: ["lisinopril"],
    drugClasses: ["ACE_INHIBITORS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["coversyl", "كوفرسيل", "perindopril", "بيريندوبريل"],
    activeIngredients: ["perindopril"],
    drugClasses: ["ACE_INHIBITORS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["tareg", "تارج", "diovan", "ديوفان", "valsartan", "فالسارتان"],
    activeIngredients: ["valsartan"],
    drugClasses: ["ARBS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["co-diovan", "كوديوفان", "tareg plus", "تارج بلس"],
    activeIngredients: ["valsartan", "hydrochlorothiazide"],
    drugClasses: ["ARBS", "THIAZIDE_DIURETICS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["exforge", "اكسفورج"],
    activeIngredients: ["amlodipine", "valsartan"],
    drugClasses: ["CALCIUM_CHANNEL_BLOCKERS_DHP", "ARBS"],
    warningConditionTags: ["pregnancy"],
  },
  {
    tradeNames: ["cozaar", "كوزار", "losartan", "لوسارتان"],
    activeIngredients: ["losartan"],
    drugClasses: ["ARBS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["hyzaar", "هاايزار"],
    activeIngredients: ["losartan", "hydrochlorothiazide"],
    drugClasses: ["ARBS", "THIAZIDE_DIURETICS"],
    warningConditionTags: ["pregnancy"],
  },
  {
    tradeNames: ["atacand", "اتاكاند", "candesartan", "كانديسارتان"],
    activeIngredients: ["candesartan"],
    drugClasses: ["ARBS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },
  {
    tradeNames: ["micardis", "ميكارديس", "telmisartan", "تلميسارتان"],
    activeIngredients: ["telmisartan"],
    drugClasses: ["ARBS"],
    warningConditionTags: ["pregnancy", "hyperkalemia"],
  },

  // Calcium Channel Blockers Non-DHP & DHP
  {
    tradeNames: ["isoptin", "ايزوبتين", "verapamil", "فيراباميل"],
    activeIngredients: ["verapamil"],
    drugClasses: ["CALCIUM_CHANNEL_BLOCKERS_NON_DHP", "STRONG_CYP3A4_INHIBITORS"],
    warningConditionTags: ["bradycardia", "heart_failure"],
  },
  {
    tradeNames: ["dilzem", "ديلزيم", "altiazem", "التياريم", "diltiazem", "ديلتيازيم"],
    activeIngredients: ["diltiazem"],
    drugClasses: ["CALCIUM_CHANNEL_BLOCKERS_NON_DHP"],
    warningConditionTags: ["bradycardia", "heart_failure"],
  },
  {
    tradeNames: ["norvasc", "نورفاسك", "amlodipine", "املوديبين", "amlo"],
    activeIngredients: ["amlodipine"],
    drugClasses: ["CALCIUM_CHANNEL_BLOCKERS_DHP"],
  },
  {
    tradeNames: ["adalat", "ادالات", "epilat", "ابيبلات", "nifedipine"],
    activeIngredients: ["nifedipine"],
    drugClasses: ["CALCIUM_CHANNEL_BLOCKERS_DHP"],
  },
  {
    tradeNames: ["plendil", "بلينديل", "felodipine"],
    activeIngredients: ["felodipine"],
    drugClasses: ["CALCIUM_CHANNEL_BLOCKERS_DHP"],
  },

  // Diuretics
  {
    tradeNames: ["lasix", "لازيكس", "furosemide", "فوروسيميد"],
    activeIngredients: ["furosemide"],
    drugClasses: ["LOOP_DIURETICS"],
    warningConditionTags: ["dehydration", "gout"],
  },
  {
    tradeNames: ["aldactone", "الداكتون", "spironolactone", "سبيرونولاكتون"],
    activeIngredients: ["spironolactone"],
    drugClasses: ["K_SPARING_DIURETICS"],
    warningConditionTags: ["hyperkalemia", "renal_failure"],
  },
  {
    tradeNames: ["natrilix", "ناتريليكس", "indapamide", "انداباميد"],
    activeIngredients: ["indapamide"],
    drugClasses: ["THIAZIDE_DIURETICS"],
  },
  {
    tradeNames: ["slow-k", "سلو كي", "potassium chloride", "بوتاسيوم"],
    activeIngredients: ["potassium chloride"],
    drugClasses: ["POTASSIUM_SUPPLEMENTS"],
    warningConditionTags: ["hyperkalemia", "renal_failure"],
  },

  // Statins
  {
    tradeNames: ["lipitor", "ليبيتور", "ator", "اتور", "storvas", "ستورفاس", "atorvastatin"],
    activeIngredients: ["atorvastatin"],
    drugClasses: ["STATINS_CYP3A4"],
    warningConditionTags: ["pregnancy", "liver_disease"],
  },
  {
    tradeNames: ["zocor", "زوكور", "simvastatin", "سيمفاستاتين"],
    activeIngredients: ["simvastatin"],
    drugClasses: ["STATINS_CYP3A4"],
    warningConditionTags: ["pregnancy", "liver_disease"],
  },
  {
    tradeNames: ["crestor", "كريستور", "rosuvastatin", "روزوفاستاتين", "rovista"],
    activeIngredients: ["rosuvastatin"],
    drugClasses: ["STATINS_OTHER"],
    warningConditionTags: ["pregnancy"],
  },

  // Antibiotics & Antifungals
  {
    tradeNames: ["klacid", "كلاسيد", "clarithromycin", "كلاريثرومايسين"],
    activeIngredients: ["clarithromycin"],
    drugClasses: ["MACROLIDES", "STRONG_CYP3A4_INHIBITORS", "QT_PROLONGING"],
    warningConditionTags: ["arrhythmia", "liver_disease"],
  },
  {
    tradeNames: ["zithromax", "زيثروماكس", "azitro", "ازيترو", "azithromycin", "ازيثرومايسين", "zithrokan"],
    activeIngredients: ["azithromycin"],
    drugClasses: ["MACROLIDES", "QT_PROLONGING"],
    warningConditionTags: ["arrhythmia"],
  },
  {
    tradeNames: ["ciprofar", "سيبروفار", "cipro", "سيبرو", "serviflox", "ciprofloxacin", "سيبروفلوكساسين"],
    activeIngredients: ["ciprofloxacin"],
    drugClasses: ["FLUOROQUINOLONES", "QT_PROLONGING"],
    warningConditionTags: ["pregnancy", "pediatric", "arrhythmia"],
  },
  {
    tradeNames: ["tavanic", "تافانيك", "levofloxacin", "ليفوفلوكساسين"],
    activeIngredients: ["levofloxacin"],
    drugClasses: ["FLUOROQUINOLONES", "QT_PROLONGING"],
    warningConditionTags: ["pregnancy", "pediatric", "arrhythmia"],
  },
  {
    tradeNames: ["avalox", "افالوكس", "moxifloxacin", "موكسيفلوكساسين"],
    activeIngredients: ["moxifloxacin"],
    drugClasses: ["FLUOROQUINOLONES", "QT_PROLONGING"],
    warningConditionTags: ["pregnancy", "arrhythmia"],
  },
  {
    tradeNames: ["augmentin", "اوجمنتين", "curam", "كيورام", "hibiotic", "هاي بيوتك", "megamox", "amoxicillin/clavulanate"],
    activeIngredients: ["amoxicillin", "clavulanic acid"],
    drugClasses: ["PENICILLIN_ANTIBIOTIC"],
    warningConditionTags: ["penicillin_allergy"],
  },
  {
    tradeNames: ["diflucan", "ديفلوكان", "flucoral", "فلوكورال", "fluconazole", "فلوكونازول"],
    activeIngredients: ["fluconazole"],
    drugClasses: ["AZOLE_ANTIFUNGALS", "QT_PROLONGING"],
    warningConditionTags: ["pregnancy", "arrhythmia"],
  },
  {
    tradeNames: ["sporanox", "سبورانكس", "itraconazole", "ايتراكونازول"],
    activeIngredients: ["itraconazole"],
    drugClasses: ["AZOLE_ANTIFUNGALS", "STRONG_CYP3A4_INHIBITORS", "QT_PROLONGING"],
    warningConditionTags: ["pregnancy", "heart_failure"],
  },
  {
    tradeNames: ["flagyl", "فلاجيل", "amrizole", "امريزول", "metronidazole", "مترونيدازول"],
    activeIngredients: ["metronidazole"],
    drugClasses: ["METRONIDAZOLE"],
    warningConditionTags: ["pregnancy_first_trimester"],
  },
  {
    tradeNames: ["meronem", "ميرونيم", "meropenem", "ميروبينيم"],
    activeIngredients: ["meropenem"],
    drugClasses: ["CARBAPENEMS"],
  },
  {
    tradeNames: ["tienam", "تينام", "imipenem"],
    activeIngredients: ["imipenem"],
    drugClasses: ["CARBAPENEMS"],
  },

  // Gastrointestinal & PPIs
  {
    tradeNames: ["controloc", "كنترولوك", "zurcal", "زوركال", "pantoloc", "pantoprazole", "بانتوبرازول"],
    activeIngredients: ["pantoprazole"],
    drugClasses: ["PPIS"],
  },
  {
    tradeNames: ["losec", "لوسك", "omepak", "اوميباك", "omeprazole", "اوميبرازول", "pepzol"],
    activeIngredients: ["omeprazole"],
    drugClasses: ["PPIS"],
  },
  {
    tradeNames: ["nexium", "نيكسيوم", "esomeprazole", "ايزوميبرازول", "ezogast"],
    activeIngredients: ["esomeprazole"],
    drugClasses: ["PPIS"],
  },
  {
    tradeNames: ["antodine", "انتودين", "famotidine", "فاموتيدين", "famotin"],
    activeIngredients: ["famotidine"],
    drugClasses: ["H2_BLOCKERS"],
  },
  {
    tradeNames: ["motilium", "موتيليوم", "gastromotil", "جاستروموتيل", "domperidone", "دومبيريدون"],
    activeIngredients: ["domperidone"],
    drugClasses: ["QT_PROLONGING"],
    warningConditionTags: ["arrhythmia"],
  },
  {
    tradeNames: ["zofran", "زوفران", "ondansetron", "اوندانسيترون", "danset"],
    activeIngredients: ["ondansetron"],
    drugClasses: ["QT_PROLONGING"],
  },

  // Neuropsychiatric & Pain
  {
    tradeNames: ["cipralex", "سيبرالكس", "escitalopram", "اسيتالوبرام", "estikan"],
    activeIngredients: ["escitalopram"],
    drugClasses: ["SEROTONERGIC", "QT_PROLONGING"],
  },
  {
    tradeNames: ["prozac", "بروزاك", "fluoxetine", "فلوكسيتين"],
    activeIngredients: ["fluoxetine"],
    drugClasses: ["SEROTONERGIC"],
  },
  {
    tradeNames: ["lustral", "لوسترال", "moodapex", "مودابكس", "sertraline", "سيرترالين"],
    activeIngredients: ["sertraline"],
    drugClasses: ["SEROTONERGIC"],
  },
  {
    tradeNames: ["anafranil", "انافرانيل", "clomipramine", "كلوميبرامين"],
    activeIngredients: ["clomipramine"],
    drugClasses: ["SEROTONERGIC", "QT_PROLONGING"],
  },
  {
    tradeNames: ["tryptizol", "تريبتيزول", "amitriptyline", "اميتريبتيلين"],
    activeIngredients: ["amitriptyline"],
    drugClasses: ["SEROTONERGIC", "QT_PROLONGING", "CNS_DEPRESSANTS"],
  },
  {
    tradeNames: ["tramal", "ترامال", "amadol", "امادول", "tramadol", "ترامادول"],
    activeIngredients: ["tramadol"],
    drugClasses: ["SEROTONERGIC", "CNS_DEPRESSANTS"],
    warningConditionTags: ["substance_abuse", "respiratory_depression"],
  },
  {
    tradeNames: ["lyrica", "ليريكا", "pregabalin", "بريجابالين"],
    activeIngredients: ["pregabalin"],
    drugClasses: ["CNS_DEPRESSANTS"],
  },
  {
    tradeNames: ["neurontin", "نيورونتين", "gabapentin", "جابابنتين"],
    activeIngredients: ["gabapentin"],
    drugClasses: ["CNS_DEPRESSANTS"],
  },
  {
    tradeNames: ["tegretol", "تجريتول", "carbamazepine", "كاربامازيبين"],
    activeIngredients: ["carbamazepine"],
    drugClasses: ["ANTICONVULSANTS_ENZYME_INDUCERS"],
    warningConditionTags: ["pregnancy"],
  },
  {
    tradeNames: ["depakine", "ديباكين", "valproate", "فالبروات", "convulex"],
    activeIngredients: ["sodium valproate", "valproic acid"],
    drugClasses: ["ANTICONVULSANTS_VALPROATE"],
    warningConditionTags: ["pregnancy", "liver_disease"],
  },
  {
    tradeNames: ["cordarone", "كوردارون", "amiodarone", "اميودارون"],
    activeIngredients: ["amiodarone"],
    drugClasses: ["QT_PROLONGING", "STRONG_CYP3A4_INHIBITORS"],
    warningConditionTags: ["thyroid_disease", "arrhythmia"],
  },
  {
    tradeNames: ["lanoxin", "لانوكسين", "digoxin", "ديجوكسين"],
    activeIngredients: ["digoxin"],
    drugClasses: ["DIGOXIN"],
    warningConditionTags: ["hypokalemia", "renal_failure"],
  },

  // Diabetes & Endocrine
  {
    tradeNames: ["amaryl", "اماريل", "glimepiride", "جليمبيريد"],
    activeIngredients: ["glimepiride"],
    drugClasses: ["ANTIDIABETIC_SULFONYLUREAS"],
    warningConditionTags: ["hypoglycemia", "g6pd"],
  },
  {
    tradeNames: ["diamicron", "دياميكرون", "gliclazide", "جليكلازيد"],
    activeIngredients: ["gliclazide"],
    drugClasses: ["ANTIDIABETIC_SULFONYLUREAS"],
    warningConditionTags: ["hypoglycemia"],
  },
  {
    tradeNames: ["glucophage", "جلوكوفاج", "cidophage", "سيدوفاج", "metformin", "ميتفورمين"],
    activeIngredients: ["metformin"],
    drugClasses: ["ANTIDIABETIC_BIGUANIDES"],
    warningConditionTags: ["renal_failure", "dehydration"],
  },
  {
    tradeNames: ["janumet", "جانوميت"],
    activeIngredients: ["sitagliptin", "metformin"],
    drugClasses: ["ANTIDIABETIC_BIGUANIDES"],
    warningConditionTags: ["renal_failure"],
  },
  {
    tradeNames: ["galvus met", "جالفوس مت"],
    activeIngredients: ["vildagliptin", "metformin"],
    drugClasses: ["ANTIDIABETIC_BIGUANIDES"],
    warningConditionTags: ["renal_failure"],
  },
  {
    tradeNames: ["eltroxin", "التروكسين", "euthyrox", "يوثيروكس", "levothyroxine", "ليفوثيروكسين"],
    activeIngredients: ["levothyroxine"],
    drugClasses: ["THYROID_HORMONES"],
  },

  // High Risk Narrow Window
  {
    tradeNames: ["methotrexate", "ميثوتريكسات", "metoject"],
    activeIngredients: ["methotrexate"],
    drugClasses: ["METHOTREXATE"],
    warningConditionTags: ["pregnancy", "renal_failure", "peptic_ulcer"],
  },
  {
    tradeNames: ["colmediten", "كولميديتين", "colchicine", "كولشيسين"],
    activeIngredients: ["colchicine"],
    drugClasses: ["COLCHICINE"],
    warningConditionTags: ["renal_failure", "liver_disease"],
  },
  {
    tradeNames: ["zyloric", "زيلوريك", "no-uric", "نو يوريك", "allopurinol", "الوبيورينول"],
    activeIngredients: ["allopurinol"],
    drugClasses: ["URIC_ACID_LOWERING"],
  },
  {
    tradeNames: ["imuran", "ايموران", "إيموران", "azathioprine", "ازاثيوبرين", "آزاثيوبرين", "azamun"],
    activeIngredients: ["azathioprine"],
    drugClasses: ["AZATHIOPRINE"],
  },
  {
    tradeNames: ["puri-nethol", "purinethol", "mercaptopurine", "ميركابتوبيورين", "بيورينيثول"],
    activeIngredients: ["mercaptopurine"],
    drugClasses: ["AZATHIOPRINE"],
  },

  // Corticosteroids
  {
    tradeNames: ["solupred", "سوليوبريد", "xilone", "زايلون", "prednisolone", "بريدنيزولون"],
    activeIngredients: ["prednisolone"],
    drugClasses: ["CORTICOSTEROIDS"],
    warningConditionTags: ["peptic_ulcer", "diabetes", "infection"],
  },
  {
    tradeNames: ["decadron", "ديكادرون", "dexamethasone", "ديكساميثازون", "fortecortin"],
    activeIngredients: ["dexamethasone"],
    drugClasses: ["CORTICOSTEROIDS"],
    warningConditionTags: ["peptic_ulcer", "diabetes"],
  },

  // Polyvalent Cations & Antacids
  {
    tradeNames: ["maalox", "مالوكس", "epicogel", "ايبيكوجيل", "gaviscon", "جافيسكون"],
    activeIngredients: ["aluminum hydroxide", "magnesium hydroxide"],
    drugClasses: ["POLYVALENT_CATIONS"],
  },
  {
    tradeNames: ["feroglobin", "فيروجلوبين", "ferozep", "فيروزيب", "ferro-sanol", "iron"],
    activeIngredients: ["iron"],
    drugClasses: ["POLYVALENT_CATIONS"],
  },
  {
    tradeNames: ["osteocare", "اوستيوكير", "cal-trate", "calcium"],
    activeIngredients: ["calcium", "magnesium", "zinc", "vitamin d"],
    drugClasses: ["POLYVALENT_CATIONS"],
  },
];


/**
 * Medicines with no group in the rules (their classes stay empty: they join no other rule), known by brand so that the
 * pair rules below find them when the product has no recorded ingredient.
 */
DRUG_DICTIONARY.push(
  { sinceV135: true, tradeNames: ["arcoxia", "اركوكسيا", "etoricoxib", "ايتوريكوكسيب"], activeIngredients: ["etoricoxib"], drugClasses: [] },
  { sinceV135: true, tradeNames: ["novalgin", "نوفالجين", "dipyrone", "metamizole", "ديبيرون", "ميتاميزول"], activeIngredients: ["dipyrone"], drugClasses: [] },
  { sinceV135: true, tradeNames: ["buscopan compositum", "بسكوبان كومبوزيتم", "بوسكوبان كومبوزيتم"], activeIngredients: ["dipyrone", "hyoscine"], drugClasses: [] },
  { sinceV135: true, tradeNames: ["zyrtec", "زيرتك", "زيرتيك", "cetirizine", "سيتريزين"], activeIngredients: ["cetirizine"], drugClasses: [] },
  { sinceV135: true, tradeNames: ["januvia", "جانوفيا"], activeIngredients: ["sitagliptin"], drugClasses: [] },
  { sinceV135: true, tradeNames: ["galvus", "جالفوس", "جالفس"], activeIngredients: ["vildagliptin"], drugClasses: [] },
  { sinceV135: true, tradeNames: ["aliskiren", "اليسكيرين"], activeIngredients: ["aliskiren"], drugClasses: [] }
);

// ----------------------------------------------------------------------------
// 2b. Ingredients that the dictionary only lists inside combinations → the classes they carry on their own
// ----------------------------------------------------------------------------
// The groups are the combination entries' own groups, given to the ingredient they come from (nothing new is
// classified here). An ingredient that has a single-ingredient entry above takes its classes from that entry.
// tests/ddi-matching.test.ts checks that every combination's classes = the classes of its ingredients.
export const COMBINATION_INGREDIENT_CLASSES: Record<string, string[]> = {
  chlorpheniramine: ["CNS_DEPRESSANTS"],
  brompheniramine: ["CNS_DEPRESSANTS"],
  clemastine: ["CNS_DEPRESSANTS"],
  pseudoephedrine: ["DECONGESTANTS_SYMPATHOMIMETIC"],
  phenylephrine: ["DECONGESTANTS_SYMPATHOMIMETIC"],
  caffeine: [],
  hyoscine: [],
  hydrochlorothiazide: ["THIAZIDE_DIURETICS"],
  amoxicillin: ["PENICILLIN_ANTIBIOTIC"],
  "clavulanic acid": [],
  "sodium valproate": ["ANTICONVULSANTS_VALPROATE"],
  sitagliptin: [],
  vildagliptin: [],
  "aluminum hydroxide": ["POLYVALENT_CATIONS"],
  "magnesium hydroxide": ["POLYVALENT_CATIONS"],
  calcium: ["POLYVALENT_CATIONS"],
  magnesium: ["POLYVALENT_CATIONS"],
  zinc: ["POLYVALENT_CATIONS"],
  "vitamin d": [],
};

/**
 * Medicines of a known group that the dictionary has no entry for, which up to 1.34 got the RIGHT group only by luck
 * (olmesartan + hydrochlorothiazide counted as an ARB because Co-Diovan holds hydrochlorothiazide too). Listed here so
 * that fixing the matching does not drop a real lock. The severities stay those of the existing class rules.
 */
export const KNOWN_GROUP_INGREDIENTS: Record<string, string[]> = {
  olmesartan: ["ARBS"],
  irbesartan: ["ARBS"],
  eprosartan: ["ARBS"],
  benazepril: ["ACE_INHIBITORS"],
  fosinopril: ["ACE_INHIBITORS"],
  moexipril: ["ACE_INHIBITORS"],
  cilazapril: ["ACE_INHIBITORS"],
  amiloride: ["K_SPARING_DIURETICS"],
  diphenhydramine: ["CNS_DEPRESSANTS"],
  doxylamine: ["CNS_DEPRESSANTS"],
  triprolidine: ["CNS_DEPRESSANTS"],
  carbinoxamine: ["CNS_DEPRESSANTS"],
  chlorphenoxamine: ["CNS_DEPRESSANTS"],
  phenobarbital: ["CNS_DEPRESSANTS"],
  pholcodine: ["CNS_DEPRESSANTS"],
  codeine: ["CNS_DEPRESSANTS"],
  carisoprodol: ["CNS_DEPRESSANTS"],
  orphenadrine: ["CNS_DEPRESSANTS"],
  dimenhydrinate: ["CNS_DEPRESSANTS"],
};

// ----------------------------------------------------------------------------
// 3. Clinical Rules Matrix (Class-to-Class and Mechanism Interactions)
// ----------------------------------------------------------------------------
export const CLINICAL_RULES: ClinicalRule[] = [
  // 1. Nitrates x PDE5 (Fatal Hypotension)
  {
    id: "NITRATES_PDE5",
    classA: "NITRATES",
    classB: "PDE5_INHIBITORS",
    severity: "contraindicated",
    mechanism: "تآزر حاد في مسار NO-cGMP يؤدي لتوسع وعائي عام هائل وغير قابل للانعكاس السريع",
    clinicalEffectEn: "Life-threatening profound hypotension, cardiovascular collapse, myocardial infarction",
    clinicalEffectAr: "هبوط حاد وقاتل في ضغط الدم، صدمة وعائية، وسكتة قلبية محتملة",
    recommendationEn: "Strictly contraindicated. Do NOT dispense together. Requires 24-48h separation and cardiologist review.",
    recommendationAr: "ممنوع الصرف نهائياً! لا يجوز صرفهما معاً إطلاقاً لوجود خطر الوفاة. استشر طبيب القلب فوراً.",
    pharmacistActionAr: "أوقف الصرف فوراً! نبّه المريض لخطورة الجمع، واقترح استشارة الطبيب لوصف بديل آمن.",
  },

  // 2. Anticoagulants x NSAIDs (Fatal GI Bleeding)
  {
    id: "ANTICOAG_NSAIDS",
    classA: "ORAL_ANTICOAGULANTS",
    classB: "NSAIDS",
    severity: "contraindicated",
    mechanism: "تآزر بين تمييع الدم التام وتثبيط تراكم الصفائح الدموية مع إحداث تقرح وتآكل ببطانة المعدة",
    clinicalEffectEn: "Major gastrointestinal bleeding, fatal hemorrhagic stroke",
    clinicalEffectAr: "نزيف داخلي هضمي أو مخي حاد مهدد للحياة",
    recommendationEn: "Avoid combination. Use Paracetamol for pain or consult prescriber.",
    recommendationAr: "ممنوع الصرف معاً! استبدل المسكن بالباراسيتامول الآمن كبديل أولي للألم البسيط إلى المتوسط.",
    pharmacistActionAr: "استبدل مسكن NSAID بـ Paracetamol 1g بعد التأكد من عدم وجود موانع أخرى، وراجع الطبيب للآلام الشديدة.",
  },

  // 3. Anticoagulants x Azoles / Macrolides / Metronidazole (CYP Inhibition Bleeding)
  {
    id: "ANTICOAG_CYP_INHIBITORS",
    classA: "ORAL_ANTICOAGULANTS",
    classB: "AZOLE_ANTIFUNGALS",
    severity: "contraindicated",
    mechanism: "تثبيط شديد لإنزيمات CYP3A4 و CYP2C9 المسؤولة عن أيض وتكسير مانع التجلط",
    clinicalEffectEn: "Profound elevation of anticoagulant serum levels and INR, catastrophic bleeding risk",
    clinicalEffectAr: "ارتفاع هائل في تركيز مانع التجلط بالدم والـ INR وخطر نزيف حاد كارثي",
    recommendationEn: "Avoid concomitant use. If essential, close INR monitoring and dose reduction required.",
    recommendationAr: "ممنوع الصرف! تداخل شديد الخطورة يضاعف مفعول السيولة لأضعاف غير متوقعة.",
    pharmacistActionAr: "اتصل بالطبيب المعالج لتغيير مضاد الفطريات إلى علاج موضعي أو بديل غير آزولي.",
  },
  {
    id: "ANTICOAG_METRONIDAZOLE",
    classA: "ORAL_ANTICOAGULANTS",
    classB: "METRONIDAZOLE",
    severity: "contraindicated",
    mechanism: "تثبيط تنافسي قوي لأيض الوارفارين عبر CYP2C9",
    clinicalEffectEn: "Dramatic prolongation of PT/INR and massive hemorrhage",
    clinicalEffectAr: "ارتفاع حاد ومفاجئ في سيولة الدم وخطر نزيف حاد",
    recommendationEn: "Avoid combination or drastically reduce anticoagulant dose under close supervision.",
    recommendationAr: "خطر نزيف حاد! يمنع الجمع بدون تعديل دقيق لجرعة مانع التخثر تحت إشراف طبي.",
    pharmacistActionAr: "استشر الطبيب لتقليل جرعة مانع التجلط إلى النصف أو استبدال المترونيدازول.",
  },

  // 4. Statins (CYP3A4) x Strong CYP3A4 Inhibitors (Rhabdomyolysis)
  {
    id: "STATIN_CYP3A4_INHIBITOR",
    classA: "STATINS_CYP3A4",
    classB: "STRONG_CYP3A4_INHIBITORS",
    severity: "contraindicated",
    mechanism: "تثبيط تكسير الاستاتين الكبدي مما يرفع تركيزه بالدم حتى 10 أضعاف",
    clinicalEffectEn: "Severe rhabdomyolysis, myoglobinuria, acute renal failure, death",
    clinicalEffectAr: "انحلال العضلات المخططة الحاد، تلون البول، وفشل كلوي حاد مميت",
    recommendationEn: "Hold statin therapy during the antibiotic/antifungal course, or switch to Rosuvastatin.",
    recommendationAr: "ممنوع الجمع! يجب إيقاف الاستاتين مؤقتاً طوال فترة تناول المضاد الحيوي، أو استبدال المضاد.",
    pharmacistActionAr: "انصح المريض بوقف قرص الاستاتين حتى الانتهاء من كورس العلاج بـ 48 ساعة واستئنافه بعدها.",
  },

  // 5. QT Prolongation Synergy (Torsades de Pointes)
  {
    id: "QT_SYNERGY",
    classA: "QT_PROLONGING",
    classB: "QT_PROLONGING",
    severity: "contraindicated",
    mechanism: "تأثير تآزري مضاعف يؤخر عودة استقطاب خلايا عضلة القلب (إطالة موجة QT)",
    clinicalEffectEn: "Fatal ventricular arrhythmias, Torsades de Pointes, sudden cardiac arrest",
    clinicalEffectAr: "اضطراب كهربي بطيني مميت (Torsades de Pointes) وتوقف مفاجئ لنبض القلب",
    recommendationEn: "Avoid combining multiple QT-prolonging drugs. Select safer alternatives.",
    recommendationAr: "ممنوع الصرف معاً! الجمع بين دوائين يطيلان موجة QT خطر جداً على كهربية القلب.",
    pharmacistActionAr: "استبدل أحد الدوائين ببديل لا يطيل QT (مثلاً استبدل الماكروليد بـ Amox/Clav، أو الموتيليوم بـ Mebeverine).",
  },

  // 6. Serotonergic Drugs Synergy (Serotonin Syndrome)
  {
    id: "SEROTONIN_SYNERGY",
    classA: "SEROTONERGIC",
    classB: "SEROTONERGIC",
    severity: "contraindicated",
    mechanism: "تراكم مفرط للسيروتونين في المشابك العصبية المركزية والمحيطية",
    clinicalEffectEn: "Life-threatening Serotonin Syndrome: hyperthermia, clonus, autonomic instability, delirium",
    clinicalEffectAr: "متلازمة السيروتونين السامة: ارتفاع خطير بالحرارة، تشنجات عضلية، ارتباك، هبوط أو ارتفاع حاد بالضغط",
    recommendationEn: "Strictly avoid concurrent use of serotonergic drugs (e.g. Tramadol with SSRIs/TCAs).",
    recommendationAr: "ممنوع الصرف معاً! الجمع بين الترامادول ومضادات الاكتئاب يشكل خطراً عصبياً داهماً.",
    pharmacistActionAr: "أوقف صرف الترامادول فوراً مع مضادات الاكتئاب وراجع الطبيب المعالج لوصف مسكن بديل.",
  },

  // 7. Methotrexate x NSAIDs (Fatal MTX Toxicity)
  {
    id: "MTX_NSAIDS",
    classA: "METHOTREXATE",
    classB: "NSAIDS",
    severity: "contraindicated",
    mechanism: "تقليل الرشح الكلوي والإفراز الأنبوبي للميثوتريكسات وإزاحته عن ارتباطه بالبروتينات",
    clinicalEffectEn: "Severe bone marrow suppression, pancytopenia, acute kidney injury, fatal toxicity",
    clinicalEffectAr: "تسمم ميثوتريكسات قاتل، فشل تام بنخاع العظم وانعدام كرات الدم وفشل كلوي",
    recommendationEn: "Avoid NSAIDs in patients on Methotrexate. Use Paracetamol instead.",
    recommendationAr: "ممنوع الجمع! استخدام المسكنات غير الستيرويدية مع ميثوتريكسات يسبب تسمماً نخاعياً مميتاً.",
    pharmacistActionAr: "استبدل الـ NSAID بباراسيتامول ووجّه المريض بعدم تناول مسكنات مضادة للالتهاب.",
  },

  // 8. Colchicine x Strong CYP3A4 Inhibitors
  {
    id: "COLCHICINE_CYP3A4",
    classA: "COLCHICINE",
    classB: "STRONG_CYP3A4_INHIBITORS",
    severity: "contraindicated",
    mechanism: "تثبيط أيض الكولشيسين وإخراجه الكلوي والكبدي",
    clinicalEffectEn: "Fatal colchicine poisoning, neuromuscular toxicity, multiorgan failure",
    clinicalEffectAr: "تسمم كولشيسين مميت، شلل عضلي، وفشل متعدد في أجهزة الجسم",
    recommendationEn: "Contraindicated, particularly in renal or hepatic impairment. Dose reduction or alternative required.",
    recommendationAr: "ممنوع الصرف معاً! سمية الكولشيسين خطيرة ومميتة عند تثبيط إنزيم CYP3A4.",
    pharmacistActionAr: "استبدل المضاد الحيوي ببديل غير مثبط للإنزيم أو أوقف الكولشيسين أثناء العلاج.",
  },

  // 9. Carbapenems x Valproate (Loss of Seizure Control)
  {
    id: "CARBAPENEM_VALPROATE",
    classA: "CARBAPENEMS",
    classB: "ANTICONVULSANTS_VALPROATE",
    severity: "contraindicated",
    mechanism: "تحلل سريع للفالبروات ومنع امتصاصه مما يخفض مستواه بنسبة تفوق 80% خلال ساعات",
    clinicalEffectEn: "Rapid loss of seizure control, refractory status epilepticus",
    clinicalEffectAr: "انهيار مفاجئ في مستوى الفالبروات بالدم وحدوث نوبات صرع مستمرة مهددة للحياة",
    recommendationEn: "Do not combine. Use alternative antibiotic (non-carbapenem) or alternative anticonvulsant.",
    recommendationAr: "ممنوع الجمع! الكاربابينيم يدمر تركيز الفالبروات ويسبب نوبات صرع عنيفة لا تستجيب للعلاج.",
    pharmacistActionAr: "اتصل بالطبيب المعالج فوراً لتغيير الكاربابينيم إلى مضاد حيوي من عائلة أخرى.",
  },

  // 10. Allopurinol x Azathioprine (Fatal Bone Marrow Suppression)
  {
    id: "ALLOPURINOL_AZATHIOPRINE",
    classA: "URIC_ACID_LOWERING",
    classB: "AZATHIOPRINE",
    severity: "contraindicated",
    mechanism: "تثبيط إنزيم Xanthine Oxidase المسؤول عن تعطيل وتكسير الآزاثيوبرين",
    clinicalEffectEn: "Fatal bone marrow aplasia and life-threatening leukopenia",
    clinicalEffectAr: "تثبيط مميت لنخاع العظم وانعدام كرات الدم البيضاء وتعفن دم محتمل",
    recommendationEn: "Reduce Azathioprine dose to 25% or avoid combination.",
    recommendationAr: "ممنوع الجمع إلا بتخفيض جرعة الآزاثيوبرين إلى الربع ومتابعة أسبوعية لصورة الدم.",
    pharmacistActionAr: "تنبيه الطبيب لتخفيض جرعة الآزاثيوبرين فوراً إلى 25-33% من الجرعة المعتادة.",
  },

  // ---------------- Major Interactions ----------------

  // 11. Hyperkalemia: ACEI / ARB + K-Sparing Diuretic or Potassium
  {
    id: "ACEI_ARB_K_SPARING",
    classA: "ACE_INHIBITORS",
    classB: "K_SPARING_DIURETICS",
    severity: "major",
    mechanism: "تثبيط مزدوج لإفراز البوتاسيوم في القنوات الكلوية الجامعة",
    clinicalEffectEn: "Severe hyperkalemia, cardiac conduction abnormalities, ventricular standstill",
    clinicalEffectAr: "ارتفاع خطير في بوتاسيوم الدم (Hyperkalemia) وتوقف مفاجئ في عضلة القلب",
    recommendationEn: "Monitor serum potassium closely, use lowest effective doses.",
    recommendationAr: "تداخل هام! يتطلب فحص مستوى البوتاسيوم بانتظام ووظائف الكلى.",
    pharmacistActionAr: "تنبيه المريض لأعراض ارتفاع البوتاسيوم (خفقان، تنميل الأطراف) ومراجعة الطبيب لقياس البوتاسيوم.",
  },
  {
    id: "ARB_K_SPARING",
    classA: "ARBS",
    classB: "K_SPARING_DIURETICS",
    severity: "major",
    mechanism: "تثبيط مزدوج لإفراز البوتاسيوم في القنوات الكلوية الجامعة",
    clinicalEffectEn: "Severe hyperkalemia, cardiac arrest",
    clinicalEffectAr: "ارتفاع خطير في بوتاسيوم الدم وتوقف نبض القلب",
    recommendationEn: "Monitor serum potassium regularly.",
    recommendationAr: "تداخل هام! احتباس البوتاسيوم قد يسبب اضطراباً خطيراً في نبضات القلب.",
    pharmacistActionAr: "تنبيه المريض لفحص البوتاسيوم والكرياتينين بالدم بصفة دورية.",
  },

  // 12. Beta Blocker + Non-DHP CCB (Verapamil / Diltiazem)
  {
    id: "BB_NON_DHP_CCB",
    classA: "BETA_BLOCKERS",
    classB: "CALCIUM_CHANNEL_BLOCKERS_NON_DHP",
    severity: "major",
    mechanism: "تثبيط تآزري سلبي شديد على سرعة وقوة انقباض القلب والتوصيل الأذيني البطيني",
    clinicalEffectEn: "Profound bradycardia, complete heart block, cardiogenic shock, heart failure exacerbation",
    clinicalEffectAr: "هبوط حاد في نبض القلب (أقل من 40 نبضة)، إحصار قلبي تام، وتدهور فشل عضلة القلب",
    recommendationEn: "Avoid combination unless under specialized cardiology telemetry monitoring.",
    recommendationAr: "تداخل خطير! الجمع بينهما يثبط كهربية القلب وقدرة الضخ بشدة.",
    pharmacistActionAr: "راجع طبيب القلب لاستبدال الفيراباميل بموسع شرياني مثل Amlodipine الأكثر أماناً مع حاصرات بيتا.",
  },

  // 13. Clopidogrel + PPIs (Loss of Antiplatelet Efficacy)
  {
    id: "CLOPIDOGREL_PPIS",
    classA: "ANTIPLATELETS",
    classB: "PPIS",
    severity: "major",
    mechanism: "تثبيط إنزيم CYP2C19 الكبدي اللازم لتحويل الكلوبيدوجريل إلى المستقلب النشط الفعال",
    clinicalEffectEn: "Reduced antiplatelet efficacy, increased risk of recurrent stent thrombosis and MI",
    clinicalEffectAr: "فقدان فاعلية الكلوبيدوجريل وارتفاع خطر حدوث جلطة قلبية أو انسداد الدعامة التاجية",
    recommendationEn: "Switch Omeprazole/Esomeprazole to Pantoprazole (least CYP2C19 inhibition) or Famotidine.",
    recommendationAr: "تداخل سريري هام! استبدل أوميبرازول بـ بانتوبرازول (Pantoprazole) أو فاموتيدين لحماية القلب.",
    pharmacistActionAr: "استبدل دواء الحموضة بـ Controloc (Pantoprazole) 40mg الآمن مع بلافيكس.",
  },

  // 13b. v1.31 (Hady, 2026-12-18): Oral anticoagulant + P2Y12 inhibitor (warfarin / DOAC + clopidogrel / ticagrelor)
  {
    id: "ANTICOAG_P2Y12",
    classA: "ORAL_ANTICOAGULANTS",
    classB: "P2Y12_INHIBITORS",
    severity: "major",
    mechanism: "تأثير مضاد للتخثر من طريقين مختلفين (تثبيط عوامل التجلط + تثبيط الصفائح الدموية) في نفس الوقت",
    clinicalEffectEn: "Markedly increased risk of major and gastrointestinal bleeding, including intracranial haemorrhage",
    clinicalEffectAr: "زيادة كبيرة في خطر النزيف الخطير، ومنه نزيف المعدة والنزيف داخل المخ",
    recommendationEn: "Dispense only if both are prescribed by the treating cardiologist (e.g. after a stent with atrial fibrillation), for the shortest duration, with gastric protection.",
    recommendationAr: "اصرف بس لو الاتنين موصوفين من طبيب القلب المعالج (زي بعد دعامة مع رجفان أذيني)، ولأقصر مدة، ومعاهم حماية للمعدة.",
    pharmacistActionAr: "اتأكد إن الاتنين في نفس الروشتة، ونبّه المريض لعلامات النزيف (براز أسود، كدمات، نزيف لثة)، واقترح Pantoprazole.",
  },

  // 13c. v1.31: Aspirin + P2Y12 inhibitor = dual antiplatelet therapy (common after a stent) — alert, does not block
  {
    id: "ASPIRIN_P2Y12_DAPT",
    classA: "ASPIRIN",
    classB: "P2Y12_INHIBITORS",
    severity: "moderate",
    mechanism: "علاج مزدوج مضاد للصفائح (DAPT): تثبيط الصفائح من طريقين",
    clinicalEffectEn: "Increased bleeding risk; standard therapy after acute coronary syndrome or a coronary stent",
    clinicalEffectAr: "زيادة خطر النزيف، وده علاج معتاد بعد الجلطة القلبية أو تركيب دعامة",
    recommendationEn: "Confirm both are prescribed and the planned duration; prefer Pantoprazole for gastric protection.",
    recommendationAr: "اتأكد إنه موصوف ومدته معروفة، ويفضّل معاه Pantoprazole لحماية المعدة.",
    pharmacistActionAr: "راجع الروشتة، ونبّه المريض لعلامات النزيف، ومايوقفش أي دوا منهم من نفسه.",
  },

  // 14. Digoxin + Macrolides / Verapamil / Amiodarone
  {
    id: "DIGOXIN_CYP_PGP",
    classA: "DIGOXIN",
    classB: "MACROLIDES",
    severity: "major",
    mechanism: "القضاء على بكتيريا الأمعاء الهاضمة للديجوكسين وتثبيط P-glycoprotein الكلوي",
    clinicalEffectEn: "Doubling of serum digoxin levels, lethal digitalis toxicity (arrhythmias, heart block)",
    clinicalEffectAr: "تسمم ديجوكسين خطير: غثيان، هلوسة بصرية صفراء، عدم انتظام قاتل بضربات القلب",
    recommendationEn: "Reduce digoxin dose by 50% and monitor serum digoxin levels closely.",
    recommendationAr: "تداخل هام جداً! يرفع تركيز الديجوكسين إلى مستويات سامة.",
    pharmacistActionAr: "تنبيه المريض لتقليل جرعة الديجوكسين وفحص مستواه بالدم وتخطيط القلب ECG.",
  },

  // 15. Corticosteroids + NSAIDs
  {
    id: "STEROIDS_NSAIDS",
    classA: "CORTICOSTEROIDS",
    classB: "NSAIDS",
    severity: "major",
    mechanism: "تثبيط مضاعف لتخليق البروستاجلاندين والطبقة المخاطية الواقية لجدار المعدة",
    clinicalEffectEn: "Synergistic 4-15 fold increase in severe peptic ulceration and GI perforation/hemorrhage",
    clinicalEffectAr: "مضاعفة خطر القرحة الهضمية الحادة ونزيف وانثقاب المعدة بما يصل إلى 15 ضعفاً",
    recommendationEn: "Avoid combination if possible, or co-prescribe a gastroprotective PPI.",
    recommendationAr: "تداخل خطير على المعدة! يجب إضافة دواء حماية للمعدة (PPI) وتجنب الاستخدام الطويل.",
    pharmacistActionAr: "اصرف واقي معدة قوي (مثل Pantoprazole 40mg قبل الإفطار) مع تنبيه المريض لأعراض آلام المعدة.",
  },

  // 16. CNS Depressants Synergy (Opioids + Sedatives)
  {
    id: "CNS_DEPRESSANTS_SYNERGY",
    classA: "CNS_DEPRESSANTS",
    classB: "CNS_DEPRESSANTS",
    severity: "major",
    mechanism: "تثبيط تراكمي للمراكز العصبية الحيوية والتنفسية في جذع المخ",
    clinicalEffectEn: "Profound sedation, severe respiratory depression, coma, fatal overdose (FDA Black Box)",
    clinicalEffectAr: "نعاس مفرط، تثبيط خطير لمركز التنفس (Respiratory Depression)، غيبوبة، والوفاة",
    recommendationEn: "Avoid concomitant prescribing of opioids and benzodiazepines/sedatives (FDA Black Box Warning).",
    recommendationAr: "تحذير الصندوق الأسود (FDA Black Box)! الجمع بين المهدئات والمسكنات الأفيونية يثبط التنفس.",
    pharmacistActionAr: "حذّر المريض من قيادة السيارات أو تشغيل الآلات، وتأكد من وصف الطبيب الصريح لهما معاً بحذر شديد.",
  },

  // ---------------- Moderate Interactions ----------------

  // 17. Chelation: Fluoroquinolones / Tetracyclines + Polyvalent Cations
  {
    id: "CHELATION_QUINOLONES_CATIONS",
    classA: "FLUOROQUINOLONES",
    classB: "POLYVALENT_CATIONS",
    severity: "moderate",
    mechanism: "تكوين معقدات كيميائية مخلبية غير قابلة للذوبان تمنع امتصاص المضاد الحيوي بنسبة 90%",
    clinicalEffectEn: "Dramatic decrease in antibiotic bioavailability resulting in treatment failure",
    clinicalEffectAr: "فشل امتصاص المضاد الحيوي بنسبة تفوق 90% وفشل تام في القضاء على العدوى البكتيرية",
    recommendationEn: "Separate administration by at least 2 hours before or 4-6 hours after the cation supplement.",
    recommendationAr: "فصل زمني إلزامي! تناول المضاد الحيوي قبل مكمل المعادن/الحموضة بساعتين، أو بعده بـ 4 ساعات.",
    pharmacistActionAr: "أرشد المريض: خذ قرص المضاد الحيوي أولاً، وانتظر ساعتين كاملتين قبل أخذ الكالسيوم أو الحديد أو الفوار.",
  },

  // 18. Levothyroxine + Polyvalent Cations / PPIs
  {
    id: "CHELATION_THYROID_CATIONS",
    classA: "THYROID_HORMONES",
    classB: "POLYVALENT_CATIONS",
    severity: "moderate",
    mechanism: "امتزاز وربط هرمون الغدة الدرقية في المعدة والأمعاء ومنع امتصاصه",
    clinicalEffectEn: "Reduced levothyroxine absorption leading to poorly controlled hypothyroidism and high TSH",
    clinicalEffectAr: "انخفاض امتصاص هرمون الغدة الدرقية واضطراب مستويات TSH وفشل العلاج",
    recommendationEn: "Take Levothyroxine on an empty stomach at least 4 hours apart from calcium, iron or antacids.",
    recommendationAr: "يجب الفصل بما لا يقل عن 4 ساعات بين قرص الغدة الدرقية ومكملات الكالسيوم أو الحديد ومضادات الحموضة.",
    pharmacistActionAr: "نبه المريض لتناول الليفوثيروكسين صباحاً على الريق، وتأجيل مكملات الحديد والكالسيوم لمنتصف النهار.",
  },

  // 19. Sulfonylureas + Fluconazole / NSAIDs (Severe Hypoglycemia)
  {
    id: "SULFONYLUREA_CYP_HYPOGLYCEMIA",
    classA: "ANTIDIABETIC_SULFONYLUREAS",
    classB: "AZOLE_ANTIFUNGALS",
    severity: "moderate",
    mechanism: "تثبيط أيض السلفونيل يوريا عبر إنزيم CYP2C9 وإطالة عمره النصفي",
    clinicalEffectEn: "Prolonged severe hypoglycemic episodes, coma",
    clinicalEffectAr: "هبوط سكر حاد ومستمر قد يؤدي إلى غيبوبة سكرية خطيرة",
    recommendationEn: "Monitor blood glucose closely and anticipate sulfonylurea dose reduction.",
    recommendationAr: "تداخل هام! مضاد الفطريات يطيل مفعول دواء السكر ويسبب هبوطاً حاداً في مستوى الجلوكوز.",
    pharmacistActionAr: "وجّه المريض لقياس السكر مرتين يومياً وحمل مصدر سكري سريع، وتخفيض جرعة دواء السكر مع الطبيب.",
  },
];

// ----------------------------------------------------------------------------
// 3b. Pairs decided one by one (Hady, 2026-12-22)
// ----------------------------------------------------------------------------
// classA / classB here = an ingredient (canonical name, upper case) or a class. «major» locks the sale until the
// pharmacist confirms; «moderate» is a note that never locks. Each pair says no more than the source named with it.
export const PAIR_RULES: ClinicalRule[] = [
  {
    // emc, Arcoxia SmPC 4.5: about +13 % INR with 120 mg a day in patients stabilised on warfarin; monitor closely
    id: "WARFARIN_ETORICOXIB",
    classA: "WARFARIN",
    classB: "ETORICOXIB",
    severity: "major",
    mechanism: "الإيتوريكوكسيب بيزوّد زمن البروثرومبين (INR) عند المرضى المستقرين على الوارفارين",
    clinicalEffectEn: "Higher INR (about 13% with etoricoxib 120 mg daily) and a higher risk of bleeding",
    clinicalEffectAr: "ارتفاع INR (حوالي 13% مع 120 مجم يومياً) وزيادة خطر النزيف",
    recommendationEn: "Do not dispense together before checking with the prescriber; monitor INR closely when etoricoxib is started or its dose changed.",
    recommendationAr: "راجع الطبيب قبل الصرف. لو اتصرفوا مع بعض: متابعة INR عن قرب، خصوصاً أول أيام أو مع تغيير الجرعة.",
    pharmacistActionAr: "اسأل المريض آخر تحليل INR كان إمتى، ونبّهه لعلامات النزيف.",
  },
  {
    // PMC12199094 (metamizole review, 2025): an effect on clotting through COX-1, clinical relevance not settled
    id: "WARFARIN_DIPYRONE",
    classA: "WARFARIN",
    classB: "DIPYRONE",
    severity: "major",
    mechanism: "الديبيرون (ميتاميزول) ليه تأثير على التجلط عن طريق COX-1، وأهميته مع الوارفارين لسه مش محسومة في الدراسات",
    clinicalEffectEn: "Possible added risk of bleeding; the evidence is limited",
    clinicalEffectAr: "احتمال زيادة خطر النزيف (الدليل عليه محدود)",
    recommendationEn: "Check with the prescriber before dispensing together.",
    recommendationAr: "راجع الطبيب قبل صرفهم مع بعض، ولو اتصرفوا يتابع INR.",
    pharmacistActionAr: "نبّه المريض لعلامات النزيف وما يكررش المسكن من نفسه.",
  },
  {
    // FDA label of aliskiren (Tekturna), sections 4 and 7
    id: "ALISKIREN_ACEI",
    classA: "ALISKIREN",
    classB: "ACE_INHIBITORS",
    severity: "major",
    mechanism: "تثبيط مزدوج لنظام الرينين-أنجيوتنسين (RAAS)",
    clinicalEffectEn: "Higher risk of hypotension, hyperkalaemia and kidney impairment",
    clinicalEffectAr: "زيادة خطر هبوط الضغط وارتفاع البوتاسيوم وقصور الكلى",
    recommendationEn: "Contraindicated in patients with diabetes; in general avoid together, especially with CrCl under 60 mL/min.",
    recommendationAr: "ممنوع لمريض السكر. ولغيره يفضّل عدم الجمع، خصوصاً مع ضعف وظائف الكلى.",
    pharmacistActionAr: "اسأل عن السكر ووظائف الكلى، وراجع الطبيب قبل الصرف.",
  },
  {
    // FDA labels of valsartan (7.2) and losartan (7.3). Not aspirin: Hady's pair is a painkiller like ibuprofen
    id: "ARB_NSAIDS",
    classA: "ARBS",
    classB: "NSAIDS",
    unlessClass: "ASPIRIN",
    severity: "moderate",
    mechanism: "المسكنات (NSAIDs) بتقلل تأثير أدوية الضغط من مجموعة السارتان وممكن تأثر على الكلى معاها",
    clinicalEffectEn: "Weaker blood-pressure control; possible worsening of kidney function, mainly in the elderly, the dehydrated or with weak kidneys",
    clinicalEffectAr: "المسكن ممكن يضعّف علاج الضغط ويأثر على الكلى، خصوصاً مع كبار السن أو ضعف الكلى",
    recommendationEn: "Shortest course possible; follow blood pressure and kidney function.",
    recommendationAr: "أقل مدة ممكنة للمسكن، ومتابعة الضغط ووظائف الكلى لو هيطوّل.",
    pharmacistActionAr: "اسأل عن مشاكل الكلى ومدر البول قبل ما تصرف المسكن.",
  },
  {
    // emc, Paracetamol 500 mg Tablets SmPC 4.5
    id: "WARFARIN_PARACETAMOL",
    classA: "WARFARIN",
    classB: "PARACETAMOL",
    severity: "moderate",
    mechanism: "الاستعمال اليومي المنتظم للباراسيتامول لفترة ممكن يزوّد تأثير الوارفارين. الجرعة العارضة مالهاش تأثير يُذكر",
    clinicalEffectEn: "Prolonged regular daily paracetamol may enhance warfarin (risk of bleeding); occasional doses have no significant effect",
    clinicalEffectAr: "الباراسيتامول المنتظم كل يوم لفترة ممكن يزوّد تأثير الوارفارين وخطر النزيف",
    recommendationEn: "Occasional doses are fine. For regular daily use, tell the prescriber and follow INR.",
    recommendationAr: "الجرعات العارضة عادي. لو هيتاخد كل يوم لفترة، بلّغ الطبيب ويتابع INR.",
    pharmacistActionAr: "اسأل المريض هياخده كام يوم.",
  },
  {
    // emc, Cetirizine 10 mg SmPC 4.5: the concern is cetirizine, not the pseudoephedrine beside it in some products
    id: "CETIRIZINE_TRAMADOL",
    classA: "CETIRIZINE",
    classB: "TRAMADOL",
    severity: "moderate",
    mechanism: "السيتريزين مع دواء مهدئ للجهاز العصبي زي الترامادول ممكن يقلل الانتباه عند بعض المرضى",
    clinicalEffectEn: "Additional reduction in alertness in sensitive patients",
    clinicalEffectAr: "نعاس وقلة تركيز زيادة عند بعض المرضى",
    recommendationEn: "Warn about driving and machines.",
    recommendationAr: "نبّه المريض ما يسوقش ولا يشتغل على ماكينات لحد ما يعرف تأثيرهم عليه.",
    pharmacistActionAr: "اسأل لو بياخد مهدئات تانية.",
  },
  {
    // the same group (DPP-4 inhibitors)
    id: "SITAGLIPTIN_VILDAGLIPTIN",
    classA: "SITAGLIPTIN",
    classB: "VILDAGLIPTIN",
    severity: "moderate",
    mechanism: "الاتنين من نفس المجموعة (مثبطات DPP-4) وبيشتغلوا بنفس الطريقة",
    clinicalEffectEn: "Duplicate therapy: two DPP-4 inhibitors",
    clinicalEffectAr: "تكرار علاج: دواءين سكر من نفس المجموعة (مثبطات DPP-4)",
    recommendationEn: "Check whether one was meant to replace the other.",
    recommendationAr: "راجع الروشتة: غالباً واحد منهم بديل للتاني.",
    pharmacistActionAr: "اتأكد من الطبيب أنهي واحد يستمر.",
  },
];

// ----------------------------------------------------------------------------
// 4. Duplicate Therapy Rules (Active Ingredient & Drug Class Duplicate)
// ----------------------------------------------------------------------------
export const DUPLICATE_CLASS_RULES: Record<string, {
  nameAr: string;
  clinicalEffectAr: string;
  recommendationAr: string;
}> = {
  NSAIDS: {
    nameAr: "تكرار مسكنات مضادات الالتهاب غير الستيرويدية (NSAIDs)",
    clinicalEffectAr: "مضاعفة خطر حدوث قرحة هضمية، نزيف معدي، وفشل كلوي حاد بدون أي زيادة في تسكين الألم (Ceiling Effect).",
    recommendationAr: "ممنوع الجمع بين مسكنين من عائلة NSAIDs في نفس الوقت. اختر مسكناً واحداً فقط.",
  },
  // v1.31: two P2Y12 inhibitors (clopidogrel + ticagrelor) — never together
  P2Y12_INHIBITORS: {
    nameAr: "تكرار مثبطات P2Y12 (بلافيكس + بريليك)",
    clinicalEffectAr: "دوائين من نفس النوع لمنع الصفائح: خطر نزيف شديد من غير أي فايدة إضافية.",
    recommendationAr: "ممنوع الجمع بين كلوبيدوجريل وتيكاجريلور. اتأكد من الطبيب أي واحد فيهم المطلوب.",
  },
  PPIS: {
    nameAr: "ازدواجية مثبطات مضخة البروتون (PPIs)",
    clinicalEffectAr: "ازدواجية غير مبررة سريرياً تؤدي لزيادة خطر نقص الماغنسيوم وفيتامين B12 وهشاشة العظام دون فائدة إضافية.",
    recommendationAr: "اكتفِ بصنف واحد فقط بجرعة مناسبة بدلاً من الجمع بين صنفين.",
  },
  ACE_INHIBITORS: {
    nameAr: "تكرار مثبطات ACEI معاً أو مع ARBs (Dual RAAS Blockade)",
    clinicalEffectAr: "زيادة حادة في خطر هبوط ضغط الدم الحاد، فرط بوتاسيوم الدم، وتدهور وظائف الكلى دون فائدة قلبية.",
    recommendationAr: "ممنوع الجمع التام بين أدوية ACEI وأدوية ARBs حسب التوصيات العالمية.",
  },
  ARBS: {
    nameAr: "ازدواجية حاصرات مستقبلات الأنجيوتنسين (ARBs)",
    clinicalEffectAr: "ازدواجية علاجية خطيرة تؤدي لقصور كلوي وفرط البوتاسيوم وانخفاض الضغط.",
    recommendationAr: "اصرف صنفاً واحداً فقط من أدوية الضغط لهذه العائلة.",
  },
  BETA_BLOCKERS: {
    nameAr: "ازدواجية حاصرات بيتا (Beta Blockers)",
    clinicalEffectAr: "انخفاض حاد في معدل ضربات القلب وهبوط ضغط الدم الشديد وضعف التروية الدموية.",
    recommendationAr: "لا تصرف أكثر من دواء حاصر لبيتا إلا بتعليمات متخصصة ومحددة من طبيب القلب.",
  },
  STATINS_CYP3A4: {
    nameAr: "ازدواجية أدوية الكوليسترول (الستاتينات)",
    clinicalEffectAr: "مضاعفة سمية العضلات والكبد وخطر حدوث Rhabdomyolysis.",
    recommendationAr: "اصرف استاتين واحد فقط بالجرعة الموصوفة من الطبيب.",
  },
  STATINS_OTHER: {
    nameAr: "ازدواجية أدوية الكوليسترول (الستاتينات)",
    clinicalEffectAr: "مضاعفة سمية العضلات والكبد وخطر حدوث Rhabdomyolysis.",
    recommendationAr: "اصرف استاتين واحد فقط بالجرعة الموصوفة من الطبيب.",
  },
  FLUOROQUINOLONES: {
    nameAr: "ازدواجية المضادات الحيوية الكينولونية",
    clinicalEffectAr: "مضاعفة السمية العصبية وأمراض الأوتار وإطالة موجة QT القلبية دون فائدة ميكروبية.",
    recommendationAr: "ممنوع صرف مضادين حيويين من نفس عائلة الكينولون معاً.",
  },
};

// ----------------------------------------------------------------------------
// 5. Patient Condition Contraindication Rules
// ----------------------------------------------------------------------------
export const PATIENT_CONDITION_RULES: ConditionRule[] = [
  // Pregnancy
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "ACE_INHIBITORS",
    severity: "contraindicated",
    warningAr: "مشوهة للأجنة وقاتلة للكلى الجنينية (FDA Category D/X)",
    recommendationAr: "ممنوع الصرف للحامل نهائياً! استبدل بـ Methyldopa أو Labetalol تحت إشراف طبي.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "ARBS",
    severity: "contraindicated",
    warningAr: "تسبب تشوهات جنينية كلوية وقلبية خطيرة ونقص السائل الأمنيوسي",
    recommendationAr: "ممنوع الصرف للحامل نهائياً! راجعي الطبيب لوصف بديل آمن للحمل فوراً.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "STATINS_CYP3A4",
    severity: "contraindicated",
    warningAr: "ممنوعة تماماً أثناء الحمل لدور الكوليسترول الأساسي في تكوين أعضاء الجنين (Category X)",
    recommendationAr: "يجب إيقاف الاستاتين فور التأكد من الحمل أو عند التخطيط له.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "STATINS_OTHER",
    severity: "contraindicated",
    warningAr: "ممنوعة تماماً أثناء الحمل (Category X)",
    recommendationAr: "يجب إيقاف الاستاتين فور التأكد من الحمل.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "ORAL_ANTICOAGULANTS",
    severity: "contraindicated",
    warningAr: "الوارفارين وموانع التخثر الفموية تسبب متلازمة الوارفارين الجنينية ونزيفاً جنينياً مميتاً",
    recommendationAr: "ممنوع الصرف! يجب استبداله بـ Low Molecular Weight Heparin (كلكسان) بأمر الطبيب.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "METHOTREXATE",
    severity: "contraindicated",
    warningAr: "مُجهض قوي ومشوه شديد للأجنة (Category X)",
    recommendationAr: "ممنوع الصرف للحامل نهائياً أو الراغبات في الإنجاب.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "FLUOROQUINOLONES",
    severity: "contraindicated",
    warningAr: "تسبب اعتلالاً وتآكلاً في مفاصل وغضاريف الأجنة وتطور الهيكل العظمي",
    recommendationAr: "تجنب الكينولونات أثناء الحمل، واستبدلها بمضادات البنسلين أو السيفالوسبورين الآمنة.",
  },
  {
    conditionTag: "pregnancy",
    conditionNameAr: "الحمل (Pregnancy)",
    drugClassOrIngredient: "NSAIDS",
    severity: "major",
    warningAr: "تسبب إغلاقاً مبكراً للقناة الشريانية الجنينية (Ductus Arteriosus) ونقص السائل الأمنيوسي في الثلث الأخير",
    recommendationAr: "تجنب مسكنات NSAIDs في الحمل وخاصة الثلث الثالث، واستخدم الباراسيتامول كخيار آمن أولي.",
  },

  // Favism / G6PD
  {
    conditionTag: "g6pd",
    conditionNameAr: "أنيميا الفول (G6PD Deficiency)",
    drugClassOrIngredient: "aspirin",
    severity: "contraindicated",
    warningAr: "جرعات الأسبرين العالية تحفز الأكسدة وتكسير كريات الدم الحمراء الحاد",
    recommendationAr: "ممنوع صرف الأسبرين لمرضى أنيميا الفول، استبدله بباراسيتامول بحذر بالجرعات الاعتيادية.",
  },
  {
    conditionTag: "g6pd",
    conditionNameAr: "أنيميا الفول (G6PD Deficiency)",
    drugClassOrIngredient: "ANTIDIABETIC_SULFONYLUREAS",
    severity: "major",
    warningAr: "أدوية السلفونيل يوريا قد تحفز انحلال الدم لدى بعض مرضى عوز إنزيم G6PD",
    recommendationAr: "يجب مراقبة الهيموجلوبين واستشارة الطبيب لترشيح بديل غير سلفونيلي.",
  },

  // Asthma
  {
    conditionTag: "asthma",
    conditionNameAr: "الربو الشعبي (Asthma)",
    drugClassOrIngredient: "BETA_BLOCKERS_NON_SELECTIVE",
    severity: "contraindicated",
    warningAr: "تغلق مستقبلات بيتا 2 في القصبات الهوائية وتسبب تشنجاً قصبيّاً حاداً ومميتاً (Bronchospasm)",
    recommendationAr: "ممنوع الصرف لمرضى الربو والحساسية الصدرية نهائياً! استبدله بحاصرات بيتا 1 الانتقائية العالية أو بديل آخر.",
  },
  {
    conditionTag: "asthma",
    conditionNameAr: "الربو الشعبي (Asthma)",
    drugClassOrIngredient: "NSAIDS",
    severity: "major",
    warningAr: "قد تسبب تفاقم نوبة الربو الحادة بسبب تحويل مسار حمض الأراكيدونيك لإنتاج الليكوترينات (AERD)",
    recommendationAr: "حذر المريض واستخدم الباراسيتامول لتسكين الألم إلا إذا كان المريض يتحمل الـ NSAIDs سابقاً.",
  },

  // Peptic Ulcer
  {
    conditionTag: "peptic_ulcer",
    conditionNameAr: "قرحة المعدة / نزيف الجهاز الهضمي (Peptic Ulcer)",
    drugClassOrIngredient: "NSAIDS",
    severity: "contraindicated",
    warningAr: "تثبط تصنيع البروستاجلاندين الواقي للمعدة وتزيد خطر النزيف المعدي الحاد وانثقاب الجدار",
    recommendationAr: "ممنوع صرف الـ NSAIDs لمريض قرحة نشطة! استخدم الباراسيتامول كمسكن آمن.",
  },
  {
    conditionTag: "peptic_ulcer",
    conditionNameAr: "قرحة المعدة (Peptic Ulcer)",
    drugClassOrIngredient: "CORTICOSTEROIDS",
    severity: "major",
    warningAr: "تزيد إفراز الحمض وتقلل ترميم الغشاء المخاطي للمعدة",
    recommendationAr: "يجب إضافة دواء واقٍ للمعدة مثل Pantoprazole 40mg يومياً.",
  },

  // Chronic Kidney Disease / Renal Failure
  {
    conditionTag: "renal_failure",
    conditionNameAr: "القصور الكلوي (Renal Failure / CKD)",
    drugClassOrIngredient: "NSAIDS",
    severity: "contraindicated",
    warningAr: "تضيق الشريان الكلوي الوارد وتقلل الرشح الكبيبي وتسرع الدخول في فشل كلوي نهائي",
    recommendationAr: "ممنوع صرف الـ NSAIDs لمرضى الكلى إطلاقاً! الباراسيتامول هو الخيار المسكن الآمن.",
  },
  {
    conditionTag: "renal_failure",
    conditionNameAr: "القصور الكلوي (Renal Failure / CKD)",
    drugClassOrIngredient: "ANTIDIABETIC_BIGUANIDES",
    severity: "major",
    warningAr: "تراكم الميتفورمين في القصور الكلوي الشديد (eGFR < 30) يسبب الحماض اللبني المميت (Lactic Acidosis)",
    recommendationAr: "ممنوع الصرف عند قصور الكلى الحاد، يجب تعديل الجرعة أو إيقافه ومراجعة الطبيب.",
  },
  {
    conditionTag: "renal_failure",
    conditionNameAr: "القصور الكلوي (Renal Failure / CKD)",
    drugClassOrIngredient: "K_SPARING_DIURETICS",
    severity: "contraindicated",
    warningAr: "فشل إخراج البوتاسيوم كلوياً يؤدي لتراكمه السريع وتوقف عضلة القلب",
    recommendationAr: "ممنوع الصرف لمرضى القصور الكلوي لتجنب فرط البوتاسيوم المميت.",
  },
];
