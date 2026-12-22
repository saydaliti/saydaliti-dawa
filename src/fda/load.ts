// دليل الدواء — the FDA label files, from this site only (public/fda/, built from openFDA's download, CC0): the
// page asks no other server. They are not in the offline copy (thousands of files): they need the internet, once
// each, and then the browser keeps them.
import { withClasses } from "./classes";
import { localRoute, type DosageFormScope, type FdaIndex, type LabelFile, type Resolved } from "./match";
import { labelFile } from "./names";

const BASE = new URL("./fda/", document.baseURI);

export class FdaError extends Error {}
const OFFLINE = "النشرات محتاجة نت — اتأكد إن النت شغال وجرّب تاني";

let indexP: Promise<FdaIndex> | null = null;
const labels = new Map<string, Promise<LabelFile | null>>();

async function getJson(url: URL): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new FdaError(OFFLINE);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new FdaError(`${OFFLINE} (${res.status})`);
  return res.json();
}

export function fdaIndex(): Promise<FdaIndex> {
  if (!indexP) {
    indexP = getJson(new URL("index.json", BASE)).then((x) => {
      const ix = x as FdaIndex | null;
      if (!ix || typeof ix !== "object" || !ix.keys) throw new FdaError("ملف النشرات مش متاح دلوقتي");
      return withClasses(ix);
    });
    indexP.catch(() => (indexP = null));
  }
  return indexP;
}

/** A key's label: by default its first one (by mouth when there is such), or the one for a way of taking it. */
export function fdaLabel(key: string, route: string | null = null): Promise<LabelFile | null> {
  const name = `${labelFile(key)}${route ? `.${route.replace(/[^a-z-]/g, "")}` : ""}`;
  let p = labels.get(name);
  if (!p) {
    p = getJson(new URL(`l/${name}.json`, BASE)).then((x) => {
      const l = x as LabelFile | null;
      return l && typeof l === "object" && l.sec ? l : null;
    });
    p.catch(() => labels.delete(name));
    labels.set(name, p);
  }
  return p;
}

export async function fdaLabels(keys: string[]): Promise<Map<string, LabelFile>> {
  const out = new Map<string, LabelFile>();
  const got = await Promise.all(keys.map((k) => fdaLabel(k)));
  keys.forEach((k, i) => {
    const l = got[i];
    if (l) out.set(k, l);
  });
  return out;
}

/** The labels of a cream's or an eye drop's own form, where the ingredient has one beside its by-mouth label. */
export async function localLabels(r: Resolved, scope: DosageFormScope, index: FdaIndex): Promise<Map<string, LabelFile>> {
  const out = new Map<string, LabelFile>();
  await Promise.all(r.parts.map(async ({ key }) => {
    const route = key ? localRoute(index, key, scope) : null;
    const l = key && route ? await fdaLabel(key, route) : null;
    if (key && l) out.set(key, l);
  }));
  return out;
}
