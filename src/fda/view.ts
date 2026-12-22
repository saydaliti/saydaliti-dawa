// دليل الدواء — what the page shows from the FDA labels: the «الجرعة والنشرة» tab of a drug card (the label's own
// dosing text + a weight calculator) and the result of «فحص التداخلات». DOM nodes and textContent only.
import type { Drug } from "../core/catalog";
import { fdaIndex, fdaLabel, fdaLabels, FdaError, localLabels } from "./load";
import { productRoute } from "./names";
import { dosageFormScope } from "./scope";
import { leafletSummary, otcUnitNote } from "./summary";
import { autoCalculator } from "../dose/view";
import { guideCheck, type Finding } from "../ddi/check";
import { isLabelSource, LABEL_SETS, LEVEL_AR, LEVELS, sourcesFor as ruleSources, type Source } from "../ddi/guide";
import {
  checkInteractions,
  DAILYMED,
  doseConcentration,
  doseCalc,
  doseCheck,
  DOSE_SECTIONS,
  duplicatesOf,
  IX_SECTIONS,
  labelSources,
  matchMode,
  neededKeys,
  readableText,
  resolveProduct,
  ROUTE_AR,
  routeFile,
  SECTION_TITLES,
  type DoseError,
  type IxDrug,
  type IxHit,
  type IxResult,
  type LabelFile,
  type Mention,
  type SectionKey,
} from "./match";

type Child = Node | string | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | number | boolean | null | undefined> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export const FDA_NOTE = "من نشرات FDA الأمريكية (openFDA). للصيدلي أو الطبيب، ومش بديل عن مراجعة نشرة العلبة اللي في إيدك.";

function errorText(e: unknown): string {
  return e instanceof FdaError ? e.message : "حصلت مشكلة في فتح النشرة — جرّب تاني";
}

function dateText(d: string): string {
  return /^\d{8}$/.test(d) ? `${d.slice(6, 8)}-${d.slice(4, 6)}-${d.slice(0, 4)}` : d;
}

function sourceLink(l: LabelFile): HTMLElement | null {
  if (!/^[0-9a-f-]{36}$/i.test(l.set)) return null;
  return h("a", { class: "fda-src", href: `${DAILYMED}${l.set}`, target: "_blank", rel: "noopener noreferrer" }, "النشرة كاملة على DailyMed");
}

function labelHead(title: string, l: LabelFile): HTMLElement {
  const meta = [l.brand, l.rx ? "دواء بروشتة" : "من غير روشتة (OTC)", l.date ? `نشرة ${dateText(l.date)}` : ""].filter(Boolean).join(" · ");
  return h("div", { class: "fda-head" }, h("h3", { dir: "ltr" }, title), h("p", { class: "muted small" }, h("bdi", { dir: "auto" }, meta), " ", sourceLink(l)));
}

// rules not yet reviewed by the pharmacist show only on a local preview (for the review), never on the site
const SHOW_DRAFTS = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

// the full label: the dosing sections first, then pregnancy and breastfeeding
const FULL_SECTIONS: readonly SectionKey[] = [...DOSE_SECTIONS, "pr", "l", "l2", "pb"];

/** «النشرة المختصرة»: the label's own sentences under Arabic headings; the ceiling stands out. */
function summaryView(l: LabelFile): HTMLElement {
  const blocks = leafletSummary(l);
  if (!blocks.length) return h("p", { class: "muted small" }, "مفيش ملخص للنشرة دي. افتح النشرة كاملة.");
  return h(
    "div",
    { class: "fda-sum" },
    ...blocks.map((b) =>
      h(
        "div",
        { class: `sum-b sum-${b.key}` },
        h("h4", {}, b.title),
        h("ul", { dir: "ltr", lang: "en" }, ...b.sentences.map((x) => h("li", {}, x)))
      )
    )
  );
}

function labelText(raw: string): HTMLElement {
  return h("div", { class: "fda-text", dir: "ltr", lang: "en" }, readableText(raw));
}

// ---------------------------------------------------------------- «الجرعة والنشرة»

export function dosePanel(d: Drug, isCurrent: () => boolean): HTMLElement {
  const panel = h("div", { class: "panel fda" });
  const body = h("div", {}, h("p", { class: "muted" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيفتح النشرة…"));
  const autoSlot = h("div", { class: "auto-slot" });
  // the manual calculator stays for what the table doesn't cover, folded under the automatic one
  const manual = h("details", { class: "manual-calc" }, h("summary", {}, "تعديل الجرعة يدوياً"), calculator(d));
  panel.append(h("p", { class: "fda-note", role: "note" }, FDA_NOTE), autoSlot, manual, body);
  void (async () => {
    try {
      const index = await fdaIndex();
      const r = resolveProduct(d.ingredient, index);
      if (isCurrent()) autoSlot.replaceChildren(autoCalculator(d, r, SHOW_DRAFTS));
      const keys = r.combo ? [r.combo] : r.parts.map((p) => p.key).filter((k): k is string => Boolean(k));
      // the label for this product's way of taking it (a syrup ≠ an injection of the same ingredient)
      const route = productRoute(d.pack?.form, d.nameEn || d.nameAr);
      const files = keys.map((k) => ({ k, ...routeFile(index, k, route) }));
      const got = await Promise.all(files.map((f) => fdaLabel(f.k, f.route)));
      const labels = new Map<string, LabelFile>();
      files.forEach((f, i) => got[i] && labels.set(f.k, got[i]!));
      if (!isCurrent()) return;
      const blocks: Child[] = [];
      if (!r.parts.length) blocks.push(h("p", { class: "muted" }, "المادة الفعالة مش مسجلة للصنف ده."));
      else if (!labels.size) blocks.push(h("p", { class: "muted" }, "مفيش نشرة FDA للمادة الفعالة دي (غالباً مش متسجلة في أمريكا، أو مكمّل غذائي)."));
      else {
        if (!r.combo && r.parts.length > 1) blocks.push(h("p", { class: "fda-warn" }, "مفيش نشرة FDA للتركيبة دي مع بعض، فده نشرة كل مادة لوحدها. جرعة التركيبة ممكن تختلف."));
        const missing = r.combo ? [] : r.parts.filter((p) => !p.key).map((p) => p.name);
        if (missing.length) blocks.push(h("p", { class: "muted small" }, "مفيش نشرة FDA لـ: ", h("bdi", { dir: "ltr" }, missing.join("، "))));
        for (const f of files) {
          const k = f.k;
          const l = labels.get(k);
          if (!l) continue;
          if (f.other) blocks.push(h("p", { class: "fda-warn" }, `مفيش نشرة FDA لـ «${ROUTE_AR[route]}» للمادة دي، فده نشرة «${ROUTE_AR[f.other as keyof typeof ROUTE_AR] ?? f.other}». الجرعة ممكن تختلف.`));
          const sections = FULL_SECTIONS.filter((s) => l.sec[s]);
          const otc = otcUnitNote(l);
          blocks.push(
            h(
              "section",
              { class: "fda-label" },
              labelHead(k.replace(/\+/g, " + "), l),
              otc ? h("p", { class: "fda-warn small" }, otc) : "",
              summaryView(l),
              h(
                "details",
                { class: "fda-full" },
                h("summary", {}, "النشرة كاملة (بالإنجليزي)"),
                ...sections.map((s) => h("details", { class: `fda-sec${s === "b" || s === "c" ? " strong" : ""}` }, h("summary", {}, SECTION_TITLES[s]), labelText(l.sec[s] ?? ""))),
                h("p", { class: "small" }, sourceLink(l))
              )
            )
          );
          // US labels give children's weights in pounds
          if (sections.some((s) => /\(lbs?\)|\blbs?\b|\bpounds?\b/i.test(l.sec[s] ?? ""))) blocks.push(h("p", { class: "muted fda-lb" }, "النشرة كاتبة الوزن بالرطل (lb): الكيلو = 2.2 رطل، يعني 10 كجم = 22 lb."));
        }
      }
      body.replaceChildren(...blocks.filter((b): b is Node => Boolean(b)));
    } catch (e) {
      if (isCurrent()) body.replaceChildren(h("p", { class: "error" }, errorText(e)));
    }
  })();
  return panel;
}

const DOSE_ERRORS: Record<DoseError, string> = {
  weight: "اكتب الوزن بالكيلو (من 0.3 لـ 250).",
  dose: "اكتب الجرعة بالمجم لكل كيلو زي ما في النشرة.",
  times: "عدد المرات في اليوم من 1 لـ 12.",
  conc: "التركيز لازم يكون رقم أكبر من صفر.",
  max: "أقصى جرعة لازم تكون رقم أكبر من صفر.",
};

function numField(id: string, label: string, opts: { value?: string; hint?: string; step?: string } = {}): { wrap: HTMLElement; input: HTMLInputElement } {
  const input = h("input", { id, type: "number", inputmode: "decimal", min: "0", step: opts.step ?? "any", value: opts.value ?? null, dir: "ltr" });
  const wrap = h("label", { class: "calc-f", for: id }, h("span", {}, label), input, opts.hint ? h("small", { class: "muted" }, opts.hint) : null);
  return { wrap, input };
}

function calculator(d: Drug): HTMLElement {
  // a combination: the dosed ingredient only (M1: «457mg/5ml» is 80 mg/ml of amoxicillin, not 91.4)
  const dc = doseConcentration(`${d.nameEn ?? ""} ${d.nameAr ?? ""}`, d.ingredient);
  const conc = dc.mgPerMl;
  const uid = `c${d.id.replace(/[^a-z0-9]/gi, "")}`;
  const w = numField(`${uid}-w`, "الوزن (كجم)");
  const dose = numField(`${uid}-d`, "الجرعة (مجم لكل كجم)", { hint: "من النشرة" });
  const per = h("select", { id: `${uid}-p` }, h("option", { value: "dose" }, "للجرعة الواحدة"), h("option", { value: "day" }, "في اليوم كله")) as HTMLSelectElement;
  const times = numField(`${uid}-t`, "كام مرة في اليوم", { value: "3", step: "1" });
  const c = numField(`${uid}-c`, "التركيز (مجم في 1 مل)", { value: conc ? String(conc) : "", hint: dc.hint });
  const max = numField(`${uid}-m`, "أقصى جرعة واحدة (مجم)", { hint: "اختياري، من النشرة" });
  const out = h("div", { class: "calc-out", role: "status", "aria-live": "polite" });
  const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const num = (i: HTMLInputElement) => (i.value.trim() === "" ? NaN : Number(i.value));
  function update(): void {
    const input = {
      weightKg: num(w.input),
      mgPerKg: num(dose.input),
      per: per.value === "day" ? ("day" as const) : ("dose" as const),
      times: num(times.input),
      mgPerMl: c.input.value.trim() === "" ? null : num(c.input),
      maxMgPerDose: max.input.value.trim() === "" ? null : num(max.input),
    };
    if (w.input.value.trim() === "" || dose.input.value.trim() === "") {
      out.replaceChildren(h("span", { class: "muted" }, "اكتب الوزن والجرعة اللي في النشرة."));
      return;
    }
    const err = doseCheck(input);
    if (err) {
      out.replaceChildren(h("span", { class: "error" }, DOSE_ERRORS[err]));
      return;
    }
    const r = doseCalc(input);
    out.replaceChildren(
      // one left-to-right piece, so «180 mg = 7.5 ml» keeps its order in the Arabic line
      h("p", {}, "الجرعة الواحدة: ", h("bdi", { dir: "ltr" }, h("b", {}, `${nf.format(r.mgPerDose)} mg`), r.mlPerDose !== null ? ` = ` : "", r.mlPerDose !== null ? h("b", {}, `${nf.format(r.mlPerDose)} ml`) : "")),
      h("p", {}, `في اليوم (${nf.format(input.times)} مرات): `, h("b", { dir: "ltr" }, `${nf.format(r.mgPerDay)} mg`)),
      r.overMax ? h("p", { class: "error" }, "الجرعة دي أكبر من أقصى جرعة اللي كتبتها. راجع النشرة.") : ""
    );
  }
  for (const el of [w.input, dose.input, times.input, c.input, max.input, per]) el.addEventListener("input", update);
  update();
  return h(
    "section",
    { class: "calc", "aria-labelledby": `${uid}-h` },
    h("h3", { id: `${uid}-h` }, "حساب يدوي بالوزن"),
    h("p", { class: "muted small" }, "الحاسبة بتضرب بس: الوزن × الجرعة اللي بتكتبها من النشرة. مش بتختار جرعة لوحدها."),
    h("div", { class: "calc-grid" }, w.wrap, dose.wrap, h("label", { class: "calc-f", for: `${uid}-p` }, h("span", {}, "الجرعة دي"), per), times.wrap, c.wrap, max.wrap),
    out
  );
}

// ---------------------------------------------------------------- «فحص التداخلات»

function marked(m: Mention): HTMLElement {
  const p = h("p", { class: "fda-quote", dir: "ltr", lang: "en" });
  let at = 0;
  for (const [a, b] of m.ranges) {
    if (a > at) p.append(m.text.slice(at, a));
    p.append(h("mark", {}, m.text.slice(a, b)));
    at = b;
  }
  if (at < m.text.length) p.append(m.text.slice(at));
  return p;
}

function countText(n: number): string {
  if (n === 1) return "ملاحظة واحدة";
  if (n === 2) return "ملاحظتين";
  if (n <= 10) return `${n} ملاحظات`;
  return `${n} ملاحظة`;
}

const STRONG: ReadonlySet<SectionKey> = new Set(["b", "c", "n"]);

/** Over the text of a label that names only the group: the reader checks that the sentence is about this drug. */
const GROUP_NOTE = "النشرة بتتكلم عن المجموعة، اقرا الجملة واتأكد إنها تخص الدوا";

function hitBlock(hit: IxHit, note = false): HTMLElement {
  const strong = STRONG.has(hit.section);
  const what = hit.by === "name" ? h("span", {}, "بتذكر ", h("bdi", { dir: "ltr" }, hit.aboutIngredient)) : h("span", {}, "بتذكر مجموعة ", h("bdi", { dir: "ltr" }, hit.aboutIngredient), hit.tag ? ` (${hit.tag})` : "", " (مش بالاسم)");
  return h(
    "div",
    { class: `ix-hit${strong ? " strong" : ""}` },
    h("p", { class: "ix-line" }, h("span", { class: `badge ${strong ? "danger" : "warn"}` }, SECTION_TITLES[hit.section]), " نشرة ", h("bdi", { dir: "ltr" }, hit.fromIngredient), " ", what),
    note ? h("p", { class: "fda-warn ix-group-note", role: "note" }, GROUP_NOTE) : null,
    ...hit.mentions.map(marked),
    h("p", { class: "small" }, sourceLink(hit.label))
  );
}

export interface IxView {
  drugs: Drug[];
  isCurrent: () => boolean;
}

const titleOf = (d: Drug) => d.nameEn || d.nameAr || d.id;
/** the names keep left-to-right order inside an Arabic line */
const names = (list: Drug[], between = "، ") => h("bdi", { dir: "ltr" }, list.map(titleOf).join(between));

function sourceLine(s: Source): HTMLElement {
  const name = isLabelSource(s) ? `نشرة FDA: ${s.label}` : s.title;
  const href = isLabelSource(s) ? `${DAILYMED}${LABEL_SETS[s.label]}` : s.url;
  return h("li", {}, h("a", { class: "fda-src", href, target: "_blank", rel: "noopener noreferrer" }, h("bdi", {}, name)), h("p", { class: "fda-quote", dir: "ltr", lang: (!isLabelSource(s) && s.lang) || "en" }, s.quote));
}

/** One rule in Arabic: the level in words (never by color alone), what can happen, what to do, the source. */
function ruleBlock(f: Finding, drugs: Drug[]): HTMLElement {
  const g = f.entry;
  const sources = ruleSources(g, drugs.flatMap((d) => resolveProduct(d.ingredient, null).parts.flatMap((p) => p.names)));
  return h(
    "div",
    { class: `ix-rule lv-${g.level}` },
    h("p", { class: "ix-line" }, h("span", { class: "badge" }, LEVEL_AR[g.level]), " ", h("b", {}, g.what)),
    h("p", { class: "ix-do" }, g.advice),
    sources.length
      ? h("details", { class: "ix-src" }, h("summary", {}, "المصدر"), h("ul", {}, ...sources.map(sourceLine)))
      : h("p", { class: "muted small" }, g.basis === "group" ? "الأساس: الاتنين من نفس المجموعة." : "الدليل على التداخل ده محدود.")
  );
}

const CAUTION = "ما توقفش دوا الطبيب كاتبه من نفسك، اسأله هو أو الصيدلي الأول. واللي مش ظاهر هنا مش معناه إنه آمن.";

/** The result of the check: our rules in Arabic at once (no internet needed), then the labels' own words when they are here. */
export function interactionsResult(v: IxView): HTMLElement {
  const box = h("div", { class: "ix-result", "aria-live": "polite" });
  if (v.drugs.length < 2) {
    box.append(h("p", { class: "muted" }, "ضيف دوائين أو أكتر عشان نفحص التداخلات بينهم."));
    return box;
  }
  const byId = new Map(v.drugs.map((d) => [d.id, d]));
  const pick = (ids: readonly string[]) => v.drugs.filter((d) => ids.includes(d.id));
  const pairKey = (ids: readonly string[]) => v.drugs.filter((d) => ids.includes(d.id)).map((d) => d.id).join("|");
  const ar = guideCheck(v.drugs, { drafts: SHOW_DRAFTS });

  const render = (r: IxResult | null, status: HTMLElement | null): void => {
    const parts: Child[] = [];
    const duplicates = r ? r.duplicates : duplicatesOf(v.drugs.map((d) => ({ id: d.id, title: titleOf(d), resolved: resolveProduct(d.ingredient, null) })));
    const rules = new Map<string, Finding[]>();
    for (const f of ar.findings) rules.set(pairKey(f.drugs), [...(rules.get(pairKey(f.drugs)) ?? []), f]);
    const hits = new Map<string, IxHit[]>();
    for (const hit of r?.hits ?? []) {
      const key = pairKey([hit.from.id, hit.about.id]);
      hits.set(key, [...(hits.get(key) ?? []), hit]);
    }

    const counts = LEVELS.map((l) => [LEVEL_AR[l], ar.findings.filter((f) => f.entry.level === l).length] as const).filter(([, n]) => n > 0);
    const strongCount = (r?.hits ?? []).filter((x) => STRONG.has(x.section)).length;
    const labelText = r?.hits.length ? `النشرات فيها ${countText(r.hits.length)}${strongCount ? `، منهم ${strongCount} في التحذيرات المهمة أو موانع الاستعمال` : ""}.` : "";
    const nothing = !ar.findings.length && !duplicates.length && !r?.hits.length;
    if (counts.length) parts.push(h("p", { class: "ix-sum" }, counts.map(([l, n]) => `${l}: ${n}`).join(" · ")));
    else if (duplicates.length) parts.push(h("p", { class: "ix-sum" }, "فيه مادة فعالة مكررة."));
    else if (labelText) parts.push(h("p", { class: "ix-sum" }, labelText));
    else if (nothing && r) parts.push(h("p", { class: "ix-sum" }, "ما لقيناش تحذير مكتوب، وده مش معناه إنهم آمنين مع بعض."));
    if (!nothing || r) parts.push(h("p", { class: "ix-caution", role: "note" }, CAUTION));

    for (const dup of duplicates) {
      parts.push(
        h("div", { class: "ix-hit strong" }, h("p", { class: "ix-line" }, h("span", { class: "badge danger" }, "نفس المادة الفعالة"), " ", h("bdi", { dir: "ltr" }, dup.ingredient), " موجودة في: ", names(dup.drugs.map((d) => byId.get(d.id)).filter((d): d is Drug => Boolean(d)), "  +  "), ". خلي بالك من الجرعة الزيادة."))
      );
    }
    // pairs with a rule first (the most serious on top), then pairs that only the labels speak of
    for (const key of new Set([...rules.keys(), ...hits.keys()])) {
      const list = [...(hits.get(key) ?? [])].sort((x, y) => IX_SECTIONS.indexOf(x.section) - IX_SECTIONS.indexOf(y.section) || (x.by === y.by ? 0 : x.by === "name" ? -1 : 1));
      const mine = rules.get(key) ?? [];
      // once for the pair, over the first text that names only the group
      const firstGroup = list.findIndex((x) => matchMode(x) === "warning");
      const quotes = list.map((x, i) => hitBlock(x, i === firstGroup));
      parts.push(
        h(
          "section",
          { class: "ix-pair" },
          h("h3", { dir: "ltr" }, pick(key.split("|")).map(titleOf).join("  +  ")),
          mine.length ? null : h("p", { class: "muted small" }, "لسه مفيش تحذير بالعربي عندنا عن الأدوية دي مع بعض. ده كلام النشرة بالإنجليزي، راجعه مع الصيدلي أو الطبيب."),
          ...mine.map((f) => ruleBlock(f, pick(f.drugs))),
          // under a rule the English text is one tap away; with no rule it is all there is, so it is open
          mine.length && quotes.length ? h("details", { class: "ix-label" }, h("summary", {}, `كلام النشرة بالإنجليزي (${countText(list.length)})`), ...quotes) : null,
          ...(mine.length ? [] : quotes)
        )
      );
    }
    const quiet = (r?.quietPairs ?? []).filter(([a, b]) => !rules.has(pairKey([a.id, b.id])));
    if (quiet.length) {
      parts.push(
        h(
          "section",
          { class: "ix-pair quiet" },
          h("h3", {}, "ما لقيناش كلام عنهم"),
          // the names keep left-to-right order inside the Arabic list (a «dir=ltr» item would put its bullet outside the page)
          h("ul", {}, ...quiet.map(([a, b]) => h("li", {}, h("bdi", { dir: "ltr" }, `${a.title}  +  ${b.title}`)))),
          h("p", { class: "muted small" }, `لسه مفيش عندنا تحذير بالعربي عنهم، والنشرات مش بتذكرهم مع بعض ${r?.scopeLeftOut?.length ? "بالاسم" : "بالاسم أو بالمجموعة"}. ده مش معناه إن مفيش تداخل، فاسأل الصيدلي أو الطبيب.`)
        )
      );
    }
    if (ar.local.length) parts.push(h("p", { class: "fda-warn" }, "ده موضعي: ", names(pick(ar.local)), ". تحذيراتنا بالعربي للأدوية اللي بتتاخد بالفم أو حقن أو لبوس، فما اتفحصش بيها."));
    if (r?.scopeLeftOut?.length) parts.push(h("p", { class: "fda-warn" }, "النشرات فيها كلام عن مجموعة ", names(pick(r.scopeLeftOut.map((d) => d.id))), "، بس عن الأشكال اللي بتوصل الدم. ده كريم أو قطرة، فما عرضناهوش. ده مش معناه إن مفيش تداخل، فاسأل الصيدلي أو الطبيب."));
    if (ar.unknown.length) parts.push(h("p", { class: "fda-warn" }, "تحذيراتنا بالعربي مش بتغطي: ", names(pick(ar.unknown)), ". اسأل الصيدلي."));
    if (r?.unchecked.length) {
      parts.push(h("p", { class: "fda-warn" }, "مفيش نشرة FDA لـ ", h("bdi", { dir: "ltr" }, [...new Set(r.unchecked.map((u) => u.ingredient))].join("، ")), "، فمتفحصتش فيها. لو فيها مادة مهمة راجعها بنفسك."));
    }
    parts.push(status);
    box.replaceChildren(...parts.filter((x): x is Node => Boolean(x)));
  };

  render(null, h("p", { class: "muted" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيفحص النشرات…"));
  void (async () => {
    try {
      const index = await fdaIndex();
      const drugs: IxDrug[] = await Promise.all(v.drugs.map(async (d) => {
        const resolved = resolveProduct(d.ingredient, index);
        const scope = dosageFormScope({ nameEn: d.nameEn, nameAr: d.nameAr, form: d.pack?.form, ingredients: resolved.parts.flatMap((p) => (p.key ? [p.key] : [])) });
        return { id: d.id, title: titleOf(d), resolved, scope, ownLabels: scope === "systemic" ? undefined : await localLabels(resolved, scope, index) };
      }));
      const labels = await fdaLabels(neededKeys(drugs));
      if (v.isCurrent()) render(checkInteractions(drugs, index, labels), null);
    } catch (e) {
      // without the internet our own rules stay on the page
      if (v.isCurrent()) render(null, h("p", { class: "error" }, errorText(e)));
    }
  })();
  return box;
}

/** Which labels the check reads for one drug (for the list of chosen drugs). */
export function sourcesFor(drug: IxDrug, labels: Map<string, LabelFile>): string {
  return labelSources(drug, labels).map((s) => s.ingredient).join("، ");
}
