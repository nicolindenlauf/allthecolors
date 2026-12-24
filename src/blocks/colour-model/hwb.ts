import { defineColourModel } from "../define.ts";
import { hue, onEncodedPictures, onRgbSpace, percent, powerless } from "./rules.ts";

export default defineColourModel({
  id: "hwb",
  order: 40,
  name: { standard: "HWB" },
  definition: "Hue, whiteness and blackness: HSV's hexcone read as paint mixed with white and black.",
  channels: [hue("h", "H"), percent("w", "W"), percent("b", "B")],
  powerless: powerless("w + b >= 99.999", [0, "w", "100 - w"], "hwb()"),
  of: "rgb",
  chain: ["transferFunction", { hexcone: "hwb" }],
  requires: onRgbSpace,
  recommends: onEncodedPictures([{ source: "css4Hwb" }], [{ source: "smith1996" }, { source: "css4Hwb" }]),
  cite: [{ source: "smith1996" }, { source: "css4Hwb" }],
});
