// دليل الدواء — does a product reach the blood, or stay on the skin or in the eye? A label that speaks of a whole
// group («anticoagulants», «NSAIDs») means the medicines that reach the blood, so its text is not shown for a cream or
// eye drops unless it says so itself (match.ts). Pure; the guide alone uses it.
import { productRoute, type Route } from "./names";
import type { DosageFormScope } from "./match";

/** Skin, eye, mouth or lens products that the name alone gives away (their form reads as «by mouth»). */
const EYE = /\bophth?\w*|\bopth(?:al\w*)?\b|\beye\b|\bcont(?:act|\.)?\s+lens/i;
const SKIN = /\bpaint\b|\bsoap\b|\bwash\b|mouth\s?wash|\bscrub\b|\btop\.|\btopical|\bmassage\b|\bantiseptic\b|\bnail (?:lacquer|solution)|\bshampoo\b|\bscalp\b|\baerosol\b|\bspray on\b|powder\W*spray|spray\W*powder|\bintertulle\b|(?<!oral\s)(?<!soft\s)(?<!soft)(?<!hard\s)\w*gel\b(?!\s*(?:cap|atin))|\w*cream\b|\bointment\b|\d\s?%\s*(?:sol(?:ution|n)?\b|spray|powder|lotion)/i;

/** Swallowed or injected, whatever else the name holds («eye daily vit 30 caps», «hista-top 1 mg 20 tab», an oral spray). */
const SWALLOWED = /\b(?:tabs?|tablets?|caps?|capsules?|syrup|intra-?\s?articular)\b|\boral\b[^\d]*\b(?:gel|paste|spray|powder)\b/i;
const NOT_SWALLOWED = /\bvag\w*|\beye\s*(?:\/\s*ear\s*)?drops?|\bopht|mouth\s?wash|dental/i;

/** Patches, gels and vaginal forms of these are made to reach the blood. */
const THROUGH_SKIN: ReadonlySet<string> = new Set(["nitroglycerin", "fentanyl", "buprenorphine", "estradiol", "ethinyl estradiol", "testosterone", "progesterone", "nicotine", "rivastigmine", "rotigotine", "scopolamine", "clonidine", "oxybutynin", "selegiline", "granisetron", "methylphenidate"]);
const EYE_ROUTES: ReadonlySet<Route> = new Set<Route>(["ophthalmic"]);
const SKIN_ROUTES: ReadonlySet<Route> = new Set<Route>(["topical", "otic", "vaginal"]);

export function dosageFormScope(p: { nameEn: string | null; nameAr?: string | null; form?: string | null; ingredients: readonly string[] }): DosageFormScope {
  const name = p.nameEn || p.nameAr || "";
  const route = productRoute(p.form, name);
  const byMouth = route === "oral" || route === "oral-liquid";
  if (SWALLOWED.test(name) && !NOT_SWALLOWED.test(name)) return "systemic";
  if (EYE_ROUTES.has(route) || (byMouth && EYE.test(name))) return "eye";
  const woundSpray = /\bspray\b/i.test(name) && !/\b(?:nasal|nose|oral|inhal)/i.test(name) && p.ingredients.some((i) => i === "neomycin" || i === "bacitracin");
  // «shampoo» holds «amp», and productRoute reads it as an ampoule
  if (woundSpray || /\bshampoo\b/i.test(name) || SKIN_ROUTES.has(route) || (byMouth && SKIN.test(name))) return p.ingredients.some((i) => THROUGH_SKIN.has(i)) ? "systemic" : "topical";
  return "systemic";
}
