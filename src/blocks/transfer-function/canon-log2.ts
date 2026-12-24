import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "canon-log2",
  order: 150,
  name: { standard: "Canon Log 2" },
  definition: "A log curve of Canon's cinema cameras: 18 % grey at 39.8 % (10-bit code 407).",
  gives: "signal",
  // Canon's scene linear is reflection over 0.9: 1 the 90 % white.
  curve: {
    pieces: [
      { below: 0, is: "-0.24136077 * log10(1 - 87.099375 * (x / 0.9)) + 0.092864125" },
      { is: "0.24136077 * log10(87.099375 * (x / 0.9) + 1) + 0.092864125" },
    ],
  },
  light: "relative",
  requires: sceneOnly([{ source: "canonLog" }]),
  recommends: [
    {
      field: "primaries",
      in: ["cinema-gamut"],
      reason: "{transferFunction:canon-log2} is standardised with {primaries:cinema-gamut}",
      cite: [{ source: "st2115", at: "7" }],
    },
  ],
  cite: [
    { source: "canonLog", at: "appendix: Canon Log 2 and its inverse" },
    { source: "st2115", at: "7.2.3, Camera Log C2 (Canon's constants rounded)" },
  ],
});
