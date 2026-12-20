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
    }
  | { ok: false; reason: "input" | "weight" | "age" | "old" | "adult" | "times"; message: string };

const r1 = (v: number) => Math.round(v * 10) / 10;
const half = (v: number) => Math.max(0.5, Math.round(v * 2) / 2);
// drops are measured with the dropper's 0.1 ml marks: half a ml would be 30 % off a 1.6 ml dose
const tenth = (v: number) => Math.max(0.1, Math.round(v * 10) / 10);

function ageText(months: number): string {
  if (months === 24) return "سنتين";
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
  if (byTable) {
    // the chart: by weight when it was typed (the labels: «if possible, use weight»), otherwise by age
    const table = option.table as readonly DoseBand[];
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
  const ml = (mg: number) => (conc ? r1(mg / conc) : null);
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
    mgPerDose: [r1(lo), r1(hi)],
    mgPerDay: [r1(lo * times), r1(hi * times)],
    mlPerDose: conc ? [ml(lo) as number, ml(hi) as number] : null,
    mlMeasured: conc ? (i.fineMeasure ? [tenth(lo / conc), tenth(hi / conc)] : [half(lo / conc), half(hi / conc)]) : null,
    capped,
    firstDay: firstMg !== null ? { mg: r1(firstMg), ml: ml(firstMg) } : null,
  };
}

/** «5 مل» / «5 لـ 7.5 مل» */
export function rangeText(v: [number, number], unit: string): string {
  const f = (x: number) => String(Math.round(x * 10) / 10);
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
