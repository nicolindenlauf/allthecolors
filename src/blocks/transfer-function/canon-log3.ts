import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "canon-log3",
  order: 155,
  name: { standard: "Canon Log 3" },
  definition: "A log curve of Canon's cinema cameras, with a line through black: 18 % grey at 34.3 % (10-bit code 351).",
  gives: "signal",
  // Canon's scene linear is reflection over 0.9: 1 the 90 % white. A line between two logs.
  curve: {
    pieces: [
      { below: "-0.014 * 0.9", is: "-0.36726845 * log10(1 - 14.98325 * (x / 0.9)) + 0.12783901" },
      { upTo: "0.014 * 0.9", is: "1.9754798 * (x / 0.9) + 0.12512219" },
      { is: "0.36726845 * log10(14.98325 * (x / 0.9) + 1) + 0.12240537" },
    ],
  },
  light: "relative",
  requires: sceneOnly([{ source: "canonLog" }]),
  recommends: [
    {
      field: "primaries",
      in: ["cinema-gamut"],
      reason: "{transferFunction:canon-log3} is standardised with {primaries:cinema-gamut}",
      cite: [{ source: "st2115", at: "7" }],
    },
  ],
  cite: [
    { source: "canonLog", at: "appendix: Canon Log 3 and its inverse" },
    { source: "st2115", at: "7.2.4, Camera Log C3 (Canon's constants rounded)" },
  ],
});
