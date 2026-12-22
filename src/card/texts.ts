// دليل الدواء — «كارت المريض»: the words a patient gets with a medicine, in simple Egyptian Arabic.
//
// Rules of this file:
//   • an entry shows on the site ONLY when `reviewed` is true: هادي (صيدلي) reads the words first. A draft shows on
//     localhost only (match.ts).
//   • never a dose, a number of tablets, times or days of treatment: the pharmacist types them. A limit printed for
//     everyone («not more than 7 days without your doctor») is a warning, not a dose.
//   • every line has its source, quoted. `note` = what is NOT word for word from the source, or what هادي should decide.
//   • the words fit ONE way of taking it: tablets / capsules swallowed whole, or a child's syrup. Drops, suppositories, effervescent,
//     chewable and dissolving tablets, and products with a second ingredient get no card (match.ts).
// The site never shows the sources or the notes: they are for the review file.

import { CARD_TEXTS_2 } from "./texts2";

/** tablets, capsules, or a syrup / suspension by mouth (not drops: another measure) */
export type CardForm = "tab" | "cap" | "liq";

/** UK patient leaflets (PIL) and SmPCs on the emc, by a short name */
export const PAGES = {
  paracetamol: "https://www.medicines.org.uk/emc/product/5164/pil",
  paracetamolFever: "https://www.medicines.org.uk/emc/files/pil.12154.pdf",
  ibuprofen: "https://www.medicines.org.uk/emc/product/7020/pil",
  diclofenac: "https://www.medicines.org.uk/emc/files/pil.14300.pdf",
  diclofenacSmpc: "https://www.medicines.org.uk/emc/product/4333/smpc",
  coamoxiclav: "https://www.medicines.org.uk/emc/files/pil.281.pdf",
  azithromycin: "https://www.medicines.org.uk/emc/files/pil.2276.pdf",
  azithromycinCaps: "https://www.medicines.org.uk/emc/medicine/1477/SPC/Zithromax+250+Capsules",
  ciprofloxacin: "https://www.medicines.org.uk/emc/product/4346/pil",
  metronidazole: "https://www.medicines.org.uk/emc/files/pil.13522.pdf",
  pantoprazole: "https://www.medicines.org.uk/emc/files/pil.7090.pdf",
  esomeprazole: "https://www.medicines.org.uk/emc/product/2326/pil",
  domperidone: "https://www.medicines.org.uk/emc/files/pil.101741.pdf",
  cetirizine: "https://www.medicines.org.uk/emc/files/pil.12956.pdf",
  bisoprolol: "https://www.medicines.org.uk/emc/product/14147/pil",
  bisoprolol2: "https://www.medicines.org.uk/emc/files/pil.3090.pdf",
  amlodipine: "https://www.medicines.org.uk/emc/files/pil.4717.pdf",
  atorvastatin: "https://www.medicines.org.uk/emc/files/pil.13311.pdf",
  aspirin: "https://www.medicines.org.uk/emc/files/pil.2614.pdf",
  aspirinStop: "https://www.medicines.org.uk/emc/files/pil.102206.pdf",
  clopidogrel: "https://www.medicines.org.uk/emc/files/pil.5935.pdf",
  metformin: "https://www.medicines.org.uk/emc/product/13160/pil",
  metforminXr: "https://www.medicines.org.uk/emc/product/100760/pil",
  gliclazide: "https://www.medicines.org.uk/emc/files/pil.1321.pdf",
  levothyroxine: "https://www.medicines.org.uk/emc/files/pil.5683.pdf",
  prednisolone: "https://www.medicines.org.uk/emc/files/pil.2427.pdf",
  paracetamolSyrup: "https://www.medicines.org.uk/emc/files/pil.4108.pdf",
  ibuprofenSyrup: "https://www.medicines.org.uk/emc/files/pil.4560.pdf",
  coamoxiclavSyrup: "https://www.medicines.org.uk/emc/files/pil.10038.pdf",
  azithromycinSyrup: "https://www.medicines.org.uk/emc/files/pil.3006.pdf",
  cetirizineSyrup: "https://www.medicines.org.uk/emc/files/pil.10246.pdf",
  warfarin: "https://www.medicines.org.uk/emc/files/pil.2803.pdf",
  warfarin2: "https://www.medicines.org.uk/emc/files/pil.3064.pdf",
  glimepiride: "https://www.medicines.org.uk/emc/files/pil.10742.pdf",
  rosuvastatin: "https://www.medicines.org.uk/emc/files/pil.13463.pdf",
  pregabalin: "https://www.medicines.org.uk/emc/product/13402/pil",
  etoricoxib: "https://www.medicines.org.uk/emc/files/pil.10651.pdf",
  levofloxacin: "https://www.medicines.org.uk/emc/files/pil.12153.pdf",
  gabapentin: "https://www.medicines.org.uk/emc/files/pil.9544.pdf",
  sildenafil: "https://www.medicines.org.uk/emc/files/pil.13550.pdf",
  tadalafil: "https://www.medicines.org.uk/emc/files/pil.100511.pdf",
  inegy: "https://www.medicines.org.uk/emc/files/pil.3872.pdf",
  levetiracetam: "https://www.medicines.org.uk/emc/files/pil.3984.pdf",
  rivaroxaban: "https://www.medicines.org.uk/emc/product/2793/pil",
  quetiapine: "https://www.medicines.org.uk/emc/files/pil.7553.pdf",
  vardenafil: "https://www.medicines.org.uk/emc/files/pil.11396.pdf",
  escitalopram: "https://www.medicines.org.uk/emc/files/pil.10853.pdf",
  moxifloxacin: "https://www.medicines.org.uk/emc/files/pil.11701.pdf",
  montelukast: "https://www.medicines.org.uk/emc/files/pil.13555.pdf",
  omeprazole: "https://www.medicines.org.uk/emc/files/pil.100313.pdf",
  aripiprazole: "https://www.medicines.org.uk/emc/files/pil.7076.pdf",
  ketoprofen: "https://www.medicines.org.uk/emc/files/pil.2756.pdf",
  risperidone: "https://www.medicines.org.uk/emc/files/pil.8208.pdf",
  fexofenadine: "https://www.medicines.org.uk/emc/files/pil.3488.pdf",
  fexofenadine2: "https://www.medicines.org.uk/emc/files/pil.101960.pdf",
  apixaban: "https://www.medicines.org.uk/emc/files/pil.101542.pdf",
  dapoxetine: "https://emc.medicines.org.uk/emc/files/pil.1269.pdf",
  // FDA labels that are not in the site's own files
  vonoprazan: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/215151s009lbl.pdf",
  fexofenadineUs: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b5ce28f8-f6c3-4113-9317-e1c98e5030ef",
} as const;
export type PageKey = keyof typeof PAGES;

/** a UK page + its words, or «fda:<label file>/<section>» + a sentence of that file, word for word */
export type CardSource = readonly [where: PageKey | `fda:${string}/${string}`, quote: string];

export interface CardLine {
  t: string;
  src: readonly CardSource[];
  /** for the review only (Arabic) */
  note?: string;
  /** this line only for this form of the product */
  only?: CardForm;
}

export interface CardText {
  /** the number in the review file */
  n: number;
  /** the ingredients, as src/fda/names.ts writes them; the product must have exactly these */
  ingredients: readonly string[];
  /** the name in the review file */
  name: string;
  forms: readonly CardForm[];
  /** plain = not a slow-release product, slow = only a slow-release one, any = both */
  release: "plain" | "slow" | "any";
  /** its lines don't say «swallow», so a tablet that melts on the tongue gets it too */
  melts?: true;
  /** only up to this strength of one tablet, in mg */
  maxMg?: number;
  /** only from this strength of one tablet, in mg */
  minMg?: number;
  /** a medicine for men: no line on pregnancy */
  men?: true;
  use: CardLine;
  how: readonly CardLine[];
  care: readonly CardLine[];
  /** «كلّم الطبيب فوراً أو روح الطوارئ لو» */
  urgent: readonly CardLine[];
  /** what هادي should decide first */
  decide?: string;
  reviewed: boolean;
  reviewedBy?: string;
  reviewedAt?: string;
}

/** On every card (written by us, no source: general safety) */
export const EVERY_CARD = "لو حامل أو بترضّعي، أو بتاخد أدوية تانية، قول للصيدلي قبل ما تبدأ.";
export const EVERY_SYRUP = "لو طفلك عنده مرض مزمن، أو بياخد أدوية تانية، قول للصيدلي قبل ما تبدأ.";
export const EVERY_MAN = "لو بتاخد أدوية تانية، قول للصيدلي قبل ما تبدأ.";

const NO_DOUBLE = "وما تاخدش جرعتين مع بعض.";

export const CARD_TEXTS: readonly CardText[] = [
  {
    n: 1,
    ingredients: ["ciprofloxacin"],
    name: "سيبروفلوكساسين",
    forms: ["tab"],
    release: "plain",
    decide: "المدة بين السيبرو والحديد أو الكالسيوم أو دوا الحموضة: النشرة الإنجليزي بتقول بعدهم بـ4 ساعات، والأمريكي بـ6. كتبت 6 لأنها بتغطي الاتنين.",
    use: { t: "مضاد حيوي للعدوى البكتيرية اللي الطبيب حددها.", src: [["ciprofloxacin", "Ciprofloxacin tablets are used in adults to treat the following bacterial infections:"]] },
    how: [
      { t: "ابلعه بمية كتير، واشرب سوايل كتير طول العلاج.", src: [["ciprofloxacin", "Swallow the tablets with plenty of fluid."], ["ciprofloxacin", "Remember to drink plenty of fluids while you are taking this medicine."]] },
      { t: "ما تاخدوش مع اللبن أو الزبادي. ولو بتاخد حديد أو كالسيوم أو دوا حموضة، خد السيبرو قبلهم بساعتين أو بعدهم بـ6 ساعات.", src: [["ciprofloxacin", "do not take Ciprofloxacin tablets with dairy products such as milk or yoghurt"], ["ciprofloxacin", "take Ciprofloxacin tablets about two hours before or no sooner than four hours after them."], ["fda:ciprofloxacin/d", "Administer ciprofloxacin tablets at least 2 hours before or 6 hours after magnesium/aluminum antacids"]] },
      { t: "كمّل المدة كلها حتى لو اتحسنت.", src: [["ciprofloxacin", "It is important that you finish the course of treatment even if you begin to feel better after a few days."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر وكمّل عادي، ${NO_DOUBLE}`, src: [["ciprofloxacin", "Take the normal dose as soon as possible and then continue as prescribed."], ["ciprofloxacin", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ما تاخدوش لو بتاخد تيزانيدين (باسط عضلات)، أو جالك قبل كده حساسية أو مشكلة كبيرة من مضاد حيوي من نفس العيلة.", src: [["ciprofloxacin", "if you are taking tizanidine (see section 2: Other medicines and Ciprofloxacin tablets)"], ["ciprofloxacin", "if you have experienced any serious adverse reaction in the past when taking a quinolone or fluoroquinolone."]] },
      { t: "قول للطبيب قبل أول جرعة لو عندك صرع أو سكر أو وهن عضلي، أو تمدد في شريان.", src: [["ciprofloxacin", "if you suffer from epilepsy or other neurological conditions."], ["ciprofloxacin", "if you are diabetic because you may experience a risk of hypoglycaemia with ciprofloxacin."], ["ciprofloxacin", "if you have myasthenia gravis (a type of muscle weakness) because symptoms can be exacerbated."], ["ciprofloxacin", "if you have been diagnosed with an enlargement or \"bulge\" of a large blood vessel"]] },
      { t: "ابعد عن الشمس القوية، وشوف تأثيره على تركيزك قبل السواقة.", src: [["ciprofloxacin", "Avoid exposure to strong sunlight, or artificial UV light such as sunbeds."], ["ciprofloxacin", "make sure you know how you react to Ciprofloxacin tablets before driving a vehicle or operating machinery."]] },
    ],
    urgent: [
      { t: "ألم أو ورم في وتر (زي ورا الكعب)، أو حرقان أو تنميل أو ضعف: وقّف الدوا من أول إحساس.", src: [["ciprofloxacin", "At the first sign of pain or inflammation of a tendon"], ["ciprofloxacin", "stop taking Ciprofloxacin tablets, contact your doctor and rest the painful area."], ["ciprofloxacin", "You may rarely experience symptoms of nerve damage (neuropathy) such as pain, burning, tingling, numbness and/or weakness"]], note: "«زي ورا الكعب» مثال من عندي." },
      { t: "ألم مفاجئ شديد في البطن أو الصدر أو الضهر: الطوارئ على طول.", src: [["ciprofloxacin", "If you feel sudden, severe pain in your abdomen, chest or back."]] },
      { t: "ضيق في الصدر أو النفس، أو خفقان جديد، أو اكتئاب أو أفكار إنك تأذي نفسك، أو إسهال شديد أو فيه دم.", src: [["ciprofloxacin", "tightness in the chest, chest pain, shortness of breath."], ["ciprofloxacin", "a new onset of heart palpitations (sensation of rapid or irregular heartbeat)."], ["ciprofloxacin", "You may experience psychiatric reactions when taking Ciprofloxacin, including when taking it for the first time."], ["ciprofloxacin", "If it becomes severe or persistent or you notice that your stool contains blood or mucus."]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 2,
    ingredients: ["metronidazole"],
    name: "ميترونيدازول",
    forms: ["tab"],
    release: "plain",
    decide: "مدة منع الكحول بعد آخر قرص: النشرة الإنجليزي بتقول 48 ساعة، والأمريكي 3 أيام على الأقل. كتبت 3 أيام لأنها بتغطي الاتنين.",
    use: { t: "مضاد لأنواع معينة من البكتيريا والطفيليات، زي ما الطبيب حدد.", src: [["metronidazole", "It works by killing bacteria and parasites that cause infections in your body"]] },
    how: [
      { t: "ابلعه صحيح بالمية، مع الأكل أو بعده على طول.", src: [["metronidazole", "Swallow the tablets whole with a drink of water"], ["metronidazole", "Take these tablets during or just after a meal"]] },
      { t: "ممنوع الكحول طول العلاج، ولمدة 3 أيام بعد آخر قرص.", src: [["fda:metronidazole/c", "Discontinue consumption of alcohol or products containing propylene glycol during and for at least three days after therapy with metronidazole"], ["metronidazole", "Do not drink any alcohol while you are taking Metronidazole Tablet and for 48 hours after finishing your course."]] },
      { t: "كمّل المدة كلها.", src: [["metronidazole", "It is important that you complete your full course of antibiotics;"]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر، ${NO_DOUBLE}`, src: [["metronidazole", "If you forget to take Metronidazole Tablet, take it as soon as you remember."], ["metronidazole", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "قول للطبيب قبل أول جرعة لو حامل، أو بتاخد وارفارين (ماريفان) أو ليثيوم.", src: [["metronidazole", "Metronidazole Tablet should not be taken during pregnancy unless considered absolutely necessary."], ["metronidazole", "Medicines used to thin the blood such as warfarin"], ["metronidazole", "Lithium for mental illness"]] },
      { t: "ممكن ينعّس أو يدوّخ. لو حصل، ما تسوقش.", src: [["metronidazole", "While taking Metronidazole Tablet you may feel sleepy, dizzy, confused,"], ["metronidazole", "If this happens, do not drive or use any machinery or tools."]] },
    ],
    urgent: [
      { t: "ورم في الوش أو الزور، أو صعوبة في النفس، أو طفح شديد: وقّف الدوا.", src: [["metronidazole", "You get swelling of the hands, feet, ankles, face, lips or throat which may cause difficulty in swallowing or breathing."], ["metronidazole", "You develop skin rashes including Stevens-Johnson syndrome or toxic epidermal necrolysis."]] },
      { t: "سخونية مع تيبّس في الرقبة، أو لخبطة، أو صعوبة في الكلام أو الحركة.", src: [["metronidazole", "Symptoms vary but you might get a fever, stiff neck, headache, see or hear things that aren't there."], ["metronidazole", "You might also have problems using your arms and legs, problems with speaking or feel confused."]] },
      { t: "اصفرار، أو بول غامق مع مغص أو ترجيع أو هرش: وقّف الدوا.", src: [["metronidazole", "Tell your doctor immediately and stop taking Metronidazole Tablet if you develop:"], ["metronidazole", "Stomach pain, anorexia, nausea, vomiting, fever, malaise, fatigue, jaundice, dark urine,"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 3,
    ingredients: ["pantoprazole"],
    name: "بانتوبرازول",
    forms: ["tab"],
    release: "plain",
    decide: "ميعاده مع الأكل: النشرة الإنجليزي بتقول قبل الأكل بساعة، والأمريكي بتقول مع الأكل أو من غيره. كتبت قبل الأكل بساعة.",
    use: { t: "بيقلل حمض المعدة، وبيعالج مشاكل المعدة والأمعاء اللي سببها الحموضة.", src: [["pantoprazole", "It is used for treating acid-related diseases of the stomach and intestine."]] },
    how: [
      { t: "قبل الأكل بساعة، وابلعه صحيح بالمية من غير مضغ ولا كسر.", src: [["pantoprazole", "Take the tablets 1 hour before a meal without chewing or breaking them and swallow them whole with some water."], ["fda:pantoprazole/d", "Swallow pantoprazole sodium delayed-release tablets whole, with or without food in the stomach."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر. لو ميعاد اللي بعدها قرّب، سيبها، ${NO_DOUBLE}`, src: [["fda:pantoprazole/d", "Take a missed dose as soon as possible. If it is almost time for the next dose, skip the missed dose"], ["pantoprazole", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "قول للطبيب قبل ما تاخده لو عندك مشكلة شديدة في الكبد.", src: [["pantoprazole", "If you have severe liver problems."]] },
      { t: "لو هتاخده شهور، اسأل الطبيب عن المتابعة: ممكن يقلل الماغنسيوم، ومع السنين يزوّد خطر الكسور شوية.", src: [["pantoprazole", "it is possible that the levels of magnesium in your blood may fall."], ["pantoprazole", "may slightly increase your risk of fracture in the hip, wrist or spine."]] },
    ],
    urgent: [
      { t: "ترجيع فيه دم أو لونه زي البن، أو براز أسود، أو صعوبة في البلع، أو وزنك بينزل من غير سبب.", src: [["pantoprazole", "vomiting blood : this may appear as dark coffee grounds in your vomit"], ["pantoprazole", "you notice blood in your stools: which may be black or tarry in appearance"], ["pantoprazole", "difficulty in swallowing or pain when swallowing"], ["pantoprazole", "an unintentional loss of weight"]] },
      { t: "حساسية شديدة، زي ورم في الوش أو صعوبة في النفس: وقّف الدوا.", src: [["pantoprazole", "stop taking these tablets and tell your doctor immediately"], ["pantoprazole", "swelling of the tongue and/or throat, difficulty in swallowing, hives (nettle rash), difficulties in breathing"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 4,
    ingredients: ["esomeprazole"],
    name: "إيزوميبرازول",
    forms: ["tab", "cap"],
    release: "plain",
    decide: "ميعاده مع الأكل: النشرة الإنجليزي بتقول أي وقت، مع الأكل أو من غيره. والأمريكي بتقول قبل الأكل بساعة. كتبت قبل الأكل بساعة لأنها تمشي مع الاتنين.",
    use: { t: "بيقلل حمض المعدة، زي في الارتجاع والقرحة.", src: [["esomeprazole", "Esomeprazole is used to treat the following conditions:"], ["esomeprazole", "'Gastroesophageal reflux disease' (GERD)."], ["esomeprazole", "Stomach ulcers caused by medicines called NSAIDs (Non-Steroidal Anti-Inflammatory Drugs)."]] },
    how: [
      { t: "قبل الأكل بساعة، وابلعه صحيح بالمية من غير مضغ ولا طحن.", src: [["fda:esomeprazole/d", "Take esomeprazole magnesium delayed-release capsules at least one hour before meals"], ["esomeprazole", "Swallow the tablets whole with a drink of water."], ["esomeprazole", "Do not chew or crush the tablets."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر. لو ميعاد اللي بعدها قرّب، سيبها، ${NO_DOUBLE}`, src: [["esomeprazole", "If you forget to take a dose, take it as soon as you remember it."], ["esomeprazole", "However, if it is almost time for your next dose, skip the missed dose."], ["esomeprazole", "Do not take a double dose (two doses at the same time) to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "قول للطبيب أو الصيدلي لو بتاخد كلوبيدوجريل (بلافيكس)، أو نلفينافير.", src: [["esomeprazole", "Clopidogrel (used to prevent blood clots)."], ["esomeprazole", "Do not take Esomeprazole if you are taking a medicine containing nelfinavir (used to treat HIV infection)."], ["fda:clopidogrel/i", "Avoid concomitant use of clopidogrel with omeprazole or esomeprazole."]] },
      { t: "لو هتاخده أكتر من 3 شهور، اسأل الطبيب عن المتابعة: ممكن يقلل الماغنسيوم، ومع السنين يزوّد خطر الكسور شوية.", src: [["esomeprazole", "If you are on esomeprazole for more than three months it is possible that the levels of magnesium in your blood may fall."], ["esomeprazole", "especially over a period of more than one year, may slightly increase your risk of fracture in the hip, wrist or spine."]] },
    ],
    urgent: [
      { t: "ترجيع فيه دم، أو براز أسود، أو صعوبة في البلع، أو وزنك بينزل من غير سبب.", src: [["esomeprazole", "You begin to vomit food or blood."], ["esomeprazole", "You pass black stools (blood-stained faeces)."], ["esomeprazole", "You lose a lot of weight for no reason and have problems swallowing."]] },
      { t: "صفير مفاجئ في الصدر، أو ورم في الشفايف أو الزور، أو طفح، أو إغماء: وقّف الدوا.", src: [["esomeprazole", "Sudden wheezing, swelling of your lips, tongue and throat or body, rash, fainting or difficulties in swallowing"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 5,
    ingredients: ["aspirin"],
    name: "أسبرين بجرعة صغيرة (لحد 100 مجم)",
    forms: ["tab", "cap"],
    release: "any",
    maxMg: 100,
    decide: "أسبوسيد 75: علبة الـ20 بتتبلع (كلام هادي، 22 ديسمبر) وليها الكارت. علبة الـ30 من غير كارت، لأن الصيدليات بتبيعها على إنها مضغ.",
    use: { t: "بيمنع تكوّن الجلطات، بعد جلطة في القلب أو المخ.", src: [["aspirin", "Aspirin tablets are principally used to prevent blood clots forming following a heart attack or stroke"]] },
    how: [
      { t: "ابلعه صحيح بالمية، من غير كسر ولا مضغ.", src: [["aspirin", "Swallow the tablet(s) with a small glass of water and do not cut, chew or crush it."]] },
      { t: "ما تاخدش دوا حموضة قبله أو بعده على طول.", src: [["aspirin", "Do not take any medications for indigestion either immediately before or after taking this medicine."]] },
      { t: "ما توقفوش من غير ما تسأل الطبيب.", src: [["aspirinStop", "Do not stop taking Aspirin without asking your doctor."]] },
      { t: `لو نسيت جرعة، استنى ميعاد اللي بعدها، ${NO_DOUBLE}`, src: [["aspirin", "If you miss a dose, wait until it is time for your next dose, then go on as normal."], ["aspirin", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك أو كان عندك قرحة أو نزيف في المعدة، أو حساسية من الأسبرين. ومش للأطفال أقل من 16 سنة إلا بأمر الطبيب.", src: [["aspirin", "if you have, or ever had, an ulcer in your stomach or intestine"], ["aspirin", "if you have, or ever had, a bleed in your stomach or intestines"], ["aspirin", "Do not give to children aged under 16 years unless on the advice of doctor."]] },
      { t: "اسأل الصيدلي قبل أي مسكّن زي الإيبوبروفين، أو لو بتاخد دوا سيولة تاني.", src: [["aspirin", "Other non-steroidal anti-inflammatory medicines, like ibuprofen, or steroids"], ["aspirin", "Thinning of the blood/prevention of clots (e.g. warfarin, heparin, phenindione and clopidogrel)"]] },
      { t: "قول لدكتور الأسنان أو الجراح إنك بتاخده.", src: [["aspirin", "Inform your doctor if you are planning to have an operation (even a minor one, such as tooth extraction)"]] },
    ],
    urgent: [
      { t: "براز أسود، أو دم في الترجيع أو البول أو الكحة.", src: [["aspirin", "Unusual bleeding, such as coughing up blood, blood in your vomit or urine,"], ["aspirin", "or a stroke due to bleeding in brain or black stools"]] },
      { t: "صفير مفاجئ في الصدر، أو ورم في الوش أو الشفايف، أو إغماء.", src: [["aspirin", "Sudden wheezing, swelling of your lips, face or body, rash, fainting or difficulties swallowing"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 6,
    ingredients: ["acetaminophen"],
    name: "باراسيتامول",
    forms: ["tab", "cap"],
    release: "plain",
    use: { t: "مسكّن للألم زي الصداع وألم الأسنان والدورة، وبينزّل السخونية.", src: [["paracetamol", "is used to treat pain (including headache, toothache, back and period pain) and cold or flu symptoms."], ["paracetamolFever", "It also reduces your temperature when you have a fever."]] },
    how: [
      { t: "ابلعه بالمية.", src: [["paracetamol", "Swallow the tablets whole with a drink of water"]] },
      { t: "ما تاخدش معاه أي دوا تاني فيه باراسيتامول، زي أدوية كتير للبرد.", src: [["paracetamol", "While taking paracetamol you should not take any other medicines which contain paracetamol."]], note: "«زي أدوية كتير للبرد» مثال من عندي." },
      { t: "لو محتاجه أكتر من 3 أيام ورا بعض، ارجع للطبيب.", src: [["paracetamol", "If you need to use this medicine for more than three days at a time, see your doctor"]] },
    ],
    care: [{ t: "قول للصيدلي قبل ما تاخده لو عندك مشكلة في الكبد أو الكلى، أو بتشرب كحول، أو بتاخد وارفارين (ماريفان).", src: [["paracetamol", "Take special care and check with your doctor before taking paracetamol if:"], ["paracetamol", "You have severe kidney or liver problems"], ["paracetamol", "You have a liver problem caused by alcohol"], ["paracetamol", "Medicines used to thin the blood such as warfarin"]] }],
    urgent: [
      { t: "أخدت أكتر من الجرعة، حتى لو حاسس إنك كويس: ضرر الكبد ممكن يظهر متأخر.", src: [["paracetamol", "Talk to a doctor at once if you take too much of this medicine even if you feel well."], ["paracetamol", "This is because too much paracetamol can cause delayed, serious liver damage."]] },
      { t: "حصل ورم في الوش أو الشفايف أو الزور، أو صعوبة في النفس، أو طفح جلدي شديد.", src: [["paracetamol", "You get swelling of the hands, feet, ankles, face, lips or throat which may cause difficulty in swallowing or breathing."], ["paracetamol", "You get serious skin reactions. Very rare cases have been reported."]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 7,
    ingredients: ["ibuprofen"],
    name: "إيبوبروفين",
    forms: ["tab", "cap"],
    release: "plain",
    use: { t: "مسكّن للألم البسيط والمتوسط، زي الصداع النصفي وألم الدورة.", src: [["ibuprofen", "used for the symptomatic treatment of mild to moderate pain including migraine headache period pain"]] },
    how: [
      { t: "ابلعه بكوباية مية، ويفضّل بعد الأكل.", src: [["ibuprofen", "The tablet should be swallowed with a glass of water, preferably after a meal."]] },
      { t: "خده أقصر مدة تكفي إن الألم يروح.", src: [["ibuprofen", "The lowest effective dose should be used for the shortest duration necessary to relieve symptoms."]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك قرحة أو نزيف في المعدة، أو مشكلة شديدة في القلب أو الكلى أو الكبد، أو الأسبرين أو أي مسكّن عمل لك ربو أو حساسية.", src: [["ibuprofen", "if you are suffering from an ulcer or bleeding in the stomach or small intestine (duodenum)"], ["ibuprofen", "if you suffer from severe liver, kidney or heart problems"], ["ibuprofen", "if you have had allergic reactions such as asthma, runny nose, itchy skin rash"]] },
      { t: "ممنوع في آخر 3 شهور من الحمل، وقبلها بأمر الطبيب بس.", src: [["ibuprofen", "if you are in the last 3 months of pregnancy"], ["fda:ibuprofen/pr", "limit dose and duration of Ibuprofen tablets use between about 20 and 30 weeks of gestation"]], note: "«بأمر الطبيب بس» قبل آخر 3 شهور: استنتاج من تحذير FDA من الأسبوع 20." },
      { t: "اسأل الصيدلي الأول لو بتاخد دوا سيولة أو مدر للبول، أو ضغطك عالي.", src: [["ibuprofen", "anticoagulants (against clotting) such as warfarin or heparin"], ["ibuprofen", "diuretics (water tablets) since the effect of the diuretics may be weakened"], ["ibuprofen", "have high blood pressure, diabetes, high cholesterol"]] },
    ],
    urgent: [
      { t: "براز أسود، أو ترجيع فيه دم.", src: [["ibuprofen", "black tarry stools or blood-stained vomit (digestive tract ulcer with bleeding)"]] },
      { t: "ورم في الوش أو اللسان أو الزور، أو صعوبة في النفس، أو طفح فيه فقاقيع.", src: [["ibuprofen", "swelling of the face, tongue or throat (larynx) which can cause great difficulty in breathing"], ["ibuprofen", "severe rash with blisters on the skin especially on the legs, arms, hands and feet"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 8,
    ingredients: ["diclofenac"],
    name: "ديكلوفيناك (صوديوم أو بوتاسيوم)",
    forms: ["tab", "cap"],
    release: "any",
    use: { t: "مسكّن وبيقلل الالتهاب والورم في المفاصل والعضلات.", src: [["diclofenac", "Diclo-SR 75 relieve pain, reduce swelling and ease inflammation in conditions affecting the joints, muscles and tendons"]] },
    how: [
      { t: "ابلعه صحيح بكوباية مية، من غير مضغ ولا طحن.", src: [["diclofenac", "Swallow the tablets whole with a glass of water."], ["diclofenac", "DO NOT crush or chew the tablets as this will affect the special \"slow release\" system."]], note: "جملة المنع من المضغ من نشرة قرص ممتد المفعول. طبّقتها على كل الأقراص والكبسولات احتياطي." },
      { t: "خده مع الأكل أو بعده، وأقصر مدة تكفي.", src: [["diclofenacSmpc", "It is recommended that the tablets be taken with fluid, preferably with or after food."], ["diclofenacSmpc", "using the lowest effective dose for the shortest duration necessary to control symptoms"]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك قرحة أو نزيف في المعدة، أو مرض في القلب، أو جالك جلطة قبل كده، أو حساسية من الأسبرين أو أي مسكّن.", src: [["diclofenacSmpc", "Active, gastric or intestinal ulcer, bleeding or perforation."], ["diclofenac", "You have established heart disease and/or cerebrovascular disease"], ["diclofenac", "You are allergic to diclofenac sodium, aspirin, ibuprofen or to any other NSAID"]] },
      { t: "ممنوع في آخر 3 شهور من الحمل، وقبلها بأمر الطبيب بس.", src: [["diclofenac", "You are more than six months pregnant"], ["fda:diclofenac/pr", "limit dose and duration of Diclofenac Sodium use between about 20 and 30 weeks of gestation"]], note: "«بأمر الطبيب بس» قبل آخر 3 شهور: استنتاج من تحذير FDA من الأسبوع 20." },
      { t: "اسأل الصيدلي الأول لو بتاخد دوا سيولة.", src: [["diclofenac", "Anticoagulants such as warfarin to prevent blood clots"]] },
    ],
    urgent: [
      { t: "ألم مفاجئ شديد في الصدر، أو ضعف أو تنميل مفاجئ في الوش أو الدراع أو الرجل.", src: [["diclofenac", "Sudden and crushing chest pain, (signs of myocardial infarction or heart attack)"], ["diclofenac", "Sudden weakness or numbness in the face, arm or leg especially on one side of the body"]] },
      { t: "براز أسود، أو ترجيع فيه دم، أو اصفرار في العين أو الجلد.", src: [["diclofenac", "blood in vomit or black, tarry faeces"], ["diclofenac", "Yellowing of your skin or the whites of your eyes"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 9,
    ingredients: ["amoxicillin", "clavulanate"],
    name: "أموكسيسيلين + كلافيولانيك",
    forms: ["tab"],
    release: "plain",
    use: { t: "مضاد حيوي للعدوى البكتيرية اللي الطبيب حددها.", src: [["coamoxiclav", "Augmentin is used in adults and children to treat the following infections:"]] },
    how: [
      { t: "خده مع الأكل، وابلعه بكوباية مية.", src: [["coamoxiclav", "Take with a meal."], ["coamoxiclav", "Swallow the tablets whole with a glass of water."]] },
      { t: "كمّل المدة كلها حتى لو اتحسنت.", src: [["coamoxiclav", "Keep taking Augmentin until the treatment is finished, even if you feel better."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر، ${NO_DOUBLE}`, src: [["coamoxiclav", "If you forget to take a dose, take it as soon as you remember."], ["coamoxiclav", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك حساسية من البنسلين، أو جالك صفرا أو مشكلة في الكبد من مضاد حيوي قبل كده.", src: [["coamoxiclav", "if you are allergic to amoxicillin, clavulanic acid, penicillin or any of the other ingredients of this medicine"], ["coamoxiclav", "if you have ever had liver problems or jaundice (yellowing of the skin) when taking an antibiotic."]] },
      { t: "لو بتاخد وارفارين (ماريفان) قول للطبيب: ممكن تحتاج تحليل سيولة زيادة.", src: [["coamoxiclav", "If medicines to help stop blood clots (such as warfarin) are taken with Augmentin then extra blood tests may be needed."]] },
    ],
    urgent: [
      { t: "طفح جلدي، أو ورم في الوش أو الزور، أو صعوبة في النفس: وقّف الدوا.", src: [["coamoxiclav", "swelling, sometimes of the face or throat (angioedema), causing difficulty in breathing"], ["coamoxiclav", "Contact a doctor immediately if you get any of these symptoms. Stop taking Augmentin."]] },
      { t: "إسهال مية فيه دم أو مخاط، مع مغص أو سخونية، أو اصفرار في العين أو الجلد.", src: [["coamoxiclav", "Inflammation of the large intestine, causing watery diarrhoea usually with blood and mucus, stomach pain and/or fever."], ["coamoxiclav", "jaundice, caused by increases in the blood of bilirubin"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 10,
    ingredients: ["azithromycin"],
    name: "أزيثروميسين",
    forms: ["tab", "cap"],
    release: "plain",
    use: { t: "مضاد حيوي للعدوى البكتيرية اللي الطبيب حددها.", src: [["azithromycin", "Azithromycin is an antibiotic that belongs to a group of antibiotics known as macrolides"]] },
    how: [
      { t: "ابلع القرص بالمية، مع الأكل أو من غيره.", only: "tab", src: [["azithromycin", "Tablets should be swallowed whole with some water, with or without a meal."], ["fda:azithromycin/d", "Azithromycin tablets can be taken with or without food."]] },
      { t: "ابلع الكبسولة صحيحة على معدة فاضية: قبل الأكل بساعة أو بعده بساعتين.", only: "cap", src: [["azithromycinCaps", "Capsules should be swallowed whole, as a single daily dose, either at least one hour before or two hours after a meal."]] },
      { t: "كمّل المدة كلها حتى لو اتحسنت.", src: [["azithromycin", "Take Azithromycin for the full time of treatment, even when you begin to feel better."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر لو فاضل 12 ساعة أو أكتر على اللي بعدها، ${NO_DOUBLE}`, src: [["azithromycin", "take it as soon as you can, as long as this is at least 12 hours before the next dose is due"], ["azithromycin", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك حساسية منه أو من الإريثروميسين أو الكلاريثروميسين.", src: [["azithromycin", "if you are allergic to azithromycin, erythromycin, any macrolide or ketolide antibiotic"]] },
      { t: "قول للطبيب قبل أول جرعة لو عندك مشكلة في ضربات القلب أو الكبد أو وهن عضلي، أو بتاخد وارفارين أو ديجوكسين أو دوا كوليسترول.", src: [["azithromycin", "heart problems (e.g. problems with your heart rhythm or cardiac insufficiency)"], ["azithromycin", "liver problems: your doctor may need to monitor your liver function or stop the treatment"], ["azithromycin", "localised muscle weakness (myasthenia gravis), as the symptoms of this disease may worsen during treatment"], ["azithromycin", "Warfarin or similar medicines used to thin the blood (anticoagulants)"], ["azithromycin", "Digoxin (to treat heart diseases)"], ["azithromycin", "Atorvastatin and other medicines from the statins group"]] },
    ],
    urgent: [
      { t: "ضربات قلب مش طبيعية، أو دوخة، أو إغماء.", src: [["azithromycin", "if you feel you have an abnormal heartbeat or palpitations, get dizzy or faint when taking Azithromycin."]] },
      { t: "صعوبة في النفس، أو ورم في الوش أو الزور، أو طفح فيه فقاقيع: وقّف الدوا.", src: [["azithromycin", "Stop taking this medicine and contact your doctor immediately"], ["azithromycin", "allergic reaction (e.g. difficulty in breathing, swelling of the face or throat, rash, blistering)"]] },
      { t: "إسهال شديد وقت العلاج أو بعده، أو اصفرار في العين أو الجلد.", src: [["azithromycin", "if you develop severe diarrhoea during or after treatment."], ["azithromycin", "if you develop signs of liver problems"]], note: "النشرة بتقول «علامات مشكلة في الكبد»، والاصفرار مثال من عندي." },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 11,
    ingredients: ["domperidone"],
    name: "دومبيريدون",
    forms: ["tab"],
    release: "plain",
    melts: true,
    use: { t: "للغثيان والترجيع.", src: [["domperidone", "This medicine is used to treat nausea (feeling sick) and vomiting (being sick)"]] },
    how: [
      { t: "خده قبل الأكل.", src: [["domperidone", "Take Epzit before meals, as when taken after meals, the absorption of the medicine is"]] },
      { t: "ما تاخدوش أكتر من 7 أيام من غير ما ترجع للطبيب.", src: [["domperidone", "Do not take Epzit for longer than 7 days without consulting your doctor."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر، ${NO_DOUBLE}`, src: [["domperidone", "Take your medicine as soon as you remember."], ["domperidone", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك ضعف في عضلة القلب، أو مرض في الكبد، أو براز أسود، أو ورم في الغدة النخامية.", src: [["domperidone", "have or had a problem where your heart cannot pump the blood round your body"], ["domperidone", "have a moderate or severe liver disease."], ["domperidone", "have black, tarry bowel motions (stools) or notice blood in your bowel motions."], ["domperidone", "have a tumour of the pituitary gland (prolactinoma)"]] },
      { t: "ما تاخدوش مع كلاريثروميسين أو إريثروميسين أو كيتوكونازول. وقول للصيدلي على كل أدويتك، خصوصاً لو سنك فوق 60.", src: [["domperidone", "Bacterial infections,specifically erythromycin, clarithromycin, telithromycin,"], ["domperidone", "Fungal infections such as azole anti-fungals, specifically oral ketoconazole,"], ["domperidone", "This risk may be more likely in those over 60 years old or taking doses higher than 30 mg per day."]] },
      { t: "مش للأطفال أقل من 12 سنة.", src: [["domperidone", "or in any children less than 12 years of age, as it is not effective in these age groups."]] },
    ],
    urgent: [
      { t: "ضربات قلب سريعة أو مش طبيعية، أو صعوبة في النفس، أو إغماء، أو تشنج: وقّف الدوا.", src: [["domperidone", "You have a very fast or unusual heartbeat. This could be a sign of a life-threatening heart problem."], ["domperidone", "loss of consciousness. Treatment with Epzit should be stopped."], ["domperidone", "You have a fit (seizure)."]] },
      { t: "حركات غصب عنك في العين أو اللسان أو الرقبة، أو ورم في الوش أو الزور: وقّف الدوا.", src: [["domperidone", "You notice any uncontrolled movements. These include irregular eye movements, unusual movements of the tongue,"], ["domperidone", "You get swelling of the hands, feet, ankles, face, lips or throat which may cause difficulty in swallowing or breathing."]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 12,
    ingredients: ["cetirizine"],
    name: "سيتريزين",
    forms: ["tab"],
    release: "plain",
    use: { t: "لأعراض حساسية الأنف والعين، وللأرتيكاريا.", src: [["cetirizine", "for the relief of nasal and ocular symptoms of seasonal and perennial allergic rhinitis."], ["cetirizine", "for the relief of urticaria."]] },
    how: [{ t: "ابلعه بكوباية مية، مع الأكل أو من غيره.", src: [["cetirizine", "The tablets need to be swallowed with a glass of liquid."], ["cetirizine", "Food does not affect absorption of Cetirizine hydrochloride."]] }],
    care: [
      { t: "ممكن ينعّس. شوف تأثيره عليك قبل السواقة، وابعد عن الكحول.", src: [["cetirizine", "Somnolence (sleepiness)"], ["cetirizine", "You should closely observe your response to the drug"], ["cetirizine", "it is recommended to avoid taking Cetirizine hydrochloride with alcohol."]] },
      { t: "قول للصيدلي قبل ما تاخده لو عندك مرض شديد في الكلى، أو صرع، أو صعوبة في التبول.", src: [["cetirizine", "if you have a severe kidney disease requiring dialysis"], ["cetirizine", "If you are an epileptic patient or a patient at risk of convulsions"], ["cetirizine", "If you have problems passing urine"]] },
      { t: "لو هتعمل اختبار حساسية، اسأل الطبيب توقفه قبلها بقد إيه.", src: [["cetirizine", "If you are scheduled for allergy testing, ask your doctor"], ["cetirizine", "This medicine may affect your allergy test results."]] },
      { t: "ممكن الهرش يرجع لما توقفه. لو كان شديد، ارجع للطبيب.", src: [["cetirizine", "Rarely, pruritus (intense itching) and/or urticaria (hives) may return if you stop taking Cetirizine hydrochloride."]], note: "«ارجع للطبيب» من عندي." },
    ],
    urgent: [{ t: "ورم في الوش أو الزور، أو صعوبة في النفس: وقّف الدوا.", src: [["cetirizine", "you must stop taking the medicine and speak to your doctor straight away if you notice them"], ["cetirizine", "serious allergic reaction which causes swelling of the face or throat."]], note: "«صعوبة في النفس» من عندي." }],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 13,
    ingredients: ["bisoprolol"],
    name: "بيزوبرولول",
    forms: ["tab"],
    release: "plain",
    use: { t: "للضغط العالي، والذبحة الصدرية، وضعف عضلة القلب المستقر.", src: [["bisoprolol", "Bisoprolol tablets are also used to treat high blood pressure (hypertension) and Angina pectoris (chest pain)."], ["bisoprolol", "Bisoprolol is used to treat stable chronic heart failure."]] },
    how: [
      { t: "خده الصبح بالمية، مع الأكل أو من غيره، ومن غير مضغ.", src: [["bisoprolol", "Take the tablet with some water in the morning, with or without food."], ["bisoprolol2", "Swallow the tablet whole with some water and do not chew or crush them."]] },
      { t: "ما توقفوش فجأة من نفسك: حالتك ممكن تسوء جداً. ارجع للطبيب الأول.", src: [["bisoprolol", "Do not stop taking your tablets suddenly unless on your doctor's advice, otherwise your condition could become much worse."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر وكمّل تاني يوم عادي، ${NO_DOUBLE}`, src: [["bisoprolol", "If you forget to take a dose take it as soon as you remember, but do not take two doses at the same time."]] },
    ],
    care: [
      { t: "قول للطبيب قبل ما تاخده لو عندك ربو أو مشكلة في الصدر.", src: [["bisoprolol", "Have severe asthma or breathing problems."], ["bisoprolol2", "have asthma or chronic lung disease"]] },
      { t: "لو عندك سكر: ممكن يخبّي علامات هبوط السكر، فقيس أكتر.", src: [["bisoprolol2", "have diabetes. Bisoprolol fumarate can hide the symptoms of low blood sugar"]], note: "«فقيس أكتر» من عندي." },
      { t: "ممكن يتعبك أو يدوّخك. لو حصل، ما تسوقش.", src: [["bisoprolol2", "These tablets may make you feel tired, drowsy or dizzy."], ["bisoprolol2", "If you suffer from these side effects, do not operate vehicles and/or machines."]] },
    ],
    urgent: [{ t: "دوخة أو ضعف شديد، أو صعوبة في النفس، أو نبضك بقى بطيء.", src: [["bisoprolol", "If you feel dizzy or weak, or have breathing difficulties please contact your doctor as soon as possible."], ["bisoprolol2", "Slowing of heart rate"]] }],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 14,
    ingredients: ["amlodipine"],
    name: "أملوديبين",
    forms: ["tab", "cap"],
    release: "plain",
    use: { t: "للضغط العالي والذبحة الصدرية. ما بيوقّفش ألم صدر بدأ خلاص.", src: [["amlodipine", "Amlodipine is used to treat high blood pressure (hypertension)"], ["amlodipine", "a certain type of chest pain called angina"], ["amlodipine", "This medicine does not provide immediate relief of chest pain from angina."]] },
    how: [
      { t: "خده في نفس الميعاد كل يوم بالمية، قبل الأكل أو بعده.", src: [["amlodipine", "You should take this medicine at the same time each day with a drink of water."], ["amlodipine", "This medicine can be used before or after food and drinks."]] },
      { t: "كمّل عليه، وما توقفوش من غير ما ترجع للطبيب.", src: [["amlodipine", "It is important to keep taking the tablets."], ["amlodipine", "Your condition may return if you stop using this medicine before you are advised."]] },
      { t: `لو نسيت جرعة، سيبها خالص وخد اللي بعدها في ميعادها، ${NO_DOUBLE}`, src: [["amlodipine", "If you forget to take a tablet, leave out that dose completely."], ["amlodipine", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ابعد عن الجريب فروت وعصيره.", src: [["amlodipine", "Grapefruit juice and grapefruit should not be consumed by people who are taking Amlodipine."]] },
      { t: "ممكن يعمل ورم في الكاحل، أو صداع، أو سخونة في الوش. لو ضايقك، ارجع للطبيب.", src: [["amlodipine", "Ankle swelling"], ["amlodipine", "Headache, dizziness, sleepiness (especially at the beginning of treatment)"], ["amlodipine", "Palpitations (awareness of your heart beat), flushing"]] },
      { t: "لو دوّخك أو تعبك، ما تسوقش.", src: [["amlodipine", "If the tablets make you feel sick, dizzy or tired, or give you a headache, do not drive or use machines"]] },
    ],
    urgent: [
      { t: "ألم في الصدر، أو صعوبة في النفس، أو ضربات قلب مش طبيعية.", src: [["amlodipine", "Sudden wheeziness, chest pain, shortness of breath or difficulty in breathing"], ["amlodipine", "Heart attack, abnormal heart beat"]] },
      { t: "ورم في الوش أو اللسان أو الزور، أو طفح شديد، أو ألم شديد في البطن والضهر.", src: [["amlodipine", "Swelling of eyelids, face or lips"], ["amlodipine", "Swelling of the tongue and throat which causes great difficulty breathing"], ["amlodipine", "Severe skin reactions including intense skin rash, hives, reddening of the skin over your whole body, severe itching,"], ["amlodipine", "Inflamed pancreas which may cause severe abdominal and back pain accompanied with feeling very unwell"]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 15,
    ingredients: ["atorvastatin"],
    name: "أتورفاستاتين",
    forms: ["tab"],
    release: "plain",
    use: { t: "بينزّل الكوليسترول والدهون الثلاثية في الدم.", src: [["atorvastatin", "Atorvastatin tablets is used to lower lipids known as cholesterol and triglycerides in the blood"]] },
    how: [
      { t: "ابلعه بالمية في أي وقت من اليوم، مع الأكل أو من غيره.", src: [["atorvastatin", "should be swallowed whole with a drink of water"], ["atorvastatin", "can be taken at any time of day, with or without food"]] },
      { t: "ما توقفوش من نفسك، اسأل الطبيب الأول.", src: [["atorvastatin", "wish to stop your treatment, ask your doctor or pharmacist"]] },
      { t: `لو نسيت جرعة، خد اللي بعدها في ميعادها، ${NO_DOUBLE}`, src: [["atorvastatin", "just take your next scheduled dose at the correct time"], ["atorvastatin", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ممنوع في الحمل والرضاعة، أو لو بتخططي لحمل.", src: [["atorvastatin", "Do not take atorvastatin if you are pregnant, or if you are trying to become pregnant."], ["atorvastatin", "Do not take atorvastatin if you are breast-feeding."]] },
      { t: "قول للطبيب لو عندك مرض في الكبد، أو كتب لك كلاريثروميسين أو إريثروميسين أو حمض الفوسيديك.", src: [["atorvastatin", "if you have or have ever had a disease which affects the liver"], ["atorvastatin", "erythromycin, clarithromycin, telithromycin, ketoconazole"], ["atorvastatin", "if you are taking or have taken in the last 7 days a medicine called fusidic acid"]] },
      { t: "ما تكترش من عصير الجريب فروت.", src: [["atorvastatin", "Do not take more than one or two small glasses of grapefruit juice per day"]] },
    ],
    urgent: [
      { t: "ألم أو ضعف في العضلات، خصوصاً مع سخونية أو تعب عام أو بول لونه بني محمر: وقّف الدوا.", src: [["atorvastatin", "Muscle weakness, tenderness, pain, rupture or red-brown discolouration of urine and particularly, if at the same time,"], ["atorvastatin", "you feel unwell or have a high temperature it may be caused by an abnormal muscle breakdown (rhabdomyolysis)."]] },
      { t: "ورم في الوش أو الزور، أو طفح فيه فقاقيع: وقّف الدوا.", src: [["atorvastatin", "Serious allergic reaction which causes swelling of the face, tongue and throat that can cause great difficulty in breathing."], ["atorvastatin", "Serious illness with severe peeling and swelling of the skin, blistering of the skin, mouth, eyes, genitals and fever."]] },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 16,
    ingredients: ["clopidogrel"],
    name: "كلوبيدوجريل",
    forms: ["tab"],
    release: "plain",
    use: { t: "بيمنع تكوّن الجلطات في الشرايين.", src: [["clopidogrel", "Plavix is taken by adults to prevent blood clots (thrombi) forming in hardened blood vessels (arteries)"]] },
    how: [
      { t: "خده في نفس الميعاد كل يوم، مع الأكل أو من غيره.", src: [["clopidogrel", "is one 75 mg tablet of Plavix per day to be taken orally with or without food, and at the same time each day."]] },
      { t: "ما توقفوش إلا لو الطبيب قال لك.", src: [["clopidogrel", "Do not stop the treatment unless your doctor tells you so."]] },
      { t: `لو نسيت جرعة وافتكرت قبل 12 ساعة، خدها على طول. بعد 12 ساعة، استنى اللي بعدها، ${NO_DOUBLE}`, src: [["clopidogrel", "If you forget to take a dose of Plavix, but remember within 12 hours of your usual time, take your tablet straightaway"], ["clopidogrel", "If you forget for more than 12 hours, simply take the next single dose at the usual time."]] },
    ],
    care: [
      { t: "ما تاخدوش لو عندك نزيف أو قرحة بتنزف، أو مرض شديد في الكبد.", src: [["clopidogrel", "If you have a medical condition that is currently causing bleeding such as a stomach ulcer or bleeding within the brain."], ["clopidogrel", "If you suffer from severe liver disease."]] },
      { t: "اسأل الصيدلي قبل أي مسكّن أو دوا حموضة، خصوصاً أوميبرازول وإيزوميبرازول.", src: [["clopidogrel", "omeprazole or esomeprazole, medicines to treat upset stomach,"], ["clopidogrel", "a non-steroidal anti-inflammatory medicine, usually used to treat painful and/or inflammatory conditions of muscle or joints,"], ["fda:clopidogrel/i", "Avoid concomitant use of clopidogrel with omeprazole or esomeprazole."]] },
      { t: "الجرح ممكن ياخد وقت أطول لحد ما يقف. وقول لدكتور الأسنان أو الجراح إنك بتاخده.", src: [["clopidogrel", "If you cut or injure yourself, it may take longer than usual for bleeding to stop."], ["clopidogrel", "You should tell your doctor if a surgery (including dental) is planned."]] },
    ],
    urgent: [
      { t: "نزيف مش بيقف، أو براز أسود، أو دم في البول.", src: [["clopidogrel", "Bleeding may occur as bleeding in the stomach or bowels, bruising,"], ["clopidogrel", "blood in the urine."]], note: "«براز أسود» علامة نزيف المعدة، من عندي." },
      { t: "سخونية أو تعب شديد جداً، أو اصفرار في العين أو الجلد، أو ورم في البق أو طفح.", src: [["clopidogrel", "fever, signs of infection or extreme tiredness."], ["clopidogrel", "signs of liver problems such as yellowing of the skin and/or the eyes (jaundice)"]], note: "ورم البق والطفح في النشرة، بس اتنقلوا بالمعنى مش بالنص." },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 17,
    ingredients: ["metformin"],
    name: "ميتفورمين (العادي والممتد المفعول)",
    forms: ["tab"],
    release: "any",
    use: { t: "لعلاج السكر من النوع التاني.", src: [["metformin", "Metformin film-coated tablets is used to treat patients with type 2 diabetes"]] },
    how: [
      { t: "خده مع الأكل أو بعده، وابلعه بكوباية مية من غير مضغ ولا طحن.", src: [["metformin", "Take this medicine during or after a meal."], ["metformin", "Do not crush or chew the tablets."], ["metforminXr", "Swallow the tablets whole with a glass of water, do not chew."], ["metforminXr", "Always take the tablets with food."]] },
      { t: `لو نسيت جرعة، خد اللي بعدها في ميعادها، ${NO_DOUBLE}`, src: [["metformin", "Take the next dose at the usual time."], ["metformin", "Do not take a double dose to make up for a forgotten dose."]], note: "نشرة الممتد المفعول بتقول خدها أول ما تفتكر مع أكل. كتبت الأكثر أماناً للنوعين." },
    ],
    care: [
      { t: "ممكن يعمل غثيان أو إسهال في الأول.", src: [["metformin", "digestive problems such as feeling sick (nausea), being sick (vomiting), diarrhoea"], ["metformin", "These side effects most often happen at the beginning of the treatment"]] },
      { t: "وقّفه مؤقتاً وكلّم الطبيب لو جالك ترجيع أو إسهال شديد أو سخونية، أو ما بتشربش كفاية.", src: [["metformin", "Stop taking Metformin film-coated tablets for a short time if you have a condition that may be associated with dehydration"], ["metformin", "such as severe vomiting, diarrhoea, fever, exposure to heat"]] },
      { t: "قول إنك بتاخده قبل أي عملية أو أشعة بالصبغة. وابعد عن الكحول الكتير.", src: [["metformin", "If you need to have an injection of a contrast medium that contains iodine into your bloodstream"], ["metformin", "If you need to have major surgery you must stop taking this medicine during and for some time after the procedure."], ["metformin", "Avoid excessive alcohol intake while taking Metformin film-coated tablets"]] },
      { t: "لو بتاخد معاه أنسولين أو دوا سكر تاني، خلي بالك من هبوط السكر.", src: [["metformin", "together with other medicines to treat diabetes (such as sulphonylureas, insulin or meglitinides)"], ["metformin", "there is a risk of hypoglycaemia"]] },
    ],
    urgent: [{ t: "ترجيع مع مغص أو تقلصات في العضلات، وتعب شديد، وصعوبة في النفس: وقّف الدوا وروح المستشفى.", src: [["metformin", "Stop taking Metformin film-coated tablets and contact a doctor or the nearest hospital immediately"], ["metformin", "stomach ache (abdominal pain)"], ["metformin", "muscle cramps"], ["metformin", "a general feeling of not being well with severe tiredness"], ["metformin", "difficulty in breathing"]] }],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 18,
    ingredients: ["gliclazide"],
    name: "جليكلازيد ممتد المفعول (MR)",
    forms: ["tab"],
    release: "slow",
    use: { t: "لعلاج السكر من النوع التاني.", src: [["gliclazide", "Diamicron 30 mg MR is used in a certain form of diabetes (type 2 diabetes mellitus) in adults,"]] },
    how: [
      { t: "خده مع الفطار بكوباية مية، من غير مضغ ولا طحن.", src: [["gliclazide", "Take your tablet(s) with a glass of water at breakfast time (and preferably at the same time each day)."], ["gliclazide", "Swallow your tablets whole. Do not chew them."]], note: "«ولا طحن» من عندي، لأنه ممتد المفعول. وما كتبتش «ابلعه صحيح» لأن فيه أقراص 60 عليها علامة للقسمة." },
      { t: "لازم تاكل بعد ما تاخده، وما تفوّتش وجبات.", src: [["gliclazide", "You must always eat a meal after taking your tablet(s)."], ["gliclazide", "if you take meals irregularly or skip meals altogether,"]] },
      { t: `لو نسيت جرعة، خد اللي بعدها في ميعادها، ${NO_DOUBLE}`, src: [["gliclazide", "take the next dose at the usual time. Do not take a double dose to make up for a forgotten dose."]] },
      { t: "ما توقفوش من غير ما ترجع للطبيب.", src: [["gliclazide", "you should discuss with your doctor before stopping this medicinal product."]] },
    ],
    care: [
      { t: "علامات هبوط السكر: عرق، رعشة، جوع شديد، ضربات قلب سريعة، قلة تركيز. خد سكر أو عصير محلّى على طول. محليات الدايت مش بتنفع.", src: [["gliclazide", "sweating, clammy skin, anxiety, fast or irregular heart beat, high blood pressure"], ["gliclazide", "headache, intense hunger, nausea, vomiting, weariness, sleep disorders, restlessness, aggressiveness,"], ["gliclazide", "poor concentration, reduced alertness and reaction time"], ["gliclazide", "consume some form of sugar, for instance glucose tablets, sugar cubes, sweet juice, sweetened tea."], ["gliclazide", "Remember that artificial sweeteners are not effective."]] },
      { t: "خلي معاك سكر دايماً، وابعد عن الكحول.", src: [["gliclazide", "always carry some form of sugar with you"], ["gliclazide", "Drinking alcohol is not recommended as it can alter the control of your diabetes in an unpredictable manner."]] },
      { t: "ما تاخدوش لو عندك سكر النوع الأول، أو مرض شديد في الكلى أو الكبد، أو بتستعمل ميكونازول، أو بترضّعي.", src: [["gliclazide", "if you have insulin-dependent diabetes (type 1);"], ["gliclazide", "if you have severe kidney or liver disease;"], ["gliclazide", "if you are taking medicines to treat fungal infections (miconazole)"], ["gliclazide", "if you are breast-feeding"]] },
    ],
    urgent: [{ t: "السكر واطي ومش بيتحسن بعد السكر أو بيرجع ينزل، أو المريض فقد الوعي.", src: [["gliclazide", "Please contact your doctor or the nearest hospital if taking sugar does not help or if the symptoms recur."], ["gliclazide", "If an episode of low blood sugar is severe or prolonged, even if it is temporarily controlled by eating sugar,"], ["gliclazide", "you should seek immediate medical attention."]], note: "«فقد الوعي» من عندي، حالة هبوط شديد." }],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 19,
    ingredients: ["levothyroxine"],
    name: "ليفوثيروكسين",
    forms: ["tab"],
    release: "plain",
    use: { t: "بيعوّض هرمون الغدة الدرقية الناقص.", src: [["levothyroxine", "Levothyroxine Tablets are used to replace the thyroxine that your thyroid gland cannot produce"]] },
    how: [
      { t: "على معدة فاضية بمية كتير، قبل الفطار بنص ساعة لساعة.", src: [["levothyroxine", "Swallow the tablets with plenty of water."], ["levothyroxine", "You should usually take your tablets before breakfast or your first meal of the day."], ["fda:levothyroxine/d", "Administer once daily, preferably on an empty stomach, one-half to one hour before breakfast."]] },
      { t: "سيب 4 ساعات بينه وبين الحديد أو الكالسيوم أو دوا الحموضة.", src: [["fda:levothyroxine/d", "Administer at least 4 hours before or after drugs that are known to interfere with absorption."], ["levothyroxine", "medicines containing iron that are taken by mouth."]] },
      { t: "ما توقفوش من غير ما الطبيب يقول لك.", src: [["levothyroxine", "Do not stop taking the tablets unless your doctor has told you to do so."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر. لو ميعاد اللي بعدها قرّب، سيبها، ${NO_DOUBLE}`, src: [["levothyroxine", "If you forget to take a dose take it as soon as you remember unless it is nearly time for your next dose."], ["levothyroxine", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "اعمل تحاليل الدم في ميعادها، عشان الطبيب يظبط الجرعة.", src: [["levothyroxine", "your doctor will want you to have regular blood tests to see how well the medicine is working."]] },
      { t: "قول للطبيب لو عندك مشكلة في القلب أو ضغط عالي، أو لو بقيتي حامل.", src: [["levothyroxine", "if you suffer from heart problems including angina, coronary artery disease or high blood pressure."], ["levothyroxine", "ask your doctor or pharmacist for advice before taking this medicine."]] },
      { t: "مش دوا تخسيس.", src: [["levothyroxine", "Thyroid hormones are not suitable for weight reduction."]] },
    ],
    urgent: [{ t: "ألم في الصدر، أو ضربات قلب سريعة أو مش منتظمة.", src: [["levothyroxine", "chest pain (angina), pounding, irregular or fast heartbeat"]] }],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  {
    n: 20,
    ingredients: ["prednisolone"],
    name: "بريدنيزولون",
    forms: ["tab"],
    release: "plain",
    melts: true,
    use: { t: "كورتيزون لحالات كتير زي ما الطبيب حدد.", src: [["prednisolone", "Prednisolone is a steroid medicine, prescribed for many different conditions, including serious illnesses"]] },
    how: [
      { t: "خده مع الأكل أو بعده. لو مرة واحدة في اليوم، يبقى الصبح بعد الفطار.", src: [["prednisolone", "Take your tablets with or after food."], ["prednisolone", "as a single dose in the morning after breakfast"]] },
      { t: "ما توقفوش فجأة: ممكن الطبيب يقلل الجرعة بالتدريج.", src: [["prednisolone", "Do not stop taking this medicine without talking to your doctor – you may need to reduce the dose gradually"], ["prednisolone", "If treatment is stopped too quickly it can lead to severe problems of the adrenal gland."]] },
      { t: `لو نسيت جرعة، خدها أول ما تفتكر، ${NO_DOUBLE}`, src: [["prednisolone", "If you forget a dose, take it as soon as you remember."], ["prednisolone", "Do not take a double dose to make up for a forgotten dose."]] },
    ],
    care: [
      { t: "ابعد عن أي حد عنده جديري أو حزام ناري أو حصبة. لو خالطت حد، كلّم الطبيب على طول.", src: [["prednisolone", "Keep away from people who have chicken-pox or shingles, if you have never had them."], ["prednisolone", "Measles: Keep away from people who have measles."], ["prednisolone", "If you do come into contact with chicken pox or shingles, see your doctor straight away."]] },
      { t: "قول للطبيب لو عندك سكر أو ضغط عالي أو ضعف في القلب، وقبل أي تطعيم.", src: [["prednisolone", "diabetes or a history of diabetes in your family"], ["prednisolone", "high blood pressure or heart failure"], ["prednisolone", "You must tell your doctor or nurse that you are taking a steroid before you are given any vaccinations."]] },
      { t: "اسأل الصيدلي قبل أي مسكّن زي الأسبرين أو الإيبوبروفين.", src: [["prednisolone", "aspirin and other non-steroidal anti-inflammatory drugs (NSAIDs) for example ibuprofen and indometacin"]] },
    ],
    urgent: [
      { t: "تعبت بأي شكل: كمّل الدوا وروح للطبيب على طول.", src: [["prednisolone", "If you feel unwell in any way, keep taking your tablets, but see your doctor straight away"]] },
      { t: "اكتئاب أو تقلب شديد في المزاج أو أفكار إنك تأذي نفسك.", src: [["prednisolone", "feeling depressed, including thinking about suicide."]] },
      { t: "براز أسود أو ترجيع فيه دم، أو ورم في الوش أو صعوبة في النفس.", src: [["prednisolone", "stomach ulcers with bleeding or perforation"], ["prednisolone", "Puffy, swollen face, tongue or body, which may cause shortness of breath, shock and collapse."]], note: "«براز أسود أو ترجيع فيه دم» علامات نزيف القرحة، من عندي." },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-22",
  },
  ...CARD_TEXTS_2,
];
