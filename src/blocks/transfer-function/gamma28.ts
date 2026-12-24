import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "gamma28",
  order: 42,
  name: { standard: "gamma 2.8" },
  definition: "A pure 2.8 power, the display gamma 625-line television once assumed.",
  gives: "light",
  curve: { mirror: true, pieces: [{ is: "x^2.8" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "h273", at: "8.2: an EOTF's light, nominally from 0 to 1" }]),
  cite: [{ source: "h273", at: "table 3, value 5 (BT.470 System B, G)" }],
});
