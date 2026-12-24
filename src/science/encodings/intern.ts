/** One object per distinct encoding, so colours share it and conversions cache by it; and whether two
 * are the same encoding: every field alike as the calculations take it. */
import { alikeIn } from "./fields.ts";
import type { Encoding, FieldId } from "./types.ts";

const interned = new Map<string, Encoding>();
const keys = new WeakMap<Encoding, string>();
const keyOf = (e: Encoding) =>
  JSON.stringify(
    Object.keys(e)
      .sort()
      .map((k) => [k, e[k as FieldId]]),
  );
/** One frozen object per distinct encoding, so colours share it and conversions cache by it. */
export const intern = (e: Encoding): Encoding => {
  if (keys.has(e)) return e;
  const key = keyOf(e);
  let found = interned.get(key);
  if (found === undefined) {
    found = Object.freeze({ ...e });
    interned.set(key, found);
    keys.set(found, key);
  }
  return found;
};
export const encodingKey = (e: Encoding) => keys.get(intern(e))!;

const compared = new WeakMap<Encoding, WeakMap<Encoding, boolean>>();
/** Whether two are the same encoding: alike in every field as the calculations take it (alikeIn), so a
 * conversion between them has nothing to do. */
export const sameEncoding = (a: Encoding, b: Encoding): boolean => {
  const [x, y] = [intern(a), intern(b)];
  if (x === y) return true;
  let with_ = compared.get(x);
  if (with_ === undefined) compared.set(x, (with_ = new WeakMap()));
  let same = with_.get(y);
  if (same === undefined) with_.set(y, (same = alikeIn(x, y)));
  return same;
};
