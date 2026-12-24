import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int12-bgsrgb",
  order: 57,
  name: { standard: "12-bit integer, bg-sRGB range" },
  definition: "0 to 4095 over −0.753 to 1.254: code = 2040 · value + 1536.",
  stores: "integer",
  bits: 12,
  range: { scale: 2040, zero: 1536 },
  cite: [
    { source: "iccBgSrgbSpec", at: "note 1: 255 · 2^(n − 9) · value + 3 · 2^(n − 3)" },
    { source: "iccBgSrgb", at: "encoding range, bit depth" },
  ],
});
