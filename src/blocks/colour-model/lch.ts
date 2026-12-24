import { defineColourModel } from "../define.ts";
import { CIELAB } from "./lab.ts";
import { CIE_L, hue, ownSpace, powerless } from "./rules.ts";

export default defineColourModel({
  id: "lch",
  order: 70,
  name: { standard: "CIELCh" },
  definition: "CIELAB in polar form: lightness, chroma and hue angle.",
  channels: [CIE_L, { id: "c", name: "C", range: [0, 150] }, hue()],
  powerless: powerless("c <= 0.0015", ["l", 0, 0], "lch()"),
  of: "xyz",
  chain: [...CIELAB, { polar: [1, 2] }],
  ...ownSpace(null, [{ source: "cie15", secondHand: true }]),
  cite: [{ source: "cie15", secondHand: true }, { source: "css4Lab" }],
});
