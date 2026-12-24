import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "cat02",
  order: 25,
  name: { standard: "CAT02", ocio: "CAT02" },
  definition:
    "Von Kries scaling of CIECAM02's cone responses, with complete adaptation (D = 1) to each encoding's adapted white. CAT16's predecessor, and what OpenColorIO takes ARRI's, Sony's and DaVinci's camera gamuts to ACES with.",
  performs: ["chromaticAdaptation"],
  exact: true,
  cones: [
    [0.7328, 0.4296, -0.1624],
    [-0.7036, 1.6975, 0.0061],
    [0.003, 0.0136, 0.9834],
  ],
  cite: [
    { source: "luo2013", at: "2.4.4, the matrix M02 (the appendix's MCAT02)" },
    { source: "cie159", secondHand: true },
  ],
});
