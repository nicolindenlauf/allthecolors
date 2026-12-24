import { defineColourModel } from "../define.ts";
import { hue, onEncodedPictures, onRgbSpace, percent, powerless } from "./rules.ts";

export default defineColourModel({
  id: "hsl",
  order: 20,
  name: { standard: "HSL" },
  // Above the white (or below black) S comes out negative, and CSS's sample code then turns H half round
  // to keep it positive (csswg-drafts#9222). Not here: H stays the angle round the grey axis, HSV's and
  // HWB's hue, S negative. Back to RGB it is the same colour.
  definition: "Hue, saturation and lightness: a cylinder around RGB's grey axis.",
  channels: [hue("h", "H"), percent("s", "S"), percent("l", "L")],
  powerless: powerless("abs(s) <= 0.001", [0, 0, "l"], "hsl()"),
  of: "rgb",
  chain: ["transferFunction", { hexcone: "hsl" }],
  requires: onRgbSpace,
  recommends: onEncodedPictures([{ source: "css4Hsl" }], [{ source: "css4Hsl" }]),
  cite: [{ source: "css4Hsl" }],
});
