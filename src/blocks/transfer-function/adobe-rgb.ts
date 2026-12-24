import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "adobe-rgb",
  order: 50,
  name: { standard: "Adobe RGB (1998)" },
  definition: "A pure power of 563/256 (2.19921875). On a picture, 0 is the medium's black and 1 its white.",
  gives: "light",
  curve: { mirror: true, pieces: [{ is: "x^(563 / 256)" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "iccAdobeRgb", at: "white point luminance" }]),
  cite: [
    { source: "adobeRgb", at: "4.3.1.2; 4.3.1.3: code values 0 the black point; 4.3.3" },
    { source: "iccAdobeRgb", at: "colour component transfer function" },
  ],
});
