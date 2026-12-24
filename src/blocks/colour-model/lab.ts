import type { Element } from "../../science/chain/chain.ts";
import { defineColourModel } from "../define.ts";
import { CIE_F, CIE_L, ownSpace } from "./rules.ts";

/** L* = 116 f(Y/Yn) − 16, a* = 500 (f(X/Xn) − f(Y/Yn)), b* = 200 (f(Y/Yn) − f(Z/Zn)). */
export const CIELAB: Element[] = [
  "overWhite",
  { curve: CIE_F },
  {
    matrix: [
      [0, 116, 0],
      [500, -500, 0],
      [0, 200, -200],
    ],
    plus: [-16, 0, 0],
  },
];

export default defineColourModel({
  id: "lab",
  order: 60,
  name: { standard: "CIELAB" },
  definition: "CIE 1976 L*a*b*: lightness and two opponent axes, relative to a white of the user's choice.",
  // The ICC's codes: L* 0 to 100, a* and b* −128 to 127, each over the full range of codes.
  channels: [
    { ...CIE_L, codes: [0, 100] },
    { id: "a", name: "a", range: [-125, 125], signed: true, codes: [-128, 127] },
    { id: "b", name: "b", range: [-125, 125], signed: true, codes: [-128, 127] },
  ],
  polar: "lch",
  coded: true,
  of: "xyz",
  chain: CIELAB,
  ...ownSpace(null, [{ source: "cie15", secondHand: true }]),
  requires: [
    {
      field: "digitalEncodingMethod",
      in: ["continuous", "int8", "int16", "float32"],
      reason: "The ICC codes {colourModel=} in 8 or 16-bit integers or as single floats: {digitalEncodingMethod=} isn't one",
      cite: [{ source: "icc", at: "6.3.4.1" }],
    },
  ],
  cite: [
    { source: "cie15", secondHand: true },
    { source: "css4Lab", at: "D50, as CSS and the ICC use it" },
    {
      source: "icc",
      at: "6.3.4.2, tables 12–13: its codes (the PCS's, on D50; on another white the same codes, the ICC naming none)",
    },
  ],
});
