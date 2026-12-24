/** What the functions formulas call are handed, checked: a formula's slip says what was expected. */
import { format } from "mathjs";

export const isReal = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isList = (v: unknown): v is unknown[] => Array.isArray(v) && v.length > 0;
/** An argument of a function, where it is what it takes; else it throws, saying so. */
export const check = <T>(fn: string, value: unknown, ok: (v: unknown) => boolean, what: string): T => {
  if (!ok(value)) throw new Error(`${fn}(): ${what}, got ${format(value, 4)}`);
  return value as T;
};
