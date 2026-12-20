// دليل الدواء — sends the shrunk photo to `rx-read` and returns the checked reply (checked again here: the page
// only ever shows these fields, as plain text).
import { RX_URL } from "../config";
import { validateRxReply, type RxReply } from "../rx-rules";
import { currentCode, deviceId, setFreeLeft } from "./sub";

export const OFFLINE = "قراءة الروشتة محتاجة نت. باقي الدليل شغال من غير نت عادي.";
export const NET_FAIL = "مقدرناش نوصل لخدمة القراءة. اتأكد من النت وجرّب تاني.";
export const TIMEOUT = "القراءة خدت وقت أطول من اللازم. جرّب تاني بصورة أوضح.";

export class RxError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

export async function readPrescription(image: { base64: string; mime: string }, fetchImpl: typeof fetch = fetch): Promise<RxReply & { used: number | null; limit: number | null; expires: string | null; freeLeft: number | null }> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new RxError(OFFLINE, "OFFLINE");
  let res: Response;
  try {
    res = await fetchImpl(RX_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: image.base64, mime: image.mime, ...(currentCode() ? { code: currentCode() } : { device: deviceId() }) }),
      signal: AbortSignal.timeout(90_000),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch (e) {
    // iPhone Safari can name the timeout AbortError
    const name = (e as Error)?.name;
    throw new RxError(name === "TimeoutError" || name === "AbortError" ? TIMEOUT : NET_FAIL, "NETWORK");
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    /* not JSON */
  }
  if (typeof data.free_left === "number") setFreeLeft(data.free_left);
  if (!res.ok) {
    const msg = typeof data.error === "string" && data.error.trim() ? data.error.slice(0, 300) : NET_FAIL;
    throw new RxError(msg, typeof data.code === "string" ? data.code : `HTTP_${res.status}`);
  }
  const reply = validateRxReply(data);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const expires = typeof data.expires === "string" && !Number.isNaN(Date.parse(data.expires)) ? data.expires : null;
  return { ...reply, used: num(data.used), limit: num(data.limit), expires, freeLeft: num(data.free_left) };
}
