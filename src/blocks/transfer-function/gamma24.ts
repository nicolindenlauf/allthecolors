import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "gamma24",
  order: 36,
  name: { standard: "gamma 2.4", ocio: "2.4 power" },
  definition: "A pure 2.4 power. On a picture, 0 is the medium's black and 1 its white: BT.1886's on a display without black.",
  gives: "light",
  curve: { mirror: true, pieces: [{ is: "x^2.4" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "h273", at: "8.2: an EOTF's light, nominally from 0 to 1" }]),
  cite: [
    { source: "colorInterop", at: "displays: g24_rec709_display; texture assets: g24_rec709_scene" },
    { source: "bt2446", at: "4.2.1, 4.2.2: R′ = (R / Lmax)^(1/2.4)" },
  ],
});
