// دليل الدواء — جدول قواعد الجرعة التلقائية (قرارات هادي 20-12-2026): الدفعة الأولى المضادات الحيوية للأطفال،
// والتانية خافض الحرارة والمسكن (باراسيتامول بجدول النشرة، إيبوبروفين بالكيلو)، والتالتة مضادات الحساسية (جرعة ثابتة
// بالسن، واللوراتادين بالسن والوزن).
// Sources, in this order: (1) the FDA label file the site already carries (public/fda/l/<label>.json) — `quote` /
// `limitQuote` are its own sentences, word for word (tests/dawa-dosing.test.ts checks they are in the file);
// (2) other OFFICIAL pages only (a full FDA label PDF, the UK SmPC on medicines.org.uk) in `sources`, with the link,
// the page's revision date and a short piece of it word for word. No blogs, drug-info sites or AI summaries.
// When sources disagree the SAFER number is taken (هادي, 20-12-2026): the lower ceiling, the older minimum age.
// A rule is shown on the site ONLY when `reviewed` is true: هادي (صيدلي) reviews each one and sets reviewed /
// reviewedBy / reviewedAt. Nothing is written from memory or by AI. A drug without a usable source keeps `needsSource`
// and no options.

/** An official source outside the label files the site carries (a full FDA label PDF, a UK SmPC on the emc). Only
 *  official pages: no blogs, no drug-info sites, no AI summaries. `quote` is a SHORT piece of the page, word for word
 *  (the tests can't open the page: هادي checks it on the link). */
export interface WebSource {
  org: "FDA" | "UK SmPC";
  title: string;
  url: string;
  /** the page's own revision date */
  revised: string;
  quote: string;
  /** what this source gave (Arabic) */
  gives: string;
}

/** One row of a label's dosing chart: this weight OR this age → this dose (mg). Weight first, as the labels say. */
export interface DoseBand {
  minKg: number;
  /** up to, not including (the next band starts here) */
  maxKg: number;
  minAgeMonths: number;
  /** up to, not including */
  maxAgeMonths: number;
  mg: number;
  /** a starting dose that may be raised (cetirizine 2.5 mg once a day «can be increased to a maximum dose of 5 mg per
   *  day»): the most mg in a day, given as two doses 12 hours apart */
  upToMgPerDay?: number;
  /** Arabic, for the result line («2–3 سنين / 11–16 كجم») */
  label: string;
}

export interface DoseOption {
  id: string;
  /** Arabic name of the use (otitis, severe …) */
  label: string;
  /** mg per kg, low–high (the same twice for a single number); absent for a `table` option */
  mgPerKg?: readonly [number, number];
  /** a fixed dose in mg by weight (first) or age, as the paracetamol labels give it; mgPerKg is not used then */
  table?: readonly DoseBand[];
  /** how a chart row is chosen: «weightOrAge» (default — the weight when typed, otherwise the age: paracetamol),
   *  «age» (the age only: antihistamines; the weight plays no part), «both» (the age AND the weight: loratadine 6–11
   *  years ≤ 30 kg 5 mg, > 30 kg 10 mg — with no weight typed the LOWER dose of that age is taken) */
  match?: "weightOrAge" | "age" | "both";
  /** «every 4–6 hours as needed»: the hours between doses (low–high), instead of 24 ÷ times */
  everyHours?: readonly [number, number];
  /** with everyHours: the most doses in 24 hours (`times` is then [this]) */
  maxDosesPerDay?: number;
  /** a ceiling per kg per day (ibuprofen 30 mg/kg/day): fewer doses a day when one dose is big */
  maxMgPerKgDay?: number;
  /** the mg/kg is for the whole day (divided) or for one dose */
  per: "day" | "dose";
  /** doses a day the label gives (the first is the default) */
  times: readonly number[];
  /** how long, as the label says, in Arabic */
  days?: string;
  /** a different first-day dose (azithromycin 10 then 5) in mg/kg */
  firstDayMgPerKg?: number;
  /** the label's own ceilings */
  maxMgPerDay?: number;
  maxMgPerDose?: number;
  /** youngest age for this use, months (when stricter than the rule) */
  minAgeMonths?: number;
  /** oldest age for this use, months (the newborn dose of amoxicillin/clavulanate: under 3 months) */
  maxAgeMonths?: number;
  /** a short Arabic note the pharmacist must see */
  note?: string;
  /** the sentence of the label file the site carries (public/fda/l/<label>.json), word for word; absent only when
   *  the dose comes from `sources` (the label we carry doesn't have it) */
  quote?: string;
  /** the label file's own sentence for the ceiling (maxMgPerDay / maxMgPerDose), word for word, when it isn't in
   *  `quote` (the adult dose of the same use, «up to 4 grams daily» …) */
  limitQuote?: string;
  /** other official sources; when they disagree the safer number is taken (the lower ceiling, the older minimum age) */
  sources?: readonly WebSource[];
  /** the label's ceiling for the first-day dose (azithromycin 10 mg/kg on day 1) */
  maxFirstDayMg?: number;
}

export interface DoseRule {
  /** FDA ingredient key (as in public/fda/index.json) */
  key: string;
  /** the label file this rule was read from (public/fda/l/<label>.json) */
  label: string;
  /** Arabic display name */
  name: string;
  /** the dose is counted on one ingredient of a combination (trimethoprim of co-trimoxazole) */
  component?: string;
  minAgeMonths: number;
  /** youngest age the label covers is fine but the oldest is limited (cefdinir through 12 years) */
  maxAgeMonths?: number;
  /** from this weight the label says: the adult dose */
  adultKg: number | null;
  /** a concentration this high is the drops of this drug, not its syrup (paracetamol drops 100 mg/ml vs syrup ≤ 50) */
  dropsFromMgPerMl?: number;
  /** the strengths this drug is sold in (mg per ml): any other is flagged «اتأكد من العلبة» (a catalog name like
   *  «epirizine 5mg/ml syrup» that should read 5 mg/5 ml would otherwise give a fifth of the dose) */
  usualMgPerMl?: readonly number[];
  /** sources for the rule-wide numbers (adult weight, ages) when not in the label file */
  sources?: readonly WebSource[];
  options: readonly DoseOption[];
  /** why there is no rule yet (no usable sentence in the label we carry) */
  needsSource?: string;
  reviewed: boolean;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export const DOSE_RULES: readonly DoseRule[] = [
  {
    key: "amoxicillin",
    label: "amoxicillin.oral-liquid",
    name: "أموكسيسيلين",
    minAgeMonths: 3,
    adultKg: 40,
    options: [
      {
        id: "mild12",
        label: "خفيف أو متوسط (أنف وأذن وحنجرة، جلد، مسالك) — كل 12 ساعة",
        mgPerKg: [25, 25],
        per: "day",
        times: [2],
        quote: "Mild/Moderate 500 mg every 12 hours or 250 mg every 8 hours 25 mg/kg/day in divided doses every 12 hours or 20 mg/kg/day in divided doses every 8 hours",
        maxMgPerDose: 500,
      },
      {
        id: "mild8",
        label: "خفيف أو متوسط — كل 8 ساعات",
        mgPerKg: [20, 20],
        per: "day",
        times: [3],
        quote: "Mild/Moderate 500 mg every 12 hours or 250 mg every 8 hours 25 mg/kg/day in divided doses every 12 hours or 20 mg/kg/day in divided doses every 8 hours",
        maxMgPerDose: 250,
      },
      {
        id: "severe12",
        label: "شديد، أو الجهاز التنفسي السفلي — كل 12 ساعة",
        mgPerKg: [45, 45],
        per: "day",
        times: [2],
        quote: "Severe 875 mg every 12 hours or 500 mg every 8 hours 45 mg/kg/day in divided doses every 12 hours or 40 mg/kg/day in divided doses every 8 hours",
        maxMgPerDose: 875,
      },
      {
        id: "severe8",
        label: "شديد، أو الجهاز التنفسي السفلي — كل 8 ساعات",
        mgPerKg: [40, 40],
        per: "day",
        times: [3],
        quote: "Severe 875 mg every 12 hours or 500 mg every 8 hours 45 mg/kg/day in divided doses every 12 hours or 40 mg/kg/day in divided doses every 8 hours",
        maxMgPerDose: 500,
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "azithromycin",
    label: "azithromycin.oral-liquid",
    name: "أزيثرومايسين",
    minAgeMonths: 6,
    adultKg: 45,
    sources: [
      { org: "UK SmPC", title: "Zithromax 200 mg/5 ml Powder for Oral Suspension", url: "https://www.medicines.org.uk/emc/product/3006/smpc", revised: "07/2026", quote: "aged 6 months and older and weighing less than 45 kg", gives: "من 45 كجم جرعة الكبار" },
    ],
    options: [
      {
        id: "aom3",
        label: "التهاب الأذن الوسطى — 3 أيام",
        mgPerKg: [10, 10],
        per: "dose",
        times: [1],
        days: "3 أيام",
        quote: "Acute otitis media (6 months of age and older) 30 mg/kg as a single dose or 10 mg/kg once daily for 3 days",
        maxMgPerDay: 500,
        sources: [{ org: "UK SmPC", title: "Zithromax 200 mg/5 ml Powder for Oral Suspension", url: "https://www.medicines.org.uk/emc/product/3006/smpc", revised: "07/2026", quote: "should not exceed the adult daily dose of 500 mg", gives: "الجرعة اليومية متعديش 500 مجم" }],
      },
      {
        id: "aom1",
        label: "التهاب الأذن الوسطى — جرعة واحدة",
        mgPerKg: [30, 30],
        per: "dose",
        times: [1],
        days: "جرعة واحدة بس",
        quote: "Acute otitis media (6 months of age and older) 30 mg/kg as a single dose or 10 mg/kg once daily for 3 days",
        maxMgPerDay: 1500,
        sources: [{ org: "UK SmPC", title: "Zithromax 200 mg/5 ml Powder for Oral Suspension", url: "https://www.medicines.org.uk/emc/product/3006/smpc", revised: "07/2026", quote: "the maximum total dose of 1500 mg should not be exceeded", gives: "الجرعة الواحدة متعديش 1500 مجم" }],
      },
      {
        id: "cap5",
        label: "التهاب رئوي مكتسب من المجتمع — 5 أيام",
        mgPerKg: [5, 5],
        per: "dose",
        times: [1],
        days: "5 أيام (اليوم الأول جرعة أكبر)",
        firstDayMgPerKg: 10,
        quote: "Community-acquired pneumonia (6 months of age and older) 10 mg/kg as a single dose on Day 1 followed by 5 mg/kg once daily on Days 2 through 5.",
        maxMgPerDay: 500,
        maxFirstDayMg: 500,
        sources: [{ org: "UK SmPC", title: "Zithromax 200 mg/5 ml Powder for Oral Suspension", url: "https://www.medicines.org.uk/emc/product/3006/smpc", revised: "07/2026", quote: "should not exceed the adult daily dose of 500 mg", gives: "الجرعة اليومية متعديش 500 مجم" }],
      },
      {
        id: "sinus3",
        label: "التهاب الجيوب الأنفية — 3 أيام",
        mgPerKg: [10, 10],
        per: "dose",
        times: [1],
        days: "3 أيام",
        quote: "Acute bacterial sinusitis (6 months of age and older) 10 mg/kg once daily for 3 days.",
        maxMgPerDay: 500,
        sources: [{ org: "UK SmPC", title: "Zithromax 200 mg/5 ml Powder for Oral Suspension", url: "https://www.medicines.org.uk/emc/product/3006/smpc", revised: "07/2026", quote: "should not exceed the adult daily dose of 500 mg", gives: "الجرعة اليومية متعديش 500 مجم" }],
      },
      {
        id: "phar5",
        label: "التهاب البلعوم واللوز — 5 أيام",
        mgPerKg: [12, 12],
        per: "dose",
        times: [1],
        days: "5 أيام",
        minAgeMonths: 24,
        quote: "Pharyngitis/tonsillitis (2 years of age and older) 12 mg/kg once daily for 5 days.",
        maxMgPerDay: 500,
        sources: [{ org: "UK SmPC", title: "Zithromax 200 mg/5 ml Powder for Oral Suspension", url: "https://www.medicines.org.uk/emc/product/3006/smpc", revised: "07/2026", quote: "should not exceed the adult daily dose of 500 mg", gives: "الجرعة اليومية متعديش 500 مجم" }],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "cefixime",
    label: "cefixime.oral-liquid",
    name: "سيفيكسيم",
    minAgeMonths: 6,
    adultKg: 45,
    options: [
      {
        id: "daily",
        label: "مرة واحدة في اليوم أو على مرتين",
        mgPerKg: [8, 8],
        per: "day",
        times: [1, 2],
        quote: "The recommended dose is 8 mg/kg/day of the cefixime for oral suspension. This may be administered as a single daily dose or may be given in two divided doses, as 4 mg/kg every 12 hours.",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "cefadroxil",
    label: "cefadroxil.oral-liquid",
    name: "سيفادروكسيل",
    minAgeMonths: 0,
    adultKg: null,
    options: [
      {
        id: "uti",
        label: "التهاب المسالك البولية — كل 12 ساعة",
        mgPerKg: [30, 30],
        per: "day",
        times: [2],
        quote: "Children For urinary tract infections, the recommended daily dosage for children is 30 mg/kg/day in divided doses every 12 hours.",
        maxMgPerDay: 2000,
        limitQuote: "For all other urinary tract infections the usual dosage is 2 g per day in divided doses",
      },
      {
        id: "phar",
        label: "التهاب البلعوم واللوز أو القوباء",
        mgPerKg: [30, 30],
        per: "day",
        times: [1, 2],
        quote: "For pharyngitis, tonsillitis, and impetigo, the recommended daily dosage for children is 30 mg/kg/day in a single dose or in equally divided doses every 12 hours.",
        maxMgPerDay: 1000,
        limitQuote: "Treatment of group A beta-hemolytic streptococcal pharyngitis and tonsillitis— 1 g per day",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "cephalexin",
    label: "cephalexin.oral-liquid",
    name: "سيفالكسين",
    minAgeMonths: 13,
    adultKg: null,
    options: [
      {
        id: "usual",
        label: "الجرعة المعتادة",
        mgPerKg: [25, 50],
        per: "day",
        times: [2, 3, 4],
        days: "7 لـ 14 يوم",
        quote: "The recommended total daily dose of oral cephalexin for pediatric patients is 25 to 50 mg/kg given in equally divided doses for 7 to 14 days.",
        maxMgPerDay: 4000,
        limitQuote: "up to 4 grams daily in two to four equally divided doses",
      },
      {
        id: "otitis",
        label: "التهاب الأذن الوسطى",
        mgPerKg: [75, 100],
        per: "day",
        times: [2, 3, 4],
        quote: "For the treatment of otitis media, the recommended daily dose is 75 to 100 mg/kg given in equally divided doses.",
        maxMgPerDay: 4000,
        limitQuote: "up to 4 grams daily in two to four equally divided doses",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "clarithromycin",
    label: "clarithromycin.oral-liquid",
    name: "كلاريثرومايسين",
    minAgeMonths: 6,
    adultKg: null,
    options: [
      {
        id: "usual",
        label: "الجرعة المعتادة — 10 أيام",
        mgPerKg: [15, 15],
        per: "day",
        times: [2],
        days: "10 أيام",
        quote: "Pediatric Patients: Clarithromycin 15 mg/kg/day divided every 12 hours for 10 days ( 2.4 )",
        maxMgPerDose: 250,
        limitQuote: "The recommended daily dosage is 15 mg/kg/day divided every 12 hours for 10 days (up to the adult dose).",
        note: "أقصى حاجة جرعة الكبار المعتادة (250 مجم مرتين). الالتهابات الشديدة ممكن توصل 500 مجم مرتين بقرار الطبيب.",
        sources: [{ org: "UK SmPC", title: "Clarithromycin 125 mg/5ml suspension", url: "https://www.medicines.org.uk/emc/product/515/smpc", revised: "emc 23-06-2021", quote: "The usual dose is 250 mg twice daily.", gives: "جرعة الكبار المعتادة 250 مجم مرتين" }],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "metronidazole",
    label: "metronidazole",
    name: "مترونيدازول",
    minAgeMonths: 0,
    adultKg: null,
    options: [
      {
        id: "ameb",
        label: "الأميبا (حسب النشرة)",
        mgPerKg: [35, 50],
        per: "day",
        times: [3],
        days: "10 أيام",
        note: "الجملة دي في النشرة تحت علاج الأميبا. ما فيش في نشرة FDA اللي عندنا جرعة أطفال لاستخدامات تانية (اللاهوائيات اتضافت من النشرة البريطانية).",
        quote: "Pediatric patients: 35 to 50 mg/kg/24 hours, divided into three doses, orally for 10 days.",
        maxMgPerDay: 2250,
        limitQuote: "For acute intestinal amebiasis (acute amebic dysentery): 750 mg orally three times daily for 5 to 10 days.",
        sources: [{ org: "UK SmPC", title: "Metronidazole Rosemont 200mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/6690/smpc", revised: "22/12/2022", quote: "not to exceed 2400mg/day", gives: "الحد 2400 مجم/يوم (أخدنا الأقل: 2250 من FDA)" }],
      },
      {
        id: "anaer",
        label: "التهابات اللاهوائيات (8 أسابيع لـ 12 سنة) — كل 8 ساعات",
        mgPerKg: [20, 30],
        per: "day",
        times: [3],
        minAgeMonths: 2,
        maxAgeMonths: 155,
        maxMgPerDose: 400,
        days: "حوالي 7 أيام",
        note: "من النشرة البريطانية (نشرة FDA اللي عندنا مفيهاش جرعة أطفال للاستخدام ده). النشرة بتسمح كمان بجرعة واحدة في اليوم. ممكن تزيد لـ 40 مجم/كجم/يوم حسب شدة الالتهاب بقرار الطبيب. أقصى جرعة واحدة = جرعة الكبار (400 مجم).",
        sources: [
          { org: "UK SmPC", title: "Metronidazole Rosemont 200mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/6690/smpc", revised: "22/12/2022", quote: "The usual daily dose is 20 – 30mg/kg/day", gives: "20 لـ 30 مجم/كجم/يوم، مرة واحدة أو 7.5 مجم/كجم كل 8 ساعات" },
          { org: "UK SmPC", title: "Metronidazole Rosemont 200mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/6690/smpc", revised: "22/12/2022", quote: "800mg followed by 400mg at 8 hourly intervals", gives: "جرعة الكبار 400 مجم كل 8 ساعات" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "sulfamethoxazole+trimethoprim",
    label: "sulfamethoxazole+trimethoprim.oral-liquid",
    name: "سلفاميثوكسازول + تريميثوبريم (سبترين)",
    component: "trimethoprim",
    minAgeMonths: 2,
    adultKg: null,
    options: [
      {
        id: "uti",
        label: "التهاب المسالك البولية أو الأذن الوسطى — 10 أيام",
        mgPerKg: [8, 8],
        per: "day",
        times: [2],
        days: "10 أيام",
        note: "الحساب على التريميثوبريم (8 مجم/كجم/يوم)، والسلفا معاه 40 مجم/كجم/يوم.",
        quote: "The recommended dose for children with urinary tract infections or acute otitis media is 40 mg/kg sulfamethoxazole and 8 mg/kg trimethoprim per 24 hours, given in two divided doses every 12 hours for 10 days.",
        maxMgPerDose: 160,
        limitQuote: "The usual adult dosage in the treatment of urinary tract infections is four teaspoonfuls (20mL)",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "cefaclor",
    label: "cefaclor.oral-liquid",
    name: "سيفاكلور",
    minAgeMonths: 1,
    adultKg: null,
    options: [
      {
        id: "usual",
        label: "الجرعة المعتادة — كل 8 ساعات",
        mgPerKg: [20, 20],
        per: "day",
        times: [3],
        quote: "The usual recommended daily dosage for pediatric patients is 20 mg/kg/day in divided doses every 8 hours.",
      },
      {
        id: "serious",
        label: "التهابات أشد أو الأذن الوسطى — كل 8 ساعات",
        mgPerKg: [40, 40],
        per: "day",
        times: [3],
        maxMgPerDay: 1000,
        quote: "In more serious infections, otitis media, and infections caused by less susceptible organisms, 40 mg/kg/day are recommended, with a maximum dosage of 1 g/day.",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "erythromycin",
    label: "erythromycin.oral-liquid",
    name: "إريثرومايسين",
    minAgeMonths: 0,
    adultKg: null,
    options: [],
    needsSource:
      "متأجل بقرار هادي (20-12-2026): النشرة بتقول 30 لـ 50 مجم/كجم/يوم «in divided doses» من غير ما تحدد عدد المرات.",
    reviewed: false,
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    key: "cefdinir",
    label: "cefdinir.oral-liquid",
    name: "سيفدينير",
    minAgeMonths: 6,
    maxAgeMonths: 155,
    adultKg: null,
    options: [
      {
        id: "q12",
        label: "كل 12 ساعة",
        mgPerKg: [7, 7],
        per: "dose",
        times: [2],
        quote: "Acute Bacterial Otitis Media 7 mg/kg q12h or 14 mg/kg q24h",
        maxMgPerDay: 600,
        limitQuote: "the total daily dose for all infections is 14 mg/kg, up to a maximum dose of 600 mg per day.",
      },
      {
        id: "q24",
        label: "مرة واحدة في اليوم",
        mgPerKg: [14, 14],
        per: "dose",
        times: [1],
        quote: "Acute Bacterial Otitis Media 7 mg/kg q12h or 14 mg/kg q24h",
        maxMgPerDay: 600,
        limitQuote: "the total daily dose for all infections is 14 mg/kg, up to a maximum dose of 600 mg per day.",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "amoxicillin+clavulanate",
    label: "amoxicillin+clavulanate.oral-liquid",
    name: "أموكسيسيلين + كلافيولانيك (أوجمنتين)",
    component: "amoxicillin",
    minAgeMonths: 0,
    adultKg: 40,
    options: [
      {
        id: "q12",
        label: "كل 12 ساعة (3 شهور فأكبر)",
        mgPerKg: [25, 45],
        per: "day",
        times: [2],
        minAgeMonths: 3,
        maxMgPerDose: 875,
        limitQuote: "Adults and Pediatric Patients greater than 40 kg: 500 mg/125 mg or 875 mg/125 mg every 12 hours or 250 mg/125 mg or 500 mg/125 mg every 8 hours, based on amoxicillin component.",
        note: "الحساب على الأموكسيسيلين بس. أقصى حاجة جرعة الكبار (875 مجم كل 12 ساعة).",
        quote: "Pediatric patients aged 12 weeks (3 months) and older: 25 to 45 mg/kg/day every 12 hours or 20 to 40 mg/kg/day every 8 hours, up to the adult dose.",
      },
      {
        id: "q8",
        label: "كل 8 ساعات (3 شهور فأكبر)",
        mgPerKg: [20, 40],
        per: "day",
        times: [3],
        minAgeMonths: 3,
        maxMgPerDose: 500,
        limitQuote: "Adults and Pediatric Patients greater than 40 kg: 500 mg/125 mg or 875 mg/125 mg every 12 hours or 250 mg/125 mg or 500 mg/125 mg every 8 hours, based on amoxicillin component.",
        note: "الحساب على الأموكسيسيلين بس. أقصى حاجة جرعة الكبار (500 مجم كل 8 ساعات).",
        quote: "Pediatric patients aged 12 weeks (3 months) and older: 25 to 45 mg/kg/day every 12 hours or 20 to 40 mg/kg/day every 8 hours, up to the adult dose.",
      },
      {
        id: "neo",
        label: "أقل من 3 شهور",
        mgPerKg: [30, 30],
        per: "day",
        times: [2],
        maxAgeMonths: 2.99,
        note: "النشرة بتنصح بشراب 125 مجم/31.25 مجم في 5 مل للسن ده.",
        quote: "Neonates and infants less than 12 weeks of age: 30 mg/kg/day divided every 12 hours, based on the amoxicillin component.",
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "cefuroxime",
    label: "cefuroxime",
    name: "سيفوروكسيم (زينات)",
    minAgeMonths: 3,
    maxAgeMonths: 155,
    adultKg: 40,
    sources: [
      { org: "FDA", title: "CEFTIN (cefuroxime axetil) for oral suspension — Table 2", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/050605s051,050672s037lbl.pdf", revised: "04/2019", quote: "Pediatric Patients (3 Months to 12 Years)", gives: "الشراب من 3 شهور لحد 12 سنة" },
      { org: "UK SmPC", title: "Zinnat 125mg/5ml granules for oral suspension — Table 2", url: "https://www.medicines.org.uk/emc/product/3814/smpc", revised: "15/06/2023", quote: "Children (<40 kg)", gives: "من 40 كجم جرعة الكبار" },
    ],
    options: [
      {
        id: "phar",
        label: "التهاب البلعوم واللوز — كل 12 ساعة",
        mgPerKg: [20, 20],
        per: "day",
        times: [2],
        maxMgPerDay: 250,
        days: "10 أيام (FDA)، 5 لـ 10 (البريطانية)",
        note: "مع الأكل. الشراب والأقراص مش بديل لبعض مجم بمجم. الحد الأقصى من النشرة البريطانية (125 مجم مرتين)، وهو أقل من FDA (500 مجم/يوم).",
        sources: [
          { org: "FDA", title: "CEFTIN (cefuroxime axetil) for oral suspension — Table 2", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/050605s051,050672s037lbl.pdf", revised: "04/2019", quote: "Pharyngitis/tonsillitis 20 mg/kg 500 mg 10", gives: "20 مجم/كجم/يوم، أقصى 500 مجم/يوم، 10 أيام" },
          { org: "UK SmPC", title: "Zinnat 125mg/5ml granules for oral suspension — Table 2", url: "https://www.medicines.org.uk/emc/product/3814/smpc", revised: "15/06/2023", quote: "10 mg/kg twice daily to a maximum of 125 mg twice daily", gives: "10 مجم/كجم مرتين، أقصى 125 مجم للجرعة" },
        ],
      },
      {
        id: "sinus",
        label: "التهاب الجيوب الأنفية — كل 12 ساعة",
        mgPerKg: [20, 30],
        per: "day",
        times: [2],
        maxMgPerDay: 250,
        days: "10 أيام (FDA)، 5 لـ 10 (البريطانية)",
        note: "مع الأكل. FDA بتقول 30 مجم/كجم/يوم (أقصى 1000)، والبريطانية 20 (أقصى 125 مجم مرتين): الحد الأقصى الأقل هو اللي اتاخد.",
        sources: [
          { org: "FDA", title: "CEFTIN (cefuroxime axetil) for oral suspension — Table 2", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/050605s051,050672s037lbl.pdf", revised: "04/2019", quote: "Acute bacterial maxillary sinusitis (mild to moderate) 30 mg/kg 1,000 mg 10", gives: "30 مجم/كجم/يوم، أقصى 1000 مجم/يوم" },
          { org: "UK SmPC", title: "Zinnat 125mg/5ml granules for oral suspension — Table 2", url: "https://www.medicines.org.uk/emc/product/3814/smpc", revised: "15/06/2023", quote: "10 mg/kg twice daily to a maximum of 125 mg twice daily", gives: "10 مجم/كجم مرتين، أقصى 125 مجم للجرعة" },
        ],
      },
      {
        id: "aom",
        label: "التهاب الأذن الوسطى (سنتين فأكبر) — كل 12 ساعة",
        mgPerKg: [30, 30],
        per: "day",
        times: [2],
        minAgeMonths: 24,
        maxMgPerDay: 500,
        days: "10 أيام (FDA)، 5 لـ 10 (البريطانية)",
        note: "مع الأكل. البريطانية بتديها للأذن من سنتين بس، وأقصى 250 مجم مرتين (FDA: من 3 شهور، أقصى 1000/يوم): اتاخد الأحوط.",
        sources: [
          { org: "FDA", title: "CEFTIN (cefuroxime axetil) for oral suspension — Table 2", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/050605s051,050672s037lbl.pdf", revised: "04/2019", quote: "Acute bacterial otitis media 30 mg/kg 1,000 mg 10", gives: "30 مجم/كجم/يوم، أقصى 1000 مجم/يوم" },
          { org: "UK SmPC", title: "Zinnat 125mg/5ml granules for oral suspension — Table 2", url: "https://www.medicines.org.uk/emc/product/3814/smpc", revised: "15/06/2023", quote: "15 mg/kg twice daily to a maximum of 250 mg twice daily", gives: "15 مجم/كجم مرتين، أقصى 250 مجم للجرعة، للأذن من سنتين" },
        ],
      },
      {
        id: "skin",
        label: "القوباء والتهابات الجلد — كل 12 ساعة",
        mgPerKg: [30, 30],
        per: "day",
        times: [2],
        maxMgPerDay: 500,
        days: "10 أيام (FDA)، 5 لـ 10 (البريطانية)",
        note: "مع الأكل. الحد الأقصى من البريطانية (250 مجم مرتين)، أقل من FDA (1000/يوم).",
        sources: [
          { org: "FDA", title: "CEFTIN (cefuroxime axetil) for oral suspension — Table 2", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/050605s051,050672s037lbl.pdf", revised: "04/2019", quote: "Impetigo 30 mg/kg 1,000 mg 10", gives: "30 مجم/كجم/يوم، أقصى 1000 مجم/يوم" },
          { org: "UK SmPC", title: "Zinnat 125mg/5ml granules for oral suspension — Table 2", url: "https://www.medicines.org.uk/emc/product/3814/smpc", revised: "15/06/2023", quote: "15 mg/kg twice daily to a maximum of 250 mg twice daily", gives: "15 مجم/كجم مرتين، أقصى 250 مجم للجرعة" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  // ---------------- الدفعة التانية: خافض الحرارة والمسكن (قرار هادي 20-12-2026 — الأحوط بين المصادر)
  {
    key: "acetaminophen",
    label: "acetaminophen.oral-liquid",
    name: "باراسيتامول (شراب)",
    dropsFromMgPerMl: 80,
    minAgeMonths: 24,
    maxAgeMonths: 143,
    adultKg: 43.1,
    options: [
      {
        id: "table",
        label: "حرارة أو ألم — جدول النشرة",
        per: "dose",
        times: [4],
        everyHours: [4, 6],
        maxDosesPerDay: 4,
        maxMgPerKgDay: 60,
        table: [
          { minKg: 10.9, maxKg: 16.3, minAgeMonths: 24, maxAgeMonths: 48, mg: 160, label: "2–3 سنين / 11–16 كجم" },
          { minKg: 16.3, maxKg: 21.8, minAgeMonths: 48, maxAgeMonths: 72, mg: 240, label: "4–5 سنين / 16–21 كجم" },
          { minKg: 21.8, maxKg: 27.2, minAgeMonths: 72, maxAgeMonths: 108, mg: 250, label: "6–8 سنين / 22–27 كجم" },
          { minKg: 27.2, maxKg: 32.7, minAgeMonths: 108, maxAgeMonths: 132, mg: 375, label: "9–10 سنين / 27–32 كجم" },
          { minKg: 32.7, maxKg: 43.1, minAgeMonths: 132, maxAgeMonths: 144, mg: 480, label: "11 سنة / 33–43 كجم" },
        ],
        note: "الجرعة الأقل في كل سن بين جدول FDA (160 مجم/5 مل) والبريطانية (120 و250 مجم/5 مل)، و4 مرات بالكتير (FDA بتقول 5). تحت سنتين: ارجع للطبيب (FDA). ما تديهوش مع أي دوا تاني فيه باراسيتامول.",
        quote: "Weight (lbs) under 24 24-35 36-47 48-59 60-71 72-95 Age (years) under 2 2 to 3 4 to 5 6 to 8 9 to 10 11 Dosage Teaspoonful (tsp) consult Physician 1 tsp (5 mL) 1 1/2 tsp (7.5 mL) 2 tsp (10 mL) 2 1/2 tsp (12.5 mL) 3 tsp (15 mL)",
        limitQuote: "do not give more than 5 doses in 24 hours",
        sources: [
          { org: "FDA", title: "CHILDRENS TYLENOL acetaminophen suspension", url: "https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=3162733b-9382-39f1-e063-6294a90ac420", revised: "DailyMed (اتشافت 20-12-2026)", quote: "ACETAMINOPHEN 160 mg in 5 mL", gives: "تركيز الشراب اللي جدول FDA معمول عليه: 160 مجم في 5 مل" },
          { org: "UK SmPC", title: "Boots Paracetamol 120 mg/5 ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/6144/smpc", revised: "03/07/2026", quote: "Leave at least 4 hours between doses.", gives: "2–4 سنين 7.5 مل (180 مجم)، 4–6 سنين 10 مل (240 مجم)، 4 مرات بالكتير، كل 4 ساعات على الأقل" },
          { org: "UK SmPC", title: "Paracetamol 250 mg/5 ml oral suspension", url: "https://www.medicines.org.uk/emc/product/100829/smpc", revised: "20/11/2025", quote: "Children aged 6 to 12 years:", gives: "6–8 سنين 5 مل (250 مجم)، 8–10 سنين 7.5 مل (375)، 10–12 سنة 10 مل (500)، 4 مرات بالكتير" },
          { org: "UK SmPC", title: "Paracetamol Adult 500mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/2853/smpc", revised: "emc 03-09-2025", quote: "The maximum daily dose should not exceed 60mg/kg/day", gives: "أقصى 60 مجم/كجم في اليوم (للي وزنهم أقل من 50 كجم)" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  {
    key: "ibuprofen",
    label: "ibuprofen.oral-liquid",
    name: "إيبوبروفين (شراب)",
    minAgeMonths: 6,
    maxAgeMonths: 143,
    adultKg: 40,
    sources: [
      { org: "FDA", title: "IBUPROFEN ORAL SUSPENSION, USP (Rx)", url: "https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=72b32512-05c7-4113-b0cc-de9c97de2abb", revised: "DailyMed (اتشافت 20-12-2026)", quote: "For reduction of fever in patients aged 6 months up to 2 years of age.", gives: "FDA (بروشتة): من 6 شهور" },
      { org: "UK SmPC", title: "Boots 3 Months Plus Ibuprofen 100mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/4580/smpc", revised: "emc 28-08-2025", quote: "with dosing intervals of 6 to 8 hours.", gives: "البريطانية: من 3 شهور، كل 6–8 ساعات (أخدنا الأحوط: من 6 شهور)" },
    ],
    options: [
      {
        id: "over2",
        label: "حرارة أو ألم — من سنتين لـ 12 سنة",
        mgPerKg: [20, 30],
        per: "day",
        times: [3, 4],
        minAgeMonths: 24,
        maxMgPerDose: 300,
        note: "الجرعة اليومية بتتقسم على 3 أو 4 مرات (كل 6–8 ساعات). أقصى جرعة 300 مجم (أكبر جرعة في جدول الأطفال في المصدرين).",
        sources: [
          { org: "UK SmPC", title: "Boots 3 Months Plus Ibuprofen 100mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/4580/smpc", revised: "emc 28-08-2025", quote: "20 – 30 mg per kg of body weight", gives: "20–30 مجم/كجم/يوم مقسمة، كل 6–8 ساعات" },
          { org: "UK SmPC", title: "Nurofen for Children 3 months to 12 years", url: "https://www.medicines.org.uk/emc/product/396/smpc", revised: "emc 2025", quote: "three 5ml doses may be taken 3 times in 24 hours", gives: "10–12 سنة (31–40 كجم): 300 مجم 3 مرات — أكبر جرعة للأطفال" },
          { org: "FDA", title: "IBUPROFEN suspension (OTC)", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9de61620-6750-4fb6-89a4-fe451ab8d99f", revised: "08/2024", quote: "do not use more than 4 times a day", gives: "FDA (من غير روشتة): 4 مرات بالكتير، وأكبر جرعة 15 مل (300 مجم) لسن 11" },
        ],
      },
      {
        id: "feverLow",
        label: "حرارة أقل من 39.2° — من 6 شهور لسنتين",
        mgPerKg: [5, 5],
        per: "dose",
        times: [4],
        everyHours: [6, 8],
        maxDosesPerDay: 4,
        maxMgPerKgDay: 30,
        maxAgeMonths: 23.99,
        note: "39.2° مئوية = 102.5° فهرنهايت. الحد اليومي 30 مجم/كجم (البريطانية) بدل 40 (FDA).",
        sources: [
          { org: "FDA", title: "IBUPROFEN ORAL SUSPENSION, USP (Rx)", url: "https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=72b32512-05c7-4113-b0cc-de9c97de2abb", revised: "DailyMed (اتشافت 20-12-2026)", quote: "5 mg/kg if the baseline temperature is less than 102.5ºF", gives: "5 مجم/كجم لو الحرارة أقل من 39.2°" },
          { org: "FDA", title: "IBUPROFEN ORAL SUSPENSION, USP (Rx)", url: "https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=72b32512-05c7-4113-b0cc-de9c97de2abb", revised: "DailyMed (اتشافت 20-12-2026)", quote: "The recommended maximum daily dose is 40 mg/kg.", gives: "FDA: أقصى 40 مجم/كجم/يوم" },
          { org: "UK SmPC", title: "Boots 3 Months Plus Ibuprofen 100mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/4580/smpc", revised: "emc 28-08-2025", quote: "20 – 30 mg per kg of body weight", gives: "البريطانية: 20–30 مجم/كجم/يوم (أخدنا الحد الأقل: 30)" },
        ],
      },
      {
        id: "feverHigh",
        label: "حرارة 39.2° أو أكتر — من 6 شهور لسنتين",
        mgPerKg: [10, 10],
        per: "dose",
        times: [4],
        everyHours: [6, 8],
        maxDosesPerDay: 4,
        maxMgPerKgDay: 30,
        maxAgeMonths: 23.99,
        note: "39.2° مئوية = 102.5° فهرنهايت. الحد اليومي 30 مجم/كجم (البريطانية) بدل 40 (FDA)، يعني 3 مرات بالكتير بالجرعة دي.",
        sources: [
          { org: "FDA", title: "IBUPROFEN ORAL SUSPENSION, USP (Rx)", url: "https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=72b32512-05c7-4113-b0cc-de9c97de2abb", revised: "DailyMed (اتشافت 20-12-2026)", quote: "or 10 mg/kg if the baseline temperature is 102.5ºF or greater", gives: "10 مجم/كجم لو الحرارة 39.2° أو أكتر" },
          { org: "UK SmPC", title: "Boots 3 Months Plus Ibuprofen 100mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/4580/smpc", revised: "emc 28-08-2025", quote: "20 – 30 mg per kg of body weight", gives: "البريطانية: 20–30 مجم/كجم/يوم (أخدنا الحد الأقل: 30)" },
        ],
      },
      {
        id: "pain",
        label: "ألم — من 6 شهور لسنتين",
        mgPerKg: [10, 10],
        per: "dose",
        times: [4],
        everyHours: [6, 8],
        maxDosesPerDay: 4,
        maxMgPerKgDay: 30,
        maxAgeMonths: 23.99,
        note: "الحد اليومي 30 مجم/كجم (البريطانية) بدل 40 (FDA)، يعني 3 مرات بالكتير.",
        sources: [
          { org: "FDA", title: "IBUPROFEN ORAL SUSPENSION, USP (Rx)", url: "https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=72b32512-05c7-4113-b0cc-de9c97de2abb", revised: "DailyMed (اتشافت 20-12-2026)", quote: "the recommended dosage is 10 mg/kg, every 6 to 8 hours", gives: "الألم: 10 مجم/كجم كل 6–8 ساعات" },
          { org: "UK SmPC", title: "Boots 3 Months Plus Ibuprofen 100mg/5ml Oral Suspension", url: "https://www.medicines.org.uk/emc/product/4580/smpc", revised: "emc 28-08-2025", quote: "20 – 30 mg per kg of body weight", gives: "البريطانية: 20–30 مجم/كجم/يوم (أخدنا الحد الأقل: 30)" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-20",
  },
  // ---------------- الدفعة التالتة: مضادات الحساسية (قرار هادي 20-12-2026: أقل سن = البريطانية لأنها الأحوط،
  // الفيكسوفينادين من FDA بس، الروباتادين والكيتوتيفين اتأجلوا). جرعة ثابتة بالسن، مش بالكيلو.
  {
    key: "cetirizine",
    label: "cetirizine.oral-liquid",
    name: "سيتريزين (شراب أو نقط)",
    minAgeMonths: 24,
    maxAgeMonths: 143,
    adultKg: null,
    dropsFromMgPerMl: 5,
    usualMgPerMl: [1, 10],
    sources: [
      { org: "UK SmPC", title: "Cetirizine dihydrochloride 1 mg/ml oral solution", url: "https://www.medicines.org.uk/emc/product/6752/smpc", revised: "emc (اتشافت 20-12-2026)", quote: "indicated in adults and children aged 2 years and above", gives: "البريطانية: من سنتين (FDA بروشتة من 6 شهور) — أخدنا الأحوط" },
    ],
    options: [
      {
        id: "allergy",
        label: "حساسية (أنف أو أرتيكاريا) — جدول بالسن",
        per: "dose",
        times: [1],
        match: "age",
        table: [
          { minKg: 0, maxKg: 150, minAgeMonths: 24, maxAgeMonths: 72, mg: 2.5, upToMgPerDay: 5, label: "2–5 سنين" },
          { minKg: 0, maxKg: 150, minAgeMonths: 72, maxAgeMonths: 144, mg: 5, upToMgPerDay: 10, label: "6–11 سنة" },
        ],
        note: "بنبدأ بالجرعة الأقل مرة في اليوم (FDA)، ولو محتاج تزيد لحد الحد اليومي على مرتين كل 12 ساعة (البريطانية). تحت سنتين: ارجع للطبيب.",
        quote: "The recommended initial dose of Cetirizine Hydrochloride Oral Solution, USP 1 mg/mL in children aged 2 to 5 years is 2.5 mg (2.5 mL) once daily.",
        limitQuote: "The dosage in this age group can be increased to a maximum dose of 5 mg per day given as 5 mL once a day, or 2.5 mL given every 12 hours.",
        sources: [
          { org: "FDA", title: "Children's ZYRTEC Allergy (cetirizine HCl oral solution 1 mg/ml)", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/022155Orig1s031lbl.pdf", revised: "2026 (NDA 022155 s031)", quote: "5 mL or 10 mL once daily depending upon severity of symptoms", gives: "FDA: من 6 سنين 5 أو 10 مل مرة في اليوم (لحد 10 مجم)" },
          { org: "UK SmPC", title: "Cetirizine Dihydrochloride 1mg/ml Oral Solution", url: "https://www.medicines.org.uk/emc/product/100355/smpc", revised: "emc (اتشافت 20-12-2026)", quote: "Children aged from 2 to 6 years: 2.5 mg twice daily", gives: "البريطانية: 2–6 سنين 2.5 مجم مرتين (5 مجم في اليوم)" },
          { org: "UK SmPC", title: "Benadryl Allergy Children's 1mg/ml Oral Solution", url: "https://www.medicines.org.uk/emc/product/3217/smpc", revised: "emc 07 Oct 2025", quote: "Children aged from 6 to 12 years: 5 mg twice daily", gives: "البريطانية: 6–12 سنة 5 مجم مرتين (10 مجم في اليوم)" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-21",
  },
  {
    key: "levocetirizine",
    label: "levocetirizine.oral-liquid",
    name: "ليفوسيتريزين (شراب أو نقط)",
    minAgeMonths: 24,
    maxAgeMonths: 143,
    adultKg: null,
    dropsFromMgPerMl: 2.5,
    usualMgPerMl: [0.5, 5],
    sources: [
      { org: "UK SmPC", title: "Xyzal 0.5 mg/ml oral solution", url: "https://www.medicines.org.uk/emc/product/348/smpc", revised: "emc 15 Jul 2022", quote: "urticaria in adults and children aged 2 years and above", gives: "البريطانية: من سنتين (FDA من 6 شهور) — أخدنا الأحوط" },
    ],
    options: [
      {
        id: "allergy",
        label: "حساسية (أنف أو أرتيكاريا) — جدول بالسن، بالليل",
        per: "dose",
        times: [1],
        match: "age",
        table: [
          { minKg: 0, maxKg: 150, minAgeMonths: 24, maxAgeMonths: 72, mg: 1.25, label: "2–5 سنين" },
          { minKg: 0, maxKg: 150, minAgeMonths: 72, maxAgeMonths: 144, mg: 2.5, label: "6–11 سنة" },
        ],
        note: "مرة واحدة بالليل، وFDA بتقول الجرعة دي ما تتعداش. البريطانية بتدي أكتر (2–6 سنين 1.25 مرتين، 6–12 سنة 5 مجم) — أخدنا الأقل. تحت سنتين: ارجع للطبيب.",
        quote: "Children 6 months to 5 years of age: 1.25 mg (1/2 teaspoon oral solution) (2.5 mL) once daily in the evening",
        limitQuote: "The 2.5 mg dose should not be exceeded because the systemic exposure with 5 mg is approximately twice that of adults",
        sources: [
          { org: "UK SmPC", title: "Xyzal 0.5 mg/ml oral solution", url: "https://www.medicines.org.uk/emc/product/348/smpc", revised: "emc 15 Jul 2022", quote: "2.5 mg to be administered in 2 intakes of 1.25 mg", gives: "البريطانية: 2–6 سنين 2.5 مجم في اليوم على مرتين، و6–12 سنة 5 مجم (أكتر من FDA)" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-21",
  },
  {
    key: "loratadine",
    label: "loratadine.oral-liquid",
    name: "لوراتادين (شراب)",
    minAgeMonths: 24,
    maxAgeMonths: 143,
    adultKg: null,
    usualMgPerMl: [1],
    options: [
      {
        id: "allergy",
        label: "حساسية (أنف أو أرتيكاريا) — بالسن والوزن",
        per: "dose",
        times: [1],
        match: "both",
        table: [
          { minKg: 0, maxKg: 150, minAgeMonths: 24, maxAgeMonths: 72, mg: 5, label: "2–5 سنين" },
          { minKg: 0, maxKg: 30.01, minAgeMonths: 72, maxAgeMonths: 144, mg: 5, label: "6–11 سنة / 30 كجم أو أقل" },
          { minKg: 30.01, maxKg: 150, minAgeMonths: 72, maxAgeMonths: 144, mg: 10, label: "6–11 سنة / أكتر من 30 كجم" },
        ],
        note: "مرة في اليوم. من 6 لـ 11 سنة الجرعة بالوزن (البريطانية): لو الوزن مش معروف بناخد الأقل (5 مجم). تحت سنتين: ارجع للطبيب.",
        quote: "children 2 to under 6 years of age: 5 mL daily; do not take more than 5 mL in 24 hours",
        limitQuote: "adults and children 6 years and over: 10 mL daily; do not take more than 10 mL in 24 hours",
        sources: [
          { org: "UK SmPC", title: "Loratadine 5 mg/5 ml Syrup", url: "https://www.medicines.org.uk/emc/product/4567/smpc", revised: "emc 02 Aug 2023", quote: "Body weight 30kg or less: 5ml (5mg) of the syrup once daily.", gives: "البريطانية: 2–12 سنة بالوزن — 30 كجم أو أقل 5 مجم" },
          { org: "UK SmPC", title: "Loratadine 5 mg/5 ml Syrup", url: "https://www.medicines.org.uk/emc/product/4567/smpc", revised: "emc 02 Aug 2023", quote: "Body weight more than 30kg: 10ml (10mg) of the syrup once daily", gives: "البريطانية: أكتر من 30 كجم 10 مجم" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-21",
  },
  {
    key: "desloratadine",
    label: "desloratadine.oral-liquid",
    name: "ديسلوراتادين (شراب)",
    minAgeMonths: 12,
    maxAgeMonths: 143,
    adultKg: null,
    usualMgPerMl: [0.5],
    sources: [
      { org: "UK SmPC", title: "NeoClarityn Oral Solution", url: "https://www.medicines.org.uk/emc/medicine/21616/spc", revised: "emc (اتشافت 20-12-2026)", quote: "in children below the age of 1 year have not been established", gives: "البريطانية: من سنة (FDA من 6 شهور) — أخدنا الأحوط" },
    ],
    options: [
      {
        id: "allergy",
        label: "حساسية (أنف أو أرتيكاريا) — جدول بالسن",
        per: "dose",
        times: [1],
        match: "age",
        table: [
          { minKg: 0, maxKg: 150, minAgeMonths: 12, maxAgeMonths: 72, mg: 1.25, label: "1–5 سنين" },
          { minKg: 0, maxKg: 150, minAgeMonths: 72, maxAgeMonths: 144, mg: 2.5, label: "6–11 سنة" },
        ],
        note: "مرة في اليوم. المصدرين متفقين على الجرعة. تحت سنة: ارجع للطبيب.",
        quote: "The recommended dose of CLARINEX Oral Solution is ½ teaspoonful (1.25 mg in 2.5 mL) once daily.",
        limitQuote: "The recommended dose of CLARINEX Oral Solution is 1 teaspoonful (2.5 mg in 5 mL) once daily.",
        sources: [
          { org: "UK SmPC", title: "Neoclarityn 0.5 mg/ml oral solution", url: "https://www.medicines.org.uk/emc/product/6510/smpc", revised: "emc 17 Mar 2021", quote: "Children 1 through 5 years of age: 2.5 ml (1.25 mg)", gives: "البريطانية: 1–5 سنين 1.25 مجم، و6–11 سنة 2.5 مجم مرة في اليوم" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-21",
  },
  {
    key: "fexofenadine",
    label: "fexofenadine.oral-liquid",
    name: "فيكسوفينادين (شراب)",
    minAgeMonths: 24,
    maxAgeMonths: 143,
    adultKg: null,
    usualMgPerMl: [6],
    options: [
      {
        id: "allergy",
        label: "حساسية — كل 12 ساعة",
        per: "dose",
        times: [2],
        match: "age",
        maxMgPerDay: 60,
        table: [{ minKg: 0, maxKg: 150, minAgeMonths: 24, maxAgeMonths: 144, mg: 30, label: "2–11 سنة" }],
        note: "مصدر واحد (FDA، من غير روشتة): النشرة البريطانية مالهاش شراب أطفال. تحت سنتين: ارجع للطبيب.",
        quote: "children 2 to under 12 years of age take 5 mL every 12 hours; do not take more than 10 mL in 24 hours",
        sources: [
          { org: "FDA", title: "CHILDRENS ALLERGY fexofenadine HCl suspension (CVS)", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4ab89e0a-d5aa-481b-8793-c940a27ebeb2", revised: "DailyMed (اتشافت 20-12-2026)", quote: "ORAL SUSPENSION 30 mg/5mL", gives: "التركيز اللي الجرعة معمولة عليه: 30 مجم في 5 مل" },
        ],
      },
    ],
    reviewed: true,
    reviewedBy: "د. هادي (صيدلي)",
    reviewedAt: "2026-12-21",
  },
];

/** The rule of an FDA ingredient key, shown only once هادي reviewed it (or every draft when `drafts` is on). */
export function ruleFor(key: string | null | undefined, opts: { drafts?: boolean } = {}): DoseRule | null {
  if (!key) return null;
  const r = DOSE_RULES.find((x) => x.key === key);
  if (!r || !r.options.length) return null;
  return r.reviewed || opts.drafts ? r : null;
}
