import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "log3g10",
  order: 140,
  name: { standard: "RED Log3G10" },
  definition: "The log curve of RED's cameras: 18 % grey at 1/3, 10 stops above it at 1.",
  gives: "signal",
  curve: { pieces: [{ below: -0.01, is: "(x + 0.01) * 15.1927" }, { is: "0.224282 * log10((x + 0.01) * 155.975327 + 1)" }] },
  light: "relative",
  requires: sceneOnly([{ source: "redLog3g10" }]),
  recommends: [
    { field: "primaries", in: ["rwg"], reason: "{transferFunction:log3g10} is standardised with {primaries:rwg}", cite: [{ source: "redLog3g10" }] },
  ],
  cite: [{ source: "redLog3g10", at: "Log3G10" }],
});
