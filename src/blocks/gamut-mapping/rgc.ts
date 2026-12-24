import type { Pieces } from "../../science/chain/curve.ts";
import { defineOperator, fromGamut } from "../define.ts";
import { HELD } from "./clip.ts";

/** ACES's curve on a channel's distance from the achromatic axis: as it is up to the threshold t, then
 * compressed, s chosen so that the limit l lands on 1. Its thresholds and its power are ACES's; its
 * limits (fixed there, for cameras' gamuts into AP1) are the farthest the gamut converted from reaches.
 * One that reaches no farther than 1 is left as it is: s is infinite then. Past l there is nothing to
 * compress: it lands on the boundary, where the clip after it takes it too. */
const compressed = (threshold: number): Pieces => ({
  let: { t: threshold, p: 1.2, l: "max(farthest, 1)", s: "(l - t) / (((1 - t) / (l - t))^(-p) - 1)^(1 / p)" },
  to: "l",
  pieces: [{ below: "t", is: "x" }, { is: "t + (x - t) / (1 + ((x - t) / s)^p)^(1 / p)" }],
});

export default defineOperator({
  id: "rgc",
  order: 20,
  name: { standard: "distance compression (ACES RGC's curve)" },
  short: "distance compression",
  definition:
    "Each channel's distance from the achromatic axis compressed by the curve of ACES's Reference Gamut Compression, then clipped. Not that transform itself: it compresses scene-referred footage into AP1 up to fixed limits, display gamut mapping out of its scope; here the limits are worked out so the primaries of the gamut converted from land on the boundary of the one converted to.",
  performs: ["gamutMapping"],
  exact: false,
  requires: [fromGamut("Distance compression", [{ source: "rgc", at: "the compression curve" }])],
  recommends: [
    {
      side: "from",
      field: "imageState",
      in: ["scene-referred"],
      reason: "ACES's Reference Gamut Compression takes scene-referred linear data",
      cite: [{ source: "rgc", at: "Appendix A, working assumptions" }],
    },
  ],
  steps: {
    gamutMapping: {
      in: { colourModel: "rgb", onMedium: true },
      do: [{ through: ["distances"], do: [{ curves: [null, compressed(0.815), compressed(0.803), compressed(0.88)] }] }, HELD],
      label: "Distance compression",
    },
  },
  cite: [
    { source: "rgc", at: "the compression curve, its thresholds and power" },
    { source: "rgc", at: "Appendix A: scene-referred linear data; display gamut mapping out of scope" },
  ],
});
