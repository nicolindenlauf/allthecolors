import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "acescc",
  order: 95,
  name: { standard: "ACEScc", aces: "ACEScc", resolve: "ACEScc" },
  definition: "ACES's purely logarithmic grading curve: ACEScct's, without its toe near black.",
  gives: "signal",
  // From 0, where its log ends below, to half float's largest value.
  curve: {
    from: 0,
    to: 65504,
    pieces: [{ below: "2^-15", is: "(log2(2^-16 + x * 0.5) + 9.72) / 17.52" }, { is: "(log2(x) + 9.72) / 17.52" }],
  },
  light: "relative",
  // Where it puts 65 504, half float's largest value.
  top: 1.468,
  requires: sceneOnly([{ source: "acescc" }]),
  recommends: [{ field: "primaries", in: ["ap1"], reason: "{transferFunction:acescc} is standardised with {primaries:ap1}", cite: [{ source: "acescc" }] }],
  cite: [{ source: "acescc", at: "the ACEScc encoding and decoding functions" }],
});
