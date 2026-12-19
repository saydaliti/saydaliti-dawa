// دليل الدواء — messages between the page and the search worker.
import type { Attribution, Drug, SimilarGroup } from "./core/catalog";
import type { UsageTerm } from "./core/usage";

export type ToWorker =
  | { type: "load"; url: string }
  | { type: "search"; seq: number; q: string; limit?: number }
  | { type: "item"; seq: number; id: string };

export type FromWorker =
  | { type: "ready"; version: string; count: number; attribution: Attribution; ms: number }
  | { type: "error"; message: string }
  | { type: "results"; seq: number; q: string; total: number; items: Drug[] }
  | {
      type: "item";
      seq: number;
      id: string;
      drug: Drug | null;
      similars: SimilarGroup[];
      alternatives: { items: Drug[]; total: number; terms: UsageTerm[] };
    };
