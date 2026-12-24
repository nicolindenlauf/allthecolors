import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int16-bgsrgb",
  order: 62,
  name: { standard: "16-bit integer, bg-sRGB range" },
  definition: "0 to 65 535 over −0.753 to 1.255: code = 32 640 · value + 24 576.",
  stores: "integer",
  bits: 16,
  range: { scale: 32640, zero: 24576 },
  cite: [
    { source: "iccBgSrgbSpec", at: "note 1: 255 · 2^(n − 9) · value + 3 · 2^(n − 3)" },
    { source: "iccBgSrgb", at: "encoding range, bit depth" },
  ],
});
