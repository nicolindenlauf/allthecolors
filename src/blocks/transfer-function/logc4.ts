import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "logc4",
  order: 125,
  name: { standard: "ARRI LogC4" },
  definition: "The log curve of ARRI's ALEXA 35, the same at every exposure index: 18 % grey at 0.2784.",
  gives: "signal",
  curve: {
    let: {
      a: "(2^18 - 16) / 117.45",
      b: "(1023 - 95) / 1023",
      c: "95 / 1023",
      s: "(7 * log(2) * 2^(7 - 14 * c / b)) / (a * b)",
      t: "(2^(14 * (-c / b) + 6) - 64) / a",
    },
    pieces: [{ below: "t", is: "(x - t) / s" }, { is: "(log2(a * x + 64) - 6) / 14 * b + c" }],
  },
  light: "relative",
  requires: sceneOnly([{ source: "arriLogC4" }]),
  recommends: [
    { field: "primaries", in: ["awg4"], reason: "{transferFunction:logc4} is standardised with {primaries:awg4}", cite: [{ source: "arriLogC4", at: "4" }] },
  ],
  cite: [{ source: "arriLogC4", at: "4.1.1–4.1.2" }],
});
