// دليل الدواء — «احسب الجرعة»: the automatic dose of a reviewed rule (rules.ts) for the product open on the page.
// Pick the use → type the weight or the age (or both) → «5 مل كل 8 ساعات (= 200 مجم)». DOM nodes + textContent only.
import type { Drug } from "../core/catalog";
import type { Resolved } from "../fda/match";
import { canHalve, doseConcentration, SOLID_FORMS, unitStrength } from "../fda/match";
import { parsePack } from "../core/pack";
import { autoDose, optionFitsAge, rangeText, unitsFor, unitsText, type AutoResult } from "./auto";
import { MAX_AGE_MONTHS } from "./growth";
import { ruleFor, type DoseOption, type DoseRule } from "./rules";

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

export const NO_AUTO_DOSE = "الجرعة التلقائية مش متاحة للصنف ده حالياً.";

/** The rule of this product: the combination's own key, or the one ingredient's. Drafts only in development. */
export function ruleForProduct(r: Resolved, drafts = false): DoseRule | null {
  const key = r.combo ?? (r.parts.length === 1 ? r.parts[0].key : null);
  return ruleFor(key, { drafts });
}

function everyText(hours: number, times: number): string {
  if (times === 1) return "مرة واحدة في اليوم";
  if (hours === 12) return "كل 12 ساعة";
  if (hours === 8) return "كل 8 ساعات";
  if (hours === 6) return "كل 6 ساعات";
  return `كل ${hours} ساعات`;
}

/** The result, as the pharmacist reads it out: «5 مل كل 8 ساعات (= 200 مجم)». */
export function resultLines(res: Extract<AutoResult, { ok: true }>, option: DoseOption): { main: string; mg: string; notes: string[] } {
  const every = res.everyHoursRange ? `كل ${res.everyHoursRange[0]}–${res.everyHoursRange[1]} ساعات عند اللزوم` : everyText(res.everyHours, res.times);
  const mg = `${rangeText(res.mgPerDose, "مجم")} للجرعة · ${res.asNeeded ? "لحد " : ""}${rangeText(res.mgPerDay, "مجم")} في اليوم`;
  const main = res.mlMeasured ? `${rangeText(res.mlMeasured, "مل")} ${every}` : `${rangeText(res.mgPerDose, "مجم")} ${every}`;
  const notes: string[] = [];
  if (res.mlPerDose && (res.mlPerDose[0] !== res.mlMeasured?.[0] || res.mlPerDose[1] !== res.mlMeasured?.[1])) notes.push(`بالظبط ${rangeText(res.mlPerDose, "مل")}، اتقرّبت لأقرب ${res.measureStep === 0.1 ? "0.1 مل (شَرطة القطارة)" : "نص مل"}.`);
  if (res.upTo) {
    const dose = res.upTo.mlMeasured !== null ? `${String(res.upTo.mlMeasured)} مل (= ${String(res.upTo.mgPerDose)} مجم)` : `${String(res.upTo.mgPerDose)} مجم`;
    notes.push(`لو الجرعة دي مش كفاية: ممكن تزيد لحد ${String(res.upTo.mgPerDay)} مجم في اليوم — ${dose} كل 12 ساعة.`);
  }
  if (res.firstDay) notes.push(`أول يوم: ${res.firstDay.ml !== null ? `${String(res.firstDay.ml)} مل (= ${String(res.firstDay.mg)} مجم)` : `${String(res.firstDay.mg)} مجم`} مرة واحدة، وبعدها الجرعة دي.`);
  if (res.asNeeded) notes.push(`بحد أقصى ${res.times === 1 ? "مرة واحدة" : `${res.times} مرات`} في اليوم.`);
  const by = { weight: " (بالوزن)", age: " (بالسن)", both: " (بالسن والوزن)", ageLower: " (بالسن — الوزن مش معروف، فاخترنا الجرعة الأقل)" } as const;
  if (res.band) notes.push(`من جدول النشرة: ${res.band}${res.bandBy ? by[res.bandBy] : ""}.`);
  if (option.days) notes.push(`المدة في النشرة: ${option.days}.`);
  return { main, mg, notes };
}

/** Drops are many times stronger than the syrup of the same drug (paracetamol 100 mg/ml vs 24 mg/ml): the classic
 *  overdose. A name that says drops — or, for a drug whose drops and syrups never share a strength, a drops-strength
 *  concentration (paracetamol ≥ 80 mg/ml) — gets a red line above the result and a dropper's 0.1 ml. A strong SYRUP
 *  (azithromycin 200/5 = 40, Augmentin ES = 120 mg/ml) is not drops. */
export function isDropsRisk(mgPerMl: number | null, name: string, rule?: Pick<DoseRule, "dropsFromMgPerMl"> | null): boolean {
  if (/\b(?:drops?|dps)\b|نقط/i.test(name)) return true;
  return rule?.dropsFromMgPerMl !== undefined && mgPerMl !== null && mgPerMl >= rule.dropsFromMgPerMl;
}
function dropsWarning(mgPerMl: number | null, name: string, rule: DoseRule): HTMLElement | "" {
  if (!isDropsRisk(mgPerMl, name, rule)) return "";
  return h("p", { class: "error drops-warn" }, `تنبيه: ده نقط${mgPerMl ? ` (${String(mgPerMl)} مجم في 1 مل)` : ""}. النقط أقوى من الشراب بكتير — اتأكد من التركيز وقيس بالقطارة (0.1 مل) قبل ما تدي الجرعة.`);
}

/** A strength this drug isn't sold in (rules.usualMgPerMl): «epirizine 5mg/ml syrup» is most likely 5 mg/5 ml — the
 *  dose would be a fifth. Within 2 % of a usual strength is fine. */
export function isUnusualConcentration(mgPerMl: number | null, rule: Pick<DoseRule, "usualMgPerMl"> | null | undefined): boolean {
  const usual = Array.isArray(rule?.usualMgPerMl) ? rule!.usualMgPerMl : [];
  if (!usual.length || mgPerMl === null || !(mgPerMl > 0)) return false;
  // + a hair for the float (|1.02 − 1| / 1 = 0.020000000000000018)
  return !usual.some((u) => Math.abs(mgPerMl - u) / u <= 0.02 + 1e-9);
}
function concWarning(mgPerMl: number | null, rule: DoseRule): HTMLElement | "" {
  if (!isUnusualConcentration(mgPerMl, rule)) return "";
  const usual = (rule.usualMgPerMl ?? []).map((u) => String(u)).join(" أو ");
  return h("p", { class: "error conc-warn" }, `تنبيه: التركيز ده (${String(mgPerMl)} مجم في 1 مل) مش من التركيزات المعروفة لـ${rule.name.replace(/\s*\([^)]*\)\s*$/, "")} (${usual} مجم في 1 مل). اتأكد من العلبة قبل ما تدي الجرعة.`);
}

export function autoCalculator(d: Drug, r: Resolved, drafts = false): HTMLElement {
  const found = ruleForProduct(r, drafts);
  const box = h("section", { class: "auto-dose", "aria-labelledby": `ad-${d.id}` });
  const title = h("h3", { id: `ad-${d.id}` }, "احسب الجرعة");
  if (!found) {
    box.append(title, h("p", { class: "muted" }, NO_AUTO_DOSE));
    return box;
  }
  const rule: DoseRule = found;
  const uid = `a${d.id.replace(/[^a-z0-9]/gi, "")}`;
  const dc = doseConcentration(`${d.nameEn ?? ""} ${d.nameAr ?? ""}`, d.ingredient);
  // a combination's concentration must be the rule's own ingredient
  const conc = (rule.component ?? null) === dc.component || (!rule.component && dc.component === null) ? dc.mgPerMl : null;
  // a tablet / capsule / sachet / suppository: the strength of one unit, from the product the pharmacist opened
  const pack = d.pack ?? parsePack(d.nameEn, d.nameAr);
  const solid = pack ? SOLID_FORMS[pack.form] : undefined;
  const us = solid ? unitStrength(pack?.strength, d.ingredient) : { mg: null, hint: "" };
  const unitMg = us.mg;
  // ½ قرص only for a tablet whose name says it is scored (never a coated-release or unknown one)
  const halves = !!solid?.halves && canHalve(`${d.nameEn ?? ""} ${d.nameAr ?? ""}`);
  const liquid = !solid && pack?.form !== "vial" && pack?.form !== "amp" && pack?.form !== "inf";

  const opt = h("select", { id: `${uid}-o` }, ...rule.options.map((o) => h("option", { value: o.id }, o.label))) as HTMLSelectElement;
  const timesSel = h("select", { id: `${uid}-t` }) as HTMLSelectElement;
  const weight = h("input", { id: `${uid}-w`, type: "number", inputmode: "decimal", min: "0", step: "any", dir: "ltr" });
  const age = h("input", { id: `${uid}-a`, type: "number", inputmode: "decimal", min: "0", step: "any", dir: "ltr" });
  const ageUnit = h("select", { id: `${uid}-u`, "aria-label": "وحدة السن" }, h("option", { value: "y" }, "سنة"), h("option", { value: "m" }, "شهر")) as HTMLSelectElement;
  const concIn = h("input", { id: `${uid}-c`, type: "number", inputmode: "decimal", min: "0", step: "any", dir: "ltr", value: conc ? String(conc) : null });
  // the concentration of the product the pharmacist opened is filled in by itself: shown to check, changed only on
  // «غيّر» (Hady, Dec 20); typed only when the name doesn't say it
  const concText = h("span", { class: "conc-val" });
  const concEdit = h("button", { type: "button", class: "link-btn" }, "غيّر");
  const concShown = h("div", { class: "conc-shown" }, concText, " ", concEdit);
  const showConc = () => {
    const c = num(concIn);
    concText.textContent = c ? `${String(c)} مجم في 1 مل${c * 5 === Math.round(c * 5) ? ` (${String(Math.round(c * 5 * 100) / 100)} مجم في 5 مل)` : ""}` : "";
  };
  const weightHint = h("small", { class: "muted" });
  const out = h("div", { class: "auto-out", role: "status", "aria-live": "polite" });
  const field = (id: string, label: string, ...c: Child[]) => h("label", { class: "calc-f", for: id }, h("span", {}, label), ...c);

  const option = (): DoseOption => rule.options.find((o) => o.id === opt.value) ?? rule.options[0];
  function fillTimes(): void {
    const o = option();
    timesSel.replaceChildren(...o.times.map((t) => h("option", { value: String(t) }, t === 1 ? "مرة في اليوم" : `${t} مرات في اليوم`)));
    timesSel.closest(".calc-f")?.toggleAttribute("hidden", o.times.length < 2 || Boolean(o.everyHours));
  }
  const num = (i: HTMLInputElement) => (i.value.trim() === "" ? null : Number(i.value));

  function update(): void {
    const o = option();
    const ageRaw = num(age);
    const ageMonths = ageRaw === null ? null : ageUnit.value === "y" ? ageRaw * 12 : ageRaw;
    const w = num(weight);
    if (w === null && ageMonths === null) {
      weightHint.textContent = "";
      out.replaceChildren(h("p", { class: "muted" }, "اكتب الوزن، أو السن لو الوزن مش معروف."));
      return;
    }
    // the age was typed and the chosen use isn't for it (ibuprofen 6 months–2 years vs 2–12 years): move to the first
    // use that is, and say so — the pharmacist can still pick another
    if (ageMonths !== null && Number.isFinite(ageMonths) && !optionFitsAge(rule, o, ageMonths)) {
      const fit = rule.options.find((x) => optionFitsAge(rule, x, ageMonths));
      if (fit && fit.id !== o.id) {
        opt.value = fit.id;
        fillTimes();
        setQuote();
        update();
        return;
      }
    }
    const res = autoDose({ rule, option: o, weightKg: w, ageMonths, mgPerMl: liquid ? num(concIn) : null, times: Number(timesSel.value) || o.times[0], fineMeasure: isDropsRisk(num(concIn), `${d.nameEn ?? ""} ${d.nameAr ?? ""}`, rule) });
    if (!res.ok) {
      weightHint.textContent = "";
      out.replaceChildren(h("p", { class: "error" }, res.message));
      return;
    }
    weightHint.textContent = res.estimated && res.usedWeight ? `وزن تقديري ${String(res.weightKg)} كجم — عدّله لو تعرف الوزن الفعلي` : "";
    const t = resultLines(res, o);
    const c = liquid ? num(concIn) : null;
    // a tablet / capsule: how many of this strength
    const units = solid && unitMg ? unitsFor(res.mgPerDose, unitMg, halves, o.maxMgPerDose) : null;
    // a half would have fit, but this tablet isn't known to be scored
    const halfOnly = solid && unitMg && !units && solid.halves && !halves ? unitsFor(res.mgPerDose, unitMg, true, o.maxMgPerDose) : null;
    const every = t.main.slice(rangeText(res.mgPerDose, "مجم").length).trim();
    out.replaceChildren(
      // a strength this drug isn't sold in («epirizine 5mg/ml syrup»): «check the box» says it right; «ده نقط»
      // on a syrup would not
      isUnusualConcentration(c, rule) ? concWarning(c, rule) : dropsWarning(c, `${d.nameEn ?? ""} ${d.nameAr ?? ""}`, rule),
      h("p", { class: "auto-main" }, units && solid ? `${unitsText(units.units, solid.one)} ${every}` : t.main),
      units ? h("p", { class: "small" }, `= ${String(units.mg)} مجم للجرعة${units.units % 1 ? " (القرص ده فيه خط تقسيم)" : ""}.`) : "",
      solid && unitMg && !units
        ? h(
            "p",
            { class: "fda-warn" },
            halfOnly
              ? `الجرعة دي محتاجة نص قرص، والقرص ده مش مكتوب إنه فيه خط تقسيم، فمش بنقترح تقسيمه. اختار تركيز تاني أو الشراب.`
              : `مفيش عدد ${solid.one === "قرص" ? "أقراص" : "وحدات"} من تركيز ${String(unitMg)} مجم بيطلع بالجرعة دي. اختار تركيز تاني أو الشراب.`
          )
        : "",
      h("p", { class: "auto-mg" }, t.mg),
      res.estimated && res.usedWeight && res.bandBy !== "ageLower" ? h("p", { class: "fda-warn small" }, `الحساب على وزن تقديري (${String(res.weightKg)} كجم) من السن، أقل وزن متوسط بين الولاد والبنات. الوزن الفعلي أدق.`) : "",
      res.capped ? h("p", { class: "fda-warn" }, "الجرعة اتقصّت عند الحد الأقصى اللي في المصادر.") : "",
      liquid && !res.mlMeasured ? h("p", { class: "muted small" }, "اكتب التركيز عشان تطلع بالمل.") : "",
      ageMonths === null ? h("p", { class: "muted small" }, "اكتب السن كمان عشان نتأكد إن الجرعة دي مسموحة للسن.") : "",
      ...t.notes.map((n) => h("p", { class: "small" }, n)),
      o.note ? h("p", { class: "small muted" }, o.note) : ""
    );
  }
  opt.addEventListener("change", () => {
    fillTimes();
    update();
  });
  for (const el of [timesSel, weight, age, ageUnit, concIn]) el.addEventListener("input", update);
  concIn.addEventListener("input", showConc);

  // where each number comes from: the label file's sentence(s), then the other official pages (links)
  const srcBody = h("div", {});
  const quote = h(
    "details",
    { class: "auto-src" },
    h("summary", {}, "مصدر الجرعة"),
    srcBody,
    h("p", { class: "muted small" }, "لما المصادر تختلف بناخد الأحوط: الحد الأقصى الأقل والسن الأكبر."),
    h("p", { class: "muted small" }, rule.reviewed ? `اتراجعت بواسطة ${rule.reviewedBy ?? ""}${rule.reviewedAt ? ` (${rule.reviewedAt})` : ""}` : "مسودة لسه ما اتراجعتش — بتظهر في نسخة التطوير بس.")
  );
  const setQuote = () => {
    const o = option();
    const lines: Child[] = [];
    const fda = (q: string | undefined) => (q ? h("p", { class: "fda-quote", dir: "ltr", lang: "en" }, q) : "");
    if (o.quote || o.limitQuote) lines.push(h("p", { class: "small" }, "نشرة FDA اللي في الدليل:"), fda(o.quote), fda(o.limitQuote));
    for (const src of [...(rule.sources ?? []), ...(o.sources ?? [])]) {
      lines.push(
        h(
          "div",
          { class: "web-src" },
          h("p", { class: "small" }, h("b", {}, src.gives)),
          h("p", { class: "muted small" }, h("bdi", { dir: "ltr" }, `${src.org} · ${src.title} · ${src.revised}`)),
          fda(src.quote),
          /^https:\/\//.test(src.url) ? h("a", { class: "fda-src", href: src.url, target: "_blank", rel: "noopener noreferrer" }, "افتح المصدر") : ""
        )
      );
    }
    srcBody.replaceChildren(...lines.filter((x): x is Node => Boolean(x)));
  };
  opt.addEventListener("change", setQuote);

  box.append(
    title,
    rule.reviewed ? "" : h("p", { class: "fda-warn" }, "مسودة: القاعدة دي لسه ما اتراجعتش."),
    h(
      "div",
      { class: "calc-grid" },
      field(`${uid}-o`, "الاستخدام", opt),
      field(`${uid}-t`, "عدد المرات", timesSel),
      field(`${uid}-w`, "الوزن (كجم)", weight, weightHint),
      h("div", { class: "calc-f" }, h("label", { for: `${uid}-a` }, "السن"), h("div", { class: "age-row" }, age, ageUnit), h("small", { class: "muted" }, `لحد ${MAX_AGE_MONTHS / 12} سنة`)),
      solid
        ? h("div", { class: "calc-f" }, h("span", {}, `التركيز${rule.component ? ` — ${rule.component}` : ""}`), h("div", { class: "conc-shown" }, unitMg ? `${String(unitMg)} مجم في ال${solid.one}` : "مش مكتوب في اسم الصنف"), h("small", { class: "muted" }, unitMg ? us.hint : "النتيجة بالمجم"))
        : liquid
          ? field(`${uid}-c`, `التركيز${rule.component ? ` — ${rule.component}` : ""}`, conc ? concShown : "", concIn, h("small", { class: "muted" }, conc ? dc.hint : rule.component ? `اكتب تركيز ${rule.component} بس (مجم في 1 مل)` : "اكتبه بالمجم في 1 مل"))
          : ""
    ),
    out,
    quote
  );
  // filled from the name: shown as text, the box only after «غيّر»
  if (conc) {
    concIn.hidden = true;
    showConc();
    concEdit.addEventListener("click", () => {
      concIn.hidden = false;
      concShown.hidden = true;
      concIn.focus();
    });
  }
  fillTimes();
  setQuote();
  update();
  return box;
}
