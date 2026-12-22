// دليل الدواء — «كارت للمريض»: the button on a medicine's page and the sheet it opens. DOM nodes and textContent only.
// Anyone sees the general words. Someone who says «أنا صيدلي» types the dose and sends the card. That is the person's
// own word: the guide has no accounts and can't check it, so the card carries the pharmacy's name.
// Kept on this device only: the pharmacy's name and «أنا صيدلي». The dose is never kept, and nothing is sent to us.
import type { Drug } from "../core/catalog";
import { nameParts } from "../core/format";
import { svgIcon } from "../icons";
import { drawCard } from "./image";
import { cardFor, CREDIT, doseRows, messageOf, missing, sectionsOf, TYPED_MAX, whatsappUrl, type Typed } from "./match";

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

/** what هادي has not reviewed yet shows on a developer's own computer only, never on the site */
export const showsDrafts = (host = location.hostname): boolean => host === "localhost" || host === "127.0.0.1";

const KEY = "dawa.card";
function saved(): { pharmacist: boolean; pharmacy: string } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { pharmacist?: unknown; pharmacy?: unknown };
    return { pharmacist: v?.pharmacist === true, pharmacy: typeof v?.pharmacy === "string" ? v.pharmacy.slice(0, TYPED_MAX.pharmacy) : "" };
  } catch {
    return { pharmacist: false, pharmacy: "" };
  }
}
function save(v: { pharmacist: boolean; pharmacy: string }): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // private window: typed again next time
  }
}

/** null = no reviewed words for this product: no button at all */
export function cardButton(d: Drug): HTMLElement | null {
  if (!cardFor(d, { drafts: showsDrafts() })) return null;
  const b = h("button", { type: "button", class: "btn small card-btn" }, svgIcon("doc", 16), "كارت للمريض");
  b.addEventListener("click", () => openCard(d));
  return b;
}

const HINT = { pharmacy: "اكتب اسم الصيدلية الأول.", dose: "اكتب الجرعة الأول.", ml: "اكتب الجرعة بالمللي: زوّد «مل» أو «سم» بعد الرقم.", times: "اكتب المواعيد الأول." } as const;

function openCard(d: Drug): void {
  const found = cardFor(d, { drafts: showsDrafts() });
  if (!found) return;
  const me = saved();
  const typed: Typed = { pharmacy: me.pharmacy, dose: "", times: "", days: "" };
  const names = nameParts(d);
  const title = h("h2", { id: "pcard-title" }, "كارت للمريض");
  const x = h("button", { type: "button", class: "btn small", "aria-label": "اقفل الكارت" }, "✕");
  const body = h("div", { class: "pcard-body" });
  const sheet = h("dialog", { class: "sheet pcard-sheet", "aria-labelledby": "pcard-title" }, h("div", { class: "pcard-top" }, title, x), body);
  x.addEventListener("click", () => sheet.close());
  // the page moved to another medicine (a link, «back»): its card must not stay over it
  const moved = () => sheet.close();
  window.addEventListener("hashchange", moved);
  sheet.addEventListener("close", () => {
    window.removeEventListener("hashchange", moved);
    sheet.remove();
  });

  // the card as the patient gets it
  const doseBox = h("div", { class: "pcard-dose" });
  const pharmacyLine = h("p", { class: "pcard-ph" });
  const card = h(
    "article",
    { class: "pcard" },
    pharmacyLine,
    h("div", { class: "pcard-in" },
      h("h3", { class: "dname" }, h("span", { class: names.mainIsLatin ? "en" : "ar-main", dir: names.mainIsLatin ? "ltr" : "rtl" }, names.main), names.secondary ? h("span", { class: "ar", dir: "rtl" }, `(${names.secondary})`) : null),
      h("p", { class: "pcard-use" }, found.text.use.t),
      doseBox,
      ...sectionsOf(found.text, found.form).map((s) => h("section", { class: `pcard-sec ${s.key}` }, h("h4", {}, s.title), h("ul", {}, ...s.items.map((i) => h("li", {}, i))))),
      h("p", { class: "pcard-credit" }, CREDIT)
    )
  );
  const fillCard = () => {
    pharmacyLine.textContent = me.pharmacist ? typed.pharmacy.trim() || "اسم الصيدلية" : "معلومات عامة عن الدوا";
    if (!me.pharmacist) {
      doseBox.className = "pcard-dose general";
      doseBox.replaceChildren(h("b", {}, "الجرعة: "), "زي ما الطبيب أو الصيدلي قال لك.");
      return;
    }
    const need = missing({ ...typed, pharmacy: "x" }, found.form);
    doseBox.className = `pcard-dose${need ? " todo" : ""}`;
    doseBox.replaceChildren(h("small", {}, "الجرعة اللي كتبها الصيدلي"), ...doseRows(typed).map(([k, v]) => h("p", {}, `${k}: `, v ? h("bdi", {}, v) : "لسه ما اتكتبتش")));
  };

  let picture: File | null = null;
  let drawing = 0;
  let timer = 0;
  const msg = h("p", { class: "pcard-msg", role: "status", "aria-live": "polite" });
  const inputs = {} as Record<keyof Typed, HTMLInputElement>;
  const wa = h("a", { class: "btn primary", target: "_blank", rel: "noopener noreferrer" }, "ابعت واتساب");
  const pic = h("button", { type: "button", class: "btn" }, svgIcon("image", 16), "ابعته صورة");

  /** says what is missing and goes to it; true = the card is complete */
  const ready = (): boolean => {
    const need = missing(typed, found.form);
    if (!need) return true;
    msg.textContent = HINT[need];
    inputs[need === "ml" ? "dose" : need].focus();
    return false;
  };
  const changed = () => {
    fillCard();
    msg.textContent = "";
    picture = null;
    const text = messageOf(d, found, typed);
    if (text) wa.setAttribute("href", whatsappUrl(text));
    else wa.removeAttribute("href");
    wa.setAttribute("aria-disabled", text ? "false" : "true");
    pic.setAttribute("aria-disabled", text ? "false" : "true");
    window.clearTimeout(timer);
    const run = ++drawing;
    if (!text) return;
    // drawn before the press: a phone opens its share sheet only straight from a tap
    timer = window.setTimeout(() => {
      drawCard(d, found, { ...typed }).then((b) => {
        if (run === drawing) picture = new File([b], "medicine-card.png", { type: "image/png" });
      }, () => undefined);
    }, 250);
  };
  wa.setAttribute("role", "button");
  wa.tabIndex = 0;
  wa.addEventListener("click", (e) => {
    if (!ready()) e.preventDefault();
  });
  wa.addEventListener("keydown", (e) => {
    if (e.key === " " || (e.key === "Enter" && !wa.hasAttribute("href"))) {
      e.preventDefault();
      if (ready()) wa.click();
    }
  });
  pic.addEventListener("click", () => {
    if (!ready()) return;
    if (!picture) {
      msg.textContent = "الصورة بتتجهّز، دوس تاني بعد ثانية.";
      return;
    }
    const file = picture;
    // the picture alone: with a text beside it an iPhone may drop the picture
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch((e: unknown) => {
        if ((e as Error)?.name !== "AbortError") download(file);
      });
    } else download(file);
  });
  const download = (file: File) => {
    const url = URL.createObjectURL(file);
    h("a", { href: url, download: file.name }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    msg.textContent = "الصورة اتحفظت على الجهاز. ابعتها من واتساب كصورة.";
  };

  const field = (k: keyof Typed, label: string, hint: string, attrs: Record<string, string> = {}) => {
    const i = h("input", { id: `pcard-${k}`, type: "text", autocomplete: "off", maxlength: TYPED_MAX[k], placeholder: hint, ...attrs });
    i.value = typed[k];
    i.addEventListener("input", () => {
      typed[k] = i.value;
      if (k === "pharmacy") {
        me.pharmacy = i.value.trim();
        save(me);
      }
      changed();
    });
    inputs[k] = i;
    return h("label", { class: "calc-f", for: i.id }, h("span", {}, label), i);
  };

  const render = () => {
    if (me.pharmacist) {
      const back = h("button", { type: "button", class: "link-btn" }, "مش صيدلي؟ ارجع للمعلومات العامة");
      back.addEventListener("click", () => {
        me.pharmacist = false;
        save(me);
        render();
      });
      body.replaceChildren(
        h("div", { class: "pcard-form" },
          field("pharmacy", "اسم الصيدلية (بيتكتب مرة واحدة)", ""),
          field("dose", found.form === "liq" ? "الجرعة بالمللي (مل)" : "الجرعة", "زي ما في الروشتة"),
          field("times", "المواعيد", "زي ما في الروشتة"),
          field("days", "المدة (لو محددة)", "")
        ),
        card,
        h("div", { class: "pcard-send" }, msg, h("div", { class: "row nowrap" }, wa, pic)),
        back
      );
      changed();
      return;
    }
    const go = h("button", { type: "button", class: "btn primary" }, "أنا صيدلي، هكتب الجرعة");
    go.addEventListener("click", () => {
      me.pharmacist = true;
      save(me);
      render();
      inputs[me.pharmacy ? "dose" : "pharmacy"].focus();
    });
    fillCard();
    body.replaceChildren(card, go);
  };
  render();
  document.body.append(sheet);
  if (typeof sheet.showModal === "function") sheet.showModal();
  else sheet.setAttribute("open", "");
}
