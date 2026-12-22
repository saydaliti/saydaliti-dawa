// دليل الدواء — the search worker: downloads the drug data once, unpacks it and builds the index off the page's
// thread, then answers searches and drug cards. The page never freezes, even on a slow phone.
import { Catalog } from "./core/catalog";
import { decodeData } from "./core/data";
import type { FromWorker, ToWorker } from "./messages";

const ctx = self as unknown as { postMessage(m: FromWorker): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };

let catalog: Catalog | null = null;
let loading: Promise<void> | null = null;

const NET_ERROR = "مقدرناش نحمّل بيانات الأدوية — اتأكد إن النت شغال وجرّب تاني";

async function load(url: string): Promise<void> {
  const t0 = Date.now();
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error(NET_ERROR);
  }
  if (!res.ok) throw new Error(`${NET_ERROR} (${res.status})`);
  const data = await decodeData(new Uint8Array(await res.arrayBuffer()));
  catalog = new Catalog(data);
  ctx.postMessage({ type: "ready", version: catalog.version, count: catalog.size, attribution: catalog.attribution, ms: Date.now() - t0 });
}

ctx.onmessage = (e) => {
  const m = e.data;
  if (!m || typeof m !== "object") return;
  if (m.type === "load") {
    if (catalog || loading) return;
    loading = load(String(m.url)).catch((err: unknown) => {
      loading = null;
      ctx.postMessage({ type: "error", message: err instanceof Error && err.message ? err.message : NET_ERROR });
    });
    return;
  }
  if (!catalog) return;
  try {
    if (m.type === "search") {
      const r = catalog.search(m.q, m.limit, m.field);
      ctx.postMessage({ type: "results", seq: m.seq, q: m.q, total: r.total, items: r.items });
    } else if (m.type === "rx") {
      ctx.postMessage({ type: "rx", seq: m.seq, lines: catalog.matchRx(m.items) });
    } else if (m.type === "drugs") {
      const ids = Array.isArray(m.ids) ? m.ids.slice(0, 12).map(String) : [];
      ctx.postMessage({ type: "drugs", seq: m.seq, items: ids.map((id) => catalog!.get(id)).filter((d): d is NonNullable<typeof d> => Boolean(d)) });
    } else if (m.type === "changes") {
      ctx.postMessage({ type: "changes", ...catalog.changes(m.limit, m.seen), products: catalog.newProducts(m.seen, m.limit), alerts: catalog.alerts(m.seen) });
    } else if (m.type === "alerts") {
      ctx.postMessage({ type: "alerts", alerts: catalog.alerts(m.seen) });
    } else if (m.type === "item") {
      ctx.postMessage({ type: "item", seq: m.seq, id: m.id, drug: catalog.get(m.id), moves: catalog.moves(m.id), similars: catalog.similars(m.id), alternatives: catalog.alternatives(m.id) });
    }
  } catch {
    ctx.postMessage({ type: "error", message: "حصلت مشكلة في البحث — اعمل تحديث للصفحة" });
  }
};
