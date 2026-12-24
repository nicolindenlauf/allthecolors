import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "vlog",
  order: 160,
  name: { standard: "Panasonic V-Log" },
  definition: "The log curve of Panasonic's cinema cameras: 18 % grey at 10-bit code 433, black at 128.",
  gives: "signal",
  // Reflection (0.18 grey) to its 10-bit code over 1023.
  curve: { pieces: [{ below: 0.01, is: "5.6 * x + 0.125" }, { is: "0.241514 * log10(x + 0.00873) + 0.598206" }] },
  light: "relative",
  requires: sceneOnly([{ source: "panasonicVlog" }]),
  recommends: [
    { field: "primaries", in: ["v-gamut"], reason: "{transferFunction:vlog} is standardised with {primaries:v-gamut}", cite: [{ source: "panasonicVlog" }] },
  ],
  cite: [
    { source: "panasonicVlog", at: "3.1–3.3" },
    { source: "st2115", at: "7.2.2, Camera Log V" },
  ],
});
