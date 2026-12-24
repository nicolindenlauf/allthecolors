import { defineColourModel } from "../define.ts";
import { onRgbSpace } from "./rules.ts";

export default defineColourModel({
  id: "rgb",
  order: 10,
  name: { standard: "RGB" },
  definition: "The additive RGB colour space's own coordinates: red, green and blue.",
  // Their range is the transfer function's (TransferFunction.top).
  channels: [
    { id: "r", name: "R" },
    { id: "g", name: "G" },
    { id: "b", name: "B" },
  ],
  polar: "hsl",
  coded: true,
  of: "rgb",
  chain: ["transferFunction"],
  requires: onRgbSpace,
  cite: [{ source: "iso22028_1", at: "3.3, note 2" }],
});
