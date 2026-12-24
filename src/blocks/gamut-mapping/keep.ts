import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "keep",
  order: 40,
  name: { standard: "none (kept as they are)" },
  short: "unmapped",
  definition: "Leaves colours outside the gamut as they are: negative or excess values stay where the encoding can hold them, and are clipped where it can't.",
  performs: ["gamutMapping"],
  exact: true,
  steps: { gamutMapping: { do: [], label: "None: kept as they are" } },
  cite: [{ source: "iso22028_1", at: "3.8" }],
});
