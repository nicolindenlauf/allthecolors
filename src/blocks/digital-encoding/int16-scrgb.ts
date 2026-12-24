import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int16-scrgb",
  order: 65,
  name: { standard: "16-bit integer, scRGB range" },
  definition: "0 to 65 535 over −0.5 to 7.4999: code = 8192 · value + 4096.",
  stores: "integer",
  bits: 16,
  range: { scale: 8192, zero: 4096 },
  cite: [{ source: "iccScRgb", at: "encoding range, bit depth" }],
});
