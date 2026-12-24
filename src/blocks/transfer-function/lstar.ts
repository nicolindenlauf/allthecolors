import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "lstar",
  order: 55,
  name: { standard: "L* (eciRGB)" },
  short: "L*",
  definition:
    "CIE lightness as a curve: a cube root, linear near black, so that equal steps look alike. On a picture, 0 is the medium's black and 1 its white.",
  gives: "signal",
  curve: { pieces: [{ below: 0.008856, is: "9.033 * x" }, { is: "1.16 * cbrt(x) - 0.16" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "iccEciRgb", at: "white point luminance" }]),
  cite: [{ source: "iccEciRgb", at: "colour component transfer function" }],
});
