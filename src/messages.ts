// دليل الدواء — messages between the page and the search worker.
import type { Alerts, Attribution, Drug, NewProduct, PriceChange, PriceMoves, RxLine, SearchField, SimilarGroup } from "./core/catalog";
import type { RxItem } from "./rx-rules";
import type { UsageTerm } from "./core/usage";

export type ToWorker =
  | { type: "load"; url: string }
  | { type: "search"; seq: number; q: string; limit?: number; field?: SearchField }
  | { type: "item"; seq: number; id: string }
  | { type: "drugs"; seq: number; ids: string[] }
  | { type: "alerts"; seen: string | null }
  | { type: "changes"; limit: number; seen: string | null }
  | { type: "rx"; seq: number; items: RxItem[] };

export type FromWorker =
  | { type: "ready"; version: string; count: number; attribution: Attribution; ms: number }
  | { type: "error"; message: string }
  | { type: "results"; seq: number; q: string; total: number; items: Drug[] }
  | { type: "rx"; seq: number; lines: RxLine[] }
  | { type: "drugs"; seq: number; items: Drug[] }
  | { type: "alerts"; alerts: Alerts }
  | { type: "changes"; total: number; items: PriceChange[]; products: { total: number; items: NewProduct[] }; alerts: Alerts }
  | {
      type: "item";
      seq: number;
      id: string;
      drug: Drug | null;
      moves: PriceMoves | null;
      similars: SimilarGroup[];
      alternatives: { items: Drug[]; total: number; terms: UsageTerm[] };
    };
