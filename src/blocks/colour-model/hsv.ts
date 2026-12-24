import { defineColourModel } from "../define.ts";
import { hue, onEncodedPictures, onRgbSpace, percent, powerless } from "./rules.ts";

export default defineColourModel({
  id: "hsv",
  order: 30,
  name: { standard: "HSV" },
  definition: "Hue, saturation and value: a hexcone around RGB's grey axis.",
  channels: [hue("h", "H"), percent("s", "S"), percent("v", "V")],
  powerless: powerless("abs(s) <= 0.001", [0, 0, "v"], "as hsl()"),
  of: "rgb",
  chain: ["transferFunction", { hexcone: "hsv" }],
  requires: onRgbSpace,
  recommends: onEncodedPictures([{ source: "colorjs" }], [{ source: "smith1978" }]),
  cite: [{ source: "smith1978" }],
});
