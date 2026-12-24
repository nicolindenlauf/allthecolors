import type { Mat3 } from "../../science/linear.ts";
import { defineColourModel } from "../define.ts";
import { AS_CSS, hue, onItsWhite, powerless } from "./rules.ts";

/** CAT16's matrix, M16: XYZ to its cone-like responses. */
export const M16: Mat3 = [
  [0.401288, 0.650173, -0.051461],
  [-0.250268, 1.204414, 0.045854],
  [-0.002079, 0.048952, 0.953127],
];

export default defineColourModel({
  id: "cam16",
  order: 145,
  name: { standard: "CAM16 (J, C, h)" },
  short: "CAM16",
  definition:
    "The colour appearance model's lightness, chroma and hue angle: what a colour looks like in the encoding's reference viewing environment, to an observer adapted to its white (completely: D = 1, chromatic adaptation being a step of its own). Its background's luminance factor is the image background's over the adapted white's, its adapting luminance the background's own, its surround the room's light on a white over that white: dark at none, dim below 0.2, average from it.",
  channels: [{ id: "j", name: "J", range: [0, 200] }, { id: "c", name: "C", range: [0, 150] }, hue()],
  powerless: powerless("c <= 0.0015", ["j", 0, 0], AS_CSS),
  of: "xyz",
  // Appendix A, part 1. Steps 0 and 3 divide by the white's responses and multiply by its luminance: the
  // responses over the white's. The compressed responses' 0.1 cancels in all but t's denominator, where
  // three of them leave 0.305.
  let: {
    Lw: "adaptedWhiteLuminance",
    LA: "imageBackground",
    n: "imageBackground / Lw",
    k: "1 / (5 * LA + 1)",
    FL: "0.2 * k^4 * (5 * LA) + 0.1 * (1 - k^4)^2 * cbrt(5 * LA)",
    z: "1.48 + sqrt(n)",
    Nbb: "0.725 * (1 / n)^0.2",
    // Table A1 by eq. A2's surround ratio.
    SR: "ambientIlluminance / pi / Lw",
    c: "SR <= 0 ? 0.525 : SR < 0.2 ? 0.59 : 0.69",
    Nc: "SR <= 0 ? 0.8 : SR < 0.2 ? 0.9 : 1",
    // Where the paper is silent: mirrored below 0, as its own compression is, and up to 10 000 cd/m²,
    // where PQ's signal ends (the responses never reach 400).
    response: { mirror: true, to: "10000 / Lw", pieces: [{ is: "400 * (FL * x)^0.42 / ((FL * x)^0.42 + 27.13)" }] },
    Aw: "3.05 * response(1)",
    lightness: { mirror: true, pieces: [{ is: "100 * (x / Aw)^(c * z)" }] },
    chroma: { mirror: true, pieces: [{ is: "x^0.9 * (1.64 - 0.29^n)^0.73" }] },
  },
  chain: [
    { matrix: M16 },
    "overWhite",
    { curve: "response(x)" },
    // Steps 4 and 6: the achromatic response A over Nbb, and the opponent axes a and b.
    {
      matrix: [
        [2, 1, "1 / 20"],
        [1, "-12 / 11", "1 / 11"],
        ["1 / 9", "1 / 9", "-2 / 9"],
      ],
    },
    { polar: [1, 2] },
    // Step 9: C from t, whose denominator, the responses' sum, is A less a part of the length r.
    {
      curves: [
        null,
        "chroma(50000 / 13 * Nc * Nbb * 0.25 * (cos(h * pi / 180 + 2) + 3.8) * x / (A + 0.305 - x * (11 * cos(h * pi / 180) + 108 * sin(h * pi / 180)) / 23)) * sqrt(abs(lightness(A)) / 100)",
        null,
      ],
      names: ["A", null, "h"],
    },
    { curves: ["lightness(x)", null, null] },
  ],
  locks: [
    {
      field: "primaries",
      value: "none",
      reason: "{colourModel=} is a colour space of its own, not worked out from RGB primaries",
      cite: [{ source: "li2017" }],
    },
    {
      field: "transferFunction",
      value: "none",
      reason: "{colourModel=} has its own non-linearity: no transfer function applies",
      cite: [{ source: "li2017" }],
    },
    {
      field: "colourSpaceWhiteLuminance",
      formula: "adaptedWhiteLuminance",
      reason: "{colourModel=} is relative to the white the observer is adapted to: its 100 is the {adaptedWhiteLuminance}",
      cite: [{ source: "li2017", at: "Appendix A" }],
    },
  ],
  requires: [
    {
      formula: "imageBackground > 0",
      reason: "CAM16 reads the background's luminance factor, its responses scaled by its inverse: the {imageBackground} must be above 0",
      cite: [{ source: "li2017", at: "Appendix A, step 0 (n = Y_b / Y_w)" }],
    },
  ],
  recommends: [onItsWhite([{ source: "li2017", at: "3.6" }])],
  cite: [
    { source: "li2017", at: "Appendix A (CAM16; table A1; eqs. A1, A2); eq. 18, M16" },
    { source: "cie248", secondHand: true },
  ],
});
