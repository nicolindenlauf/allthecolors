import { defineWhite } from "../define.ts";

export default defineWhite({
  id: "aces",
  order: 30,
  name: { standard: "ACES white point", aces: "ACES white point" },
  definition: "The white of ACES's AP0 and AP1 primaries, near but not CIE D60.",
  xy: [0.32168, 0.33767],
  cite: [{ source: "aces2065" }],
});
