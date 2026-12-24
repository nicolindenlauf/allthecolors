import { defineDigitalEncoding } from "../define.ts";

export default defineDigitalEncoding({
  id: "continuous",
  order: 10,
  name: { standard: "continuous" },
  definition: "Real-valued and unbounded: not quantized by a digital encoding method.",
  stores: "continuous",
  cite: [{ source: "iso22028_1", at: "3.16" }],
});
