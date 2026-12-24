import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "apple-log",
  order: 170,
  name: { standard: "Apple Log" },
  definition: "The log curve of Apple's iPhone cameras, Apple Log and Apple Log 2 alike: 18 % grey at 0.488, 0 % at 0.150.",
  gives: "signal",
  // A log, and a parabola below 0.01, down to its black, where it ends.
  curve: {
    from: -0.05641088,
    pieces: [{ below: 0.01, is: "47.28711236 * (x - (-0.05641088))^2" }, { is: "0.08550479 * log2(x + 0.00964052) + 0.69336945" }],
  },
  light: "relative",
  requires: sceneOnly([{ source: "appleLog2" }]),
  recommends: [
    {
      field: "primaries",
      in: ["bt2020", "apple-wide-gamut"],
      reason: "{transferFunction:apple-log} is standardised with {primaries:bt2020} (Apple Log) or {primaries:apple-wide-gamut} (Apple Log 2)",
      cite: [{ source: "appleLog2" }, { source: "acesInput", at: "apple: Apple Log on BT.2020", secondHand: true }],
    },
  ],
  cite: [{ source: "appleLog2", at: "the Apple Log transfer function and its inverse" }],
});
