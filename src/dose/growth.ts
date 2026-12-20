// دليل الدواء — الوزن التقديري من السن، للحاسبة بس لما الوزن الحقيقي مش معروف.
// For each month of age 0…216 (18 years): the LOWER of the boys' and girls' median weight (kg, 1 decimal) of the CDC
// growth charts (CDC 2000: infants 0–36 months + 2–20 years; U.S. government work, public domain), linear between the
// published ages. The lower of the two on purpose (هادي، 20-12-2026): a smaller weight never gives a bigger dose. A
// median is not the child in front of you: the page says «تقديري — عدّله لو تعرف الوزن الفعلي».
// Source values: CDC National Center for Health Statistics weight-for-age LMS tables (M), via their published files.

/** kg by month of age (index = completed months, 0…216) */
export const WEIGHT_FOR_AGE_KG: readonly number[] = [3.4, 4.2, 4.9, 5.5, 6.1, 6.7, 7.2, 7.7, 8.1, 8.5, 8.9, 9.2, 9.5, 9.8, 10.1, 10.3, 10.6, 10.8, 11.0, 11.2, 11.4, 11.6, 11.7, 11.9, 12.1, 12.2, 12.4, 12.5, 12.7, 12.8, 13.0, 13.1, 13.3, 13.4, 13.6, 13.7, 13.9, 14.0, 14.2, 14.3, 14.5, 14.6, 14.8, 15.0, 15.1, 15.3, 15.5, 15.6, 15.8, 16.0, 16.1, 16.3, 16.5, 16.7, 16.8, 17.0, 17.2, 17.4, 17.6, 17.7, 17.9, 18.1, 18.3, 18.5, 18.7, 18.9, 19.1, 19.3, 19.4, 19.6, 19.8, 20.0, 20.2, 20.4, 20.6, 20.8, 21.0, 21.3, 21.5, 21.7, 21.9, 22.1, 22.3, 22.5, 22.8, 23.0, 23.2, 23.4, 23.7, 23.9, 24.1, 24.4, 24.6, 24.9, 25.1, 25.4, 25.6, 25.9, 26.1, 26.3, 26.6, 26.8, 27.0, 27.3, 27.5, 27.8, 28.0, 28.3, 28.6, 28.8, 29.1, 29.3, 29.6, 29.9, 30.2, 30.5, 30.7, 31.0, 31.3, 31.6, 31.9, 32.2, 32.6, 32.9, 33.2, 33.5, 33.8, 34.2, 34.5, 34.8, 35.2, 35.5, 35.9, 36.3, 36.6, 37.0, 37.4, 37.7, 38.1, 38.5, 38.9, 39.3, 39.7, 40.1, 40.5, 40.9, 41.3, 41.7, 42.1, 42.5, 43.0, 43.4, 43.8, 44.3, 44.7, 45.1, 45.6, 46.0, 46.5, 46.8, 47.1, 47.4, 47.7, 48.0, 48.3, 48.6, 48.8, 49.1, 49.4, 49.6, 49.9, 50.1, 50.4, 50.6, 50.8, 51.0, 51.2, 51.5, 51.7, 51.9, 52.0, 52.2, 52.4, 52.6, 52.7, 52.9, 53.1, 53.2, 53.4, 53.5, 53.6, 53.8, 53.9, 54.0, 54.1, 54.2, 54.3, 54.5, 54.6, 54.7, 54.8, 54.9, 55.0, 55.0, 55.1, 55.2, 55.3, 55.4, 55.5, 55.6, 55.7, 55.7, 55.8, 55.9, 56.0, 56.1, 56.2];

export const MAX_AGE_MONTHS = 216;

/** The estimated weight (kg) of a child of `months` completed months; null outside 0…216 or not a number. */
export function weightForAge(months: unknown): number | null {
  // only a number (or a number written as text): null, "", true … are «no age», not 0 months
  const m = typeof months === "number" ? months : typeof months === "string" && months.trim() !== "" ? Number(months) : NaN;
  if (!Number.isFinite(m) || m < 0 || m > MAX_AGE_MONTHS) return null;
  const i = Math.floor(m);
  const f = m - i;
  const a = WEIGHT_FOR_AGE_KG[i];
  const b = WEIGHT_FOR_AGE_KG[Math.min(i + 1, MAX_AGE_MONTHS)];
  return Math.round((a + (b - a) * f) * 10) / 10;
}
