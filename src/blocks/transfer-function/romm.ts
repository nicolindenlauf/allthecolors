import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "romm",
  order: 60,
  name: { standard: "ROMM RGB" },
  definition: "ROMM RGB's curve: a 1.8 power, linear (×16) below 1/512. On a picture, 0 is the medium's black and 1 its white.",
  gives: "signal",
  curve: { mirror: true, pieces: [{ below: "1 / 512", is: "16 * x" }, { is: "x^(1 / 1.8)" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "iccRommRgb", at: "white point luminance" }]),
  cite: [
    { source: "iso22028_2", secondHand: true },
    { source: "iccRommSpec", at: "2) Measurement 'correction': black at 0.003473 of the white" },
  ],
});
