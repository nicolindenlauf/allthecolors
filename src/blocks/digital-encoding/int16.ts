import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int16",
  order: 60,
  name: { standard: "16-bit integer" },
  definition: "0 to 65 535 (CIELAB's L* 0 to 100, a* and b* −128 to 127, 0 at 32 896).",
  stores: "integer",
  bits: 16,
  range: "full",
  cite: [
    { source: "iccRommRgb", at: "bit depth" },
    { source: "icc", at: "6.3.4.2, tables 12–13: CIELAB's 16-bit codes" },
  ],
});
