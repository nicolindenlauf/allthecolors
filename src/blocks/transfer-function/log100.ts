import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "log100",
  order: 180,
  name: { standard: "logarithmic, 100 : 1" },
  definition: "Two decades of scene light on a logarithmic scale: 1 is the reference white, a hundredth of it and all below are 0.",
  gives: "signal",
  curve: { from: 0.01, to: 1, pieces: [{ is: "1 + log10(x) / 2" }] },
  light: "relative",
  requires: sceneOnly([{ source: "h273", at: "8.2: a source picture's reference OETF" }]),
  cite: [{ source: "h273", at: "table 3, value 9" }],
});
