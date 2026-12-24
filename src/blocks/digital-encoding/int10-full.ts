import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int10-full",
  order: 40,
  name: { standard: "10-bit integer, full range", resolve: "Full levels, 10-bit" },
  definition: "0 to 1023.",
  stores: "integer",
  bits: 10,
  range: "full",
  cite: [{ source: "bt2100", at: "table 9" }],
});
