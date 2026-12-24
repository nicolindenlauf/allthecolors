import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int12-narrow",
  order: 50,
  name: { standard: "12-bit integer, narrow range" },
  definition: "Black at 256, nominal peak at 3760.",
  stores: "integer",
  bits: 12,
  range: "narrow",
  cite: [{ source: "bt2100", at: "table 9" }],
});
