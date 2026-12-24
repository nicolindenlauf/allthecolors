/** The planes chromaticities are drawn on: CIE 1931 xy, and CIE 1976 u′v′ (more even). Each is its two
 * coordinates of a chromaticity and back, how far each goes (from 0), how many of the drawing's units
 * 1 is, its ticks and its axes' names. */
import type { Choice } from "../../library/schema.ts";
import type { Xy } from "../../science/linear.ts";

export type Projection = Choice & {
  to: (xy: Xy) => Xy;
  from: (ab: Xy) => Xy;
  max: Xy;
  scale: number;
  ticks: [number[], number[]];
  axes: [string, string];
};

export const PROJECTIONS: [Projection, ...Projection[]] = [
  {
    id: "xy",
    name: { standard: "CIE 1931 xy" },
    definition: "The usual diagram: x = X / (X + Y + Z), y = Y / (X + Y + Z). Greens take far more room than their differences look.",
    cite: [{ source: "cie15", at: "chromaticity coordinates", secondHand: true }],
    to: (xy) => xy,
    from: (ab) => ab,
    max: [0.8, 0.9],
    scale: 300,
    ticks: [
      [0, 0.2, 0.4, 0.6, 0.8],
      [0.2, 0.4, 0.6, 0.8],
    ],
    axes: ["x", "y"],
  },
  {
    id: "uv",
    name: { standard: "CIE 1976 u′v′" },
    definition: "u′ = 4x / (−2x + 12y + 3), v′ = 9y / (−2x + 12y + 3): distances nearer to how different the colours look.",
    cite: [{ source: "cie15", at: "CIE 1976 uniform chromaticity scale diagram", secondHand: true }],
    to: ([x, y]) => {
      const d = -2 * x + 12 * y + 3;
      return [(4 * x) / d, (9 * y) / d];
    },
    from: ([u, v]) => {
      const d = 6 * u - 16 * v + 12;
      return [(9 * u) / d, (4 * v) / d];
    },
    max: [0.65, 0.6],
    scale: 370,
    ticks: [
      [0, 0.2, 0.4, 0.6],
      [0.1, 0.2, 0.3, 0.4, 0.5, 0.6],
    ],
    axes: ["u′", "v′"],
  },
];
export const projectionOf = (id: unknown): Projection => PROJECTIONS.find((p) => p.id === id) ?? PROJECTIONS[0];
