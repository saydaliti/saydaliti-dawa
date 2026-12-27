// دليل الدواء — the catalog in memory (built once in the Web Worker) and everything asked of it: search, one drug,
// its similars (same active ingredient) and alternatives (same use, another ingredient). Pure: no DOM, no fetch.
import { closestNames, formOfText, nameWord } from "./match";
import { compareKey, formLabel, packText, parsePack, strengthOf, unitPrice, type Pack } from "./pack";
import type { RxItem } from "../rx-rules";
import { normalize, queryTokens, skeleton, skeletonText } from "./text";
import { usageTerms, type UsageTerm } from "./usage";

export const DATA_FORMAT = "saydaliti-drug-finder";
export const DATA_COLUMNS = [
  "catalog_id",
  "name_en",
  "name_ar",
  "new_price",
  "old_price",
  "price_updated_at",
  "active_ingredient",
  "ingredient_key",
  "manufacturer",
  "category",
  "units_per_box",
] as const;

export const SEARCH_LIMIT = 60;

/** «فلاتر البحث»: where the words are looked for. «all» = name, active ingredient and company (the usual search). */
export type SearchField = "all" | "name" | "ingredient" | "company" | "use";
export const SEARCH_FIELDS: readonly SearchField[] = ["all", "name", "ingredient", "company", "use"];
export function searchField(v: unknown): SearchField {
  return SEARCH_FIELDS.includes(v as SearchField) ? (v as SearchField) : "all";
}
export const RELATED_LIMIT = 40;

export interface Attribution {
  title: string;
  author: string;
  url: string;
  license: string;
  licenseUrl: string;
}

export interface FinderData {
  format: typeof DATA_FORMAT;
  version: string;
  attribution: Attribution;
  columns: string[];
  rows: unknown[][];
  /** «حركة الأسعار» (scripts/price_history.cjs); a data file without it still works */
  history?: unknown;
  /** «غير متوفر»: the drugs Drug Eye marks (scripts/drug_eye_marks.cjs); a data file without it still works */
  unavailable?: unknown;
}

/** na = «(N/A)» in Drug Eye's list, yet = «(N/A YET)», cancelled = «(CANCELLED)». */
export type MissingKind = "na" | "yet" | "cancelled";
/** A drug one outside list marks as not on the market. The screen says «غير متوفر» only; the list and its day are kept here. */
export interface Missing {
  kind: MissingKind;
  source: string;
  asof: string;
}

/** One price change on record. `from` null = `day` is the day a price list recorded it; else it is between the two. */
export interface PriceStep {
  old: number;
  now: number;
  day: string;
  from: string | null;
  /** the data version that brought it to the guide */
  version: string;
}

/** «حركة السعر» of one drug, newest step first. */
export interface PriceMoves {
  steps: PriceStep[];
  /** old price on record, no step with a time: it changed before this day; null = its time is not known */
  before: string | null;
}

export interface PriceChange {
  drug: Drug;
  step: PriceStep;
  /** a price increase this device has not seen in the bell */
  fresh: boolean;
}

export interface NewProduct {
  drug: Drug;
  /** the data version that added it */
  version: string;
  fresh: boolean;
}

/** The bell: price increases + products added to the guide since the data version this device has seen. */
export interface Alerts {
  increases: number;
  products: number;
  /** the first open on a device: counted from this day (FIRST_DAYS before the data version), not from the beginning */
  since: string | null;
}

/** One drug as the screens get it (plain data: crosses the worker boundary). */
export interface Drug {
  id: string;
  nameEn: string | null;
  nameAr: string | null;
  price: number | null;
  oldPrice: number | null;
  /** % change new vs old, one decimal; null when unknown */
  change: number | null;
  priceDate: string | null;
  ingredient: string | null;
  ingredientKey: string | null;
  company: string | null;
  category: string | null;
  /** strips per box (catalog column) */
  strips: number | null;
  /** read from the name: form, count / ml / gm, strength */
  pack: Pack | null;
  /** price of one tablet / ml / gm */
  unitPrice: number | null;
  /** popularity rank (0 = most popular) */
  rank: number;
  /** marked as not available: never «الأرخص», last in the similars and alternatives; null = no mark */
  missing: Missing | null;
}

interface Entry {
  d: Drug;
  /** pack read yet */
  packed: boolean;
  /** " name_en name_ar " normalized */
  name: string;
  /** skeleton of the name words */
  loose: string;
  ingredient: string;
  company: string;
  /** «الاستخدام»: the category words + the Arabic names of its usage terms, normalized */
  use: string;
  enStart: string;
  arStart: string;
  /** name + ingredient + company: one quick test before the detailed ones */
  hay: string;
}

/** Arabic error or null. */
export function validateData(data: unknown): string | null {
  const p = data as FinderData;
  if (!p || typeof p !== "object") return "ملف البيانات غير صالح";
  if (p.format !== DATA_FORMAT) return "ملف البيانات بصيغة غير معروفة";
  if (typeof p.version !== "string" || !p.version) return "رقم إصدار البيانات مفقود";
  if (!Array.isArray(p.columns) || !Array.isArray(p.rows)) return "محتوى البيانات ناقص";
  for (const c of DATA_COLUMNS) if (!p.columns.includes(c)) return `عمود ناقص في البيانات: ${c}`;
  if (p.rows.length === 0) return "ملف البيانات فاضي";
  return null;
}

// the data file is already tidied (sync_drug_finder_data.cjs): only an untidy text pays for the regex
const UNTIDY = /\s\s|[\t\n\r]|^\s|\s$/;
const str = (v: unknown): string | null => {
  if (typeof v !== "string" || !v) return null;
  if (!UNTIDY.test(v)) return v;
  const t = v.replace(/\s+/g, " ").trim();
  return t || null;
};
const pos = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

export function priceChange(oldPrice: number | null, price: number | null): number | null {
  if (!(oldPrice && oldPrice > 0) || !(price && price > 0) || oldPrice === price) return null;
  return Math.round(((price - oldPrice) / oldPrice) * 1000) / 10;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (v: unknown): string | null => (typeof v === "string" && DAY.test(v) ? v : null);
const VERSION = /^\d{4}-\d{2}-\d{2}(\.\d+)?$/;
const versionOf = (v: unknown): string | null => (typeof v === "string" && VERSION.test(v) ? v : null);
/** a device that never opened the bell meets the last 30 days, not every change on record */
export const FIRST_DAYS = 30;

export class Catalog {
  readonly version: string;
  readonly attribution: Attribution;
  private readonly entries: Entry[] = [];
  private readonly byId = new Map<string, Entry>();
  private readonly byIngredient = new Map<string, Entry[]>();
  private readonly byTerm = new Map<string, Entry[]>();
  /** every entry's hay / loose text joined (separator \u0001) + where each entry starts: one indexOf pass finds the
   *  candidates of a word instead of testing 27,000 strings one by one */
  /** trade-name words (first word of the English name) → their drugs, most popular first; built on the first
   *  prescription (not at start-up: most visits never read one) */
  private names: Array<{ word: string; loose: string; popular: boolean }> | null = null;
  private byName = new Map<string, Entry[]>();
  /** «حركة الأسعار»: each drug's steps (oldest first), the drugs whose time of change is not known */
  private readonly steps = new Map<string, PriceStep[]>();
  private readonly unsure = new Set<string>();
  private pricesBefore: string | null = null;
  private latest: PriceChange[] | null = null;
  private readonly added: Array<{ id: string; version: string }> = [];
  private hayAll = "";
  private looseAll = "";
  private hayStart: number[] = [];
  private looseStart: number[] = [];

  constructor(data: FinderData) {
    const err = validateData(data);
    if (err) throw new Error(err);
    this.version = data.version;
    this.attribution = data.attribution;
    // ingredients / companies repeat thousands of times: normalize each text once
    const memo = new Map<string, string>();
    const termMemo = new Map<string, string[]>();
    const useMemo = new Map<string, string>();
    const useText = (category: string | null): string => {
      if (!category) return " ";
      let u = useMemo.get(category);
      if (u === undefined) {
        const labels = usageTerms(category).filter((x) => x.arabic).map((x) => x.label);
        u = ` ${normalize([category.replace(/\./g, " "), ...labels].join(" "))} `;
        useMemo.set(category, u);
      }
      return u;
    };
    const norm = (v: string | null): string => {
      if (!v) return "";
      let n = memo.get(v);
      if (n === undefined) {
        n = normalize(v);
        memo.set(v, n);
      }
      return n;
    };
    const at = Object.fromEntries(DATA_COLUMNS.map((c) => [c, data.columns.indexOf(c)])) as Record<(typeof DATA_COLUMNS)[number], number>;
    for (const r of data.rows) {
      if (!Array.isArray(r)) continue;
      const id = str(r[at.catalog_id] === null || r[at.catalog_id] === undefined ? null : String(r[at.catalog_id]));
      if (!id || this.byId.has(id)) continue;
      const nameEn = str(r[at.name_en]);
      const nameAr = str(r[at.name_ar]);
      if (!nameEn && !nameAr) continue;
      const price = pos(r[at.new_price]);
      const oldPrice = pos(r[at.old_price]);
      const units = pos(r[at.units_per_box]);
      const d: Drug = {
        id,
        nameEn,
        nameAr,
        price,
        oldPrice,
        change: priceChange(oldPrice, price),
        priceDate: str(r[at.price_updated_at]),
        ingredient: str(r[at.active_ingredient]),
        ingredientKey: str(r[at.ingredient_key]),
        company: str(r[at.manufacturer]),
        category: str(r[at.category]),
        strips: units !== null ? Math.round(units) : null,
        // read from the name only when the drug is shown (a quarter of the start-up time otherwise)
        pack: null,
        unitPrice: null,
        rank: this.entries.length,
        missing: null,
      };
      const en = normalize(nameEn);
      const ar = normalize(nameAr);
      const name = ` ${en} ${ar} `;
      const e: Entry = {
        d,
        packed: false,
        name,
        loose: ` ${skeletonText(`${en} ${ar}`.trim())} `,
        ingredient: ` ${norm(d.ingredient)} ${norm(d.ingredientKey)} `,
        company: ` ${norm(d.company)} `,
        use: useText(d.category),
        enStart: en,
        arStart: ar,
        hay: "",
      };
      e.hay = e.name + e.ingredient + e.company;
      this.entries.push(e);
      this.byId.set(id, e);
      if (d.ingredientKey) push(this.byIngredient, d.ingredientKey, e);
      if (d.category) {
        let terms = termMemo.get(d.category);
        if (!terms) {
          terms = usageTerms(d.category).map((x) => x.term);
          termMemo.set(d.category, terms);
        }
        for (const t of terms) push(this.byTerm, t, e);
      }
    }
    if (this.entries.length === 0) throw new Error("ملف البيانات فاضي");
    let off = 0;
    let loff = 0;
    const hay: string[] = [];
    const loose: string[] = [];
    for (const e of this.entries) {
      this.hayStart.push(off);
      this.looseStart.push(loff);
      hay.push(e.hay);
      loose.push(e.loose);
      off += e.hay.length + 1;
      loff += e.loose.length + 1;
    }
    this.readHistory(data.history);
    this.readMissing(data.unavailable);
    this.hayAll = hay.join("\u0001");
    this.looseAll = loose.join("\u0001");
  }

  /** A broken line is skipped; a drug's steps count only when the last one ends at the price on screen. */
  private readHistory(h: unknown): void {
    const x = h as { before?: unknown; events?: unknown; added?: unknown; unsure?: unknown } | null | undefined;
    if (!x || typeof x !== "object") return;
    this.pricesBefore = day(x.before);
    for (const id of Array.isArray(x.unsure) ? x.unsure : []) this.unsure.add(String(id));
    for (const e of Array.isArray(x.events) ? x.events : []) {
      if (!Array.isArray(e)) continue;
      const step = { old: pos(e[1]), now: pos(e[2]), day: day(e[3]), from: day(e[4]), version: versionOf(e[5]) };
      if (step.old === null || step.now === null || step.old === step.now || !step.day || !step.version) continue;
      if (this.byId.has(String(e[0]))) push(this.steps, String(e[0]), step as PriceStep);
    }
    for (const a of Array.isArray(x.added) ? x.added : []) {
      const version = Array.isArray(a) ? versionOf(a[1]) : null;
      if (version && this.byId.has(String(a[0]))) this.added.push({ id: String(a[0]), version });
    }
    this.added.reverse();
    for (const [id, list] of this.steps) {
      const d = (this.byId.get(id) as Entry).d;
      const last = list[list.length - 1];
      if (last.now === d.price && last.old === d.oldPrice) continue;
      this.steps.delete(id);
      this.unsure.add(id);
    }
  }

  /** No source or no day = no mark at all: the data always says where a mark comes from and when. */
  private readMissing(u: unknown): void {
    const x = u as Record<string, unknown> | null | undefined;
    if (!x || typeof x !== "object") return;
    const source = str(x.source);
    const asof = day(x.asof);
    if (!source || !asof) return;
    for (const kind of ["na", "yet", "cancelled"] as const) {
      for (const id of Array.isArray(x[kind]) ? (x[kind] as unknown[]) : []) {
        const e = this.byId.get(String(id));
        if (e) e.d.missing = { kind, source, asof };
      }
    }
  }

  /** «حركة السعر» of a drug; null when no old price is on record. */
  moves(id: unknown): PriceMoves | null {
    const d = this.byId.get(String(id ?? ""))?.d;
    if (!d || d.change === null) return null;
    const steps = (this.steps.get(d.id) ?? []).slice().reverse();
    return { steps, before: steps.length || this.unsure.has(d.id) ? null : this.pricesBefore };
  }

  /**
   * What a device has not seen: a version newer than its mark. No mark yet (first open): the last FIRST_DAYS before
   * the data version, by the day the change was recorded (a change with only a period is not counted).
   */
  private firstDay(): string {
    const t = Date.parse(`${this.version.slice(0, 10)}T00:00:00Z`);
    return Number.isFinite(t) ? new Date(t - FIRST_DAYS * 86400000).toISOString().slice(0, 10) : "9999";
  }
  private freshStep(s: PriceStep, seen: string | null): boolean {
    if (s.now <= s.old) return false;
    return seen ? s.version > seen : s.from === null && s.day >= this.firstDay();
  }
  private freshProduct(version: string, seen: string | null): boolean {
    return seen ? version > seen : version.slice(0, 10) >= this.firstDay();
  }

  alerts(mark: unknown): Alerts {
    const seen = versionOf(mark);
    return {
      increases: this.allChanges().filter((c) => this.freshStep(c.step, seen)).length,
      products: this.added.filter((a) => this.freshProduct(a.version, seen)).length,
      since: seen ? null : this.firstDay(),
    };
  }

  /** Products added to the guide, the newest first. */
  newProducts(mark: unknown, limit: unknown = SEARCH_LIMIT): { total: number; items: NewProduct[] } {
    const seen = versionOf(mark);
    const n = Math.max(1, Math.min(5000, Math.floor(Number(limit) || SEARCH_LIMIT)));
    return { total: this.added.length, items: this.added.slice(0, n).map((a) => ({ drug: (this.byId.get(a.id) as Entry).d, version: a.version, fresh: this.freshProduct(a.version, seen) })) };
  }

  /**
   * «آخر تغييرات الأسعار»: each drug's last step. The increases this device has not seen come first; inside each part
   * the newest first, then the most popular. Steps older than
   * `before` (the first release we can compare) are not «latest»: they stay on the drug's card only.
   */
  changes(limit: unknown = SEARCH_LIMIT, mark: unknown = null): { total: number; items: PriceChange[] } {
    const seen = versionOf(mark);
    const all = this.allChanges().map((c) => ({ ...c, fresh: this.freshStep(c.step, seen) }));
    const n = Math.max(1, Math.min(5000, Math.floor(Number(limit) || SEARCH_LIMIT)));
    return { total: all.length, items: [...all.filter((c) => c.fresh), ...all.filter((c) => !c.fresh)].slice(0, n) };
  }

  private allChanges(): PriceChange[] {
    if (!this.latest) {
      const all: PriceChange[] = [];
      for (const [id, list] of this.steps) {
        const step = list[list.length - 1];
        if (!this.pricesBefore || step.day > this.pricesBefore) all.push({ drug: (this.byId.get(id) as Entry).d, step, fresh: false });
      }
      this.latest = all.sort((a, b) => (a.step.day < b.step.day ? 1 : a.step.day > b.step.day ? -1 : a.drug.rank - b.drug.rank));
    }
    return this.latest;
  }

  /** Entries whose text holds `needle` (exact) or whose loose text holds ` looseNeedle`, in rank order. */
  private candidates(needle: string, looseNeedle: string | null): Entry[] {
    const found = new Set<number>();
    const scan = (all: string, starts: number[], n: string) => {
      let i = all.indexOf(n);
      while (i !== -1) {
        // the entry that holds position i: last start ≤ i
        let lo = 0;
        let hi = starts.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (starts[mid] <= i) lo = mid;
          else hi = mid - 1;
        }
        found.add(lo);
        // jump to the next entry: one entry is counted once
        const next = lo + 1 < starts.length ? starts[lo + 1] : all.length;
        i = all.indexOf(n, Math.max(i + 1, next));
      }
    };
    scan(this.hayAll, this.hayStart, needle);
    if (looseNeedle) scan(this.looseAll, this.looseStart, ` ${looseNeedle}`);
    return Array.from(found)
      .sort((a, b) => a - b)
      .map((i) => this.entries[i]);
  }

  get size(): number {
    return this.entries.length;
  }

  get(id: unknown): Drug | null {
    const e = this.byId.get(String(id ?? ""));
    return e ? shown(e) : null;
  }

  /**
   * Search by English / Arabic name, active ingredient or company. Every word of the query must match.
   * Order: a word of the name starting with the query word, then inside the name, then the ingredient, then the
   * company, then the forgiving (loose) spelling; inside each level the name that STARTS with the first word comes
   * first, then the most popular.
   */
  search(query: unknown, limit = SEARCH_LIMIT, field: unknown = "all"): { total: number; items: Drug[] } {
    const tokens = queryTokens(query);
    if (tokens.length === 0) return { total: 0, items: [] };
    const looseTokens = tokens.map((t) => (t.length >= 3 && !/^\d/.test(t) ? skeleton(t) : null));
    const first = tokens[0];
    const hits: Array<{ e: Entry; score: number }> = [];
    // the longest word is the rarest: only the drugs holding it are looked at
    let pick = 0;
    for (let i = 1; i < tokens.length; i++) if (tokens[i].length > tokens[pick].length) pick = i;
    const f = searchField(field);
    if (f !== "all") return this.searchIn(f, tokens, looseTokens, pick, limit);
    const pool = tokens[pick].length >= 2 ? this.candidates(tokens[pick], looseTokens[pick]) : this.entries;
    for (const e of pool) {
      let level = 0;
      for (let i = 0; i < tokens.length && level < 9; i++) {
        const t = tokens[i];
        let l = 9;
        if (e.hay.includes(t)) {
          if (e.name.includes(` ${t}`)) l = 0;
          else if (e.name.includes(t)) l = 1;
          else if (e.ingredient.includes(` ${t}`)) l = 2;
          else if (e.company.includes(` ${t}`)) l = 3;
        }
        const lt = looseTokens[i];
        if (l === 9 && lt && e.loose.includes(` ${lt}`)) l = 4;
        if (l > level) level = l;
      }
      if (level >= 9) continue;
      const starts = e.enStart.startsWith(first) || e.arStart.startsWith(first) ? 0 : 1;
      hits.push({ e, score: level * 2 + starts });
    }
    hits.sort((a, b) => a.score - b.score || a.e.d.rank - b.e.d.rank);
    const n = Math.max(1, Math.min(500, Math.floor(Number(limit) || SEARCH_LIMIT)));
    return { total: hits.length, items: hits.slice(0, n).map((h) => shown(h.e)) };
  }

  /**
   * One field only («فلاتر البحث»): every word of the query must be in that field. A word that starts a word of the
   * field comes before a word found inside one; the trade name also takes the forgiving spelling. Then the name that
   * starts with the first word, then the most popular.
   */
  private searchIn(f: Exclude<SearchField, "all">, tokens: string[], looseTokens: Array<string | null>, pick: number, limit: unknown): { total: number; items: Drug[] } {
    const first = tokens[0];
    const text = (e: Entry): string => (f === "name" ? e.name : f === "ingredient" ? e.ingredient : f === "company" ? e.company : e.use);
    // name / ingredient / company are in the joined text: only the drugs holding the rarest word are looked at
    const pool = f !== "use" && tokens[pick].length >= 2 ? this.candidates(tokens[pick], f === "name" ? looseTokens[pick] : null) : this.entries;
    const hits: Array<{ e: Entry; score: number }> = [];
    for (const e of pool) {
      const s = text(e);
      let level = 0;
      for (let i = 0; i < tokens.length && level < 9; i++) {
        const t = tokens[i];
        let l = 9;
        if (s.includes(` ${t}`)) l = 0;
        else if (s.includes(t)) l = 1;
        else if (f === "name" && looseTokens[i] && e.loose.includes(` ${looseTokens[i]}`)) l = 2;
        if (l > level) level = l;
      }
      if (level >= 9) continue;
      const starts = e.enStart.startsWith(first) || e.arStart.startsWith(first) ? 0 : 1;
      hits.push({ e, score: level * 2 + starts });
    }
    hits.sort((a, b) => a.score - b.score || a.e.d.rank - b.e.d.rank);
    const n = Math.max(1, Math.min(500, Math.floor(Number(limit) || SEARCH_LIMIT)));
    return { total: hits.length, items: hits.slice(0, n).map((h) => shown(h.e)) };
  }

  /**
   * المثائل: the drug's own active ingredient, grouped by what can be compared (form + strength). Each group holds
   * the drug itself too when it belongs there (marked by the screen), sorted by unit price. «الأرخص» = the lowest
   * unit price among the available ones, only in a group with 2+ of them; a drug marked «غير متوفر» goes last. Items whose box can't be read go to one last «غير قابل للمقارنة».
   */
  similars(id: unknown): SimilarGroup[] {
    const self = this.byId.get(String(id ?? ""));
    if (!self || !self.d.ingredientKey) return [];
    const all = this.byIngredient.get(self.d.ingredientKey) ?? [];
    if (all.length < 2) return [];
    for (const e of all) shown(e);
    const groups = new Map<string, Drug[]>();
    const loose: Drug[] = [];
    for (const e of all) {
      const key = compareKey(e.d.pack);
      if (!key || e.d.unitPrice === null) loose.push(e.d);
      else push(groups, key, e.d);
    }
    const selfKey = self.d.unitPrice !== null ? compareKey(self.d.pack) : null;
    const out: SimilarGroup[] = [];
    const others: Drug[] = [...loose];
    for (const [key, items] of groups) {
      // a form / strength with one item only has nothing to be compared with → «other forms» at the end
      if (items.length < 2) {
        others.push(...items);
        continue;
      }
      items.sort((a, b) => byMissing(a, b) || (a.unitPrice as number) - (b.unitPrice as number) || (a.price ?? Infinity) - (b.price ?? Infinity) || a.rank - b.rank);
      const there = items.filter((d) => !d.missing);
      const min = there.length ? (there[0].unitPrice as number) : 0;
      const max = there.length ? (there[there.length - 1].unitPrice as number) : 0;
      const sample = items[0].pack as Pack;
      out.push({
        key,
        title: groupTitle(sample),
        unit: sample.unit,
        comparable: true,
        items: items.slice(0, RELATED_LIMIT),
        total: items.length,
        // a tie for the lowest price marks every one of them; a group where all cost the same has no «cheapest»
        cheapestIds: min < max ? there.filter((d) => d.unitPrice === min).map((d) => d.id) : [],
        hasSelf: key === selfKey,
      });
    }
    out.sort((a, b) => Number(b.hasSelf) - Number(a.hasSelf) || b.total - a.total || a.title.localeCompare(b.title));
    const rest = others.filter((d) => d.id !== self.d.id).sort((a, b) => byMissing(a, b) || a.rank - b.rank);
    if (rest.length) {
      out.push({ key: "other", title: "أشكال أو تركيزات تانية (من غير مقارنة سعر)", unit: "", comparable: false, items: rest.slice(0, RELATED_LIMIT), total: rest.length, cheapestIds: [], hasSelf: false });
    }
    return out;
  }

  private nameIndex(): Array<{ word: string; loose: string; popular: boolean }> {
    if (this.names) return this.names;
    const list: Array<{ word: string; loose: string; popular: boolean }> = [];
    for (const e of this.entries) {
      const w = nameWord(e.d.nameEn);
      if (!w || /[^a-z]/.test(w)) continue;
      const got = this.byName.get(w);
      if (got) got.push(e);
      else {
        this.byName.set(w, [e]);
        list.push({ word: w, loose: skeleton(w), popular: e.d.rank < 300 });
      }
    }
    this.names = list;
    return list;
  }

  /**
   * قراءة الروشتة: each line read by the AI → up to 3 drugs of the catalog. The name is matched to the closest
   * trade names (handwriting misreads), then the drugs of those names are ordered by how well the written strength
   * and form fit. A line whose name matches nothing falls back to its active ingredient (when the reader gave one).
   */
  matchRx(items: unknown): RxLine[] {
    const list = Array.isArray(items) ? (items as RxItem[]) : [];
    const names = list.length ? this.nameIndex() : [];
    return list.slice(0, 20).map((item) => {
      const it = item && typeof item === "object" ? item : ({ written: "", confidence: "low" } as unknown as RxItem);
      const word = nameWord(it.name) ?? nameWord(it.written);
      const wantStrength = strengthOf(normalize(`${it.strength ?? ""} ${it.strength ? "" : it.written ?? ""}`, { keepSlash: true }));
      const wantForm = formOfText(it.form) ?? formOfText(it.written);
      const scored: Array<{ e: Entry; score: number; how: "name" | "ingredient" }> = [];
      // the other words of the line («extra», «advance», «cold», «plus»…): a drug whose name has them fits better
      const rest = Array.from(new Set(normalize(`${it.name ?? ""} ${it.written ?? ""}`).split(" "))).filter((w) => w.length >= 3 && !/^\d/.test(w) && w !== word && !/^(tab|tabs|caps?|mg|gm|ml|syrup|susp)$/.test(w));
      const formFits = (d: Drug) => !wantForm || d.pack?.form === wantForm || (wantForm === "susp" && d.pack?.form === "syrup") || (wantForm === "syrup" && d.pack?.form === "susp");
      if (word && /^[a-z]+$/.test(word)) {
        for (const hit of closestNames(word, names, 3)) {
          for (const e of (this.byName.get(hit.word) ?? []).slice(0, 60)) {
            const d = shown(e);
            let score = hit.score;
            if (wantStrength) score += d.pack?.strength === wantStrength ? 0 : d.pack?.strength ? 0.12 : 0.04;
            if (wantForm) score += formFits(d) ? 0 : d.pack ? 0.08 : 0.03;
            if (rest.length) score += 0.06 * (rest.filter((w) => !e.name.includes(` ${w}`)).length / rest.length);
            scored.push({ e, score, how: "name" });
          }
        }
      } else if (word) {
        // a name written in Arabic: the normal search
        for (const d of this.search(word, 3).items) scored.push({ e: this.byId.get(d.id) as Entry, score: 0.2, how: "name" });
      }
      if (!scored.length && it.generic) {
        // by the active ingredient: the search's own order (the ingredient word first), the written strength preferred
        const gen = normalize(it.generic);
        this.search(it.generic, 12).items.forEach((d, i) => {
          // «omeprazole» is not «esomeprazole»: the whole ingredient word first
          const exact = (this.byId.get(d.id) as Entry).ingredient.includes(` ${gen} `) || (this.byId.get(d.id) as Entry).ingredient.includes(` ${gen.split(" ")[0]} `);
          const fit = (exact ? 0 : 0.06) + (!wantStrength || d.pack?.strength === wantStrength ? 0 : 0.05) + (formFits(d) ? 0 : 0.03);
          scored.push({ e: this.byId.get(d.id) as Entry, score: 0.3 + fit + i * 0.001, how: "ingredient" });
        });
      }
      scored.sort((a, b) => a.score - b.score || a.e.d.rank - b.e.d.rank);
      const seen = new Set<string>();
      const candidates: RxCandidate[] = [];
      for (const s of scored) {
        if (seen.has(s.e.d.id)) continue;
        seen.add(s.e.d.id);
        const strengthOk = !wantStrength || s.e.d.pack?.strength === wantStrength;
        const confidence: RxCandidate["confidence"] =
          s.how === "name" && s.score <= 0.12 && strengthOk && formFits(s.e.d) && it.confidence !== "low" ? "high" : s.score <= 0.25 ? "medium" : "low";
        candidates.push({ drug: shown(s.e), how: s.how, confidence });
        if (candidates.length === 3) break;
      }
      return { item: it, candidates };
    });
  }

  /**
   * البدائل: another active ingredient for the same use. The catalog's category is a dotted list of usage terms
   * ("analgesic.antipyretic.headache"); a drug is an alternative when it shares at least 2 of them (or the only one,
   * when the drug has one term). More shared terms first, then the most popular; the ones marked «غير متوفر» last.
   */
  alternatives(id: unknown): { items: Drug[]; total: number; terms: UsageTerm[] } {
    const self = this.byId.get(String(id ?? ""));
    if (!self || !self.d.category) return { items: [], total: 0, terms: [] };
    const terms = usageTerms(self.d.category);
    if (terms.length === 0) return { items: [], total: 0, terms };
    const need = Math.min(2, terms.length);
    const shared = new Map<Entry, number>();
    for (const t of terms) for (const e of this.byTerm.get(t.term) ?? []) shared.set(e, (shared.get(e) ?? 0) + 1);
    const list: Array<[Entry, number]> = [];
    for (const [e, n] of shared) {
      if (n < need || e === self || !e.d.ingredientKey || e.d.ingredientKey === self.d.ingredientKey) continue;
      list.push([e, n]);
    }
    list.sort((a, b) => byMissing(a[0].d, b[0].d) || b[1] - a[1] || a[0].d.rank - b[0].d.rank);
    return { items: list.slice(0, RELATED_LIMIT).map(([e]) => shown(e)), total: list.length, terms };
  }
}
export interface RxCandidate {
  drug: Drug;
  /** found by the (closest) name, or by the active ingredient */
  how: "name" | "ingredient";
  /** high = the name and strength fit; medium = close; low = a guess */
  confidence: "high" | "medium" | "low";
}

export interface RxLine {
  item: RxItem;
  candidates: RxCandidate[];
}

export interface SimilarGroup {
  key: string;
  /** «أقراص · 500mg» */
  title: string;
  /** Arabic unit of the unit price: قرص، مل … */
  unit: string;
  comparable: boolean;
  items: Drug[];
  total: number;
  cheapestIds: string[];
  /** the drug on screen belongs to this group */
  hasSelf: boolean;
}

/** The drug of an entry with its box read (once). */
function shown(e: Entry): Drug {
  if (!e.packed) {
    e.packed = true;
    e.d.pack = parsePack(e.d.nameEn, e.d.nameAr);
    e.d.unitPrice = unitPrice(e.d.price, e.d.pack);
  }
  return e.d;
}

/** the drugs marked «غير متوفر» after the others */
function byMissing(a: Drug, b: Drug): number {
  return Number(Boolean(a.missing)) - Number(Boolean(b.missing));
}

function groupTitle(pack: Pack): string {
  return pack.strength ? `${formLabel(pack)} · ${pack.strength}` : `${formLabel(pack)} (التركيز مش مكتوب في الاسم)`;
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}

export { packText, formLabel };
