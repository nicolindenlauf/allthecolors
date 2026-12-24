/**
 * What the elements of a chain can't say: algorithms that search, or work out tables. Each is a
 * function of the engine's by name, and all its numbers come with the building block that uses it.
 */
import { createAces2, type Aces2, type Aces2Numbers } from "../aces2.ts";
import type { Chromaticities, Vec3 } from "../linear.ts";
import type { Context, Link, Numbers } from "./chain.ts";
import { numberOf, type Num } from "./formula.ts";
import type { Space } from "./space.ts";

/** What a named function reads of the conversion it is in: from the chain's numbers to those of
 * another space, for the same light; and the gamut converted into. */
export type Surroundings = { into: (space: Space) => Link; gamut: Chromaticities };

export type Named =
  /** CSS Color 4's Binary Search Gamut Mapping with Local MINDE, on a gamut's RGB (0 to 1): chroma
   * lowered in `space`, polar, until clipping moves the colour by less than `jnd` there. */
  | { run: "localMinde"; space: Space; jnd: number; epsilon: number }
  /** ACES 2.0's output transform, in its two parts: `render`, from ACES's AP0 to the limiting gamut's
   * RGB, for a peak in cd/m²; `compress`, on that RGB (1 the peak), into the gamut. */
  | { run: "aces2"; part: "render" | "compress"; peak: Num; numbers: Aces2Numbers };

const surroundings = ({ around }: Context): Surroundings => {
  if (around === undefined) throw new Error("only within a conversion");
  return around;
};

const clip = (rgb: Numbers): Numbers => rgb.map((c) => Math.min(Math.max(c, 0), 1));

const localMinde = ({ space, jnd, epsilon }: Extract<Named, { run: "localMinde" }>, context: Context): Link => {
  const { go: lch, back: rgbOf } = surroundings(context).into(space);
  /** The distance between two colours in the space's rectangular form (ΔE OK, in OKLCh). */
  const apart = ([L, C, h]: Numbers, [l, c, k]: Numbers) => {
    const turned = ((h - k) * Math.PI) / 180;
    return Math.hypot(L - l, C - c * Math.cos(turned), c * Math.sin(turned));
  };
  const inside = (rgb: Numbers) => rgb.every((c) => c >= 0 && c <= 1);
  return {
    // Step by step as the specification has it.
    go: (origin) => {
      const [L, C, h] = lch(origin);
      if (L >= 1) return origin.map(() => 1);
      if (L <= 0) return origin.map(() => 0);
      if (inside(origin)) return origin;
      let clipped = clip(origin);
      if (apart(lch(clipped), [L, C, h]) < jnd) return clipped;
      let [min, max] = [0, C];
      let minInGamut = true;
      while (max - min > epsilon) {
        const chroma = (min + max) / 2;
        const current = [L, chroma, h];
        const rgb = rgbOf(current);
        if (minInGamut && inside(rgb)) {
          min = chroma;
          continue;
        }
        clipped = clip(rgb);
        const E = apart(lch(clipped), current);
        if (E < jnd) {
          if (jnd - E < epsilon) return clipped;
          minInGamut = false;
          min = chroma;
        } else max = chroma;
      }
      return clipped;
    },
    back: (rgb) => rgb,
  };
};

const made = new Map<string, Aces2>();
const aces2 = ({ part, peak, numbers }: Extract<Named, { run: "aces2" }>, context: Context): Link => {
  const { gamut } = surroundings(context);
  const peakLuminance = numberOf(peak, context.names).run(NaN, []);
  // Its tables take a while: made once for each peak and gamut.
  const key = JSON.stringify([peakLuminance, gamut, numbers]);
  let transform = made.get(key);
  if (transform === undefined) made.set(key, (transform = createAces2(numbers, { peakLuminance, limiting: gamut })));
  const { go, back } = transform[part];
  return { go: (v) => go(v as Vec3), back: (v) => back(v as Vec3) };
};

export const FUNCTIONS: { [Name in Named["run"]]: (element: Extract<Named, { run: Name }>, context: Context) => Link } = { localMinde, aces2 };
