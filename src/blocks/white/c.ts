import { defineWhite } from "../define.ts";

export default defineWhite({
  id: "c",
  order: 60,
  name: { standard: "illuminant C" },
  short: "C",
  definition: "CIE illuminant C, an older average daylight: the white colour television began with.",
  xy: [0.31, 0.316],
  cite: [{ source: "h273", at: "table 2, values 4 and 8" }],
});
