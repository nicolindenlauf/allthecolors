import { defineColourModel } from "../define.ts";
import { OKLAB } from "./oklab.ts";
import { hue, OK_L, ownSpace, powerless } from "./rules.ts";

export default defineColourModel({
  id: "oklch",
  order: 110,
  name: { standard: "OKLCh" },
  definition: "OKLab in polar form: lightness, chroma and hue angle.",
  channels: [OK_L, { id: "c", name: "C", range: [0, 0.5] }, hue()],
  powerless: powerless("c <= 0.000004", ["l", 0, 0], "oklch()"),
  of: "xyz",
  chain: [...OKLAB, { polar: [1, 2] }],
  ...ownSpace("d65", [{ source: "oklab" }]),
  cite: [{ source: "oklab" }],
});
