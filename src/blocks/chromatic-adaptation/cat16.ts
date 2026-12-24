import { M16 } from "../colour-model/cam16.ts";
import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "cat16",
  order: 20,
  name: { standard: "CAT16" },
  definition:
    "Von Kries scaling in CAM16's cone-like space (its matrix M16), with complete adaptation (D = 1) to each encoding's adapted white: the one-step CAT16, which at D = 1 is also the two-step one.",
  performs: ["chromaticAdaptation"],
  exact: true,
  cones: M16,
  cite: [
    { source: "li2017", at: "eq. 18 (M16), eqs. 20–21 (the one-step CAT16), 3.6 (one step and two at D = 1)" },
    { source: "cie248", secondHand: true },
  ],
});
