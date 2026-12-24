import { defineTransferFunction } from "../define.ts";

export default defineTransferFunction({
  id: "linear",
  order: 10,
  name: { standard: "linear", aces: "linear", resolve: "Linear" },
  definition: "The values are proportional to light.",
  gives: "signal",
  curve: "x",
  light: "relative",
  // Eight times the white: three stops of highlights (a slider's end; any value is taken).
  top: 8,
  cite: [{ source: "iso22028_1", at: "3.6, note 2" }],
});
