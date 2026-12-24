import { defineWhite } from "../define.ts";

export default defineWhite({
  id: "dci",
  order: 40,
  name: { standard: "DCI white" },
  definition: "The D-Cinema reference projector's white.",
  xy: [0.314, 0.351],
  cite: [
    { source: "rp431", at: "introduction, 7.3" },
    { source: "iccDciP3", at: "white point chromaticity" },
  ],
});
