import { defineTransferFunction } from "../define.ts";
import { BT709_OETF } from "./bt709-oetf.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "rimm",
  order: 70,
  name: { standard: "RIMM RGB" },
  definition: "RIMM RGB's curve: BT.709's OETF scaled so 2.0 (twice a perfect white diffuser) encodes to 1.",
  gives: "signal",
  curve: { mirror: true, let: { oetf: BT709_OETF }, pieces: [{ is: "oetf(x) / oetf(2)" }] },
  light: "relative",
  requires: sceneOnly([{ source: "iccRimmRgb", at: "image state" }]),
  recommends: [{ field: "primaries", in: ["romm"], reason: "{transferFunction:rimm} is standardised with {primaries:romm}", cite: [{ source: "iccRimmRgb" }] }],
  cite: [{ source: "iccRimmRgb", at: "colour component transfer function" }],
});
