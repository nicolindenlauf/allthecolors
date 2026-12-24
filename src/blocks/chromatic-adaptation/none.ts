import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "none",
  order: 30,
  name: { standard: "none (unadapted)", resolve: "None" },
  short: "no adaptation",
  definition: "Leaves the colours as they are: the one white shows as itself in the other encoding, the absolute colorimetric coordinates kept.",
  performs: ["chromaticAdaptation"],
  exact: true,
  cones: null,
  cite: [{ source: "iso22028_1", at: "3.1" }],
});
