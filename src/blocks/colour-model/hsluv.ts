import { defineColourModel } from "../define.ts";
import { CIE_LIGHTNESS, CIE_UV, hue, onFixedWhite, percent, powerless } from "./rules.ts";

export default defineColourModel({
  id: "hsluv",
  order: 50,
  name: { standard: "HSLuv" },
  definition: "CIELUV's LCh with saturation as a share of the greatest chroma the sRGB gamut holds at that lightness and hue.",
  channels: [hue("h", "H"), percent("s", "S"), percent("l", "L")],
  powerless: powerless("s <= 0.001", [0, 0, "l"], "as hsl()"),
  of: "xyz",
  // At one lightness, u* and v* are 13 L* times the distances from the white in u′v′: the share of the
  // greatest chroma is the share of the way there to the gamut's edge.
  chain: [
    CIE_UV,
    { polar: [1, 2] },
    { curves: [null, "x * (edge(Y, h) > 0 ? 100 / edge(Y, h) : 0)", null], names: ["Y", null, "h"] },
    { curves: [CIE_LIGHTNESS, null, null] },
    {
      matrix: [
        [0, 0, 1],
        [0, 1, 0],
        [1, 0, 0],
      ],
    },
  ],
  locks: [
    {
      field: "primaries",
      value: "bt709",
      reason: "{colourModel:hsluv}'s saturation is a share of the sRGB gamut: on other primaries it isn't HSLuv",
      cite: [{ source: "hsluv" }],
    },
    ...onFixedWhite("d65", [{ source: "hsluv" }]),
    { field: "transferFunction", value: "none", reason: "{colourModel:hsluv} is worked out from CIELUV, not from encoded RGB", cite: [{ source: "hsluv" }] },
  ],
  recommends: [
    {
      formula: "isPicture(imageState)",
      reason: "{colourModel:hsluv}'s saturation is a share of a gamut that ends at white",
      cite: [{ source: "hsluv" }],
    },
  ],
  cite: [{ source: "hsluv" }],
});
