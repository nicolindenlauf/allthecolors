import type { Rule } from "../../science/encodings/types.ts";
import { defineTransferFunction } from "../define.ts";

const OUTPUT: Rule = { field: "imageState", in: ["output-referred"], reason: "output-referred", cite: [{ source: "bt2100", at: "table 5" }] };

export default defineTransferFunction({
  id: "hlg",
  order: 90,
  name: { standard: "HLG", resolve: "Rec.2100 HLG" },
  definition:
    "Hybrid log-gamma: relative scene light through BT.2100's OETF. Read as scene-referred, its inverse gives scene light, a perfect white diffuser at 75 % signal; read as output-referred, its EOTF gives the light of a display of the medium's white and black. Scene light below 0, which BT.2100 keeps but gives no curve for, is its mirror image.",
  let: {
    a: 0.17883277,
    b: "1 - 4 * a",
    c: "0.5 - a * log(4 * a)",
    // A perfect white diffuser's scene light on the OETF's scale: the one of 75 % signal (BT.2408, table 1).
    w: "(exp((0.75 - c) / a) + b) / 12",
    // The display: its white and black, its system gamma (note 5f: 1.2 at 1000 cd/m², the extended
    // formula outside 400 to 2000), and the black level lift that goes with them. For the reference
    // viewing environment: note 5g's lower gamma for brighter surrounds isn't applied.
    Lw: "mediumWhiteLuminance",
    Lb: "mediumBlackLuminance",
    gamma: "Lw >= 400 and Lw <= 2000 ? 1.2 + 0.42 * log10(Lw / 1000) : 1.2 * 1.111^log2(Lw / 1000)",
    beta: "sqrt(3 * (Lb / Lw)^(1 / gamma))",
  },
  gives: "signal",
  curve: { mirror: true, pieces: [{ upTo: "1 / 12 / w", is: "sqrt(3 * w * x)" }, { is: "a * log(12 * w * x - b) + c" }] },
  light: "relative",
  scene: true,
  // The EOTF of the OETF: the signal lifted by β, none below 0 (max[0, (1 − β)E′ + β]), back to light E, then
  // F = Lw · Ys^(γ − 1) · E, on the light's luminance Ys, red and blue beside it (green follows from the three).
  ootf: [
    "transferFunction",
    { curve: { from: "-beta / (1 - beta)", pieces: [{ is: "(1 - beta) * x + beta" }] } },
    { undo: ["transferFunction"] },
    {
      through: [
        {
          matrix: [
            [0.2627, 0.678, 0.0593],
            [1, 0, 0],
            [0, 0, 1],
          ],
        },
      ],
      do: [
        { curves: [null, "x * (Ys > 0 ? Lw * w * (w * Ys)^(gamma - 1) : 0)", "x * (Ys > 0 ? Lw * w * (w * Ys)^(gamma - 1) : 0)"], names: ["Ys", null, null] },
        { curves: [{ from: 0, pieces: [{ is: "Lw * (w * x)^gamma" }] }, null, null] },
      ],
    },
    // Each channel's light, none below 0: held there before a way back takes their luminance.
    { curve: { from: 0, pieces: [{ is: "x" }] } },
  ],
  locks: [
    {
      field: "colourSpaceWhiteLuminance",
      formula: "mediumWhiteLuminance",
      when: [OUTPUT],
      reason: "{transferFunction:hlg}'s signal 1 is the display's {mediumWhiteLuminance}",
      cite: [{ source: "bt2100", at: "table 5: α is LW, the display's nominal peak" }],
    },
    {
      field: "adoptedWhiteLuminance",
      formula: "neutralLight(transferFunction, 0.75, mediumWhiteLuminance, mediumBlackLuminance)",
      when: [OUTPUT],
      reason: "{transferFunction:hlg}'s HDR reference white is 75 % signal, through the display's EOTF",
      cite: [
        { source: "bt2408", at: "2.1, table 1" },
        { source: "bt2100", at: "table 5" },
      ],
    },
  ],
  requires: [
    {
      field: "imageState",
      in: ["scene-referred", "output-referred"],
      reason: "{transferFunction:hlg} encodes scene light, or a display's light through its EOTF",
      cite: [{ source: "bt2100", at: "table 5" }],
    },
    {
      field: "primaries",
      notIn: ["none"],
      reason: "{transferFunction:hlg}'s OOTF weighs red, green and blue light: it needs {primaries}",
      cite: [{ source: "bt2100", at: "table 5, the OOTF's YS" }],
    },
  ],
  recommends: [
    {
      field: "primaries",
      in: ["bt2020"],
      reason:
        "{transferFunction:hlg} is BT.2100's, whose one system colorimetry is {primaries:bt2020}: on other primaries its OOTF weighs luminance with BT.2020's coefficients, not theirs",
      cite: [{ source: "bt2100", at: "table 2; table 5, the OOTF's YS" }],
    },
  ],
  cite: [
    {
      source: "bt2100",
      at: "table 5: OETF, its inverse, OOTF and EOTF (β the black level lift); note 5f, the system gamma; note 5h, values below 0 not to be clipped",
    },
    { source: "bt2408", at: "table 1" },
  ],
});
