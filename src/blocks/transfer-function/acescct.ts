import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "acescct",
  order: 100,
  name: { standard: "ACEScct", aces: "ACEScct", resolve: "ACEScct" },
  definition: "ACES's logarithmic grading curve, with a toe near black.",
  gives: "signal",
  curve: { pieces: [{ upTo: 0.0078125, is: "10.5402377416545 * x + 0.0729055341958355" }, { is: "(log2(x) + 9.72) / 17.52" }] },
  light: "relative",
  // Where it puts 65 504, half float's largest value.
  top: 1.468,
  requires: sceneOnly([{ source: "acescct" }]),
  recommends: [{ field: "primaries", in: ["ap1"], reason: "{transferFunction:acescct} is standardised with {primaries:ap1}", cite: [{ source: "acescct" }] }],
  cite: [{ source: "acescct" }],
});
