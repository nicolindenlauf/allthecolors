import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "gamma22",
  order: 35,
  name: { standard: "gamma 2.2", resolve: "Gamma 2.2" },
  definition: "A pure 2.2 power: opRGB's, and the plain gamma displays are often given. On a picture, 0 is the medium's black and 1 its white.",
  gives: "light",
  curve: { mirror: true, pieces: [{ is: "x^2.2" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "iccOpRgb", at: "white point luminance" }]),
  cite: [
    { source: "iccOpRgb", at: "colour component transfer function" },
    { source: "h273", at: "table 3, value 4" },
    { source: "colorInterop", at: "displays: g22_rec709_display; texture assets: g22_rec709_scene, g22_ap1_scene" },
  ],
});
