// دليل الدواء — reading the data file (drugs.json.gz). GitHub Pages sends the .gz bytes as they are, so the browser
// unpacks them itself (DecompressionStream: Chrome 80+, Safari 16.4+, Firefox 113+). Plain JSON bytes work too.
import { validateData, type FinderData } from "./catalog";

export const OLD_BROWSER = "المتصفح ده قديم ومش بيقدر يفتح بيانات الأدوية — حدّث المتصفح (Chrome أو Safari) وافتح الموقع تاني";
export const BROKEN_DATA = "ملف بيانات الأدوية وصل ناقص أو بايظ — اعمل تحديث للصفحة";

/** Bytes of the data file → the checked data object. Throws an Error with an Arabic message. */
export async function decodeData(bytes: Uint8Array | null | undefined): Promise<FinderData> {
  if (!bytes || bytes.length === 0) throw new Error(BROKEN_DATA);
  let text: string;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === "undefined") throw new Error(OLD_BROWSER);
    try {
      const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
      text = await new Response(stream).text();
    } catch {
      throw new Error(BROKEN_DATA);
    }
  } else {
    text = new TextDecoder().decode(bytes);
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(BROKEN_DATA);
  }
  const err = validateData(data);
  if (err) throw new Error(err);
  return data as FinderData;
}

/** «2026-12-19» or «2026-12-19.2» → «19-12-2026» (as the program writes dates). */
export function versionDate(version: unknown): string {
  const m = String(version ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(version ?? "");
}
