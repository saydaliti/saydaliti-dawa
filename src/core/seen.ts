// دليل الدواء — the bell's «last seen» mark (Dec 22): the version of the price data whose alerts this device has already
// opened, e.g. «2026-12-22». Kept in this browser only and never sent anywhere; nothing else is written.
const SEEN_KEY = "dawa.alertsSeen";
const VERSION = /^\d{4}-\d{2}-\d{2}(\.\d+)?$/;

type Store = Pick<Storage, "getItem" | "setItem">;

/** null = the bell was never opened here (or the browser keeps nothing). */
export function seenVersion(store: () => Store = () => localStorage): string | null {
  try {
    const v = store().getItem(SEEN_KEY);
    return v && VERSION.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function markSeen(version: string, store: () => Store = () => localStorage): void {
  if (!VERSION.test(version)) return;
  try {
    store().setItem(SEEN_KEY, version);
  } catch {
    // private window: the count simply comes back next time
  }
}
