import { defineWhite } from "../define.ts";

export default defineWhite({
  id: "d50",
  order: 20,
  name: { standard: "D50" },
  definition: "CIE illuminant D50 (about 5003 K): the white of print viewing and the ICC profile connection space.",
  xy: [0.3457, 0.3585],
  cite: [
    { source: "cie15", secondHand: true },
    { source: "rp177", at: "3.1.1" },
    { source: "iccRommRgb", at: "white point chromaticity" },
  ],
});
