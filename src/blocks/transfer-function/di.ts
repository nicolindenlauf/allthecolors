import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "di",
  order: 110,
  name: { standard: "DaVinci Intermediate", resolve: "DaVinci Intermediate" },
  definition: "DaVinci Resolve's logarithmic working curve.",
  gives: "signal",
  curve: { pieces: [{ upTo: 0.00262409, is: "x * 10.44426855" }, { is: "(log2(x + 0.0075) + 7) * 0.07329248" }] },
  light: "relative",
  requires: sceneOnly([{ source: "dwg" }]),
  recommends: [{ field: "primaries", in: ["dwg"], reason: "{transferFunction:di} is standardised with {primaries:dwg}", cite: [{ source: "dwg" }] }],
  cite: [{ source: "dwg" }],
});
