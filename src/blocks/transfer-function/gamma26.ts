import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "gamma26",
  order: 40,
  name: { standard: "gamma 2.6", resolve: "Gamma 2.6" },
  definition: "The D-Cinema reference projector's 2.6 power.",
  gives: "light",
  curve: { mirror: true, pieces: [{ is: "x^2.6" }] },
  light: "relative",
  requires: [
    {
      field: "imageState",
      in: ["output-referred"],
      reason: "{transferFunction:gamma26} is the cinema projector's EOTF: it gives display light",
      cite: [{ source: "rp431", secondHand: true }],
    },
  ],
  locks: upToTheMediumsWhite([{ source: "iccDciP3", at: "white point luminance" }]),
  cite: [
    { source: "rp431", secondHand: true },
    { source: "iccDciP3", at: "colour component transfer function" },
  ],
});
