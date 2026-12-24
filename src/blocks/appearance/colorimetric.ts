import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "colorimetric",
  order: 20,
  name: { standard: "none (colorimetric)", resolve: "None" },
  short: "colorimetric",
  definition:
    "Leaves the colours as they are: the same colorimetry in the other viewing environment, where it may look otherwise. As ICC's colorimetric intents, and OCIO's and Resolve's colour space conversions, which read no viewing environment.",
  performs: ["appearance"],
  exact: true,
  steps: { appearance: { do: [], label: "None: the colorimetry kept" } },
  cite: [{ source: "icc", at: "colorimetric rendering intents" }],
});
