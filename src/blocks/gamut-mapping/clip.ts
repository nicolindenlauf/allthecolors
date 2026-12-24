import type { Element } from "../../science/chain/chain.ts";
import { defineOperator } from "../define.ts";

/** Each number held to 0 to 1. */
export const HELD: Element = { curve: { from: 0, to: 1, pieces: [{ is: "x" }] } };

export default defineOperator({
  id: "clip",
  order: 30,
  name: { standard: "clip", resolve: "Clip" },
  short: "gamut clip",
  definition: "Each channel of the gamut's linear RGB to its range (0 to the medium's white): hue and lightness may shift.",
  performs: ["gamutMapping"],
  exact: false,
  steps: { gamutMapping: { in: { colourModel: "rgb", onMedium: true }, do: [HELD], label: "clip" } },
  cite: [{ source: "css4", at: "14.1.1, clipping" }],
});
