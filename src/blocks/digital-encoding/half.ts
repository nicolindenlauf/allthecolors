import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "half",
  order: 70,
  name: { standard: "16-bit half float", aces: "half float" },
  definition: "IEEE 754 binary16, as OpenEXR stores it.",
  stores: "float",
  bits: 16,
  cite: [{ source: "openexr" }, { source: "bt2100", at: "table 10" }],
});
