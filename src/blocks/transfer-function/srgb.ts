import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "srgb",
  order: 20,
  name: { standard: "sRGB", resolve: "sRGB" },
  definition:
    "sRGB's piecewise curve: linear near black, then a 2.4 power with an offset. On a picture, 0 is the medium's black (the reference display's veiling glare) and 1 its white.",
  // IEC 61966-2-1's colorimetry is normalised, black 0 and white 1; the ICC reads it on the reference
  // display, 0.2 cd/m² of veiling glare its black and 80 cd/m² its white (that glare included).
  gives: "signal",
  curve: { mirror: true, pieces: [{ upTo: 0.0031308, is: "12.92 * x" }, { is: "1.055 * x^(1 / 2.4) - 0.055" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "iccSrgb" }]),
  cite: [
    { source: "srgb", secondHand: true },
    { source: "iccSrgb", at: "colour component transfer function" },
    { source: "iccSrgbSpec", at: "A.4–A.6: white and black, tristimulus value normalization" },
  ],
});
