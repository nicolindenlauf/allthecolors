import { defineColourModel } from "../define.ts";
import { CIELUV } from "./luv.ts";
import { AS_CSS, CIE_L, hue, ownSpace, powerless } from "./rules.ts";

export default defineColourModel({
  id: "lchuv",
  order: 90,
  name: { standard: "CIELCh(uv)" },
  definition: "CIELUV in polar form: lightness, chroma and hue angle.",
  channels: [CIE_L, { id: "c", name: "C", range: [0, 220] }, hue()],
  powerless: powerless("c <= 0.0022", ["l", 0, 0], AS_CSS),
  of: "xyz",
  chain: [...CIELUV, { polar: [1, 2] }],
  ...ownSpace(null, [{ source: "cie15", secondHand: true }]),
  cite: [{ source: "cie15", secondHand: true }],
});
