// دليل الدواء — الجرعة التلقائية: a reviewed rule (rules.ts) × the child's weight (or the estimated weight of the age,
// growth.ts) × the product's concentration → mg and ml per dose. Pure: no DOM. It never invents a dose: no rule, no
// result. Ranges stay ranges («5 لـ 7.5 مل»): the pharmacist chooses inside what the label says.
import { weightForAge } from "./growth";
import type { DoseBand, DoseOption, DoseRule } from "./rules";

export const MIN_WEIGHT_KG = 0.5;
export const MAX_WEIGHT_KG = 150;

export interface AutoInput {
  rule: DoseRule;
  option: DoseOption;
  /** the real weight; null = not known */
  weightKg: number | null;
  /** age in completed months; null = not given */
  ageMonths: number | null;
  /** mg of the dosed ingredient in 1 ml of this product; null = not a liquid / not known (mg only) */
  mgPerMl: number | null;
  /** doses a day (one of option.times; the first when not given) */
  times?: number;
  /** drops: measured to 0.1 ml (a dropper) instead of 0.5 ml (a syrup syringe / spoon) */
  fineMeasure?: boolean;
}

export type AutoResult =
  | {
      ok: true;
      weightKg: number;
      /** the weight came from the age (not measured) */
      estimated: boolean;
      times: number;
      everyHours: number;
      mgPerDose: [number, number];
      mgPerDay: [number, number];
      /** exact ml per dose (1 decimal); null without a concentration */
      mlPerDose: [number, number] | null;
      /** the same rounded to what a syringe / spoon measures (0.5 ml) */
      mlMeasured: [number, number] | null;
      /** the label's ceiling cut the dose */
      capped: boolean;
      firstDay: { mg: number; ml: number | null } | null;
      /** «every 4–6 hours as needed» (paracetamol, ibuprofen); then `times` = the most doses a day */
      everyHoursRange: [number, number] | null;
      asNeeded: boolean;
      /** the chart row used (table options) */
      band: string | null;
      /** how the row was chosen: by the weight typed, by the age, by both, or by the age with the lower dose (the
       *  weight not known for a chart that needs it) */
      bandBy: "weight" | "age" | "both" | "ageLower" | null;
      /** the weight (real or estimated) changed the dose: false for a chart by age only */
      usedWeight: boolean;
      /** the step the ml are rounded to: 0.5 (syrup syringe / spoon) or 0.1 (dropper) */
      measureStep: 0.5 | 0.1;
      /** a starting dose that may be raised: the most mg a day, as two doses 12 hours apart */
      upTo: { mgPerDay: number; mgPerDose: number; mlPerDose: number | null; mlMeasured: number | null } | null;
    }
  | { ok: false; reason: "input" | "weight" | "age" | "old" | "adult" | "times"; message: string };

const r1 = (v: number) => Math.round(v * 10) / 10;
// the exact ml keeps two decimals: 2.5 mg of a 10 mg/ml drop is 0.25 ml, not «0.3»
const r2 = (v: number) => Math.round(v * 100) / 100;
// mg: small fixed doses keep their two decimals (levocetirizine 1.25 mg, not «1.3»); big ones one decimal
const rmg = (v: number) => (v < 10 ? r2(v) : r1(v));
const half = (v: number) => Math.max(0.5, Math.round(v * 2) / 2);
// drops are measured with the dropper's 0.1 ml marks: half a ml would be 30 % off a 1.6 ml dose
const tenth = (v: number) => Math.max(0.1, Math.round(v * 10) / 10);

function ageText(months: number): string {
  if (months === 24) return "سنتين";
  if (months === 12) return "سنة";
  // «through 11 years» = 143 months: «11 سنة», not «11.9 سنة»
  if (months > 24 && months % 12 === 11) return `${Math.floor(months / 12)} سنة`;
  if (months < 24) return `${months} شهر`;
  return `${Math.round((months / 12) * 10) / 10} سنة`;
}

/** Is this use for this age (months)? (the option's and the rule's own limits) */
export function optionFitsAge(rule: DoseRule, option: DoseOption, ageMonths: number): boolean {
  const lo = Math.max(rule.minAgeMonths ?? 0, option.minAgeMonths ?? 0);
  const hi = Math.min(rule.maxAgeMonths ?? 216, option.maxAgeMonths ?? 216);
  return ageMonths >= lo && ageMonths <= hi;
}

export function autoDose(i: AutoInput): AutoResult {
  const { rule, option } = i;
  const byKg = Array.isArray(option?.mgPerKg) && option.mgPerKg[0] > 0 && option.mgPerKg[1] >= option.mgPerKg[0];
  const byTable = Array.isArray(option?.table) && option.table.length > 0 && option.table.every((b) => b.mg > 0);
  if (!rule || !option || (!byKg && !byTable)) {
    return { ok: false, reason: "input", message: "القاعدة دي ناقصة. استخدم الحساب اليدوي." };
  }
  // null / undefined = not given; anything else that isn't a number (NaN, text) is a mistake, not «not given»: an
  // unreadable weight must never turn silently into the estimated weight of the age
  const age = i.ageMonths === null || i.ageMonths === undefined ? null : Number(i.ageMonths);
  if (age !== null && !Number.isFinite(age)) return { ok: false, reason: "input", message: "اكتب السن من 0 لـ 18 سنة." };
  if (age !== null && !(age >= 0 && age <= 216)) return { ok: false, reason: "input", message: "اكتب السن من 0 لـ 18 سنة." };
  let weight = i.weightKg === null || i.weightKg === undefined ? null : Number(i.weightKg);
  if (weight !== null && !Number.isFinite(weight)) return { ok: false, reason: "weight", message: `اكتب وزن بين ${MIN_WEIGHT_KG} و ${MAX_WEIGHT_KG} كجم.` };
  let estimated = false;
  if (weight === null) {
    if (age === null) return { ok: false, reason: "input", message: "اكتب الوزن أو السن." };
    weight = weightForAge(age);
    estimated = true;
    if (weight === null) return { ok: false, reason: "input", message: "اكتب السن من 0 لـ 18 سنة." };
  }
  if (!(weight >= MIN_WEIGHT_KG && weight <= MAX_WEIGHT_KG)) return { ok: false, reason: "weight", message: `اكتب وزن بين ${MIN_WEIGHT_KG} و ${MAX_WEIGHT_KG} كجم.` };
  const minAge = Math.max(rule.minAgeMonths ?? 0, option.minAgeMonths ?? 0);
  if (age !== null && age < minAge) {
    return { ok: false, reason: "age", message: `النشرة بتدي الجرعة دي من سن ${ageText(minAge)}. السن ده أصغر — ارجع للطبيب.` };
  }
  if (age !== null && rule.maxAgeMonths !== undefined && age > rule.maxAgeMonths) {
    return { ok: false, reason: "old", message: `جدول النشرة للأطفال لحد ${ageText(rule.maxAgeMonths)}. السن ده أكبر — راجع جرعة الكبار في النشرة.` };
  }
  if (age !== null && option.maxAgeMonths !== undefined && age > option.maxAgeMonths) {
    return { ok: false, reason: "old", message: "الجرعة دي للأصغر من السن ده. اختار الاستخدام المناسب للسن." };
  }
  if (rule.adultKg !== null && weight >= rule.adultKg) {
    return { ok: false, reason: "adult", message: `النشرة بتقول: من ${rule.adultKg} كجم يأخد جرعة الكبار. شوف النشرة.` };
  }
  let times = i.times ?? option.times[0];
  if (!option.times.includes(times)) return { ok: false, reason: "times", message: "عدد المرات ده مش من اللي في النشرة." };

  let lo: number;
  let hi: number;
  let band: DoseBand | null = null;
  let bandBy: "weight" | "age" | "both" | "ageLower" | null = null;
  const match = option.match ?? "weightOrAge";
  if (byTable && match !== "weightOrAge") {
    // antihistamines: a fixed dose by AGE (the labels give no weight); loratadine 6–11 years also by weight
    const table = option.table as readonly DoseBand[];
    if (age === null) return { ok: false, reason: "input", message: "الجرعة دي في النشرة بالسن. اكتب السن." };
    const rows = table.filter((b) => age >= b.minAgeMonths && age < b.maxAgeMonths);
    if (!rows.length) {
      return age < Math.min(...table.map((b) => b.minAgeMonths))
        ? { ok: false, reason: "age", message: `جدول النشرة بيبدأ من سن ${ageText(Math.min(...table.map((b) => b.minAgeMonths)))}. السن ده أصغر — ارجع للطبيب.` }
        : { ok: false, reason: "old", message: "السن ده أكبر من جدول الأطفال في النشرة. شوف جرعة الكبار." };
    }
    if (match === "age" || rows.length === 1) {
      band = rows[0];
      bandBy = "age";
    } else if (estimated) {
      // the chart needs the weight and it wasn't typed: the LOWER dose of that age, never the higher
      band = rows.reduce((a, b) => (b.mg < a.mg ? b : a));
      bandBy = "ageLower";
    } else {
      band = rows.find((b) => weight! >= b.minKg && weight! < b.maxKg) ?? null;
      bandBy = "both";
      if (!band) return { ok: false, reason: "weight", message: "الوزن ده برا جدول النشرة للسن ده. ارجع للطبيب." };
    }
    lo = band.mg;
    hi = band.mg;
  } else if (byTable) {
    // the chart: by weight when it was typed (the labels: «if possible, use weight»), otherwise by age
    const table = option.table as readonly DoseBand[];
    bandBy = estimated ? "age" : "weight";
    if (!estimated) {
      band = table.find((b) => weight! >= b.minKg && weight! < b.maxKg) ?? null;
      if (!band) {
        return weight < table[0].minKg
          ? { ok: false, reason: "weight", message: `جدول النشرة بيبدأ من ${table[0].minKg} كجم. الوزن ده أقل — ارجع للطبيب.` }
          : { ok: false, reason: "adult", message: "الوزن ده أكبر من جدول الأطفال في النشرة. شوف جرعة الكبار." };
      }
    } else {
      band = table.find((b) => age! >= b.minAgeMonths && age! < b.maxAgeMonths) ?? null;
      if (!band) {
        return age! < table[0].minAgeMonths
          ? { ok: false, reason: "age", message: `جدول النشرة بيبدأ من سن ${ageText(table[0].minAgeMonths)}. السن ده أصغر — ارجع للطبيب.` }
          : { ok: false, reason: "old", message: "السن ده أكبر من جدول الأطفال في النشرة. شوف جرعة الكبار." };
      }
    }
    lo = band.mg;
    hi = band.mg;
  } else {
    const k = option.mgPerKg as readonly [number, number];
    const perDayLo = option.per === "day" ? weight * k[0] : weight * k[0] * times;
    const perDayHi = option.per === "day" ? weight * k[1] : weight * k[1] * times;
    lo = perDayLo / times;
    hi = perDayHi / times;
  }
  let capped = false;
  if (option.maxMgPerDose !== undefined) {
    if (hi > option.maxMgPerDose) capped = true;
    lo = Math.min(lo, option.maxMgPerDose);
    hi = Math.min(hi, option.maxMgPerDose);
  }
  if (option.maxMgPerDay !== undefined) {
    const capDose = option.maxMgPerDay / times;
    if (hi > capDose + 1e-9) capped = true;
    lo = Math.min(lo, capDose);
    hi = Math.min(hi, capDose);
  }
  // «as needed» (every 4–6 h, at most N a day): a per-kg daily ceiling lowers HOW MANY doses, never the dose
  if (option.everyHours && option.maxMgPerKgDay !== undefined) {
    const allowed = Math.floor((option.maxMgPerKgDay * weight) / hi + 1e-9);
    if (allowed < times) {
      times = Math.max(1, allowed);
      capped = true;
    }
  }
  const conc = i.mgPerMl !== null && i.mgPerMl !== undefined && i.mgPerMl > 0 && i.mgPerMl <= 10000 ? i.mgPerMl : null;
  const ml = (mg: number) => (conc ? r2(mg / conc) : null);
  const measure = (mg: number) => (i.fineMeasure ? tenth(mg / conc!) : half(mg / conc!));
  let firstMg = option.firstDayMgPerKg ? weight * option.firstDayMgPerKg : null;
  if (firstMg !== null && option.maxFirstDayMg !== undefined && firstMg > option.maxFirstDayMg) {
    firstMg = option.maxFirstDayMg;
    capped = true;
  }
  return {
    ok: true,
    weightKg: r1(weight),
    estimated,
    times,
    everyHours: Math.round(24 / times),
    everyHoursRange: option.everyHours ? [option.everyHours[0], option.everyHours[1]] : null,
    asNeeded: Boolean(option.everyHours),
    band: band ? band.label : null,
    bandBy,
    usedWeight: !(byTable && match !== "weightOrAge") || bandBy === "both",
    measureStep: i.fineMeasure ? 0.1 : 0.5,
    upTo:
      band?.upToMgPerDay !== undefined && band.upToMgPerDay > band.mg
        ? { mgPerDay: rmg(band.upToMgPerDay), mgPerDose: rmg(band.upToMgPerDay / 2), mlPerDose: ml(band.upToMgPerDay / 2), mlMeasured: conc ? measure(band.upToMgPerDay / 2) : null }
        : null,
    mgPerDose: [rmg(lo), rmg(hi)],
    mgPerDay: [rmg(lo * times), rmg(hi * times)],
    mlPerDose: conc ? [ml(lo) as number, ml(hi) as number] : null,
    mlMeasured: conc ? [measure(lo), measure(hi)] : null,
    capped,
    firstDay: firstMg !== null ? { mg: rmg(firstMg), ml: ml(firstMg) } : null,
  };
}

/** «5 مل» / «5 لـ 7.5 مل» */
export function rangeText(v: [number, number], unit: string): string {
  // two decimals only where they matter (1.25 mg, 0.25 ml); 333.3 stays one
  const f = (x: number) => String(Math.abs(x) < 10 ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10);
  return v[0] === v[1] ? `${f(v[0])} ${unit}` : `${f(v[0])} لـ ${f(v[1])} ${unit}`;
}

/**
 * A dose range in mg → how many tablets / capsules of this strength: the count (½ steps for a tablet, whole units
 * otherwise) whose mg is inside the range, or the nearest one within 10 % of it; never above the label's highest
 * single dose. null when no count fits (another strength or the syrup is needed).
 */
export function unitsFor(mgPerDose: readonly [number, number], unitMg: number, halves: boolean, maxMgPerDose?: number): { units: number; mg: number } | null {
  if (!(unitMg > 0) || !(mgPerDose[0] > 0) || !(mgPerDose[1] >= mgPerDose[0])) return null;
  const step = halves ? 0.5 : 1;
  const lo = mgPerDose[0] * 0.9;
  const hi = Math.min(mgPerDose[1] * 1.1, maxMgPerDose ?? Infinity);
  const mid = (mgPerDose[0] + mgPerDose[1]) / 2;
  let best: { units: number; mg: number } | null = null;
  for (let u = step; u <= 8; u += step) {
    const mg = Math.round(u * unitMg * 100) / 100;
    if (mg < lo || mg > hi) continue;
    if (!best || Math.abs(mg - mid) < Math.abs(best.mg - mid)) best = { units: u, mg };
  }
  return best;
}

/** «½ قرص» / «1 قرص» / «1½ قرص» / «2 كبسولة» */
export function unitsText(units: number, one: string): string {
  const whole = Math.floor(units);
  const half = units - whole >= 0.5;
  if (whole === 0) return `½ ${one}`;
  return `${String(whole)}${half ? "½" : ""} ${one}`;
}
