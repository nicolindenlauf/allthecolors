import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int12-scrgb-nl",
  order: 58,
  name: { standard: "12-bit integer, scRGB-nl range" },
  definition: "0 to 4095 over −0.8 to 2.3992: code = 1280 · value + 1024.",
  stores: "integer",
  bits: 12,
  range: { scale: 1280, zero: 1024 },
  cite: [
    { source: "iecScRgbCor1", at: "eq. (B.4)" },
    { source: "iccScRgbNl", at: "encoding range, bit depth" },
  ],
});
