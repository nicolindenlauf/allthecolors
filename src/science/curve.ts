/**
 * Curves a formula declares as parameters: points [x, y] from x = 0 to x = 1, y from 0 to 1,
 * joined by monotone piecewise cubic interpolation (Fritsch & Carlson 1980): smooth, through every
 * point, and never past its neighbours (no overshoot where the points rise or fall), as grading
 * curves are. Outside 0–1 a curve keeps its end values.
 */
import type { Described } from "./described.ts";

export const MONOTONE_CUBIC: Described = {
  id: "monotone-cubic",
  name: { standard: "Curves" },
  definition:
    "A curve a formula declares, through its points: Fritsch and Carlson's monotone piecewise cubic interpolation. Each point's slope starts as the three-point difference formula gives it (at an end, its non-centred form, or zero where that has the wrong sign). Where a span's two slopes, in units of its secant, lie outside the circle of radius 3, both are cut back onto it, so no span overshoots. The paper takes points that only rise or only fall; where they turn, its sign condition on both spans leaves a slope of zero, and two points, which it doesn't treat, make a straight line.",
  cite: [{ source: "fritsch1980", at: "section 4: step 1 by three-point differences, step 2A on the circle 𝒮2" }],
};
/** What of this module the Science section lists (described.ts). */
export const METHODS = [MONOTONE_CUBIC];

/** Points [x, y], x rising from 0 to 1, y within 0–1. */
export type Curve = [number, number][];

const isPoint = (p: unknown): p is [number, number] =>
  Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1);

/** Why points are no curve (null: they are one). */
export const curveProblem = (value: unknown): string | null => {
  if (!Array.isArray(value) || value.length < 2) return "a curve is two points [x, y] at least";
  if (!value.every(isPoint)) return "each point is [x, y], both from 0 to 1";
  if (value[0][0] !== 0 || value[value.length - 1][0] !== 1) return "a curve starts at x = 0 and ends at x = 1";
  for (let i = 1; i < value.length; i++) if (!(value[i][0] > value[i - 1][0])) return "a curve's x rise from point to point";
  return null;
};
export const isCurve = (value: unknown): value is Curve => curveProblem(value) === null;

/** An end's slope by the non-centred three-point difference formula, from the end span (width h,
 * secant d) and the one next to it; zero where its sign isn't the end span's (Fritsch & Carlson,
 * section 4). */
const endSlope = (h: number, d: number, hNext: number, dNext: number) => {
  const m = ((2 * h + hNext) * d - h * dNext) / (h + hNext);
  return m * d > 0 ? m : 0;
};

/** Each point's slope (Fritsch & Carlson, section 4). Step 1: the three-point difference formula,
 * zero beside a flat span and (beyond the paper, which takes monotone points) where the points turn.
 * Step 2A: a span whose slopes lie outside the circle 𝒮2 has both cut back onto it. */
const slopes = new WeakMap<Curve, number[]>();
const slopesOf = (curve: Curve): number[] => {
  let m = slopes.get(curve);
  if (m !== undefined) return m;
  const n = curve.length;
  const h = Array.from({ length: n - 1 }, (_, k) => curve[k + 1][0] - curve[k][0]);
  const secants = h.map((w, k) => (curve[k + 1][1] - curve[k][1]) / w);
  m =
    n === 2
      ? [secants[0], secants[0]] // the paper doesn't treat two points: a straight line
      : curve.map((_, k) =>
          k === 0
            ? endSlope(h[0], secants[0], h[1], secants[1])
            : k === n - 1
              ? endSlope(h[n - 2], secants[n - 2], h[n - 3], secants[n - 3])
              : secants[k - 1] * secants[k] > 0
                ? (h[k] * secants[k - 1] + h[k - 1] * secants[k]) / (h[k - 1] + h[k])
                : 0,
        );
  for (let k = 0; k < n - 1; k++) {
    const d = secants[k];
    if (d === 0) continue; // its ends' slopes are zero already (step 1)
    const [a, b] = [m[k] / d, m[k + 1] / d];
    const r = a * a + b * b;
    if (r > 9) {
      const t = 3 / Math.sqrt(r);
      m[k] = t * a * d;
      m[k + 1] = t * b * d;
    }
  }
  slopes.set(curve, m);
  return m;
};

/** The curve at x (its end values outside 0–1). */
export const curveAt = (curve: Curve, x: number): number => {
  const n = curve.length;
  if (!(x > curve[0][0])) return curve[0][1];
  if (x >= curve[n - 1][0]) return curve[n - 1][1];
  let k = 0;
  while (x > curve[k + 1][0]) k++;
  const m = slopesOf(curve);
  const [[x0, y0], [x1, y1]] = [curve[k], curve[k + 1]];
  const h = x1 - x0;
  const t = (x - x0) / h;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[k + 1];
};
