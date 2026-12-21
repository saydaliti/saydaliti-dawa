// دليل الدواء — عدّ الأجهزة (Dec 21): so the developer app can show how many devices opened the guide and how many
// installed it. The page makes a random id once (kept in this browser only), and sends it to the Edge Function
// `dawa-ping` at most once a day, plus once when the guide gets installed. Nothing else is sent: no search, no name,
// no phone. The server keeps only a hash of the id. Never blocks or shows anything; a failure is tried again next open.
import { SUPABASE_URL } from "../config";

export const PING_URL = `${SUPABASE_URL}/functions/v1/dawa-ping`;
const ID_KEY = "dawa.device";
const DAY_KEY = "dawa.pingDay";
const INSTALLED_KEY = "dawa.pingInstalled";

export type Platform = "android" | "ios" | "desktop" | "other";

/** rough platform from the browser's own description (no fingerprinting: four buckets only) */
export function platformOf(ua: string, touchPoints = 0): Platform {
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "ios";
  if (/Windows|Macintosh|Linux|CrOS/.test(ua)) return "desktop";
  return "other";
}

/** what to send now: nothing (already sent today, and the install already sent), or an open / install */
export function pingDue(s: { today: string; lastDay: string | null; installedNow: boolean; installedSent: boolean }): boolean {
  return s.lastDay !== s.today || (s.installedNow && !s.installedSent);
}

type Store = Pick<Storage, "getItem" | "setItem">;

function localDay(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function deviceId(store: Store): string | null {
  let id = store.getItem(ID_KEY);
  if (id && /^[0-9a-f-]{36}$/.test(id)) return id;
  if (typeof crypto?.randomUUID !== "function") return null;
  id = crypto.randomUUID();
  store.setItem(ID_KEY, id);
  return id;
}

let busy = false;

/** Called when the page opens and when it gets installed. Safe to call often. */
export async function pingDevice(
  installedNow: boolean,
  deps: { store?: Store; fetchImpl?: typeof fetch; today?: string; ua?: string; touch?: number } = {}
): Promise<boolean> {
  if (busy) return false;
  let store: Store;
  try {
    store = deps.store ?? localStorage;
  } catch {
    return false; // storage blocked: no id, nothing sent
  }
  const today = deps.today ?? localDay();
  try {
    const installedSent = store.getItem(INSTALLED_KEY) === "1";
    if (!pingDue({ today, lastDay: store.getItem(DAY_KEY), installedNow, installedSent })) return false;
    const id = deviceId(store);
    if (!id) return false;
    busy = true;
    const p = platformOf(deps.ua ?? navigator.userAgent, deps.touch ?? navigator.maxTouchPoints ?? 0);
    const res = await (deps.fetchImpl ?? fetch)(PING_URL, {
      method: "POST",
      // text/plain: a "simple" request, no extra preflight round trip
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ d: id, i: installedNow, p }),
      keepalive: true,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) return false;
    store.setItem(DAY_KEY, today);
    if (installedNow) store.setItem(INSTALLED_KEY, "1");
    return true;
  } catch {
    return false;
  } finally {
    busy = false;
  }
}
