import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "logc3",
  order: 120,
  name: { standard: "ARRI LogC3 (EI 800)" },
  definition:
    "The log curve of ARRI's ALEXA cameras up to the ALEXA 35, at EI 800, the exposure index ARRI suggests (each EI has its own curve): 18 % grey at 0.391.",
  gives: "signal",
  // The parameters at EI 800, for exposure values (0.18 the grey card).
  curve: { pieces: [{ upTo: 0.010591, is: "5.367655 * x + 0.092809" }, { is: "0.24719 * log10(5.555556 * x + 0.052272) + 0.385537" }] },
  light: "relative",
  requires: sceneOnly([{ source: "arriLogC3" }]),
  recommends: [{ field: "primaries", in: ["awg3"], reason: "{transferFunction:logc3} is standardised with {primaries:awg3}", cite: [{ source: "arriLogC3" }] }],
  cite: [{ source: "arriLogC3", at: "the Log C formula; appendix: parameters for exposure values at EI 800" }],
});
