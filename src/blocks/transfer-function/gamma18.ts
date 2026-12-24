import { defineTransferFunction } from "../define.ts";
import { upToTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "gamma18",
  order: 34,
  name: { standard: "gamma 1.8", resolve: "Gamma 1.8" },
  definition: "A pure 1.8 power. On a picture, 0 is the medium's black and 1 its white.",
  gives: "light",
  curve: { mirror: true, pieces: [{ is: "x^1.8" }] },
  light: "relative",
  locks: upToTheMediumsWhite([{ source: "h273", at: "8.2: an EOTF's light, nominally from 0 to 1" }]),
  cite: [{ source: "colorInterop", at: "texture assets: g18_rec709_scene" }],
});
