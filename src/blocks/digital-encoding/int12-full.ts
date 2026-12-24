import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int12-full",
  order: 55,
  name: { standard: "12-bit integer, full range" },
  definition: "0 to 4095.",
  stores: "integer",
  bits: 12,
  range: "full",
  cite: [
    { source: "bt2100", at: "table 9" },
    { source: "dciDcss", at: "v1.0, 3.2.1.7: the DCDM's 12 bits" },
  ],
});
