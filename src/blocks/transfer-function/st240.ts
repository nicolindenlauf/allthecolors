import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "st240",
  order: 78,
  name: { standard: "SMPTE ST 240 OETF" },
  short: "ST 240",
  definition: "The reference camera's curve of 1125-line HDTV before BT.709. Below 0, where the source has nothing, its mirror image.",
  gives: "signal",
  curve: { mirror: true, pieces: [{ below: 0.0228, is: "4 * x" }, { is: "1.1115 * x^0.45 - 0.1115" }] },
  light: "relative",
  requires: sceneOnly([{ source: "st240", at: "4.3: the light input to the reference camera" }]),
  recommends: [
    {
      field: "primaries",
      in: ["bt601-525"],
      reason: "{transferFunction:st240} is standardised with {primaries:bt601-525}",
      cite: [{ source: "st240", at: "4.1" }],
    },
  ],
  cite: [
    { source: "st240", at: "4.3" },
    { source: "h273", at: "table 3, value 7" },
  ],
});
