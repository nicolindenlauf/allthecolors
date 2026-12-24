import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "float32",
  order: 80,
  name: { standard: "32-bit float" },
  definition: "IEEE 754 binary32.",
  stores: "float",
  bits: 32,
  cite: [
    { source: "iccAdobeRgb", at: "bit depth" },
    { source: "icc", at: "6.3.4.2: CIELAB's values themselves (float32Number)" },
  ],
});
