// دليل الدواء — the prescription photo, shrunk on the phone before it is sent: the long side to 1600 px, JPEG,
// turned the right way up (the camera's orientation tag). A 12 MP photo of 4–6 MB becomes ~300–600 KB: faster on
// mobile data, and under the function's 2 MB limit.

export const MAX_SIDE = 1600;
export const MAX_INPUT_BYTES = 25 * 1024 * 1024;
export const NOT_IMAGE = "الملف ده مش صورة. صوّر الروشتة أو اختار صورة ليها.";
export const TOO_BIG = "الصورة كبيرة جداً (أكتر من 25 ميجا).";
export const CANT_OPEN = "مقدرناش نفتح الصورة دي. جرّب صورة تانية (JPG أو PNG).";

/** Size after shrinking: the long side at most `max`, never enlarged, whole pixels. */
export function fitSize(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  if (!(w > 0) || !(h > 0)) return { w: 0, h: 0 };
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Blob → base64 without the "data:…;base64," prefix. */
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export interface ShrunkImage {
  blob: Blob;
  base64: string;
  mime: "image/jpeg";
  width: number;
  height: number;
}

/** The chosen file → a JPEG of at most 1600 px. Throws an Error with an Arabic message. */
export async function shrinkImage(file: Blob | null | undefined): Promise<ShrunkImage> {
  if (!file || !file.size) throw new Error(NOT_IMAGE);
  if (file.type && !file.type.startsWith("image/")) throw new Error(NOT_IMAGE);
  if (file.size > MAX_INPUT_BYTES) throw new Error(TOO_BIG);
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(CANT_OPEN);
  }
  const { w, h } = fitSize(bmp.width, bmp.height);
  if (!w || !h) {
    bmp.close();
    throw new Error(CANT_OPEN);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bmp.close();
    throw new Error(CANT_OPEN);
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
  if (!blob) throw new Error(CANT_OPEN);
  return { blob, base64: await blobToBase64(blob), mime: "image/jpeg", width: w, height: h };
}
