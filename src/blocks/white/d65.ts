import { defineWhite } from "../define.ts";

export default defineWhite({
  id: "d65",
  order: 10,
  name: { standard: "D65" },
  definition: "CIE standard illuminant D65, representing average daylight (about 6504 K).",
  xy: [0.3127, 0.329],
  cite: [
    { source: "cie15", secondHand: true },
    { source: "bt709", at: "section 1, item 1.4" },
    { source: "rp177", at: "3.1.1" },
  ],
});
