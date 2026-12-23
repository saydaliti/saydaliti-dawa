// دليل الدواء — the moving «صيدليتي» line (Dec 24): the day it was closed with «×», e.g. «2026-12-24», so it stays closed
// after a reload and comes back the next day. Kept in this browser only and never sent anywhere; nothing else is written.
const CLOSED_KEY = "dawa.lineClosed";

type Store = Pick<Storage, "getItem" | "setItem">;

/** the day on this device's own clock */
export function localDay(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function lineClosed(now: Date = new Date(), store: () => Store = () => localStorage): boolean {
  try {
    return store().getItem(CLOSED_KEY) === localDay(now);
  } catch {
    return false;
  }
}

export function closeLine(now: Date = new Date(), store: () => Store = () => localStorage): void {
  try {
    store().setItem(CLOSED_KEY, localDay(now));
  } catch {
    // private window: it is closed until the page is loaded again
  }
}
