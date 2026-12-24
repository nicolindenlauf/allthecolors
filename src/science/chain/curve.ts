/**
 * A curve as its source prints it: a formula of x, or pieces of one, each with where it holds. It is
 * written in one direction, and rises: the other is derived, by walking each formula back, or, where
 * x can't be walked back to (a spline, a polynomial), by finding it between the piece's ends.
 */
import { numberOf, ofX, type Names, type Num, type Run, type Through, type Value } from "./formula.ts";

/** A formula, and up to where it holds: to x itself (`upTo`) or short of it (`below`); the last piece
 * to the curve's end. */
export type Piece = { is: string } & ({ upTo?: Num; below?: undefined } | { below: Num; upTo?: undefined });
/** A curve in pieces. `let`: names its formulas use, for numbers or curves. `from`, `to`: where it is
 * defined; outside, it has no value, and is held at its end. `mirror`: defined from 0 up, its values
 * below 0 their mirror image. */
export type Pieces = {
  let?: { readonly [name: string]: Num | Pieces };
  from?: Num;
  to?: Num;
  mirror?: true;
  pieces: readonly [Piece, ...Piece[]];
};
/** A curve: one formula for every x, or pieces. */
export type Curve = string | Pieces;

/** Names with those a `let` adds: each may use the ones before it. */
export const withLet = (names: Names, given: Pieces["let"]): Names => {
  let all = names;
  for (const [name, is] of Object.entries(given ?? {}))
    all =
      typeof is === "object"
        ? { ...all, curves: { ...all.curves, [name]: curveOf(is, all) } }
        : { ...all, values: { ...all.values, [name]: numberOf(is, all) } };
  return all;
};

/** The x a rising function gives y for, between two ends: halved until no number lies between. */
const search =
  (f: Run, lo: Run, hi: Run): Run =>
  (y, v) => {
    let [a, b] = [lo(y, v), hi(y, v)];
    for (;;) {
      const middle = a + (b - a) / 2;
      if (middle <= a || middle >= b) return y - f(a, v) <= f(b, v) - y ? a : b;
      if (f(middle, v) < y) a = middle;
      else b = middle;
    }
  };

/** A number that is the same for every colour worked out once. */
const once = ({ run, known }: Value): Run => (known === undefined ? run : () => known);
/** A function's value at a place, worked out once where both are the same for every colour. */
const at = (f: Run, place: Value): Run => {
  const { run, known } = place;
  if (known === undefined) return (x, v) => f(run(x, v), v);
  if (!Number.isFinite(known)) return () => known;
  return (_, v) => f(known, v);
};

export const curveOf = (curve: Curve, names: Names): Through => {
  if (typeof curve === "string") return curveOf({ pieces: [{ is: curve }] }, names);
  const inside = withLet(names, curve.let);
  const start = numberOf(curve.from ?? (curve.mirror ? 0 : -Infinity), inside);
  const end = numberOf(curve.to ?? Infinity, inside);
  const [from, to] = [once(start), once(end)];
  let opens = start;
  const pieces = curve.pieces.map((piece, i) => {
    const { run, back } = ofX(piece.is, inside);
    const bound = piece.upTo ?? piece.below;
    if (bound === undefined && i < curve.pieces.length - 1) throw new Error(`${piece.is}: only the last piece goes on to the curve's end`);
    const closes = bound === undefined ? end : numberOf(bound, inside);
    const endless = Math.abs(opens.known ?? 0) === Infinity || Math.abs(closes.known ?? 0) === Infinity;
    const lost = (): never => {
      throw new Error(`${piece.is}: x can't be walked back to, nor searched for without an end`);
    };
    const found = back ?? (endless ? lost : search(run, once(opens), once(closes)));
    const made = { run, back: found, closes: once(closes), includes: piece.below === undefined, top: at(run, closes) };
    opens = closes;
    return made;
  });
  const last = pieces.length - 1;
  const go: Run = (given, v) => {
    const x = Math.min(Math.max(given, from(given, v)), to(given, v));
    for (let i = 0; i < last; i++) {
      const { run, closes, includes } = pieces[i];
      const close = closes(x, v);
      if (x < close || (includes && x === close)) return run(x, v);
    }
    return pieces[last].run(x, v);
  };
  // The curve's own values at its ends, by whichever piece holds there: it may end before the last begins.
  const [bottom, top] = [at(go, start), at(go, end)];
  const back: Run = (y, v) => {
    if (y <= bottom(y, v)) return from(y, v);
    if (y >= top(y, v)) return to(y, v);
    for (let i = 0; i < last; i++) if (y <= pieces[i].top(y, v)) return pieces[i].back(y, v);
    return pieces[last].back(y, v);
  };
  if (!curve.mirror) return { go, back };
  return { go: (x, v) => (x < 0 ? -go(-x, v) : go(x, v)), back: (y, v) => (y < 0 ? -back(-y, v) : back(y, v)) };
};
