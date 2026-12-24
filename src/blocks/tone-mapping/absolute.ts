import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "absolute",
  order: 20,
  name: { standard: "none (absolute luminance)" },
  short: "absolute",
  definition: "Keeps every luminance in cd/m²: what lies beyond the reference medium's white is left for gamut mapping or the encoding to clip.",
  performs: ["toneMapping"],
  exact: true,
  steps: { toneMapping: { do: [], label: "None: cd/m² kept" } },
  cite: [{ source: "iso22028_1", at: "3.1" }],
});
