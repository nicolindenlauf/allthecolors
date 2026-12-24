/**
 * What colour models and operators are made of: a chain of elements, from this closed list, that takes
 * a colour's numbers to others. Each element knows its way back, so a chain is written in one direction.
 * A colour may have any number of numbers, and an element may give more than it takes.
 */
import { invert, mulVec } from "../linear.ts";
import { curveOf, type Curve, type Pieces } from "./curve.ts";
import { known, namesIn, numberOf, type Names, type Num } from "./formula.ts";
import { FUNCTIONS, type Named, type Surroundings } from "./functions.ts";

export type Row = readonly Num[];
export type Element =
  /** The encoding's own transfer function, on each number: light to signal. */
  | "transferFunction"
  /** A matrix, every number of it over `over`, and what is added after it. */
  | { matrix: readonly Row[]; over?: number; plus?: Row }
  /** One curve for every number. */
  | { curve: Curve }
  /** A curve for each number; null leaves it as it is. `names`: what the curves call the numbers they
   * read beside their own, of those this element leaves as they are. A curve's `farthest` is the most
   * its number is at the corners of the gamut converted from. */
  | { curves: readonly (Curve | null)[]; names?: readonly (string | null)[] }
  /** Each number over the white's. */
  | "overWhite"
  /** A chromaticity diagram around the white: `keep` as it is, and each row of `ratio` over `over` (each
   * a weighted sum of the numbers), less the white's. Where there is nothing to divide by, a colour has
   * the white's chromaticity: 0. */
  | { ratio: readonly Row[]; over: Row; keep: Row }
  /** Two of the numbers, by their places, as a length and an angle in degrees. */
  | { polar: readonly [number, number] }
  /** RGB as a hue in degrees and what each model makes of its greatest and least channel, in percent. */
  | { hexcone: "hsl" | "hsv" | "hwb" }
  /** RGB as its greatest channel, and how far each lies below it, over its magnitude. */
  | "distances"
  /** Elements the other way round. */
  | { undo: readonly Element[] }
  /** Through some elements, others there, and back out through the first. */
  | { through: readonly Element[]; do: readonly Element[] }
  /** What can't be written as data: a function of the engine's, all its numbers given (functions.ts). */
  | Named;

/** A colour's numbers. */
export type Numbers = readonly number[];
/** An element, or a chain of them, ready to run: its two directions. */
export type Link = { go: (v: Numbers) => Numbers; back: (v: Numbers) => Numbers };
/** What a chain reads: names for its formulas, the encoding's transfer function, what its named
 * functions need; and as the numbers it starts from, the white it is seen against and the corners of the
 * gamut converted from, which go along the chain: each element has them as it is given them. */
export type Context = { names: Names; transferFunction?: Link; white?: Numbers; corners?: readonly Numbers[]; around?: Surroundings };

const DEGREES = 180 / Math.PI;

const matrixLink = (rows: readonly Row[], over: number, plus: Row | undefined, names: Names): Link => {
  const numbers = (row: Row) => row.map((n) => numberOf(n, names).run(NaN, []));
  const m = rows.map((row) => numbers(row).map((c) => c / over));
  const back = invert(m);
  if (plus === undefined) return { go: (v) => mulVec(m, v), back: (v) => mulVec(back, v) };
  const add = numbers(plus);
  return {
    go: (v) => mulVec(m, v).map((c, i) => c + add[i]),
    back: (v) =>
      mulVec(
        back,
        v.map((c, i) => c - add[i]),
      ),
  };
};

const curvesLink = (curves: readonly (Curve | null)[], called: readonly (string | null)[], { names, corners }: Context): Link => {
  const beside = Object.fromEntries(
    called.flatMap((name, i) => (name === null || curves[i] !== null ? [] : [[name, { run: (_: number, v: Numbers) => v[i] }]])),
  );
  const made = curves.map((curve, i) => {
    if (curve === null) return null;
    const values = { ...names.values, ...beside };
    if (corners !== undefined) values.farthest = known(Math.max(...corners.map((corner) => corner[i])));
    return curveOf(curve, { ...names, values });
  });
  return {
    go: (v) => v.map((x, i) => made[i]?.go(x, v) ?? x),
    back: (v) => v.map((y, i) => made[i]?.back(y, v) ?? y),
  };
};

const whiteOf = ({ white }: Context): Numbers => {
  if (white === undefined) throw new Error("the chain needs the white it is seen against");
  return white;
};

const overWhiteLink = (context: Context): Link => {
  const white = whiteOf(context);
  return { go: (v) => v.map((c, i) => c / white[i]), back: (v) => v.map((c, i) => c * white[i]) };
};

const ratioLink = ({ ratio, over, keep }: Extract<Element, { ratio: unknown }>, context: Context): Link => {
  const { names } = context;
  const white = whiteOf(context);
  const [[below], [kept], tops] = [[over], [keep], ratio].map((rows) => rows.map((row) => row.map((n) => numberOf(n, names).run(NaN, []))));
  const sum = (row: Numbers, v: Numbers) => row.reduce((total, c, i) => total + c * v[i], 0);
  const back = invert([...tops, below]);
  const neutral = tops.map((row) => sum(row, white) / sum(below, white));
  return {
    go: (v) => {
      const d = sum(below, v);
      return [sum(kept, v), ...tops.map((row, i) => (d === 0 ? 0 : sum(row, v) / d - neutral[i]))];
    },
    back: ([k, ...off]) => {
      const direction = mulVec(back, [...off.map((c, i) => c + neutral[i]), 1]);
      const length = sum(kept, direction);
      return direction.map((c) => (length === 0 ? 0 : (c * k) / length));
    },
  };
};

const polarLink = ([a, b]: readonly [number, number]): Link => ({
  go: (v) => {
    const angle = Math.atan2(v[b], v[a]) * DEGREES;
    return v.map((c, i) => (i === a ? Math.hypot(v[a], v[b]) : i === b ? (angle + 360) % 360 : c));
  },
  back: (v) => v.map((c, i) => (i === a ? v[a] * Math.cos(v[b] / DEGREES) : i === b ? v[a] * Math.sin(v[b] / DEGREES) : c)),
});

/** What each hexcone model makes of RGB's greatest and least channel, and back. */
const CONES: Record<
  Extract<Element, { hexcone: unknown }>["hexcone"],
  { of: (M: number, m: number) => [number, number]; ends: (p: number, q: number) => [number, number] }
> = {
  hsl: {
    of: (M, m) => {
      const l = (M + m) / 2;
      const room = Math.min(l, 1 - l);
      return [room === 0 ? 0 : (M - l) / room, l];
    },
    ends: (s, l) => [l + s * Math.min(l, 1 - l), l - s * Math.min(l, 1 - l)],
  },
  hsv: { of: (M, m) => [M === 0 ? 0 : (M - m) / M, M], ends: (s, v) => [v, v * (1 - s)] },
  hwb: { of: (M, m) => [m, 1 - M], ends: (w, b) => (w + b >= 1 ? [w / (w + b), w / (w + b)] : [1 - b, w]) },
};
const hexconeLink = (as: keyof typeof CONES): Link => {
  const cone = CONES[as];
  return {
    go: ([r, g, b]) => {
      const [M, m] = [Math.max(r, g, b), Math.min(r, g, b)];
      const c = M - m;
      const sixth = c === 0 ? 0 : M === r ? ((g - b) / c + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4;
      return [60 * sixth, ...cone.of(M, m).map((v) => 100 * v)];
    },
    back: ([h, p, q]) => {
      const [M, m] = cone.ends(p / 100, q / 100);
      const sixth = (((h / 60) % 6) + 6) % 6;
      // Each channel's share of the way from the least to the greatest: up over a sixth, there for two, down.
      return [0, 4, 2].map((turned) => {
        const k = (sixth + turned) % 6;
        return m + (M - m) * Math.min(Math.max(Math.abs(k - 3) - 1, 0), 1);
      });
    },
  };
};

const distancesLink: Link = {
  go: (v) => {
    const greatest = Math.max(...v);
    return [greatest, ...v.map((c) => (greatest === 0 ? 0 : (greatest - c) / Math.abs(greatest)))];
  },
  back: ([greatest, ...far]) => far.map((d) => greatest - d * Math.abs(greatest)),
};

const linkOf = (element: Element, context: Context): Link => {
  if (element === "transferFunction") {
    if (context.transferFunction === undefined) throw new Error("the chain takes a transfer function, and has none");
    return context.transferFunction;
  }
  if (element === "distances") return distancesLink;
  if (element === "overWhite") return overWhiteLink(context);
  if ("matrix" in element) return matrixLink(element.matrix, element.over ?? 1, element.plus, context.names);
  if ("curve" in element) {
    const { go, back } = curveOf(element.curve, context.names);
    return { go: (v) => v.map((x) => go(x, v)), back: (v) => v.map((y) => back(y, v)) };
  }
  if ("curves" in element) return curvesLink(element.curves, element.names ?? [], context);
  if ("ratio" in element) return ratioLink(element, context);
  if ("polar" in element) return polarLink(element.polar);
  if ("hexcone" in element) return hexconeLink(element.hexcone);
  if ("undo" in element) return undone(chainOf(element.undo, { ...context, white: undefined, corners: undefined }).link);
  if ("through" in element) {
    const there = chainOf(element.through, context);
    return linked([there.link, chainOf(element.do, there.context).link, undone(there.link)]);
  }
  return FUNCTIONS[element.run](element as never, context);
};

export const undone = ({ go, back }: Link): Link => ({ go: back, back: go });
/** Links run one after the other. */
export const linked = (links: readonly Link[]): Link =>
  links.length === 1
    ? links[0]
    : { go: (v) => links.reduce((numbers, link) => link.go(numbers), v), back: (v) => links.reduceRight((numbers, link) => link.back(numbers), v) };
// ─────────────────────────────────────────────────────────────── what a chain reads

const given = (...numbers: (Num | undefined)[]): readonly string[] => numbers.flatMap((n) => (typeof n === "string" ? namesIn(n) : []));
const inCurve = (curve: Curve): readonly string[] =>
  typeof curve === "string"
    ? namesIn(curve)
    : [...inLet(curve.let), ...given(curve.from, curve.to), ...curve.pieces.flatMap((piece) => [...namesIn(piece.is), ...given(piece.upTo, piece.below)])];
const inLet = (names: Pieces["let"]): readonly string[] => Object.values(names ?? {}).flatMap((is) => (typeof is === "object" ? inCurve(is) : given(is)));
const inElement = (element: Element): readonly string[] => {
  if (typeof element === "string" || "polar" in element || "hexcone" in element || "run" in element) return [];
  if ("matrix" in element) return given(...element.matrix.flat(), ...(element.plus ?? []));
  if ("curve" in element) return inCurve(element.curve);
  if ("curves" in element) return element.curves.flatMap((curve) => (curve === null ? [] : inCurve(curve)));
  if ("ratio" in element) return given(...element.ratio.flat(), ...element.over, ...element.keep);
  if ("undo" in element) return element.undo.flatMap(inElement);
  return [...element.through, ...element.do].flatMap(inElement);
};
/** Every name the formulas of chains and of what is named for them read. */
export const namesWithin = (elements: readonly Element[], names?: Pieces["let"]): readonly string[] => [...inLet(names), ...elements.flatMap(inElement)];

/** A chain made ready, each element's numbers worked out once; and the context it leaves the next in. */
export const chainOf = (elements: readonly Element[], context: Context): { link: Link; context: Context } => {
  let here = context;
  const links = elements.map((element) => {
    const link = linkOf(element, here);
    here = { ...here, white: here.white && link.go(here.white), corners: here.corners?.map((corner) => link.go(corner)) };
    return link;
  });
  return { link: linked(links), context: here };
};
