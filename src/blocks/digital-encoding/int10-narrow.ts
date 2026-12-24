import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "int10-narrow",
  order: 30,
  name: { standard: "10-bit integer, narrow range", resolve: "Video levels, 10-bit" },
  definition: "Black at 64, nominal peak at 940: the video convention.",
  stores: "integer",
  bits: 10,
  range: "narrow",
  cite: [{ source: "bt2100", at: "table 9" }, { source: "bt709" }],
});
