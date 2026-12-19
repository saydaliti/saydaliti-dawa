// دليل الدواء — search text rules (pure, no DOM). The same normalization is applied to the data and to what the user
// types, so «بنادول» finds «بانادول», «أ/إ/آ» = «ا», «ة» = «ه», «ى» = «ي», Arabic digits = 0-9, tashkeel ignored.
// Only this site uses these rules; the interaction engine of صيدليتي is not touched.

// One pass per stage over the characters (no regex chains: 3× faster on 27,000 drugs, which matters on old phones).
// Arabic: tashkeel / tatweel / lone hamza removed, hamza forms unified, Arabic digits → 0-9.
const AR_MAP = new Map<number, string>([
  [0x0623, "ا"], [0x0625, "ا"], [0x0622, "ا"], [0x0671, "ا"], [0x0629, "ه"], [0x0649, "ي"], [0x0624, "و"], [0x0626, "ي"], [0x066b, "."],
]);
for (let i = 0; i < 10; i++) {
  AR_MAP.set(0x0660 + i, String(i));
  AR_MAP.set(0x06f0 + i, String(i));
}
function arDropped(c: number): boolean {
  return (c >= 0x0610 && c <= 0x061a) || (c >= 0x064b && c <= 0x065f) || c === 0x0670 || (c >= 0x06d6 && c <= 0x06ed) || c === 0x0640 || c === 0x0621;
}
const isDigit = (c: number) => c >= 48 && c <= 57;
/** kept as it is: a-z, 0-9, Latin with accents, Arabic letters, «.» «%» (and «/» when asked) */
function kept(c: number, slash: boolean): boolean {
  return (
    (c >= 97 && c <= 122) ||
    isDigit(c) ||
    (c >= 0x00c0 && c <= 0x024f) ||
    (c >= 0x0621 && c <= 0x063a) ||
    (c >= 0x0641 && c <= 0x064a) ||
    (c >= 0x066e && c <= 0x06d3) ||
    (c >= 0x06fa && c <= 0x06ff) ||
    c === 46 ||
    c === 37 ||
    (slash && c === 47)
  );
}

/**
 * Lower case, unified Arabic letters, Western digits, numbers split from letters, punctuation → space.
 * keepSlash keeps «/» (5/10 mg, 400mg/5ml) for reading the box from the name; search never keeps it.
 */
export function normalize(text: unknown, opts: { keepSlash?: boolean } = {}): string {
  const src = String(text ?? "").toLowerCase();
  if (!src) return "";
  const slash = Boolean(opts.keepSlash);
  // 1) Arabic letters
  let a = "";
  for (let i = 0; i < src.length; i++) {
    const c = src.charCodeAt(i);
    if (c >= 0x0600 && c <= 0x06ff) {
      if (arDropped(c)) continue;
      const m = AR_MAP.get(c);
      a += m ?? src[i];
    } else a += src[i];
  }
  // 2) a dot stays only between two digits (2.5); f.c.tabs → f c tabs; anything not kept → space
  const ch: number[] = [];
  for (let i = 0; i < a.length; i++) {
    const c = a.charCodeAt(i);
    if (c === 46) ch.push(i > 0 && isDigit(a.charCodeAt(i - 1)) && i + 1 < a.length && isDigit(a.charCodeAt(i + 1)) ? 46 : 32);
    else ch.push(kept(c, slash) ? c : 32);
  }
  // 3) «5 / 10» → «5/10»
  let arr = ch;
  if (slash) {
    arr = [];
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (c === 32) {
        let j = i;
        while (j < ch.length && ch[j] === 32) j++;
        if (ch[j] === 47 || arr[arr.length - 1] === 47) {
          i = j - 1;
          continue;
        }
      }
      arr.push(c);
    }
  }
  // 4) «500مجم» → «500 مجم», «سوكير120» → «سوكير 120»; single spaces, trimmed
  let out = "";
  let prev = 32;
  for (let i = 0; i < arr.length; i++) {
    const c = arr[i];
    if (c === 32) {
      if (prev !== 32) out += " ";
      prev = 32;
      continue;
    }
    if (prev !== 32) {
      const split = (isDigit(prev) && !isDigit(c) && c !== 46 && c !== 37 && c !== 47) || (!isDigit(prev) && prev !== 46 && prev !== 47 && isDigit(c));
      if (split) out += " ";
    }
    out += String.fromCharCode(c);
    prev = c;
  }
  return out.endsWith(" ") ? out.slice(0, -1) : out;
}

const AR_LETTER = /[\u0600-\u06FF]/;

/**
 * Loose form of ONE normalized word, for the second, forgiving pass: the first letter stays, the long vowels after
 * it go (Arabic ا و ي; Latin a e i o u y), doubled letters collapse, ph → f. «بانادول» and «بنادول» → «بندل»;
 * «panadol» and «panadoll» → «pndl». Digits are kept as they are.
 */
export function skeleton(word: string): string {
  let w = String(word ?? "");
  if (!w || isDigit(w.charCodeAt(0))) return w;
  const ar = AR_LETTER.test(w[0]);
  // ph → f before the first letter is set aside («phenadone» = «fenadone»)
  if (!ar && w.includes("ph")) w = w.replace(/ph/g, "f");
  let out = w[0];
  let last = w[0];
  for (let i = 1; i < w.length; i++) {
    const c = w[i];
    if (ar ? c === "ا" || c === "و" || c === "ي" : c === "a" || c === "e" || c === "i" || c === "o" || c === "u" || c === "y") continue;
    if (c === last) continue;
    out += c;
    last = c;
  }
  return out;
}

/** Normalized text → its words' skeletons, space separated. */
export function skeletonText(normalized: string): string {
  return normalized
    .split(" ")
    .filter(Boolean)
    .map(skeleton)
    .join(" ");
}

/** Words of a query (at most 8). A query shorter than 2 letters/digits gives none. */
export function queryTokens(query: unknown): string[] {
  const n = normalize(query);
  if (n.replace(/\s/g, "").length < 2) return [];
  return n.split(" ").filter(Boolean).slice(0, 8);
}
