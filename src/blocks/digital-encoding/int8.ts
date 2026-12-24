import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int8",
  order: 20,
  name: { standard: "8-bit integer, full range" },
  definition: "0 to 255 (CIELAB's L* 0 to 100, a* and b* −128 to 127).",
  stores: "integer",
  bits: 8,
  range: "full",
  cite: [
    { source: "iso22028_1", at: "3.14, note 1" },
    { source: "iccSrgb", at: "bit depth" },
    { source: "icc", at: "6.3.4.2, tables 12–13: CIELAB's 8-bit codes" },
  ],
});
