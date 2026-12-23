// دليل الدواء — the page. Everything is built with DOM nodes and textContent (no HTML from data), no inline styles
// (CSP). Addresses: «#q=…» (a search, replaced while typing), «#pc» (the bell: price changes + new products) and «#d=<id>» (a drug card, a new history step, so the
// phone's Back button returns to the results). The search itself runs in the worker (src/worker.ts).
import "./styles.css";
import type { Alerts, Attribution, Drug, NewProduct, PriceChange, PriceMoves, PriceStep, RxLine, SearchField, SimilarGroup } from "./core/catalog";
import { plusBreaks, svgIcon } from "./icons";
import { versionDate } from "./core/data";
import { changeText, diffText, monthText, nameParts, priceText, safeUrl, unitPriceText } from "./core/format";
import { formLabel, packText } from "./core/pack";
import type { FromWorker, ToWorker } from "./messages";
import { readPrescription, RxError } from "./rx/api";
import { shrinkImage, type ShrunkImage } from "./rx/image";
import { cairoDate } from "./rx-rules";
import { currentCode, forgetCode, requestSubscription, saveCode, SUB_DEAD, SUB_PANEL } from "./rx/sub";
import { dosePanel, FDA_NOTE, interactionsResult } from "./fda/view";
import { pingDevice } from "./core/ping";
import { cardButton } from "./card/view";
import { markSeen, seenVersion } from "./core/seen";
import { closeLine, lineClosed } from "./core/line";

export const TRIAL_URL = "https://saydaliti.site/#trial";
export const SITE_URL = "https://saydaliti.site/";
const DATA_URL = new URL("./data/drugs.json.gz", document.baseURI).href;
const PAGE = 60;
// «فلاتر البحث»: where the words are looked for (the worker does the search; only the labels live here)
const FILTERS: ReadonlyArray<{ field: SearchField; label: string; hint: string; short: string }> = [
  { field: "all", label: "الكل", hint: "اسم الدواء أو المادة الفعالة…", short: "ابحث عن دواء…" },
  { field: "name", label: "الاسم التجاري", hint: "الاسم التجاري: panadol، بنادول…", short: "الاسم التجاري…" },
  { field: "ingredient", label: "المادة الفعالة", hint: "المادة الفعالة: paracetamol…", short: "المادة الفعالة…" },
  { field: "company", label: "الشركة", hint: "الشركة: amoun، eva…", short: "اسم الشركة…" },
  { field: "use", label: "الاستخدام", hint: "الاستخدام: مسكن، مضاد حيوي، analgesic…", short: "الاستخدام…" },
];

type TabKey = "similars" | "alternatives" | "dose";
type Attrs = Record<string, string | number | boolean | null | undefined>;
type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const nf = new Intl.NumberFormat("en-US");

// ---------------------------------------------------------------- state
const state = {
  ready: false,
  error: "",
  version: "",
  count: 0,
  attribution: null as Attribution | null,
  query: "",
  field: "all" as SearchField,
  total: 0,
  results: [] as Drug[],
  searched: "",
  /** the last text (and list size) sent to the worker */
  asked: "",
  limit: PAGE,
  item: null as Extract<FromWorker, { type: "item" }> | null,
  tab: "similars" as TabKey,
  /** «فحص التداخلات»: the chosen drugs (their ids are the address #ix=…), the add-a-drug search */
  ix: {
    ids: [] as string[],
    drugs: new Map<string, Drug>(),
    q: "",
    results: [] as Drug[],
    searched: "",
  },
  /** the bell (#pc); seen = the data version this browser had opened before this visit (what is «new» stays marked until
   *  the page is loaded again); y = where the list was left when a drug was opened from it */
  pc: {
    seen: seenVersion(),
    opened: false,
    alerts: null as Alerts | null,
    items: null as PriceChange[] | null,
    total: 0,
    products: { total: 0, items: [] as NewProduct[] },
    tab: null as "prices" | "products" | null,
    limit: PAGE,
    y: 0,
  },
  rx: {
    phase: "idle" as "idle" | "preview" | "reading" | "done" | "error",
    image: null as ShrunkImage | null,
    url: "",
    lines: [] as RxLine[],
    notPrescription: false,
    error: "",
    code: "",
    used: null as number | null,
    limit: null as number | null,
    expires: null as string | null,
    /** the subscription request form: closed, open, sent */
    ask: "closed" as "closed" | "open" | "sent",
    askMsg: "",
  },
};
let lastRxSeq = 0;
/** a reply that came before the drug data finished loading: matched once it is ready */
let pendingRx: RxLine["item"][] | null = null;
let seq = 0;
let lastSearchSeq = 0;
let lastItemSeq = 0;
let lastIxSearchSeq = 0;
let lastIxDrugsSeq = 0;
/** the interaction check on screen (a newer one makes an older result stale) */
let ixRun = 0;

// ---------------------------------------------------------------- worker
let worker: Worker | null = null;
function send(m: ToWorker): void {
  worker?.postMessage(m);
}
function startWorker(): void {
  try {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  } catch {
    fail("المتصفح ده مش بيدعم البحث من غير سيرفر — حدّث المتصفح وافتح الموقع تاني");
    return;
  }
  worker.onmessage = (e: MessageEvent<FromWorker>) => onWorker(e.data);
  worker.onerror = () => fail("حصلت مشكلة في تحميل البحث — اعمل تحديث للصفحة");
  send({ type: "load", url: DATA_URL });
}

function onWorker(m: FromWorker): void {
  if (!m || typeof m !== "object") return;
  if (m.type === "ready") {
    state.ready = true;
    state.error = "";
    state.version = m.version;
    state.count = m.count;
    state.attribution = m.attribution;
    renderStatus();
    renderFooterData();
    send({ type: "alerts", seen: state.pc.seen });
    // the home screen shows the number of products
    if (!state.query.trim() && !currentId()) renderResults();
    if (pendingRx) {
      matchRx(pendingRx);
      pendingRx = null;
    }
    route();
  } else if (m.type === "error") {
    fail(m.message);
  } else if (m.type === "results") {
    if (m.seq === lastIxSearchSeq) {
      state.ix.results = Array.isArray(m.items) ? m.items : [];
      state.ix.searched = m.q;
      renderIxSearch();
      return;
    }
    if (m.seq !== lastSearchSeq) return;
    state.results = Array.isArray(m.items) ? m.items : [];
    state.total = Number(m.total) || 0;
    state.searched = m.q;
    renderResults();
    renderDetail();
    renderStatus();
  } else if (m.type === "drugs") {
    if (m.seq !== lastIxDrugsSeq) return;
    for (const d of Array.isArray(m.items) ? m.items : []) state.ix.drugs.set(d.id, d);
    // ids that are not in this data version are dropped from the address
    const kept = state.ix.ids.filter((id) => state.ix.drugs.has(id));
    if (kept.length !== state.ix.ids.length) setIxIds(kept, false);
    else renderIx();
  } else if (m.type === "alerts") {
    state.pc.alerts = m.alerts;
    renderBell();
  } else if (m.type === "changes") {
    state.pc.items = Array.isArray(m.items) ? m.items : [];
    state.pc.total = Number(m.total) || 0;
    state.pc.products = m.products;
    state.pc.alerts = m.alerts;
    if (!state.pc.tab) state.pc.tab = !m.alerts.increases && m.alerts.products ? "products" : "prices";
    renderPc();
    pcSeen();
  } else if (m.type === "rx") {
    if (m.seq !== lastRxSeq) return;
    state.rx.lines = Array.isArray(m.lines) ? m.lines : [];
    state.rx.phase = "done";
    renderRx();
  } else if (m.type === "item") {
    if (m.seq !== lastItemSeq) return;
    state.item = m;
    renderDetail();
    // screen readers start at the drug's name
    document.getElementById("drug-title")?.focus({ preventScroll: true });
  }
}

function fail(message: string): void {
  state.error = message;
  renderStatus();
}

// ---------------------------------------------------------------- shell
// a narrow phone gets the short hint: the long one was cut («اسم الدواء أو المادة الف…», Step 3 at 360 px)
const NARROW = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 480px)") : null;
function hintFor(x: { hint: string; short: string }): string {
  return NARROW?.matches ? x.short : x.hint;
}
const searchInput = h("input", {
  id: "q",
  type: "search",
  inputmode: "search",
  autocomplete: "off",
  autocapitalize: "off",
  spellcheck: "false",
  enterkeyhint: "search",
  placeholder: hintFor(FILTERS[0]),
  "aria-describedby": "status",
});
const statusLine = h("p", { id: "status", class: "status", role: "status", "aria-live": "polite" });
const installBtn = h("button", { type: "button", class: "btn small install", "aria-label": "ثبّت الدليل على الموبايل" }, svgIcon("phone", 16), h("span", { class: "long" }, "ثبّت على الموبايل"), h("span", { class: "short" }, "ثبّت"));
const reloadBtn = h("button", { type: "button", class: "btn small reload", "aria-label": "إعادة تحميل الدليل", title: "إعادة تحميل" }, svgIcon("refresh", 16));
// «التنبيهات»: how many price increases and new products this device has not seen; opens the list
const bellCount = h("span", { class: "bell-n", "aria-hidden": "true" });
const bell = h("a", { class: "btn small bell", href: "#pc", "aria-label": "التنبيهات", title: "التنبيهات" }, svgIcon("bell", 18), bellCount);
const resultsBox = h("section", { class: "results", "aria-label": "نتائج البحث" });
const detailBox = h("section", { class: "detail", "aria-label": "بيانات الدواء" });
const rxBox = h("section", { class: "rxbox", "aria-label": "قراءة الروشتة", "aria-live": "polite" });
const ixBox = h("section", { class: "ixbox", "aria-label": "فحص التداخلات" });
const pcBox = h("section", { class: "pcbox", "aria-label": "التنبيهات" });
const layout = h("div", { class: "layout" }, resultsBox, detailBox, rxBox, ixBox, pcBox);
const rxInput = h("input", { type: "file", accept: "image/*", class: "sr", id: "rx-file", tabindex: -1, "aria-hidden": "true" });
const footerData = h("div", { class: "data-note" });
const ixBtn = h("a", { class: "btn small ix-btn", href: "#ix=" }, svgIcon("swap", 16), "فحص التداخلات");

// the moving «صيدليتي» line (Hady, Dec 24): under the green header, on the home screen and the search results only —
// styles.css hides it on every other screen, so nothing moves next to an interaction warning or a patient card
const LINE_TEXTS = ["عندك صيدلية؟ صيدليتي بيدير البيع والمخزون والحسابات", "النت قطع؟ البيع شغال", "الدُّرج ناقص؟ اعرف مين باع إيه"];
const lineBox = saydalitiLine();
/** closed with «×» while this page is open (also when the browser keeps nothing) */
let lineClosedOn = "";
function renderLine(): void {
  lineBox.hidden = lineClosed() || lineClosedOn === new Date().toDateString();
}
function saydalitiLine(): HTMLElement {
  // twice, one after the other: when the first copy has left, the second stands in its place and the turn starts again
  const copy = (again: boolean) => h("span", { class: "sline-copy", "aria-hidden": again ? "true" : null }, ...LINE_TEXTS.map((x) => h("span", {}, x)));
  const view = h("div", { class: "sline-view" }, h("div", { class: "sline-track" }, copy(false), copy(true)));
  // a mouse stops it by standing on it (styles.css); a finger stops it with a tap, and starts it again with another
  view.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") view.classList.toggle("still");
  });
  const close = h("button", { type: "button", class: "sline-x", "aria-label": "إخفاء الإعلان لحد بكرة", title: "إخفاء لحد بكرة" }, "×");
  close.addEventListener("click", () => {
    closeLine();
    lineClosedOn = new Date().toDateString();
    renderLine();
  });
  return h(
    "aside",
    { class: "sline", "aria-label": "إعلان: برنامج صيدليتي لإدارة الصيدليات" },
    h("img", { src: "./logo-mark.png", alt: "صيدليتي", width: 32, height: 32 }),
    view,
    h("a", { class: "sline-go", href: TRIAL_URL, target: "_blank", rel: "noopener" }, "جرّبه مجاناً"),
    close
  );
}

function shell(): HTMLElement {
  const top = h(
    "header",
    { class: "top" },
    h(
      "a",
      { class: "brand", href: "#", "aria-label": "دليل الدواء — أول الصفحة" },
      h("img", { src: "./logo-mark.png", alt: "", width: 38, height: 38 }),
      h("span", { class: "brand-text" }, h("span", { class: "brand-name" }, "دليل الدواء"))
    ),
    h("div", { class: "row nowrap" }, bell, installBtn, reloadBtn, h("a", { class: "btn small cta", href: TRIAL_URL, target: "_blank", rel: "noopener", "aria-label": "جرّب برنامج صيدليتي" }, h("span", { class: "long" }, "جرّب برنامج صيدليتي"), h("span", { class: "short" }, "جرّب صيدليتي")))
  );
  const form = h(
    "form",
    { class: "search", role: "search", action: "#" },
    h("label", { class: "sr", for: "q" }, "ابحث عن دواء"),
    h("span", { class: "search-ic", "aria-hidden": "true" }, svgIcon("search")),
    searchInput
  );
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    searchInput.blur();
    runSearch(true);
  });
  const rxBtn = h("button", { type: "button", class: "btn rx-btn", "aria-label": "اقرأ روشتة بالصورة" }, svgIcon("camera"), h("span", { class: "lbl" }, "اقرأ روشتة"));
  rxBtn.addEventListener("click", () => rxInput.click());
  rxInput.addEventListener("change", () => {
    const f = rxInput.files?.[0];
    rxInput.value = "";
    if (f) void pickPhoto(f);
  });
  const searchRow = h("div", { class: "search-row" }, form, rxBtn, rxInput);
  const filterSel = h("select", { id: "f", class: "filter-sel" }, ...FILTERS.map((x) => h("option", { value: x.field }, x.label))) as HTMLSelectElement;
  filterSel.value = state.field;
  NARROW?.addEventListener?.("change", () => {
    searchInput.placeholder = hintFor(FILTERS.find((o) => o.field === state.field) ?? FILTERS[0]);
  });
  filterSel.addEventListener("change", () => {
    const x = FILTERS.find((o) => o.field === filterSel.value) ?? FILTERS[0];
    state.field = x.field;
    searchInput.placeholder = hintFor(x);
    runSearch(true);
  });
  const filters = h("div", { class: "filters" }, h("span", { class: "filter-wrap" }, h("label", { for: "f" }, "ابحث في"), filterSel), ixBtn);
  const foot = h(
    "footer",
    { class: "foot" },
    footerData,
    h("p", { class: "copy" }, "دليل الدواء مقدَّم من ", h("a", { href: SITE_URL, target: "_blank", rel: "noopener" }, "صيدليتي — برنامج إدارة الصيدليات"), " · ", h("bdi", { dir: "ltr" }, "saydaliti.site"))
  );
  return h("div", { class: "page" }, top, lineBox, h("main", { id: "main" }, searchRow, filters, statusLine, layout), foot);
}


// ---------------------------------------------------------------- pieces
function drugName(d: Pick<Drug, "nameEn" | "nameAr">, tag: "span" | "h2" = "span", attrs: Attrs = {}): HTMLElement {
  const p = nameParts(d);
  return h(
    tag,
    { class: "dname", ...attrs },
    h("span", { class: p.mainIsLatin ? "en" : "ar-main", dir: p.mainIsLatin ? "ltr" : "rtl" }, p.main),
    p.secondary ? h("span", { class: "ar", dir: "rtl" }, `(${p.secondary})`) : null
  );
}

function changeBadge(v: number | null): HTMLElement | null {
  const t = changeText(v);
  return t ? h("span", { class: `chg ${Number(v) > 0 ? "up" : "down"}`, dir: "ltr", title: "التغيير عن السعر القديم" }, t) : null;
}

function resultRow(d: Drug, current: string | null): HTMLElement {
  const meta = [d.ingredient, d.company].filter(Boolean).join(" · ");
  return h(
    "a",
    { class: `res${d.id === current ? " on" : ""}`, href: `#d=${encodeURIComponent(d.id)}`, "aria-current": d.id === current ? "true" : null },
    h("span", { class: "res-main" }, drugName(d), meta ? h("span", { class: "meta ing", dir: "ltr" }, plusBreaks(meta)) : null),
    h("span", { class: "res-price" }, h("b", {}, priceText(d.price)), changeBadge(d.change))
  );
}

// ---------------------------------------------------------------- render
function renderStatus(): void {
  statusLine.classList.toggle("error", Boolean(state.error));
  if (state.error) {
    statusLine.replaceChildren(state.error, " ", retryButton());
    return;
  }
  if (!state.ready) {
    statusLine.replaceChildren(h("span", { class: "spin", "aria-hidden": "true" }), "بيجهّز البيانات…");
    return;
  }
  const parts: Array<Node | string> = [];
  if (state.searched && state.query.trim()) {
    parts.push(state.total ? `${nf.format(state.total)} نتيجة` : "مفيش نتايج");
    if (state.total > state.results.length) parts.push(` · أول ${state.results.length}`);
  } else {
    parts.push(`${nf.format(state.count)} صنف · آخر تحديث `, dateEl(state.version));
  }
  statusLine.replaceChildren(...parts);
}

/** a date keeps its order (19-12-2026) inside the Arabic line */
function dateEl(version: string): HTMLElement {
  return h("bdi", { dir: "ltr" }, versionDate(version));
}

function retryButton(): HTMLElement {
  const b = h("button", { type: "button", class: "btn small" }, "جرّب تاني");
  b.addEventListener("click", () => location.reload());
  return b;
}

function renderResults(): void {
  const current = currentId();
  // two columns (list | card) once there is a list or a card; the home screen stays one centered column
  layout.classList.toggle("split", Boolean(current) || Boolean(state.query.trim() && state.searched && state.results.length));
  if (!state.query.trim() || !state.searched) {
    resultsBox.replaceChildren(home());
    return;
  }
  if (!state.results.length) {
    resultsBox.replaceChildren(h("div", { class: "empty" }, h("p", {}, state.field === "all" ? "مفيش دواء بالاسم ده." : "مفيش نتايج هنا، جرّب «الكل».")));
    return;
  }
  const more = state.total > state.results.length && state.limit < 480 ? h("button", { type: "button", class: "btn more" }, `عرض المزيد (${nf.format(state.total - state.results.length)} كمان)`) : null;
  more?.addEventListener("click", () => {
    state.limit += PAGE;
    search(state.query);
  });
  resultsBox.replaceChildren(h("div", { class: "list-box" }, ...state.results.map((d) => resultRow(d, current))), more ?? "");
}

// the two tools: «فحص التداخلات» (a page) and «اقرأ روشتة» (the camera / a photo)
function toolCards(): HTMLElement {
  const rx = h(
    "button",
    { type: "button", class: "tool-card" },
    h("span", { class: "tool-ic" }, svgIcon("camera", 26)),
    h("span", { class: "tool-t" }, h("b", {}, "اقرأ روشتة بالصورة"), h("small", {}, "صوّر الروشتة ويطلعلك الأصناف"))
  );
  rx.addEventListener("click", () => rxInput.click());
  const ix = h(
    "a",
    { class: "tool-card", href: "#ix=" },
    h("span", { class: "tool-ic" }, svgIcon("swap", 26)),
    h("span", { class: "tool-t" }, h("b", {}, "فحص التداخلات الدوائية"), h("small", {}, "ضيف أدوية الروشتة وشوف اللي بينها"))
  );
  return h("div", { class: "tool-cards" }, ix, rx);
}

function featureStrip(): HTMLElement {
  const nf = new Intl.NumberFormat("en-US");
  const f = (icon: Parameters<typeof svgIcon>[0], text: string) => h("li", {}, svgIcon(icon, 18), h("span", {}, text));
  return h(
    "ul",
    { class: "features", "aria-label": "مميزات الدليل" },
    f("database", state.count ? `${nf.format(state.count)} صنف محدث` : "كل الأصناف المصرية"),
    f("tag", "المثائل والأرخص"),
    f("offline", "يعمل أوفلاين"),
    f("doc", "جرعات ونشرة مختصرة")
  );
}

function home(): HTMLElement {
  return h(
    "div",
    { class: "home" },
    h("div", { class: "home-hero" }, h("img", { class: "hero-logo", src: "./logo-hero.png", alt: "", width: 88, height: 88 }), h("h1", {}, "ابحث عن أي دواء في دليل الدواء المصري")),
    toolCards(),
    featureStrip()
  );
}

// a big screen before a drug is opened: the empty card side shows the tools instead
function toolsPanel(): HTMLElement {
  return h("div", { class: "tools-panel card" }, h("p", { class: "muted" }, "اختار دواء من القايمة عشان تشوف سعره ومثائله وجرعته."), toolCards());
}

function renderDetail(): void {
  const id = currentId();
  document.body.classList.toggle("has-detail", Boolean(id));
  if (!id) {
    detailBox.replaceChildren(layout.classList.contains("split") ? toolsPanel() : "");
    return;
  }
  const m = state.item;
  if (!m || m.id !== id) {
    detailBox.replaceChildren(h("div", { class: "card loading" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيفتح الدواء…"));
    return;
  }
  if (!m.drug) {
    detailBox.replaceChildren(h("div", { class: "card" }, backButton(), h("p", {}, "الدواء ده مش موجود في الإصدار الحالي من البيانات.")));
    return;
  }
  const d = m.drug;
  const title = drugName(d, "h2", { tabindex: -1, id: "drug-title" });
  const facts = h("dl", { class: "facts" });
  const fact = (label: string, value: Child, wide = false) => facts.append(h("div", { class: wide ? "wide" : null }, h("dt", {}, label), h("dd", {}, value)));
  if (d.ingredient) fact("المادة الفعالة", h("span", { dir: "ltr", class: "ing" }, plusBreaks(d.ingredient)), true);
  if (d.company) fact("الشركة", h("span", { dir: "ltr" }, d.company));
  const box = [packText(d.pack), d.strips && d.strips > 1 ? `${d.strips} شريط` : ""].filter(Boolean).join(" · ");
  if (box) fact("العلبة", box);
  const unit = d.pack ? unitPriceText(d.unitPrice, d.pack.unit) : "";
  if (unit) fact("سعر الوحدة", unit);
  if (d.priceDate) fact("تاريخ السعر", dateEl(d.priceDate));
  const terms = m.alternatives.terms;
  if (terms.length) fact("الاستخدام", h("span", { class: "terms" }, ...terms.map((t) => h("span", { class: "term", dir: t.arabic ? "rtl" : "ltr" }, t.label))), true);

  const simCount = m.similars.reduce((n, g) => n + g.items.filter((x) => x.id !== d.id).length, 0);
  const simTotal = m.similars.reduce((n, g) => n + g.total - (g.items.some((x) => x.id === d.id) ? 1 : 0), 0);
  const tabs = tabSet([
    { key: "similars", label: `المثائل (${nf.format(simTotal)})`, panel: similarsPanel(d, m.similars, simCount) },
    { key: "alternatives", label: `البدائل (${nf.format(m.alternatives.total)})`, panel: alternativesPanel(m.alternatives.items, m.alternatives.total) },
    { key: "dose", label: "الجرعة والنشرة", panel: dosePanel(d, () => currentId() === d.id) },
  ]);
  detailBox.replaceChildren(
    h(
      "article",
      { class: "card drug" },
      backButton(),
      title,
      h("div", { class: "price-line" }, h("b", { class: "price" }, priceText(d.price)), d.oldPrice && d.oldPrice !== d.price ? h("s", { class: "old", title: "السعر القديم" }, priceText(d.oldPrice)) : null, changeBadge(d.change)),
      priceMoves(m.moves),
      h("div", { class: "row card-acts" }, imagesLink(d), addToIxButton(d), cardButton(d)),
      facts,
      tabs
    )
  );
}

// ---------------------------------------------------------------- «حركة الأسعار»
/** When a step happened, as far as we know: the day a price list recorded it, or the two days it is between. */
function stepWhen(s: PriceStep): Child[] {
  return s.from ? ["بين ", dateEl(s.from), " و", dateEl(s.day)] : ["اتسجل ", dateEl(s.day)];
}

/** the card's closed list (Hady, Dec 22: not everyone cares for it): one line, opened by a tap, closed again on the next
 *  drug. Inside: each change on record with its difference and its time; an old price alone says what is known. */
function priceMoves(m: PriceMoves | null): HTMLElement | null {
  if (!m) return null;
  const body = m.steps.length
    ? h("ul", {}, ...m.steps.map((s) => h("li", {}, h("span", {}, "كان ", h("b", {}, priceText(s.old)), " وبقى ", h("b", {}, priceText(s.now)), h("span", { class: `chg ${s.now > s.old ? "up" : "down"}` }, ` (${diffText(s.old, s.now)})`)), h("small", {}, ...stepWhen(s)))))
    : h("p", {}, ...(m.before ? ["السعر اتغيّر قبل ", dateEl(m.before)] : ["تاريخ تغيير السعر مش مؤكد"]));
  return h("details", { class: "moves" }, h("summary", {}, "حركة السعر"), body, h("a", { href: "#pc" }, "آخر تغييرات الأسعار"));
}

function changeRow(c: PriceChange): HTMLElement {
  const d = c.drug;
  return h(
    "a",
    { class: "res", href: `#d=${encodeURIComponent(d.id)}` },
    h("span", { class: "res-main" }, drugName(d), c.step.from ? null : h("span", { class: "meta" }, ...stepWhen(c.step))),
    h(
      "span",
      { class: "res-price" },
      h("span", { class: "was-now" }, h("s", { class: "old", title: "السعر القديم" }, priceText(c.step.old)), h("b", {}, priceText(c.step.now))),
      h("span", { class: `chg ${c.step.now > c.step.old ? "up" : "down"}` }, `${diffText(c.step.old, c.step.now)} · `, h("bdi", { dir: "ltr" }, changeText(d.change)))
    )
  );
}

function productRow(n: NewProduct): HTMLElement {
  return h(
    "a",
    { class: "res", href: `#d=${encodeURIComponent(n.drug.id)}` },
    h("span", { class: "res-main" }, drugName(n.drug), h("span", { class: "meta" }, "اتضاف ", dateEl(n.version))),
    h("span", { class: "res-price" }, h("b", {}, priceText(n.drug.price)))
  );
}

/** the number on the bell: nothing at zero, «99+» above that */
function renderBell(): void {
  const a = state.pc.alerts;
  const n = a && !state.pc.opened ? a.increases + a.products : 0;
  bellCount.textContent = n > 99 ? "99+" : n ? String(n) : "";
  bellCount.hidden = !n;
  const parts = a && n ? [a.increases ? `${nf.format(a.increases)} زيادة سعر` : "", a.products ? `${nf.format(a.products)} صنف جديد` : ""].filter(Boolean) : [];
  bell.setAttribute("aria-label", parts.length ? `التنبيهات: ${parts.join("، ")}` : "التنبيهات");
}

/** the bell was opened: this browser has seen this data version (kept in this browser only) */
function pcSeen(): void {
  if (!isPc() || !state.pc.items) return;
  state.pc.opened = true;
  markSeen(state.version);
  renderBell();
}

/** «جديد عليك» first (on the first open: since a day, and it says which), then by month / period */
function pcSections<T extends { fresh: boolean }>(items: T[], row: (x: T) => HTMLElement, group: (x: T) => { key: string; head: () => HTMLElement }): HTMLElement[] {
  const out: HTMLElement[] = [];
  const since = state.pc.alerts?.since;
  let title = "";
  let box: HTMLElement | null = null;
  for (const x of items) {
    const g = x.fresh ? { key: "fresh", head: () => (since ? h("h2", {}, "من ", dateEl(since), " لحد دلوقتي") : h("h2", {}, "جديد من آخر مرة")) } : group(x);
    if (g.key !== title || !box) {
      title = g.key;
      box = h("div", { class: "list-box" });
      out.push(h("section", { class: `pc-group${x.fresh ? " fresh" : ""}` }, g.head(), box));
    }
    box.append(row(x));
  }
  return out;
}

function renderPc(): void {
  const p = state.pc;
  const title = h("h1", { class: "rx-title" }, "التنبيهات");
  if (!p.items) {
    pcBox.replaceChildren(title, h("p", { class: "muted" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيجهّز القايمة…"));
    return;
  }
  const onProducts = p.tab === "products";
  const count = (n: number | undefined) => (n ? ` (${nf.format(n)})` : "");
  const tab = (key: "prices" | "products", label: string) => {
    const b = h("button", { type: "button", "aria-pressed": p.tab === key ? "true" : "false" }, label);
    b.addEventListener("click", () => {
      p.tab = key;
      renderPc();
    });
    return b;
  };
  const parts: Node[] = [title, h("div", { class: "pc-tabs", role: "group", "aria-label": "نوع التنبيه" }, tab("prices", `الأسعار${count(p.alerts?.increases)}`), tab("products", `أصناف جديدة${count(p.alerts?.products)}`))];
  if (onProducts) {
    if (!p.products.items.length) parts.push(h("p", { class: "muted pc-empty" }, "مفيش أصناف جديدة لسه. أي صنف يتضاف للدليل هيظهر هنا."));
    parts.push(...pcSections(p.products.items, productRow, (n) => ({ key: n.version.slice(0, 7), head: () => h("h2", {}, monthText(n.version)) })));
  } else {
    parts.push(h("p", { class: "fda-note", role: "note" }, "التاريخ هو يوم ما قوايم الأسعار سجّلت التغيير، مش تاريخ قرار رسمي. راجع السعر على العلبة."));
    if (!p.items.length) parts.push(h("p", { class: "muted" }, "مفيش تغييرات مسجلة."));
    parts.push(
      ...pcSections(p.items, changeRow, ({ step }) => ({
        key: step.from ? `${step.from}/${step.day}` : step.day.slice(0, 7),
        head: () => (step.from ? h("h2", {}, "بين ", dateEl(step.from), " و", dateEl(step.day), h("small", {}, "اليوم بالظبط مش معروف")) : h("h2", {}, monthText(step.day))),
      }))
    );
  }
  const left = onProducts ? p.products.total - p.products.items.length : p.total - p.items.length;
  if (left > 0) {
    const more = h("button", { type: "button", class: "btn more" }, `عرض المزيد (${nf.format(left)} كمان)`);
    more.addEventListener("click", () => {
      p.limit += PAGE;
      send({ type: "changes", limit: p.limit, seen: p.seen });
    });
    parts.push(more);
  }
  pcBox.replaceChildren(...parts);
}

// «صور الدواء على جوجل»: a plain link (opens Google Images in a new tab; the page itself asks Google for nothing)
const IMAGE_SEARCH = "https://www.google.com/search?tbm=isch&q=";
function imagesLink(d: Drug): HTMLElement | null {
  const q = (d.nameEn || d.nameAr || "").trim();
  if (!q) return null;
  return h("a", { class: "btn small img-search", href: `${IMAGE_SEARCH}${encodeURIComponent(q)}`, target: "_blank", rel: "noopener noreferrer" }, svgIcon("image", 16), "صورة الدواء");
}

// «فحص التداخلات»: this drug joins the list, and the check opens
function addToIxButton(d: Drug): HTMLElement {
  const b = h("button", { type: "button", class: "btn small" }, svgIcon("swap", 16), "فحص التداخلات");
  b.addEventListener("click", () => {
    state.ix.drugs.set(d.id, d);
    const ids = state.ix.ids.includes(d.id) ? state.ix.ids : [...state.ix.ids, d.id].slice(-10);
    setIxIds(ids, true);
  });
  return b;
}

function backButton(): HTMLElement {
  const b = h("button", { type: "button", class: "btn small back" }, "→ رجوع للنتايج");
  b.addEventListener("click", () => {
    if (history.state && (history.state as { fromList?: boolean }).fromList) history.back();
    else setHash(state.query.trim() ? `#q=${encodeURIComponent(state.query.trim())}` : "#", false);
  });
  return b;
}

function tabSet(tabs: Array<{ key: TabKey; label: string; panel: HTMLElement }>): HTMLElement {
  const list = h("div", { class: "dtabs", role: "tablist", "aria-label": "المثائل والبدائل والجرعة" });
  const wrap = h("div", { class: "dtab-wrap" }, list);
  const buttons: HTMLButtonElement[] = [];
  tabs.forEach((t, i) => {
    const on = state.tab === t.key;
    const b = h("button", { type: "button", role: "tab", id: `tab-${t.key}`, "aria-controls": `panel-${t.key}`, "aria-selected": on ? "true" : "false", tabindex: on ? 0 : -1 }, t.label);
    b.addEventListener("click", () => select(i));
    b.addEventListener("keydown", (e) => {
      // RTL: the left arrow moves to the next tab
      const dir = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
      if (e.key === "Home" || e.key === "End" || dir) {
        e.preventDefault();
        const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + dir + tabs.length) % tabs.length;
        select(next);
        buttons[next].focus();
      }
    });
    buttons.push(b);
    list.append(b);
    t.panel.id = `panel-${t.key}`;
    t.panel.setAttribute("role", "tabpanel");
    t.panel.setAttribute("aria-labelledby", `tab-${t.key}`);
    t.panel.tabIndex = 0;
    t.panel.hidden = !on;
    wrap.append(t.panel);
  });
  function select(i: number): void {
    state.tab = tabs[i].key;
    tabs.forEach((t, j) => {
      buttons[j].setAttribute("aria-selected", j === i ? "true" : "false");
      buttons[j].tabIndex = j === i ? 0 : -1;
      t.panel.hidden = j !== i;
    });
  }
  return wrap;
}

function relatedRow(d: Drug, opts: { self?: boolean; cheapest?: boolean; unit?: string } = {}): HTMLElement {
  const unit = opts.unit && d.pack ? unitPriceText(d.unitPrice, d.pack.unit) : "";
  const pack = packText(d.pack);
  const meta = [pack, d.company].filter(Boolean).join(" · ");
  const inner: Child[] = [
    h("span", { class: "res-main" }, drugName(d), meta ? h("span", { class: "meta", dir: "auto" }, meta) : null),
    h(
      "span",
      { class: "res-price" },
      h("b", {}, priceText(d.price)),
      unit ? h("small", { class: "unit" }, unit) : null,
      opts.cheapest ? h("span", { class: "badge cheap" }, "الأرخص") : null,
      opts.self ? h("span", { class: "badge self" }, "الصنف ده") : null
    ),
  ];
  if (opts.self) return h("div", { class: "res self" }, ...inner);
  return h("a", { class: "res", href: `#d=${encodeURIComponent(d.id)}` }, ...inner);
}

function similarsPanel(self: Drug, groups: SimilarGroup[], count: number): HTMLElement {
  const panel = h("div", { class: "panel" });
  if (!groups.length || count === 0) {
    panel.append(h("p", { class: "muted" }, self.ingredientKey ? "مفيش مثائل." : "المادة الفعالة مش مسجلة."));
    return panel;
  }
  for (const g of groups) {
    const sec = h("section", { class: "group" }, h("h3", {}, g.title));
    const box = h("div", { class: "list-box" });
    for (const d of g.items) box.append(relatedRow(d, { self: d.id === self.id, cheapest: g.cheapestIds.includes(d.id), unit: g.comparable ? g.unit : "" }));
    sec.append(box);
    if (g.total > g.items.length) sec.append(h("p", { class: "muted small" }, `و${nf.format(g.total - g.items.length)} كمان`));
    panel.append(sec);
  }
  return panel;
}

function alternativesPanel(items: Drug[], total: number): HTMLElement {
  const panel = h("div", { class: "panel" });
  if (!items.length) {
    panel.append(h("p", { class: "muted" }, "مفيش بدائل."));
    return panel;
  }
  panel.append(h("p", { class: "muted small" }, "راجع الجرعة والنشرة قبل أي تبديل."));
  const box = h("div", { class: "list-box" });
  for (const d of items) {
    const row = relatedRow(d);
    if (d.ingredient) row.querySelector(".res-main")?.append(h("span", { class: "meta ing", dir: "ltr" }, plusBreaks(d.ingredient)));
    box.append(row);
  }
  panel.append(box);
  if (total > items.length) panel.append(h("p", { class: "muted small" }, `و${nf.format(total - items.length)} كمان`));
  return panel;
}

function renderFooterData(): void {
  const a = state.attribution;
  if (!a) return;
  // CC BY 4.0 (3(a)(2)): the credit can sit behind one small link, as long as it is one tap away
  footerData.replaceChildren(
    h(
      "details",
      { class: "source" },
      h("summary", {}, "المصدر"),
      h(
        "p",
        {},
        "مصدر البيانات: ",
        h("a", { href: safeUrl(a.url, "https://github.com/mahmoudfalous/eg-drugs"), target: "_blank", rel: "noopener", dir: "ltr" }, a.title),
        ` — ${a.author} — رخصة `,
        h("a", { href: safeUrl(a.licenseUrl, "https://creativecommons.org/licenses/by/4.0/"), target: "_blank", rel: "noopener", dir: "ltr" }, a.license),
        " (بتعديل) · إصدار ",
        dateEl(state.version)
      )
    )
  );
}

// ---------------------------------------------------------------- prescription reading
async function pickPhoto(file: File): Promise<void> {
  if (state.rx.url) URL.revokeObjectURL(state.rx.url);
  Object.assign(state.rx, { phase: "preview", image: null, url: "", lines: [], notPrescription: false, error: "", code: "" });
  if (!isRx()) history.pushState({ fromList: true }, "", "#rx");
  route();
  try {
    const img = await shrinkImage(file);
    state.rx.image = img;
    state.rx.url = URL.createObjectURL(img.blob);
  } catch (e) {
    Object.assign(state.rx, { phase: "error", error: (e as Error).message, code: "IMAGE" });
  }
  renderRx();
}

async function sendPhoto(): Promise<void> {
  const img = state.rx.image;
  if (!img || state.rx.phase === "reading") return;
  Object.assign(state.rx, { phase: "reading", error: "", code: "" });
  renderRx();
  try {
    const r = await readPrescription(img);
    state.rx.used = r.used;
    state.rx.limit = r.limit;
    state.rx.expires = r.expires;
    state.rx.notPrescription = r.notPrescription;
    if (!r.items.length) {
      state.rx.lines = [];
      state.rx.phase = "done";
      renderRx();
      return;
    }
    if (state.ready) matchRx(r.items);
    else pendingRx = r.items;
  } catch (e) {
    const code = e instanceof RxError ? e.code : "";
    // a code the server says is wrong, stopped or finished: forget it, so the page asks for a new one
    if (SUB_DEAD.includes(code)) forgetCode();
    Object.assign(state.rx, { phase: "error", error: (e as Error).message || "حصلت مشكلة. جرّب تاني.", code });
    renderRx();
  }
}

function matchRx(items: RxLine["item"][]): void {
  lastRxSeq = ++seq;
  send({ type: "rx", seq: lastRxSeq, items });
}

const CONF_TEXT: Record<string, string> = { high: "مطابق", medium: "قريب", low: "تخمين" };

function rxPhoto(open: boolean): HTMLElement | null {
  if (!state.rx.url) return null;
  const img = h("img", { src: state.rx.url, alt: "صورة الروشتة", class: "rx-photo" });
  return open ? img : h("details", { class: "rx-photo-box" }, h("summary", {}, "صورة الروشتة (للمقارنة)"), img);
}

function rxLine(line: RxLine): HTMLElement {
  const it = line.item;
  const chips: Child[] = [];
  const chip = (label: string, v: string | null) => v && chips.push(h("span", { class: "rx-chip" }, `${label}: `, h("bdi", { dir: "auto" }, v)));
  chip("التركيز", it.strength);
  chip("الشكل", it.form);
  chip("الجرعة", it.dose);
  chip("المدة", it.duration);
  const head = h(
    "div",
    { class: "rx-head" },
    h("span", { class: "rx-written", dir: "auto" }, it.written),
    h("span", { class: `badge conf-${it.confidence}` }, it.confidence === "high" ? "الخط واضح" : it.confidence === "medium" ? "الخط مش واضح أوي" : "الخط مش واضح")
  );
  const box = h("div", { class: "list-box" });
  for (const c of line.candidates) {
    const row = relatedRow(c.drug);
    row.querySelector(".res-price")?.append(h("span", { class: `badge conf-${c.confidence}` }, CONF_TEXT[c.confidence] ?? ""));
    if (c.how === "ingredient") row.querySelector(".res-main")?.append(h("span", { class: "meta" }, "لقيناه بالمادة الفعالة، مش بالاسم"));
    box.append(row);
  }
  return h(
    "article",
    { class: "card rx-line" },
    head,
    chips.length ? h("div", { class: "rx-chips" }, ...chips) : null,
    line.candidates.length ? box : h("p", { class: "muted small" }, "ملقيناش الدواء ده في الموسوعة. دوّر عليه بنفسك في خانة البحث.")
  );
}

// ---- the subscription: a code typed once, or a short request (the developer issues the code)
function subPanel(): HTMLElement {
  const r = state.rx;
  const codeIn = h("input", { id: "rx-code", type: "text", inputmode: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", dir: "ltr", placeholder: "DAWA-XXXX-XXXX-XXXX", maxlength: "40" });
  const codeMsg = h("p", { class: "error small", role: "alert" });
  const save = h("button", { type: "submit", class: "btn primary" }, "تفعيل");
  const codeForm = h(
    "form",
    { class: "sub-code" },
    h("label", { class: "calc-f", for: "rx-code" }, h("span", {}, "كود الاشتراك"), codeIn),
    save,
    codeMsg
  );
  codeForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!saveCode(codeIn.value)) {
      codeMsg.textContent = "الكود شكله كده: DAWA-XXXX-XXXX-XXXX. راجعه تاني.";
      return;
    }
    // the server checks it with the next photo
    if (r.phase === "error") Object.assign(r, { phase: r.image ? "preview" : "idle", error: "", code: "" });
    renderRx();
  });

  const parts: Child[] = [h("h2", { class: "sub-title", id: "sub-title" }, "قراءة الروشتة للمشتركين"), codeForm];
  if (r.ask === "sent") {
    parts.push(h("p", { class: "sub-ok", role: "status" }, r.askMsg));
  } else if (r.ask === "closed") {
    const open = h("button", { type: "button", class: "btn" }, "مش مشترك؟ اطلب اشتراك");
    open.addEventListener("click", () => {
      r.ask = "open";
      renderRx();
      (document.getElementById("rx-ph") as HTMLInputElement | null)?.focus();
    });
    parts.push(open);
  } else {
    const f = (id: string, label: string, attrs: Record<string, string>) => {
      const input = h("input", { id, ...attrs });
      return { input, wrap: h("label", { class: "calc-f", for: id }, h("span", {}, label), input) };
    };
    const ph = f("rx-ph", "اسم الصيدلية", { type: "text", autocomplete: "organization", maxlength: "80", required: "" });
    const who = f("rx-who", "اسمك", { type: "text", autocomplete: "name", maxlength: "60" });
    const tel = f("rx-tel", "رقم الموبايل", { type: "tel", inputmode: "tel", autocomplete: "tel", dir: "ltr", placeholder: "01XXXXXXXXX", maxlength: "20", required: "" });
    // a hidden field people never fill (bots do)
    const trap = h("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", class: "sr", "aria-hidden": "true" });
    const msg = h("p", { class: "error small", role: "alert" });
    const send = h("button", { type: "submit", class: "btn primary" }, "ابعت الطلب");
    const form = h("form", { class: "sub-ask" }, h("p", { class: "muted small" }, "ابعت بياناتك وهنكلّمك على الموبايل عشان نفعّل لك الاشتراك."), h("div", { class: "calc-grid" }, ph.wrap, who.wrap, tel.wrap), trap, send, msg);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      send.setAttribute("disabled", "");
      msg.textContent = "";
      void requestSubscription({ pharmacyName: ph.input.value, contactName: who.input.value, phone: tel.input.value, website: trap.value }).then((res) => {
        if (res.ok) {
          r.ask = "sent";
          r.askMsg = res.again ? "طلبك وصلنا قبل كده، وهنكلّمك قريب." : "وصل طلبك. هنكلّمك على رقمك ونبعت لك كود الاشتراك.";
          renderRx();
          return;
        }
        send.removeAttribute("disabled");
        msg.textContent = res.error;
        if (res.field === "phone") tel.input.focus();
        else if (res.field === "pharmacyName") ph.input.focus();
      });
    });
    parts.push(form);
  }
  return h("section", { class: "sub-panel card", "aria-labelledby": "sub-title" }, ...parts);
}

/** «مشترك» line with the code's last 4 characters and a way to change it */
function subLine(): HTMLElement | null {
  const code = currentCode();
  if (!code) return null;
  const change = h("button", { type: "button", class: "link-btn" }, "غيّر الكود");
  change.addEventListener("click", () => {
    forgetCode();
    renderRx();
  });
  return h("p", { class: "muted small sub-line" }, `مشترك بالكود اللي آخره ${code.slice(-4)}. `, change);
}

/** who may read: a saved code; without one, the subscription panel takes the read button's place */
function readGate(go: HTMLElement, again: HTMLElement): Child[] {
  if (currentCode()) return [subLine(), h("div", { class: "row" }, go, again)];
  return [subPanel(), h("div", { class: "row" }, again)];
}

function renderRx(): void {
  const r = state.rx;
  const again = h("button", { type: "button", class: "btn" }, svgIcon("camera", 18), "روشتة تانية");
  again.addEventListener("click", () => rxInput.click());
  const parts: Child[] = [h("h1", { class: "rx-title" }, "قراءة الروشتة")];
  if (r.phase === "preview") {
    const go = h("button", { type: "button", class: "btn primary big" }, "اقرأ الروشتة");
    go.addEventListener("click", () => void sendPhoto());
    if (!r.image) go.setAttribute("disabled", "");
    parts.push(
      r.image ? rxPhoto(true) : h("p", { class: "muted" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيجهّز الصورة…"),
      h(
        "ul",
        { class: "rx-notes" },
        h("li", {}, "الصورة هتتبعت لخدمة Google Gemini عشان تتقري. إحنا مش بنحفظها ولا بنحفظ النتيجة."),
        h("li", {}, "غطّي اسم المريض قبل التصوير لو ينفع.")
      ),
      ...readGate(go, again)
    );
  } else if (r.phase === "reading") {
    parts.push(h("p", { class: "rx-wait" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيقرا الروشتة… ممكن ياخد لحد دقيقة ونص."), rxPhoto(true));
  } else if (r.phase === "error") {
    const retry = h("button", { type: "button", class: "btn primary" }, "جرّب تاني");
    retry.addEventListener("click", () => void sendPhoto());
    parts.push(
      h("p", { class: "error" }, r.error),
      SUB_PANEL.includes(r.code) ? subPanel() : null,
      h("div", { class: "row" }, r.image && !["LIMIT", "BUSY", "SUB_TOO_MANY", ...SUB_PANEL].includes(r.code) ? retry : null, again),
      rxPhoto(false)
    );
  } else if (r.phase === "done") {
    parts.push(h("p", { class: "rx-warn", role: "note" }, "دي قراءة آلية وممكن تغلط، خصوصاً في الخط اليدوي. راجع كل صنف على الروشتة الأصلية قبل الصرف. الجرعة مكتوبة زي ما اتقرت من الروشتة."));
    if (!r.lines.length) {
      parts.push(h("p", { class: "muted" }, r.notPrescription ? "الصورة دي مش باينة إنها روشتة، أو مفيش فيها أدوية مقروءة. صوّرها تاني بإضاءة كويسة ومن غير ميل." : "مقدرناش نطلّع أدوية من الصورة دي. صوّرها تاني بوضوح."));
    }
    for (const line of r.lines) parts.push(rxLine(line));
    if (r.used !== null && r.limit !== null) {
      const end = r.expires ? ` · اشتراكك لحد ${cairoDate(r.expires)}` : "";
      parts.push(h("p", { class: "muted small" }, `قريت ${r.used} من ${r.limit} روشتة النهارده${end}.`));
    }
    parts.push(h("div", { class: "row" }, again), rxPhoto(false));
  }
  rxBox.replaceChildren(...parts.filter((x): x is Node => Boolean(x) && typeof x !== "string"));
}

// ---------------------------------------------------------------- «فحص التداخلات»
const ixInput = h("input", { id: "ix-q", type: "search", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "search", placeholder: "اسم الدواء أو المادة الفعالة…" });
const ixFound = h("div", { class: "ix-found" });
let ixTimer = 0;
ixInput.addEventListener("input", () => {
  clearTimeout(ixTimer);
  ixTimer = window.setTimeout(() => {
    state.ix.q = ixInput.value;
    const q = ixInput.value.trim();
    if (!q || !state.ready) {
      state.ix.results = [];
      state.ix.searched = "";
      renderIxSearch();
      return;
    }
    lastIxSearchSeq = ++seq;
    send({ type: "search", seq: lastIxSearchSeq, q, limit: 8, field: "all" });
  }, 150);
});

function renderIxSearch(): void {
  if (!ixInput.value.trim()) {
    ixFound.replaceChildren();
    return;
  }
  if (!state.ix.results.length) {
    ixFound.replaceChildren(h("p", { class: "muted small" }, state.ix.searched ? "مفيش دواء بالاسم ده." : ""));
    return;
  }
  ixFound.replaceChildren(
    h(
      "div",
      { class: "list-box" },
      ...state.ix.results.map((d) => {
        const b = h("button", { type: "button", class: "res ix-add", disabled: state.ix.ids.includes(d.id) }, h("span", { class: "res-main" }, drugName(d), d.ingredient ? h("span", { class: "meta ing", dir: "ltr" }, plusBreaks(d.ingredient)) : null), h("span", { class: "res-price" }, h("b", {}, state.ix.ids.includes(d.id) ? "✓" : "+ ضيف")));
        b.addEventListener("click", () => {
          state.ix.drugs.set(d.id, d);
          ixInput.value = "";
          state.ix.results = [];
          renderIxSearch();
          setIxIds([...state.ix.ids.filter((x) => x !== d.id), d.id].slice(-10), false);
          ixInput.focus();
        });
        return b;
      })
    )
  );
}

function renderIx(): void {
  const run = ++ixRun;
  const drugs = state.ix.ids.map((id) => state.ix.drugs.get(id)).filter((d): d is Drug => Boolean(d));
  const loading = drugs.length < state.ix.ids.length;
  const chosen = h(
    "ul",
    { class: "ix-list" },
    ...drugs.map((d) => {
      const x = h("button", { type: "button", class: "btn small", "aria-label": `شيل ${d.nameEn || d.nameAr || ""}` }, "✕");
      x.addEventListener("click", () => setIxIds(state.ix.ids.filter((id) => id !== d.id), false));
      return h("li", {}, h("a", { href: `#d=${encodeURIComponent(d.id)}` }, drugName(d)), d.ingredient ? h("span", { class: "meta ing", dir: "ltr" }, plusBreaks(d.ingredient)) : null, x);
    })
  );
  const clear = h("button", { type: "button", class: "btn small" }, "امسح الكل");
  clear.addEventListener("click", () => setIxIds([], false));
  // big screen: the list being built on one side, the result beside it
  ixBox.replaceChildren(
    h("h1", { class: "rx-title" }, "فحص التداخلات"),
    h("p", { class: "fda-note", role: "note" }, "بيدوّر على تحذيرات معروفة، وفي نشرة كل دواء على أي ذكر للدواء التاني أو مجموعته. ", FDA_NOTE),
    h(
      "div",
      { class: "ix-grid" },
      h(
        "div",
        { class: "ix-side" },
        h("label", { class: "ix-add-label", for: "ix-q" }, "ضيف دواء"),
        h("div", { class: "search ix-search" }, h("span", { class: "search-ic", "aria-hidden": "true" }, svgIcon("search")), ixInput),
        ixFound,
        drugs.length ? chosen : "",
        drugs.length ? h("div", { class: "row" }, clear) : ""
      ),
      h("div", { class: "ix-main" }, loading ? h("p", { class: "muted" }, h("span", { class: "spin", "aria-hidden": "true" }), "بيفتح الأدوية…") : interactionsResult({ drugs, isCurrent: () => run === ixRun && isIx() }))
    )
  );
  renderIxSearch();
}

// ---------------------------------------------------------------- routing + search
function parseHash(): { q: string | null; id: string | null } {
  const raw = location.hash.replace(/^#/, "");
  const m = raw.match(/^(q|d)=(.*)$/);
  if (!m) return { q: null, id: null };
  let v = "";
  try {
    v = decodeURIComponent(m[2]);
  } catch {
    v = m[2];
  }
  return m[1] === "q" ? { q: v, id: null } : { q: null, id: v };
}

function currentId(): string | null {
  return parseHash().id;
}

function setHash(hash: string, push: boolean): void {
  if (location.hash === hash || (hash === "#" && !location.hash)) return;
  if (push) history.pushState({ fromList: true }, "", hash);
  else history.replaceState(null, "", hash === "#" ? location.pathname + location.search : hash);
  route();
}

function isRx(): boolean {
  return location.hash === "#rx";
}

function isIx(): boolean {
  return location.hash.startsWith("#ix=") || location.hash === "#ix";
}

function isPc(): boolean {
  return location.hash === "#pc";
}

/** #ix=id1,id2 → the ids (at most 10, no repeats) */
function ixIdsFromHash(): string[] {
  let raw = location.hash.replace(/^#ix=?/, "");
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep as is */
  }
  return [...new Set(raw.split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 10);
}

function setIxIds(ids: string[], push: boolean): void {
  const hash = `#ix=${ids.map(encodeURIComponent).join(",")}`;
  if (location.hash === hash) {
    renderIx();
    return;
  }
  if (push && !isIx()) history.pushState({ fromList: true }, "", hash);
  else history.replaceState(history.state, "", hash);
  route();
}

function route(): void {
  renderLine();
  document.body.classList.toggle("in-rx", isRx());
  document.body.classList.toggle("in-ix", isIx());
  // Back fires popstate and hashchange: the second call must not move the page again
  const pcOpen = document.body.classList.contains("in-pc");
  document.body.classList.toggle("in-pc", isPc());
  if (isIx()) ixBtn.setAttribute("aria-current", "page");
  else ixBtn.removeAttribute("aria-current");
  if (isIx()) {
    state.ix.ids = ixIdsFromHash();
    const missing = state.ix.ids.filter((id) => !state.ix.drugs.has(id));
    if (missing.length && state.ready) {
      lastIxDrugsSeq = ++seq;
      send({ type: "drugs", seq: lastIxDrugsSeq, ids: missing });
    }
    renderIx();
    renderStatus();
    window.scrollTo({ top: 0 });
    return;
  }
  if (isPc()) bell.setAttribute("aria-current", "page");
  else bell.removeAttribute("aria-current");
  if (isPc()) {
    if (!state.pc.items && state.ready) send({ type: "changes", limit: state.pc.limit, seen: state.pc.seen });
    if (!state.pc.items) renderPc();
    else pcSeen();
    renderStatus();
    if (!pcOpen) {
      window.scrollTo({ top: state.pc.y });
      state.pc.y = 0;
    }
    return;
  }
  if (isRx()) {
    if (state.rx.phase === "idle") {
      // nothing chosen (an old link / a reload): back to the home screen
      history.replaceState(null, "", location.pathname + location.search);
    } else {
      renderRx();
      renderStatus();
      return;
    }
  }
  const { q, id } = parseHash();
  if (q !== null) {
    if (searchInput.value.trim() !== q.trim()) searchInput.value = q;
    search(q);
  } else if (!id) {
    // the plain address → the home screen
    state.query = "";
    state.searched = "";
    state.asked = "";
    searchInput.value = "";
  }
  renderResults();
  renderDetail();
  renderStatus();
  if (id && state.ready && (!state.item || state.item.id !== id)) {
    lastItemSeq = ++seq;
    send({ type: "item", seq: lastItemSeq, id });
    window.scrollTo({ top: 0 });
  }
}

/** Asks the worker (once per text; the newest answer wins). */
function search(raw: string): void {
  const q = raw.trim();
  state.query = q;
  if (!q) {
    state.searched = "";
    state.asked = "";
    return;
  }
  const ask = `${state.field}\u0000${q}`;
  if (!state.asked.startsWith(`${ask}\u0000`)) state.limit = PAGE;
  const key = `${ask}\u0000${state.limit}`;
  if (!state.ready || state.asked === key) return;
  state.asked = key;
  lastSearchSeq = ++seq;
  send({ type: "search", seq: lastSearchSeq, q, limit: state.limit, field: state.field });
}

let timer = 0;
function runSearch(now: boolean): void {
  window.clearTimeout(timer);
  const go = () => {
    const q = searchInput.value.trim();
    const target = q ? `#q=${encodeURIComponent(q)}` : "";
    if (location.hash !== target) history.replaceState(null, "", target || location.pathname + location.search);
    document.body.classList.toggle("in-rx", isRx());
    document.body.classList.toggle("in-pc", isPc());
    search(q);
    renderResults();
    renderDetail();
    renderStatus();
  };
  if (now) go();
  else timer = window.setTimeout(go, 140);
}

// a drug opened from the results / similars: a new history step
document.addEventListener("click", (e) => {
  const a = (e.target as Element | null)?.closest?.("a[href^='#d=']");
  if (!a || e.defaultPrevented || (e as MouseEvent).ctrlKey || (e as MouseEvent).metaKey || (e as MouseEvent).shiftKey) return;
  e.preventDefault();
  // back from the drug: the list of price changes is where it was left
  if (isPc()) state.pc.y = window.scrollY;
  setHash(a.getAttribute("href") as string, true);
});
window.addEventListener("popstate", route);
window.addEventListener("hashchange", route);
// an installed guide can stay open for days: the line closed yesterday is back when the guide is looked at again
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) renderLine();
});
searchInput.addEventListener("input", () => runSearch(false));

// ---------------------------------------------------------------- install + offline
// «ثبّت»: where the browser can install a site (Chrome / Edge / Samsung on Android, desktop Chrome) the button opens
// its own install prompt. Where no site can install itself (iPhone / iPad: Safari and every iOS browser, or a browser
// that gave no prompt), it opens a short sheet with the steps. Hidden once the guide runs as an installed app.
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
let installEvent: InstallPrompt | null = null;

// Installed = opened from the home-screen icon: iPhone / iPad say so with navigator.standalone, other browsers with the
// display mode (the manifest asks for standalone; a browser may fall back to fullscreen or minimal-ui).
const INSTALLED_MODES = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].map((m) => `(display-mode: ${m})`);
function runsInstalled(): boolean {
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  return INSTALLED_MODES.some((q) => window.matchMedia?.(q).matches === true);
}

/** iPhone / iPad (iPadOS says «Macintosh» but has touch). */
function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function installSteps(): string[] {
  if (isIos())
    return ["دوس على زرار المشاركة (المربع اللي طالع منه سهم ⬆️).", "اختار «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).", "دوس «إضافة»."];
  return ["افتح قايمة المتصفح (⋮ فوق أو تحت).", "اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».", "دوس «تثبيت»."];
}

let installSheet: HTMLDialogElement | null = null;
function showInstallSheet(): void {
  if (!installSheet) {
    const close = h("button", { type: "button", class: "btn primary" }, "تمام");
    installSheet = h(
      "dialog",
      { class: "sheet", "aria-labelledby": "install-title" },
      h("h2", { id: "install-title" }, "ثبّت دليل الدواء على الموبايل"),
      h("ol", {}, ...installSteps().map((t) => h("li", {}, t))),
      close
    );
    close.addEventListener("click", () => installSheet?.close());
    installSheet.addEventListener("click", (e) => {
      if (e.target === installSheet) installSheet?.close();
    });
    document.body.append(installSheet);
  }
  if (typeof installSheet.showModal === "function") installSheet.showModal();
  else installSheet.setAttribute("open", "");
}

// «↻» إعادة تحميل: an installed app has no browser reload button. Asks the service worker for a new version first
// (at most 2.5 s, never blocks), then reloads: the page always comes from the network when online.
reloadBtn.addEventListener("click", async () => {
  reloadBtn.disabled = true;
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) await Promise.race([reg.update(), new Promise((ok) => setTimeout(ok, 2500))]);
  } catch {
    // reload anyway
  }
  location.reload();
});
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e as InstallPrompt;
});
installBtn.addEventListener("click", async () => {
  const ev = installEvent;
  if (!ev) {
    showInstallSheet();
    return;
  }
  installEvent = null; // a prompt can be shown once
  try {
    await ev.prompt();
    const choice = await ev.userChoice;
    if (choice?.outcome === "accepted") installBtn.hidden = true;
  } catch {
    showInstallSheet();
  }
});
window.addEventListener("appinstalled", () => {
  installBtn.hidden = true;
  void pingDevice(true);
});
function hideIfInstalled(): void {
  if (!runsInstalled()) return;
  installBtn.hidden = true;
  void pingDevice(true); // counted as installed once (the developer app's «دليل الدواء» tab)
}
hideIfInstalled();
// the display mode can switch after load (Chrome moves the page into the installed window)
for (const q of INSTALLED_MODES) window.matchMedia?.(q).addEventListener?.("change", hideIfInstalled);

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}

// ---------------------------------------------------------------- start
document.getElementById("app")?.replaceChildren(shell());
renderStatus();
renderResults();
startWorker();
route();
// one anonymous «opened today» per device (src/core/ping.ts); an installed open was already sent above
if (!runsInstalled()) void pingDevice(false);
