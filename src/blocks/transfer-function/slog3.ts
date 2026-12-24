import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "slog3",
  order: 130,
  name: { standard: "S-Log3" },
  definition: "The log curve of Sony's cinema cameras: 18 % grey at 10-bit code 420, black at 95.",
  gives: "signal",
  // Reflection (0.18 grey) to its 10-bit code over 1023.
  curve: {
    pieces: [{ below: 0.01125, is: "(x * (171.2102946929 - 95) / 0.01125 + 95) / 1023" }, { is: "(420 + log10((x + 0.01) / (0.18 + 0.01)) * 261.5) / 1023" }],
  },
  light: "relative",
  requires: sceneOnly([{ source: "sonySlog3" }]),
  recommends: [
    {
      field: "primaries",
      in: ["s-gamut3", "s-gamut3-cine"],
      reason: "{transferFunction:slog3} is standardised with {primaries:s-gamut3} or {primaries:s-gamut3-cine}",
      cite: [{ source: "sonySlog3" }],
    },
  ],
  cite: [
    { source: "sonySlog3", at: "S-Log3 formula and its inverse" },
    { source: "st2115", at: "7.2.1, Camera Log S3" },
  ],
});
