// دليل الدواء — اشتراك قراءة الروشتة (Dec 20). The pharmacy types its code once; the page keeps it on this device
// (localStorage) and sends it with each photo. `rx-read` checks it (the page decides nothing). No code yet: a short
// request form goes to the Edge Function `lead` (source «dawa_rx»), and the developer issues a code from the
// developer app.
import { SUPABASE_URL } from "../config";
import { normalizeSubCode } from "../rx-rules";

export const LEAD_URL = `${SUPABASE_URL}/functions/v1/lead`;
const KEY = "dawa.rxSub";
const DEVICE_KEY = "dawa.device";
const FREE_KEY = "dawa.rxFreeLeft";

/** This device's random id for the free readings (the server keeps only its hash and how many it used). */
let deviceMemo: string | null = null;
export function deviceId(): string {
  try {
    const kept = localStorage.getItem(DEVICE_KEY);
    if (kept && /^[0-9a-f-]{36}$/.test(kept)) return kept;
    const id = deviceMemo ?? crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    deviceMemo ??= crypto.randomUUID();
    return deviceMemo;
  }
}

/** free readings left, as the server last said (null: not asked yet). Only for showing: the server decides. */
export function freeLeft(): number | null {
  try {
    const v = Number(localStorage.getItem(FREE_KEY));
    return localStorage.getItem(FREE_KEY) !== null && Number.isInteger(v) && v >= 0 ? v : null;
  } catch {
    return null;
  }
}
export function setFreeLeft(n: number): void {
  try {
    localStorage.setItem(FREE_KEY, String(Math.max(0, Math.floor(n))));
  } catch {
    /* only for showing */
  }
}

export function storedCode(): string | null {
  try {
    return normalizeSubCode(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveCode(input: string): string | null {
  const code = normalizeSubCode(input);
  if (!code) return null;
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* private mode: the code still works for this visit */
  }
  memo = code;
  return code;
}

export function forgetCode(): void {
  memo = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

let memo: string | null = null;
/** the code to send: the saved one, or the one typed in this visit if the browser can't keep it */
export function currentCode(): string | null {
  return storedCode() ?? memo;
}

/** server answers that mean the saved code can't be used any more */
export const SUB_DEAD = ["SUB_INVALID", "SUB_REVOKED", "SUB_EXPIRED"];
/** server answers that need the subscription panel */
export const SUB_PANEL = ["SUB_REQUIRED", ...SUB_DEAD, "SUB_NOT_STARTED", "FREE_USED", "FREE_NETWORK"];

export async function requestSubscription(
  form: { pharmacyName: string; contactName: string; phone: string; website: string },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; again: boolean } | { ok: false; error: string; field?: string }> {
  let res: Response;
  try {
    res = await fetchImpl(LEAD_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, note: "طلب اشتراك قراءة الروشتة من دليل الدواء" }),
      signal: AbortSignal.timeout(20_000),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return { ok: false, error: "مقدرناش نبعت الطلب. اتأكد من النت وجرّب تاني." };
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    /* not JSON */
  }
  if (res.ok && data.ok === true) return { ok: true, again: data.again === true };
  const error = typeof data.error === "string" && data.error.trim() ? data.error.slice(0, 300) : "حصلت مشكلة. جرّب تاني.";
  return { ok: false, error, field: typeof data.field === "string" ? data.field : undefined };
}
