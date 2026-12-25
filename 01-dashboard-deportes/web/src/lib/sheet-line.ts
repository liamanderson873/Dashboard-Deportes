import { FEWER, type Entry } from "./league-cross";

/** One statistic with everybody on it, and the place of one of them. */
export type SheetLine = {
  key: string; known: Entry[]; low: number; high: number; mean: number;
  /** Best first. */
  best: Entry[];
  value: number | null; place: number | null;
};

/** `own` stands for whoever is not in the field, or is measured in another way: it gets the place it would have. */
export function sheetLine(field: readonly Entry[], key: string, me: number, own?: number | null): SheetLine | null {
  const known = field.filter((e) => e.values[key] !== undefined);
  if (known.length < 2) return null;
  const ahead = (a: number, b: number) => (FEWER.has(key) ? a < b : a > b), values = known.map((e) => e.values[key]);
  const value = own === undefined ? (known.find((e) => e.id === me)?.values[key] ?? null) : own;
  return {
    key, known, value, low: Math.min(...values), high: Math.max(...values), mean: values.reduce((sum, v) => sum + v, 0) / values.length,
    best: known.toSorted((a, b) => (ahead(a.values[key], b.values[key]) ? -1 : ahead(b.values[key], a.values[key]) ? 1 : 0)),
    place: value === null ? null : 1 + known.filter((e) => e.id !== me && ahead(e.values[key], value)).length,
  };
}
