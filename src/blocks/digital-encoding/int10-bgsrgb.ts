import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int10-bgsrgb",
  order: 42,
  name: { standard: "10-bit integer, bg-sRGB range" },
  definition: "0 to 1023 over −0.753 to 1.253: code = 510 · value + 384.",
  stores: "integer",
  bits: 10,
  range: { scale: 510, zero: 384 },
  cite: [
    { source: "iccBgSrgbSpec", at: "note 1: 255 · 2^(n − 9) · value + 3 · 2^(n − 3)" },
    { source: "iccBgSrgb", at: "encoding range, bit depth" },
  ],
});
