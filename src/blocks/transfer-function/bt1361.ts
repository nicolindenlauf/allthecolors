import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "bt1361",
  order: 76,
  name: { standard: "BT.1361 extended gamut OETF" },
  short: "BT.1361",
  definition: "BT.709's OETF carried on from −0.25, at a quarter of the scale, to 1.33, so that its signal holds colours outside its primaries.",
  gives: "signal",
  curve: {
    from: -0.25,
    to: 1.33,
    pieces: [{ below: -0.0045, is: "-(1.099 * (-4 * x)^0.45 - 0.099) / 4" }, { below: 0.018, is: "4.5 * x" }, { is: "1.099 * x^0.45 - 0.099" }],
  },
  light: "relative",
  requires: sceneOnly([{ source: "bt1361", at: "table 1, item 3: the light a reference camera channel detects" }]),
  recommends: [
    {
      field: "primaries",
      in: ["bt709"],
      reason: "{transferFunction:bt1361} is standardised with {primaries:bt709}",
      cite: [{ source: "bt1361", at: "table 1, item 1" }],
    },
  ],
  cite: [
    { source: "bt1361", at: "table 1, item 3" },
    { source: "h273", at: "table 3, value 12" },
  ],
});
