import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "log316",
  order: 182,
  name: { standard: "logarithmic, 316 : 1" },
  definition: "Two and a half decades of scene light on a logarithmic scale: 1 is the reference white, a 316th of it (100 · √10) and all below are 0.",
  gives: "signal",
  curve: { from: "sqrt(10) / 1000", to: 1, pieces: [{ is: "1 + log10(x) / 2.5" }] },
  light: "relative",
  requires: sceneOnly([{ source: "h273", at: "8.2: a source picture's reference OETF" }]),
  cite: [{ source: "h273", at: "table 3, value 10" }],
});
