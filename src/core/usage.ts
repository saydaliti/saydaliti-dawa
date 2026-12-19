// دليل الدواء — «الاستخدام»: the dotted category of the catalog ("nsaid.acetic acid derivatives.analgesic") read as
// usage terms, with Arabic names for the common ones. A copy of the same rules in صيدليتي (src/lib/drug-index.ts:
// normalizeUsageTerm + USAGE_LABELS_AR); tests/drug-finder.test.ts checks the two stay the same.

/** One usage term in its canonical form: lower case, no "-", single spaces. */
export function normalizeUsageTerm(term: unknown): string {
  return String(term ?? "")
    .toLowerCase()
    .replace(/-/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/** Arabic names of the common usage terms (keys in normalizeUsageTerm form). Unknown terms show in English. */
export const USAGE_LABELS_AR: Readonly<Record<string, string>> = {
  analgesic: "مسكن",
  nsaid: "مضاد التهاب غير ستيرويدي",
  antipyretic: "خافض حرارة",
  antiinflammatory: "مضاد التهاب",
  "antiinflammatory enzymes": "إنزيمات مضادة للالتهاب",
  antibiotic: "مضاد حيوي",
  penicillins: "بنسلينات",
  cephalosporin: "سيفالوسبورين",
  "antibiotic quinolone": "مضاد حيوي (كينولون)",
  antiprotozoal: "مضاد طفيليات (أوليات)",
  antiseptic: "مطهر",
  antihistamine: "مضاد هيستامين",
  antiallergy: "مضاد حساسية",
  "cold drugs": "أدوية البرد",
  "cold products": "أدوية البرد",
  "cough drugs": "أدوية الكحة",
  anticough: "مضاد كحة",
  "antitussive and expectorant": "مهدئ كحة وطارد بلغم",
  mucolytic: "مذيب بلغم",
  bronchodilator: "موسع شعب هوائية",
  glucocorticoid: "كورتيزون",
  "glucocorticoid steroid": "كورتيزون",
  "peptic ulcer": "قرحة المعدة",
  "proton pump inhibitor": "مثبط مضخة البروتون",
  "h2 antagonist": "مضاد مستقبلات H2",
  antispasmodic: "مضاد تقلصات",
  colon: "القولون",
  "spastic colon": "القولون العصبي",
  "irritable bowel syndrome": "القولون العصبي",
  antidiarrheal: "مضاد إسهال",
  antiemetic: "مضاد قيء",
  antiflatulence: "طارد للغازات",
  antiflatulent: "طارد للغازات",
  "digestive enzymes": "إنزيمات هاضمة",
  "motility stimulant": "منشط حركة المعدة",
  "vitamin b": "فيتامين ب",
  "vitamin d": "فيتامين د",
  "calcium supplement": "مكمل كالسيوم",
  "iron supplement": "مكمل حديد",
  anemia: "أنيميا",
  "omega 3": "أوميجا 3",
  antioxidant: "مضاد أكسدة",
  antihypertensive: "خافض ضغط",
  antiischemic: "مضاد قصور الشريان التاجي",
  antiplatelet: "مضاد تجلط (صفائح)",
  antidiabetic: "علاج السكر",
  urinary: "المسالك البولية",
  "urination difficulty": "صعوبة التبول",
  "alpha blocker": "حاصر ألفا",
  bph: "تضخم البروستاتا",
  "muscle relaxant": "باسط عضلات",
  "skeletal muscle relaxant": "باسط عضلات",
  antigout: "علاج النقرس",
  antirheumatic: "مضاد روماتيزم",
  osteoarthritis: "خشونة المفاصل",
  headache: "صداع",
  antiacne: "علاج حب الشباب",
  antiedema: "مضاد تورم",
};

export interface UsageTerm {
  term: string;
  /** Arabic name when known, otherwise the English term */
  label: string;
  arabic: boolean;
}

/** Usage terms of one category, in its order, without repeats. */
export function usageTerms(category: unknown): UsageTerm[] {
  const out: UsageTerm[] = [];
  const seen = new Set<string>();
  for (const part of String(category ?? "").split(".")) {
    const term = normalizeUsageTerm(part);
    if (term.length < 2 || seen.has(term)) continue;
    seen.add(term);
    const ar = USAGE_LABELS_AR[term];
    out.push({ term, label: ar ?? term, arabic: Boolean(ar) });
  }
  return out;
}
